/* ================= 教師後台管理、3 年級成績報表與 AI 調題介面 ================= */
  /* ================= 教師密碼前置驗證、單元下拉切換與預覽模式 ================= */

  function handleTeacherButtonClick() {
    if (timerInterval) clearInterval(timerInterval);
    clearStage3Cooldown();
    stopMazeAnimation();
    hideAllViews();
    if (isTeacherAuthenticated) {
      document.getElementById('teacher-view').classList.remove('hidden');
      reloadLatestCodeInTeacher();
    } else {
      document.getElementById('teacher-gate-pwd').value = '';
      document.getElementById('teacher-gate-msg').classList.add('hidden');
      document.getElementById('teacher-auth-view').classList.remove('hidden');
      setTimeout(function() { document.getElementById('teacher-gate-pwd').focus(); }, 50);
    }
  }

  function cancelTeacherAuth() {
    hideAllViews();
    document.getElementById('login-view').classList.remove('hidden');
  }

  function logoutTeacherMode() {
    isTeacherAuthenticated = false;
    verifiedTeacherPwd = '';
    isTeacherPreviewMode = false;
    document.getElementById('teacher-preview-banner').classList.add('hidden');
    hideAllViews();
    document.getElementById('login-view').classList.remove('hidden');
  }

  function verifyTeacherLogin() {
    const pwdInput = document.getElementById('teacher-gate-pwd').value;
    const msgEl = document.getElementById('teacher-gate-msg');
    const btn = document.getElementById('btn-verify-gate');

    if (!pwdInput.trim()) {
      showInlineError(msgEl, '請輸入教師密碼！');
      return;
    }

    if (!isCloudBackendEnabled()) {
      if (pwdInput.trim() === '1234') {
        isTeacherAuthenticated = true;
        verifiedTeacherPwd = pwdInput.trim();
        hideAllViews();
        document.getElementById('teacher-view').classList.remove('hidden');
        reloadLatestCodeInTeacher();
      } else {
        showInlineError(msgEl, '密碼錯誤，請重新輸入！');
      }
      return;
    }

    btn.disabled = true;
    btn.textContent = '驗證中...';
    let verifyDone = false;

    const verifyTimeout = setTimeout(function() {
      if (verifyDone) return;
      verifyDone = true;
      btn.disabled = false;
      btn.textContent = '驗證並進入後台 ➔';
      showInlineError(msgEl, '⚠️ 雲端教師驗證連線逾時，無法確認密碼，請稍後再試或檢查網路／部署狀態！');
    }, 15000);

    gasApiCall('verifyTeacherPassword', [pwdInput], function(res) {
      if (verifyDone) return;
      verifyDone = true;
      clearTimeout(verifyTimeout);
      btn.disabled = false;
      btn.textContent = '驗證並進入後台 ➔';
      if (res && res.success) {
        isTeacherAuthenticated = true;
        // 優先保存 GAS 核發的 60 分鐘限時 Session Token，避免後續請求重複傳送明碼密碼
        verifiedTeacherPwd = (res.token && String(res.token).trim()) ? String(res.token).trim() : pwdInput.trim();
        hideAllViews();
        document.getElementById('teacher-view').classList.remove('hidden');
        reloadLatestCodeInTeacher();
      } else {
        showInlineError(msgEl, (res && res.message) || '密碼錯誤，請重新輸入！');
      }
    }, function(err) {
      if (verifyDone) return;
      verifyDone = true;
      clearTimeout(verifyTimeout);
      btn.disabled = false;
      btn.textContent = '驗證並進入後台 ➔';
      showInlineError(msgEl, '驗證發生錯誤：' + err.message);
    }, 15000);
  }

  function reloadLatestCodeInTeacher() {
    const msgBox = document.getElementById('t-msg');
    if (!isCloudBackendEnabled()) {
      if (!allUnitsMap[gameConfig.unitTitle]) {
        allUnitsMap[gameConfig.unitTitle] = JSON.parse(JSON.stringify(gameConfig));
      }
      activeStudentUnitTitle = gameConfig.unitTitle;
      renderTeacherUnitDropdown(gameConfig.unitTitle);
      initTeacherForm(gameConfig);
      refreshServerAiKeyStatus();
      return;
    }
    refreshServerAiKeyStatus();
    gasApiCall('getAllUnitsData', [verifiedTeacherPwd, true], function(data) {
      if (data && data.authFailed) {
        showInlineError(msgBox, data.message || '教師登入逾時或驗證失效，請重新登入！');
        return;
      }
      if (data && data.units && Object.keys(data.units).length > 0) {
        allUnitsMap = data.units;
        activeStudentUnitTitle = data.activeUnitTitle || Object.keys(data.units)[0];
        const targetCfg = allUnitsMap[activeStudentUnitTitle] || Object.values(data.units)[0];
        gameConfig = JSON.parse(JSON.stringify(targetCfg));
        document.getElementById('header-unit').textContent = gameConfig.unitTitle || 'Python 邏輯解碼任務';
        renderStageInstructionsToGameUI(gameConfig);
        renderTeacherUnitDropdown(targetCfg.unitTitle);
        initTeacherForm(targetCfg);
        document.getElementById('t-unit-status').textContent =
          '📂 已從試算表工作表載入「' + targetCfg.unitTitle + '」的程式碼與四關題目設計（共 ' + Object.keys(allUnitsMap).length + ' 個已存單元）。';
        msgBox.classList.add('hidden');
      } else {
        renderTeacherUnitDropdown(gameConfig.unitTitle);
        initTeacherForm(gameConfig);
      }
    }, function() {
      renderTeacherUnitDropdown(gameConfig.unitTitle);
      initTeacherForm(gameConfig);
    }, 20000);
  }

  function renderTeacherUnitDropdown(selectedTitle) {
    const sel = document.getElementById('t-unit-select');
    if (!sel) return;
    const titles = Object.keys(allUnitsMap);
    let html = '';
    titles.forEach(function(t) {
      const isActive = (t === activeStudentUnitTitle);
      const label = isActive ? t + '（目前全班啟用中）' : t;
      html += '<option value="' + escapeHtml(t) + '">' + escapeHtml(label) + '</option>';
    });
    html += '<option value="__NEW_UNIT__">➕ 建立新單元...</option>';
    sel.innerHTML = html;

    if (selectedTitle && allUnitsMap[selectedTitle]) {
      sel.value = selectedTitle;
    } else if (selectedTitle === '__NEW_UNIT__') {
      sel.value = '__NEW_UNIT__';
    } else if (titles.length > 0) {
      sel.value = titles[0];
    }
  }

  function onTeacherUnitSelectChange() {
    const sel = document.getElementById('t-unit-select');
    const val = sel.value;
    const msgBox = document.getElementById('t-msg');
    msgBox.classList.add('hidden');

    if (val === '__NEW_UNIT__') {
      startNewUnitMode();
      return;
    }

    const chosenCfg = allUnitsMap[val];
    if (chosenCfg) {
      initTeacherForm(chosenCfg);
      document.getElementById('t-unit-status').textContent =
        '📂 已切換並載入單元「' + chosenCfg.unitTitle + '」的程式碼與所有關卡設計！';
      msgBox.className = 'feedback fb-ok';
      msgBox.textContent = '✅ 已成功載入「' + chosenCfg.unitTitle + '」的程式碼與四關題目！（若要讓全班學生練習此單元，請按右下角「🚀 儲存並發布至全班」）';
      msgBox.classList.remove('hidden');
    }
  }

  function startNewUnitMode() {
    const sel = document.getElementById('t-unit-select');
    if (sel) sel.value = '__NEW_UNIT__';

    const weekNum = Object.keys(allUnitsMap).length + 5;
    document.getElementById('t-unit').value = '';
    document.getElementById('t-unit').placeholder = '請輸入新單元名稱，例如：第 ' + weekNum + ' 週：for 迴圈累加計算';
    document.getElementById('t-code').value = '';
    document.getElementById('t-distractor').value = '';
    draftBlanks = [];
    draftTraceScenarios = [];
    draftRobotMaze = null;
    draftRobotMazes = JSON.parse(JSON.stringify(DEFAULT_CONFIG.robotMazes));
    currentTeacherMazeEditIdx = 0;
    currentTeacherTraceScenarioIdx = 0;
    teacherManualEdited = false;
    teacherDistractorEdited = false;
    loadedUnitCodeSnapshot = '';

    renderTeacherBlanks();
    renderTeacherTraceSummary();
    loadTeacherMazeEditorByIndex(0);

    document.getElementById('t-inst-s1').value = DEFAULT_STAGE_INSTRUCTIONS.s1;
    document.getElementById('t-inst-s2').value = DEFAULT_STAGE_INSTRUCTIONS.s2;
    document.getElementById('t-inst-s3').value = DEFAULT_STAGE_INSTRUCTIONS.s3;
    document.getElementById('t-inst-s4').value = DEFAULT_STAGE_INSTRUCTIONS.s4;

    document.getElementById('t-unit-status').textContent =
      '🆕 建立新單元模式：請輸入新單元名稱並貼上 Python 程式碼，儲存後將於 Google 試算表建立獨立工作表。';
    const msgBox = document.getElementById('t-msg');
    msgBox.classList.add('hidden');
    setTimeout(function() { document.getElementById('t-unit').focus(); }, 50);
  }

  function markTeacherManualEdit() {
    teacherManualEdited = true;
  }

  function markTeacherDistractorEdit() {
    teacherDistractorEdited = true;
  }

  function parseCommaTokens(rawText) {
    return Array.from(new Set(
      String(rawText || '')
        .split(/[,，\n]+/)
        .map(function(s) { return s.trim(); })
        .filter(Boolean)
    ));
  }

  function formatCoordListText(coords) {
    if (!Array.isArray(coords) || coords.length === 0) return '';
    return coords.map(function(pt) {
      return ((Number(pt && pt.r) || 0) + 1) + ',' + ((Number(pt && pt.c) || 0) + 1);
    }).join('; ');
  }

  function parseCoordListText(rawText, gridSize) {
    const limit = Number(gridSize) || 5;
    const seen = new Set();
    const list = [];
    String(rawText || '')
      .split(/[;；\n]+/)
      .forEach(function(part) {
        const m = part.trim().match(/^(\d+)\s*[,，]\s*(\d+)$/);
        if (!m) return;
        const r = Math.max(0, Math.min(limit - 1, Number(m[1]) - 1));
        const c = Math.max(0, Math.min(limit - 1, Number(m[2]) - 1));
        const key = r + ',' + c;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({ r: r, c: c });
        }
      });
    return list;
  }

  function checkTeacherMazeCoordOverlap() {
    const startREl = document.getElementById('t-maze-start-r');
    const startCEl = document.getElementById('t-maze-start-c');
    const goalREl = document.getElementById('t-maze-goal-r');
    const goalCEl = document.getElementById('t-maze-goal-c');
    const warnEl = document.getElementById('t-maze-coord-warn');
    if (!startREl || !startCEl || !goalREl || !goalCEl || !warnEl) return false;
    const isOverlap = Number(startREl.value) === Number(goalREl.value) && Number(startCEl.value) === Number(goalCEl.value);
    if (isOverlap) warnEl.classList.remove('hidden');
    else warnEl.classList.add('hidden');
    return isOverlap;
  }

  function onTeacherMazeCoordInput() {
    markTeacherManualEdit();
    checkTeacherMazeCoordOverlap();
  }

  function renderTeacherMazeChoicesEditor(mz) {
    const box = document.getElementById('t-maze-choices-editor');
    if (!box || !mz) return;
    const choices = Array.isArray(mz.choices) && mz.choices.length > 0
      ? mz.choices
      : [{ lineIndex: 3, placeholder: '___', correctOp: '>', options: ['>', '<', '==', '<='], prompt: '' }];
    mz.choices = choices;

    box.innerHTML = choices.map(function(ch, cIdx) {
      const delBtn = choices.length > 1
        ? '<button type="button" class="btn btn-danger btn-sm" style="padding:2px 8px; font-size:0.76rem;" onclick="removeTeacherMazeChoice(' + cIdx + ')">刪除</button>'
        : '';
      return '<div style="background:rgba(15,23,42,0.85); border:1px solid #334155; border-radius:9px; padding:8px 10px; margin-bottom:6px;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
          '<span style="font-size:0.82rem; font-weight:800; color:#fde68a;">選擇題 ' + getChoiceCircleNum(cIdx) + '</span>' +
          delBtn +
        '</div>' +
        '<div class="t-grid-maze-meta">' +
          '<div>' +
            '<span class="t-sub-label">對應行號</span>' +
            '<input type="number" min="1" value="' + ((Number(ch.lineIndex) || 0) + 1) + '" oninput="updateTeacherMazeChoiceField(' + cIdx + ', \'lineIndex\', this.value)">' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label">正確指令／運算子</span>' +
            '<input type="text" list="maze-op-suggestions" style="font-family:Consolas,monospace;" value="' + escapeHtml(ch.correctOp || '>') + '" placeholder="如 >、and、%、range(3)" oninput="updateTeacherMazeChoiceField(' + cIdx + ', \'correctOp\', this.value)">' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label">選項（逗號分隔）</span>' +
            '<input type="text" style="font-family:Consolas,monospace;" value="' + escapeHtml((ch.options || ['>', '<', '==', '<=']).join(', ')) + '" placeholder="如 >, <, ==, <= 或 and, or, not" oninput="updateTeacherMazeChoiceField(' + cIdx + ', \'options\', this.value)">' +
          '</div>' +
        '</div>' +
        '<input type="text" style="margin-top:6px; font-size:0.86rem;" value="' + escapeHtml(ch.prompt || '') + '" placeholder="選擇題題幹說明（選填）" oninput="updateTeacherMazeChoiceField(' + cIdx + ', \'prompt\', this.value)">' +
      '</div>';
    }).join('');
  }

  function updateTeacherMazeChoiceField(cIdx, field, rawVal) {
    const mz = draftRobotMazes[currentTeacherMazeEditIdx];
    if (!mz || !Array.isArray(mz.choices) || !mz.choices[cIdx]) return;
    const ch = mz.choices[cIdx];
    if (field === 'lineIndex') {
      ch.lineIndex = Math.max(0, Number(rawVal || 1) - 1);
    } else if (field === 'correctOp') {
      ch.correctOp = sanitizeMazeChoiceToken(rawVal, ch.correctOp || '>');
      if (Array.isArray(ch.options) && ch.options.length > 0 && !ch.options.includes(ch.correctOp)) {
        ch.options = buildMazeChoiceOptionsList(ch.options, ch.correctOp);
      }
    } else if (field === 'options') {
      const parsed = parseCommaTokens(rawVal);
      ch.options = buildMazeChoiceOptionsList(parsed, ch.correctOp);
    } else if (field === 'prompt') {
      ch.prompt = String(rawVal || '');
    }
    markTeacherManualEdit();
  }

  function addTeacherMazeChoice() {
    syncCurrentTeacherMazeDraft();
    const mz = draftRobotMazes[currentTeacherMazeEditIdx];
    if (!mz) return;
    if (!Array.isArray(mz.choices)) mz.choices = [];
    mz.choices.push({
      lineIndex: Math.min((mz.codeLines || []).length - 1, 3),
      placeholder: '___',
      correctOp: '>',
      options: ['>', '<', '==', '<='],
      prompt: ''
    });
    markTeacherManualEdit();
    renderTeacherMazeChoicesEditor(mz);
  }

  function removeTeacherMazeChoice(cIdx) {
    syncCurrentTeacherMazeDraft();
    const mz = draftRobotMazes[currentTeacherMazeEditIdx];
    if (!mz || !Array.isArray(mz.choices) || mz.choices.length <= 1) return;
    mz.choices.splice(cIdx, 1);
    markTeacherManualEdit();
    renderTeacherMazeChoicesEditor(mz);
  }

  function syncCurrentTeacherMazeDraft() {
    if (!Array.isArray(draftRobotMazes) || draftRobotMazes.length < 3) {
      draftRobotMazes = JSON.parse(JSON.stringify(DEFAULT_CONFIG.robotMazes));
    }
    const target = draftRobotMazes[currentTeacherMazeEditIdx];
    if (!target) return;

    const titleEl = document.getElementById('t-maze-title');
    const bugDesc = document.getElementById('t-bug-desc').value.trim();
    const startREl = document.getElementById('t-maze-start-r');
    const startCEl = document.getElementById('t-maze-start-c');
    const startDirEl = document.getElementById('t-maze-start-dir');
    const goalREl = document.getElementById('t-maze-goal-r');
    const goalCEl = document.getElementById('t-maze-goal-c');
    const gemsEl = document.getElementById('t-maze-gems');
    const trapsEl = document.getElementById('t-maze-traps');
    const bugCode = document.getElementById('t-bug-code').value;

    target.mode = 'relational_mcq';
    target.gridSize = 5;
    if (titleEl && titleEl.value.trim()) target.title = titleEl.value.trim();
    if (bugDesc) target.description = bugDesc;

    if (startREl && startCEl && startDirEl) {
      const sr = Math.max(1, Math.min(5, Number(startREl.value || 1))) - 1;
      const sc = Math.max(1, Math.min(5, Number(startCEl.value || 1))) - 1;
      target.start = { r: sr, c: sc, dir: startDirEl.value || 'U' };
    }
    if (goalREl && goalCEl) {
      const gr = Math.max(1, Math.min(5, Number(goalREl.value || 1))) - 1;
      const gc = Math.max(1, Math.min(5, Number(goalCEl.value || 1))) - 1;
      target.goal = { r: gr, c: gc };
    }
    if (gemsEl) {
      target.gems = parseCoordListText(gemsEl.value, target.gridSize);
    }
    if (trapsEl) {
      target.traps = parseCoordListText(trapsEl.value, target.gridSize);
    }
    ensureDistinctStartAndGoal(target);

    if (bugCode.trim()) {
      target.codeLines = bugCode.split('\n').filter(function(l) { return l.trim().length > 0; });
    }
    if (Array.isArray(target.choices)) {
      target.choices = target.choices.map(function(ch) {
        const correctOp = sanitizeMazeChoiceToken(ch.correctOp, '>');
        return {
          lineIndex: Math.max(0, Math.min((target.codeLines || []).length - 1, Number(ch.lineIndex) || 0)),
          placeholder: '___',
          correctOp: correctOp,
          options: buildMazeChoiceOptionsList(ch.options, correctOp),
          prompt: String(ch.prompt || '').trim()
        };
      });
    }
    draftRobotMaze = draftRobotMazes[0];
  }

  function refreshTeacherMazeSelectorLabels() {
    const mazeSel = document.getElementById('t-maze-index');
    if (!mazeSel || !Array.isArray(draftRobotMazes)) return;
    for (let i = 0; i < mazeSel.options.length && i < draftRobotMazes.length; i++) {
      const mz = draftRobotMazes[i];
      const title = (mz && mz.title) ? String(mz.title).trim() : ('第 ' + (i + 1) + ' 題尋寶');
      mazeSel.options[i].textContent = title;
    }
  }

  function loadTeacherMazeEditorByIndex(idx) {
    if (!Array.isArray(draftRobotMazes) || draftRobotMazes.length < 3) {
      draftRobotMazes = JSON.parse(JSON.stringify(DEFAULT_CONFIG.robotMazes));
    }
    currentTeacherMazeEditIdx = Math.max(0, Math.min(2, Number(idx) || 0));
    refreshTeacherMazeSelectorLabels();
    const mazeSel = document.getElementById('t-maze-index');
    if (mazeSel) mazeSel.value = String(currentTeacherMazeEditIdx);
    const mz = normalizeRobotMazeConfig(draftRobotMazes[currentTeacherMazeEditIdx], currentTeacherMazeEditIdx);
    draftRobotMazes[currentTeacherMazeEditIdx] = mz;
    if (mz) {
      const titleEl = document.getElementById('t-maze-title');
      const startREl = document.getElementById('t-maze-start-r');
      const startCEl = document.getElementById('t-maze-start-c');
      const startDirEl = document.getElementById('t-maze-start-dir');
      const goalREl = document.getElementById('t-maze-goal-r');
      const goalCEl = document.getElementById('t-maze-goal-c');
      const gemsEl = document.getElementById('t-maze-gems');
      const trapsEl = document.getElementById('t-maze-traps');

      if (titleEl) titleEl.value = mz.title || ('第 ' + (currentTeacherMazeEditIdx + 1) + ' 題尋寶');
      document.getElementById('t-bug-desc').value = mz.description || '';
      if (startREl) startREl.value = ((mz.start && mz.start.r) || 0) + 1;
      if (startCEl) startCEl.value = ((mz.start && mz.start.c) || 0) + 1;
      if (startDirEl) startDirEl.value = (mz.start && mz.start.dir) || 'U';
      if (goalREl) goalREl.value = ((mz.goal && mz.goal.r) || 0) + 1;
      if (goalCEl) goalCEl.value = ((mz.goal && mz.goal.c) || 0) + 1;
      if (gemsEl) gemsEl.value = formatCoordListText(mz.gems);
      if (trapsEl) trapsEl.value = formatCoordListText(mz.traps);
      document.getElementById('t-bug-code').value = (mz.codeLines || []).join('\n');
      renderTeacherMazeChoicesEditor(mz);
      checkTeacherMazeCoordOverlap();
    }
  }

  function onTeacherMazeSelectChange() {
    syncCurrentTeacherMazeDraft();
    const sel = document.getElementById('t-maze-index');
    loadTeacherMazeEditorByIndex(sel ? Number(sel.value) : 0);
  }

  function collectTeacherDraftConfig() {
    const unitTitle = document.getElementById('t-unit').value.trim() || '未命名單元';
    const code = document.getElementById('t-code').value;
    const savedDistractor = document.getElementById('t-distractor').value.trim();

    // 僅在尚未手動調整題目且程式碼有變動（或追蹤題完全為空）時自動生成，避免覆蓋老師手動編輯的題目與答案
    if (!teacherManualEdited && (code.trim() !== loadedUnitCodeSnapshot || draftTraceScenarios.length === 0)) {
      autoParseTeacherCode();
      if (teacherDistractorEdited) {
        document.getElementById('t-distractor').value = savedDistractor;
      }
    }

    const distractor = document.getElementById('t-distractor').value.trim();
    syncCurrentTeacherMazeDraft();

    // 整理第一關填空資料（確保每題的正確答案必存在於下拉選項中）
    const cleanedBlanks = (draftBlanks || [])
      .filter(function(b) { return b && String(b.target || '').trim(); })
      .map(function(b) {
        const target = String(b.target).trim();
        const opts = Array.isArray(b.options)
          ? b.options.map(function(o) { return String(o).trim(); }).filter(Boolean)
          : [];
        if (!opts.includes(target)) opts.unshift(target);
        return {
          lineIndex: Math.max(0, Number(b.lineIndex) || 0),
          target: target,
          options: Array.from(new Set(opts))
        };
      });

    // 整理第三關邏輯詠唱戰資料（確保每回合的正確答案必存在於選項中）
    const cleanedScenarios = (draftTraceScenarios || []).map(function(sc, sIdx) {
      const steps = (sc.steps || []).map(function(st) {
        const ans = String(st.answer == null ? '' : st.answer).trim();
        let opts = Array.isArray(st.options)
          ? st.options.map(function(o) { return String(o).trim(); }).filter(Boolean)
          : [];
        if (ans && !opts.includes(ans)) opts.unshift(ans);
        if (opts.length === 0) opts = [ans || 'True', 'False'];
        return {
          lineIndex: Math.max(0, Number(st.lineIndex) || 0),
          prompt: String(st.prompt || '').trim() || '請推算此行執行結果：',
          targetVar: String(st.targetVar || '').trim() || '變數追蹤',
          answer: ans || opts[0],
          options: Array.from(new Set(opts)),
          hint: String(st.hint || '').trim() || '請代入目前變數值重新推算一次。'
        };
      });
      return {
        title: String(sc.title || (sIdx === 0 ? '測資 A：情境一' : '測資 B（平行變化題）：情境二')).trim(),
        inputDesc: String(sc.inputDesc || '使用程式內建初始值').trim(),
        customizedByTeacher: Boolean(sc.customizedByTeacher || teacherManualEdited),
        steps: steps
      };
    });

    const instS1 = document.getElementById('t-inst-s1').value.trim();
    const instS2 = document.getElementById('t-inst-s2').value.trim();
    const instS3 = document.getElementById('t-inst-s3').value.trim();
    const instS4 = document.getElementById('t-inst-s4').value.trim();

    return {
      unitTitle: unitTitle,
      code: code,
      stage1Distractor: distractor,
      stageInstructions: {
        s1: instS1 || DEFAULT_STAGE_INSTRUCTIONS.s1,
        s2: instS2 || DEFAULT_STAGE_INSTRUCTIONS.s2,
        s3: instS3 || DEFAULT_STAGE_INSTRUCTIONS.s3,
        s4: instS4 || DEFAULT_STAGE_INSTRUCTIONS.s4
      },
      blanks: cleanedBlanks,
      traceScenarios: cleanedScenarios.length > 0 ? cleanedScenarios : DEFAULT_CONFIG.traceScenarios,
      robotMaze: draftRobotMazes[0] || DEFAULT_CONFIG.robotMaze,
      robotMazes: draftRobotMazes.length >= 3 ? draftRobotMazes : DEFAULT_CONFIG.robotMazes
    };
  }

  function initTeacherForm(cfg) {
    document.getElementById('t-unit').value = cfg.unitTitle || '';
    document.getElementById('t-code').value = cfg.code || '';
    document.getElementById('t-distractor').value = cfg.stage1Distractor || '';
    loadedUnitCodeSnapshot = String(cfg.code || '').trim();
    teacherManualEdited = false;
    teacherDistractorEdited = false;
    currentTeacherTraceScenarioIdx = 0;
    draftBlanks = cfg.blanks ? JSON.parse(JSON.stringify(cfg.blanks)) : [];
    draftTraceScenarios = cfg.traceScenarios ? JSON.parse(JSON.stringify(cfg.traceScenarios)) : [];
    draftRobotMazes = getResolvedRobotMazes(cfg);
    draftRobotMaze = draftRobotMazes[0];

    const resolvedInst = getResolvedStageInstructions(cfg);
    document.getElementById('t-inst-s1').value = resolvedInst.s1;
    document.getElementById('t-inst-s2').value = resolvedInst.s2;
    document.getElementById('t-inst-s3').value = resolvedInst.s3;
    document.getElementById('t-inst-s4').value = resolvedInst.s4;

    renderTeacherBlanks();
    renderTeacherTraceSummary();
    loadTeacherMazeEditorByIndex(0);
  }

  function enterTeacherPreviewMode() {
    const code = document.getElementById('t-code').value;
    const msgBox = document.getElementById('t-msg');
    if (!code.trim()) {
      showInlineError(msgBox, '⚠️ 請先貼上 Python 程式碼再進入預覽試玩！');
      return;
    }

    const previewCfg = collectTeacherDraftConfig();
    gameConfig = previewCfg;
    isTeacherPreviewMode = true;
    attemptNumber = 1;
    document.getElementById('student-game-topbar').classList.add('hidden');
    const backPortalBtn = document.getElementById('btn-result-back-portal');
    if (backPortalBtn) backPortalBtn.classList.add('hidden');
    document.getElementById('teacher-preview-banner').classList.remove('hidden');
    launchGameSession();
  }

  function returnToTeacherEditorFromPreview() {
    if (timerInterval) clearInterval(timerInterval);
    clearStage3Cooldown();
    stopMazeAnimation();
    isTeacherPreviewMode = false;
    document.getElementById('teacher-preview-banner').classList.add('hidden');
    hideAllViews();
    document.getElementById('teacher-view').classList.remove('hidden');
  }

  function autoParseTeacherCode() {
    const code = document.getElementById('t-code').value;
    const msgBox = document.getElementById('t-msg');
    if (!code.trim()) {
      showInlineError(msgBox, '⚠️ 請先在左側貼上 Python 程式碼再進行自動生成！');
      return;
    }
    loadedUnitCodeSnapshot = code.trim();

    const lines = code.split('\n');
    const operatorDict = [
      { token: '==', distractors: ['==', '=', '!=', '>='] },
      { token: '!=', distractors: ['!=', '==', '<=', '='] },
      { token: '<=', distractors: ['<=', '<', '>=', '=='] },
      { token: '>=', distractors: ['>=', '>', '<=', '=='] },
      { token: '//', distractors: ['//', '/', '%', '**'] },
      { token: '**', distractors: ['**', '*', '//', '^'] },
      { token: '%',  distractors: ['%', '//', '/', '*'] },
      { token: 'elif', distractors: ['elif', 'else if', 'if', 'else'] },
      { token: 'range', distractors: ['range', 'list', 'len', 'int'] },
      { token: 'and', distractors: ['and', 'or', 'not', '&'] },
      { token: 'or',  distractors: ['or', 'and', 'not', '|'] },
      { token: '<',  distractors: ['<', '<=', '>', '=='] },
      { token: '>',  distractors: ['>', '>=', '<', '=='] }
    ];

    draftBlanks = [];
    lines.forEach(function(line, idx) {
      const trimmed = stripPythonInlineComment(line).trim();
      if (!trimmed || trimmed.startsWith('#') || draftBlanks.length >= 4) return;
      for (let k = 0; k < operatorDict.length; k++) {
        const item = operatorDict[k];
        if (findPythonTokenSpan(trimmed, item.token, 0)) {
          draftBlanks.push({ lineIndex: idx, target: item.token, options: item.distractors.slice() });
          break;
        }
      }
    });

    let autoDist = 'elif count == 0:';
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].trim();
      if (t.startsWith('if ') && t.includes('<')) {
        autoDist = t.replace('<', '>=');
        break;
      } else if (t.startsWith('if ') && t.includes('>')) {
        autoDist = t.replace('>', '<=');
        break;
      } else if (t.startsWith('for ')) {
        autoDist = 'while True:';
        break;
      }
    }
    document.getElementById('t-distractor').value = autoDist;
    teacherDistractorEdited = false;
    renderTeacherBlanks();

    autoGenerateStage3And4(true);

    msgBox.className = 'feedback fb-ok';
    msgBox.textContent = '⚡ 已根據最新程式碼自動生成第一～四關完整任務！你也可以在下方第 7 區自訂各關卡文字說明，或直接按「👁️ 預覽試玩」測試。';
    msgBox.classList.remove('hidden');
  }

  function autoGenerateStage3And4(silent) {
    const code = document.getElementById('t-code').value;
    const msgBox = document.getElementById('t-msg');
    if (!code.trim()) {
      showInlineError(msgBox, '⚠️ 請先在左側貼上 Python 程式碼！');
      return;
    }

    const lines = code.split('\n');
    const generated = buildDynamicTraceAndMaze(lines);
    draftTraceScenarios = generated.traceScenarios;
    draftRobotMazes = generated.robotMazes;
    draftRobotMaze = draftRobotMazes[0];
    currentTeacherTraceScenarioIdx = 0;

    renderTeacherTraceSummary();
    loadTeacherMazeEditorByIndex(0);

    if (!silent) {
      msgBox.className = 'feedback fb-ok';
      msgBox.textContent = '⚡ 已重新生成第三關（5 回合邏輯詠唱戰）與第四關（3 題機器人迷宮脫逃）！你可直接在下方微調任一題目與答案。';
      msgBox.classList.remove('hidden');
    }
  }

  function renderTeacherBlanks() {
    const box = document.getElementById('t-blanks-preview');
    if (!box) return;
    if (!draftBlanks || draftBlanks.length === 0) {
      box.innerHTML = '<div style="color:#94a3b8; padding:6px 4px;">尚未設定填空題，可點擊上方「➕ 新增填空題」手動建立，或按「⚡ 一鍵自動生成四關完整任務」。</div>';
      return;
    }
    box.innerHTML = draftBlanks.map(function(b, idx) {
      const optStr = Array.isArray(b.options) ? b.options.join(', ') : '';
      return '<div class="t-editor-item" style="padding:10px 12px; margin-bottom:8px;">' +
        '<div class="t-grid-blank">' +
          '<div>' +
            '<span class="t-sub-label">行號</span>' +
            '<input type="number" min="1" value="' + ((Number(b.lineIndex) || 0) + 1) + '" oninput="updateTeacherBlankField(' + idx + ', \'lineIndex\', this.value)">' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label">正確答案</span>' +
            '<input type="text" style="font-family:Consolas,monospace;" value="' + escapeHtml(b.target || '') + '" placeholder="如 < 或 elif" oninput="updateTeacherBlankField(' + idx + ', \'target\', this.value)">' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label">下拉選項（逗號 `,` 分隔）</span>' +
            '<input type="text" style="font-family:Consolas,monospace;" value="' + escapeHtml(optStr) + '" placeholder="如 <, <=, >, ==" oninput="updateTeacherBlankField(' + idx + ', \'options\', this.value)">' +
          '</div>' +
          '<button type="button" class="ctrl-btn ctrl-btn-danger" style="height:36px;" title="刪除此填空題" onclick="removeTeacherBlank(' + idx + ')">🗑</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function addTeacherBlank() {
    teacherManualEdited = true;
    const nextLine = draftBlanks.length > 0 ? (Number(draftBlanks[draftBlanks.length - 1].lineIndex) || 0) + 1 : 0;
    draftBlanks.push({
      lineIndex: nextLine,
      target: '',
      options: ['', '', '', '']
    });
    renderTeacherBlanks();
  }

  function removeTeacherBlank(idx) {
    teacherManualEdited = true;
    draftBlanks.splice(idx, 1);
    renderTeacherBlanks();
  }

  function updateTeacherBlankField(idx, field, val) {
    if (!draftBlanks[idx]) return;
    teacherManualEdited = true;
    if (field === 'lineIndex') {
      draftBlanks[idx].lineIndex = Math.max(0, (parseInt(val, 10) || 1) - 1);
    } else if (field === 'target') {
      draftBlanks[idx].target = String(val || '').trim();
    } else if (field === 'options') {
      draftBlanks[idx].options = parseCommaTokens(val);
    }
  }

  function selectTeacherTraceScenario(idx) {
    currentTeacherTraceScenarioIdx = Math.max(0, Number(idx) || 0);
    renderTeacherTraceSummary();
  }

  function createEmptyTeacherTraceScenario() {
    teacherManualEdited = true;
    const idx = draftTraceScenarios.length;
    draftTraceScenarios.push({
      title: idx === 0 ? '測資 A：情境一' : '測資 B（平行變化題）：情境二',
      inputDesc: '使用程式內建初始值',
      customizedByTeacher: true,
      steps: [
        {
          lineIndex: 0,
          prompt: '請輸入本回合題目敘述...',
          targetVar: '追蹤項目',
          answer: 'True',
          options: ['True', 'False'],
          hint: '請輸入答錯時給學生的小提示'
        }
      ]
    });
    currentTeacherTraceScenarioIdx = idx;
    renderTeacherTraceSummary();
  }

  function addTeacherTraceStep() {
    teacherManualEdited = true;
    if (!Array.isArray(draftTraceScenarios) || draftTraceScenarios.length === 0) {
      createEmptyTeacherTraceScenario();
      return;
    }
    const sc = draftTraceScenarios[currentTeacherTraceScenarioIdx] || draftTraceScenarios[0];
    sc.customizedByTeacher = true;
    if (!Array.isArray(sc.steps)) sc.steps = [];
    const lastLine = sc.steps.length > 0 ? (Number(sc.steps[sc.steps.length - 1].lineIndex) || 0) : 0;
    sc.steps.push({
      lineIndex: lastLine,
      prompt: '請推算此行執行後的結果為何？',
      targetVar: '變數追蹤',
      answer: '',
      options: ['選項 1', '選項 2', '選項 3', '選項 4'],
      hint: '請代入目前變數值重新推算一次。'
    });
    renderTeacherTraceSummary();
  }

  function removeTeacherTraceStep(sIdx, stepIdx) {
    const sc = draftTraceScenarios[sIdx];
    if (!sc || !Array.isArray(sc.steps)) return;
    if (sc.steps.length <= 1) {
      showInlineError(document.getElementById('t-msg'), '⚠️ 每組測資至少須保留 1 個回合！');
      return;
    }
    teacherManualEdited = true;
    sc.customizedByTeacher = true;
    sc.steps.splice(stepIdx, 1);
    renderTeacherTraceSummary();
  }

  function updateTeacherTraceScenarioField(sIdx, field, val) {
    if (!draftTraceScenarios[sIdx]) return;
    teacherManualEdited = true;
    draftTraceScenarios[sIdx].customizedByTeacher = true;
    draftTraceScenarios[sIdx][field] = String(val || '');
  }

  function updateTeacherTraceStepField(sIdx, stepIdx, field, val) {
    const sc = draftTraceScenarios[sIdx];
    if (!sc || !sc.steps || !sc.steps[stepIdx]) return;
    teacherManualEdited = true;
    sc.customizedByTeacher = true;
    const st = sc.steps[stepIdx];
    if (field === 'lineIndex') {
      st.lineIndex = Math.max(0, (parseInt(val, 10) || 1) - 1);
    } else if (field === 'options') {
      st.options = String(val || '')
        .split('\n')
        .map(function(s) { return s.trim(); })
        .filter(Boolean);
    } else {
      st[field] = String(val || '');
    }
  }

  function renderTeacherTraceSummary() {
    const box = document.getElementById('t-trace-editor');
    if (!box) return;
    if (!draftTraceScenarios || draftTraceScenarios.length === 0) {
      box.innerHTML =
        '<div class="trace-box" style="padding:14px; font-size:0.94rem; color:#94a3b8; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
          '<span>尚未建立第三關測資，你可以貼上程式碼按「⚡ 一鍵自動生成」，或直接手動建立！</span>' +
          '<button type="button" class="btn btn-outline btn-sm" onclick="createEmptyTeacherTraceScenario()">➕ 手動建立測資 A</button>' +
        '</div>';
      return;
    }

    if (currentTeacherTraceScenarioIdx >= draftTraceScenarios.length) {
      currentTeacherTraceScenarioIdx = 0;
    }

    const tabsHtml = draftTraceScenarios.map(function(sc, idx) {
      const label = idx === 0 ? '📘 測資 A（首次挑戰）' : (idx === 1 ? '📗 測資 B（再試一次平行題）' : '📙 測資 ' + (idx + 1));
      const count = (sc.steps || []).length;
      return '<button type="button" class="t-tab-btn ' + (idx === currentTeacherTraceScenarioIdx ? 'active' : '') + '" onclick="selectTeacherTraceScenario(' + idx + ')">' +
        escapeHtml(label) + '（' + count + ' 回合）' +
      '</button>';
    }).join('') +
    (draftTraceScenarios.length < 2
      ? '<button type="button" class="t-tab-btn" onclick="createEmptyTeacherTraceScenario()">➕ 新增測資 B</button>'
      : '');

    const sIdx = currentTeacherTraceScenarioIdx;
    const activeSc = draftTraceScenarios[sIdx];
    const steps = activeSc.steps || [];

    const stepsHtml = steps.map(function(st, stepIdx) {
      const optsText = Array.isArray(st.options) ? st.options.join('\n') : '';
      return '<div class="t-editor-item">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
          '<span style="font-weight:800; color:#7dd3fc; font-size:0.95rem;">⚔️ 第 ' + (stepIdx + 1) + ' 回合</span>' +
          '<button type="button" class="ctrl-btn ctrl-btn-danger" style="padding:3px 9px; font-size:0.82rem;" onclick="removeTeacherTraceStep(' + sIdx + ', ' + stepIdx + ')">🗑 刪除此回合</button>' +
        '</div>' +
        '<div class="t-grid-trace-row">' +
          '<div>' +
            '<span class="t-sub-label">程式碼行號</span>' +
            '<input type="number" min="1" value="' + ((Number(st.lineIndex) || 0) + 1) + '" oninput="updateTeacherTraceStepField(' + sIdx + ', ' + stepIdx + ', \'lineIndex\', this.value)">' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label">追蹤項目（顯示於下方追蹤表）</span>' +
            '<input type="text" value="' + escapeHtml(st.targetVar || '') + '" placeholder="例如：total (day=1)" oninput="updateTeacherTraceStepField(' + sIdx + ', ' + stepIdx + ', \'targetVar\', this.value)">' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label" style="color:#86efac;">✅ 正確答案</span>' +
            '<input type="text" style="border-color:rgba(34,197,94,0.6);" value="' + escapeHtml(st.answer || '') + '" placeholder="輸入完全相符的正確答案" oninput="updateTeacherTraceStepField(' + sIdx + ', ' + stepIdx + ', \'answer\', this.value)">' +
          '</div>' +
        '</div>' +
        '<div style="margin-bottom:8px;">' +
          '<span class="t-sub-label">題目敘述</span>' +
          '<input type="text" value="' + escapeHtml(st.prompt || '') + '" placeholder="輸入本回合的題目說明..." oninput="updateTeacherTraceStepField(' + sIdx + ', ' + stepIdx + ', \'prompt\', this.value)">' +
        '</div>' +
        '<div class="grid-2" style="gap:10px;">' +
          '<div>' +
            '<span class="t-sub-label">詠唱技能卡選項（每行輸入 1 個選項）</span>' +
            '<textarea rows="3" style="min-height:76px; font-family:Consolas,\'Microsoft JhengHei\',monospace;" placeholder="每行輸入一個選項..." oninput="updateTeacherTraceStepField(' + sIdx + ', ' + stepIdx + ', \'options\', this.value)">' + escapeHtml(optsText) + '</textarea>' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label">答錯時的小提示</span>' +
            '<textarea rows="3" style="min-height:76px;" placeholder="輸入答錯時給學生的引導提示..." oninput="updateTeacherTraceStepField(' + sIdx + ', ' + stepIdx + ', \'hint\', this.value)">' + escapeHtml(st.hint || '') + '</textarea>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    box.innerHTML =
      '<div class="t-scenario-tabs">' + tabsHtml + '</div>' +
      '<div class="trace-box" style="padding:14px 16px; margin-bottom:0;">' +
        '<div class="grid-2" style="gap:12px; margin-bottom:12px;">' +
          '<div>' +
            '<span class="t-sub-label">測資組名稱</span>' +
            '<input type="text" value="' + escapeHtml(activeSc.title || '') + '" oninput="updateTeacherTraceScenarioField(' + sIdx + ', \'title\', this.value)">' +
          '</div>' +
          '<div>' +
            '<span class="t-sub-label">本戰魔力變數（顯示於上方金色橫幅，多個變數請用頓號 `、` 分隔）</span>' +
            '<input type="text" value="' + escapeHtml(activeSc.inputDesc || '') + '" placeholder="例如：height = 1.6、weight = 64" oninput="updateTeacherTraceScenarioField(' + sIdx + ', \'inputDesc\', this.value)">' +
          '</div>' +
        '</div>' +
        '<div style="max-height:520px; overflow-y:auto; padding-right:4px;">' + stepsHtml + '</div>' +
      '</div>';
  }

  function saveTeacherUnitDraft() {
    persistTeacherUnit(false);
  }

  function publishConfig() {
    persistTeacherUnit(true);
  }

  function persistTeacherUnit(setAsActive) {
    const unitTitle = document.getElementById('t-unit').value.trim();
    const code = document.getElementById('t-code').value;
    const msgBox = document.getElementById('t-msg');
    const btnPublish = document.getElementById('btn-publish-cfg');
    const btnDraft = document.getElementById('btn-save-draft');

    if (!unitTitle || !code.trim()) {
      showInlineError(msgBox, '請填寫單元名稱與 Python 程式碼！');
      return;
    }

    const newConfig = collectTeacherDraftConfig();

    btnPublish.disabled = true;
    btnDraft.disabled = true;
    if (setAsActive) {
      btnPublish.textContent = '發布同步中...';
    } else {
      btnDraft.textContent = '儲存工作表中...';
    }

    if (!isCloudBackendEnabled()) {
      btnPublish.disabled = false;
      btnDraft.disabled = false;
      btnPublish.textContent = '🚀 儲存並發布至全班';
      btnDraft.textContent = '💾 僅儲存此單元';

      allUnitsMap[newConfig.unitTitle] = JSON.parse(JSON.stringify(newConfig));
      if (setAsActive) {
        activeStudentUnitTitle = newConfig.unitTitle;
        gameConfig = JSON.parse(JSON.stringify(newConfig));
        document.getElementById('header-unit').textContent = newConfig.unitTitle;
        renderStageInstructionsToGameUI(newConfig);
      }
      renderTeacherUnitDropdown(newConfig.unitTitle);
      document.getElementById('t-unit-status').textContent =
        '📂 目前單元：「' + newConfig.unitTitle + '」（共 ' + Object.keys(allUnitsMap).length + ' 個已存單元）';
      msgBox.className = 'feedback fb-ok';
      msgBox.textContent = setAsActive
        ? '💻 本機預覽已儲存「' + newConfig.unitTitle + '」並設為全班題庫！'
        : '💻 本機預覽已儲存「' + newConfig.unitTitle + '」單元！';
      msgBox.classList.remove('hidden');
      return;
    }

    gasApiCall('saveTeacherConfig', [verifiedTeacherPwd, newConfig, setAsActive], function(res) {
      btnPublish.disabled = false;
      btnDraft.disabled = false;
      btnPublish.textContent = '🚀 儲存並發布至全班';
      btnDraft.textContent = '💾 僅儲存此單元';

      msgBox.className = res.success ? 'feedback fb-ok' : 'feedback fb-err';
      msgBox.textContent = res.message;
      msgBox.classList.remove('hidden');

      if (res.success) {
        if (res.units) allUnitsMap = res.units;
        else allUnitsMap[newConfig.unitTitle] = JSON.parse(JSON.stringify(newConfig));

        if (res.activeUnitTitle) activeStudentUnitTitle = res.activeUnitTitle;
        else if (setAsActive) activeStudentUnitTitle = newConfig.unitTitle;

        if (setAsActive) {
          gameConfig = JSON.parse(JSON.stringify(newConfig));
          document.getElementById('header-unit').textContent = newConfig.unitTitle;
          renderStageInstructionsToGameUI(newConfig);
        }
        renderTeacherUnitDropdown(newConfig.unitTitle);
        document.getElementById('t-unit-status').textContent =
          '📂 已建立「題庫_' + newConfig.unitTitle + '」與「成績_' + newConfig.unitTitle + '」獨立工作表（共 ' + Object.keys(allUnitsMap).length + ' 個已存單元）。';
      }
    }, function(err) {
      btnPublish.disabled = false;
      btnDraft.disabled = false;
      btnPublish.textContent = '🚀 儲存並發布至全班';
      btnDraft.textContent = '💾 僅儲存此單元';
      showInlineError(msgBox, '儲存失敗：' + err.message);
    }, 25000);
  }

  /* ================= 教師後台：各班學生成績確認總覽 ================= */

  function openTeacherScoresPanel() {
    hideAllViews();
    document.getElementById('teacher-scores-view').classList.remove('hidden');
    loadTeacherScoresData(false);
  }

  function backToTeacherEditorFromScores() {
    hideAllViews();
    document.getElementById('teacher-view').classList.remove('hidden');
  }

  function isGrade3ClassSeat(classSeat) {
    const digits = String(classSeat || '').replace(/\D/g, '');
    return digits.length >= 3 && digits.charAt(0) === '3';
  }

  function extractClassCode(classSeat) {
    const clean = String(classSeat || '').trim();
    if (!clean) return '未分班';
    const digits = clean.replace(/\D/g, '');
    if (digits.length >= 4) return digits.slice(0, 3);
    if (clean.length >= 3) return clean.slice(0, 3);
    return clean;
  }

  function buildFallbackScoresFromLocal() {
    const unitTitles = Object.keys(allUnitsMap);
    const records = [];
    Object.keys(localSessionRecords).forEach(function(key) {
      const parts = key.split('__');
      const seat = parts[0] || '';
      if (!isGrade3ClassSeat(seat)) return;
      const rec = localSessionRecords[key];
      records.push({
        lastUpdated: '本機預覽紀錄',
        unitTitle: parts[1] || activeStudentUnitTitle,
        classSeat: seat,
        studentName: rec.recordedName || '',
        bestScore: Number(rec.bestScore || 0),
        stage1Score: Number(rec.stage1Score || 0),
        stage2Score: Number(rec.stage2Score || 0),
        stage3Score: Number(rec.stage3Score || 0),
        stage4Score: Number(rec.stage4Score || 0),
        elapsedSeconds: Number(rec.elapsedSeconds || 0),
        weaknessDiagnosis: rec.weaknessDiagnosis || '',
        attemptCount: Number(rec.attemptCount || 1),
        retryHistory: '尚無重試紀錄'
      });
    });
    const rosterStudents = Object.keys(LOCAL_DEMO_ROSTER)
      .filter(isGrade3ClassSeat)
      .map(function(seat) {
        return { classSeat: seat, studentName: LOCAL_DEMO_ROSTER[seat].studentName };
      });
    return {
      unitTitles: unitTitles.length > 0 ? unitTitles : [gameConfig.unitTitle],
      records: records,
      rosterStudents: rosterStudents
    };
  }

  function loadTeacherScoresData(isRefresh) {
    const msgBox = document.getElementById('t-scores-msg');
    const refreshBtn = document.getElementById('btn-refresh-scores');
    const sheetBtn = document.getElementById('btn-open-gsheet');

    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = '🔄 讀取中...';
    }

    if (!isCloudBackendEnabled()) {
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = '🔄 重新整理成績';
      }
      const localData = buildFallbackScoresFromLocal();
      teacherScoresUnitTitles = localData.unitTitles;
      teacherScoresAllRecords = localData.records;
      teacherScoresRoster = localData.rosterStudents || [];
      populateScoreUnitFilter(activeStudentUnitTitle || teacherScoresUnitTitles[0]);
      onScoreUnitFilterChange();
      if (msgBox) {
        msgBox.className = 'feedback fb-ok';
        msgBox.textContent = '💻 本機預覽模式：目前顯示本機測試成績（連線雲端 API 後將直接讀取 Google 試算表各班成績與名單）。';
        msgBox.classList.remove('hidden');
      }
      return;
    }

    let loadDone = false;
    const loadTimeout = setTimeout(function() {
      if (loadDone) return;
      loadDone = true;
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = '🔄 重新整理成績';
      }
      const localData = buildFallbackScoresFromLocal();
      teacherScoresUnitTitles = localData.unitTitles;
      teacherScoresAllRecords = localData.records;
      teacherScoresRoster = [];
      populateScoreUnitFilter(activeStudentUnitTitle || teacherScoresUnitTitles[0]);
      onScoreUnitFilterChange();
      showInlineError(msgBox, '⚠️ 讀取雲端成績逾時，已先載入目前單元選單；請稍後點擊「🔄 重新整理成績」重試。');
    }, 20000);

    gasApiCall('getTeacherScoresReport', [verifiedTeacherPwd], function(res) {
      if (loadDone) return;
      loadDone = true;
      clearTimeout(loadTimeout);
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = '🔄 重新整理成績';
      }

      if (!res || !res.success) {
        const localData = buildFallbackScoresFromLocal();
        teacherScoresUnitTitles = localData.unitTitles;
        teacherScoresAllRecords = localData.records;
        teacherScoresRoster = [];
        populateScoreUnitFilter(activeStudentUnitTitle || teacherScoresUnitTitles[0]);
        onScoreUnitFilterChange();
        showInlineError(msgBox, (res && res.message) || '⚠️ 讀取學生成績失敗，請確認 GAS 後端已更新部署版本！');
        return;
      }

      const mergedUnitSet = new Set(Object.keys(allUnitsMap));
      (res.unitTitles || []).forEach(function(u) { if (u) mergedUnitSet.add(u); });
      teacherScoresUnitTitles = Array.from(mergedUnitSet);
      // 教師成績頁面僅保留 3 開頭（3 年級）班級
      teacherScoresAllRecords = (Array.isArray(res.records) ? res.records : []).filter(function(r) {
        return isGrade3ClassSeat(r.classSeat);
      });
      teacherScoresRoster = (Array.isArray(res.rosterStudents) ? res.rosterStudents : []).filter(function(st) {
        return isGrade3ClassSeat(st.classSeat);
      });

      if (sheetBtn) {
        if (res.spreadsheetUrl) {
          sheetBtn.href = res.spreadsheetUrl;
          sheetBtn.classList.remove('hidden');
        } else {
          sheetBtn.classList.add('hidden');
        }
      }

      const preferredUnit = res.activeUnitTitle || activeStudentUnitTitle || teacherScoresUnitTitles[0] || 'ALL';
      populateScoreUnitFilter(preferredUnit);
      onScoreUnitFilterChange();

      if (msgBox) {
        if (isRefresh) {
          msgBox.className = 'feedback fb-ok';
          msgBox.textContent = '✅ 已同步最新各班學生成績（共 ' + teacherScoresAllRecords.length + ' 筆成績紀錄、名單 ' + teacherScoresRoster.length + ' 人）！';
          msgBox.classList.remove('hidden');
        } else {
          msgBox.classList.add('hidden');
        }
      }
    }, function(err) {
      if (loadDone) return;
      loadDone = true;
      clearTimeout(loadTimeout);
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = '🔄 重新整理成績';
      }
      const localData = buildFallbackScoresFromLocal();
      teacherScoresUnitTitles = localData.unitTitles;
      teacherScoresAllRecords = localData.records;
      teacherScoresRoster = [];
      populateScoreUnitFilter(activeStudentUnitTitle || teacherScoresUnitTitles[0]);
      onScoreUnitFilterChange();
      showInlineError(msgBox, '讀取學生成績發生錯誤：' + err.message);
    }, 20000);
  }

  function populateScoreUnitFilter(preferredUnit) {
    const sel = document.getElementById('score-filter-unit');
    if (!sel) return;
    const prevValue = sel.value;
    let html = '<option value="ALL">📚 全部單元（跨單元合併檢視）</option>';
    teacherScoresUnitTitles.forEach(function(u) {
      const suffix = (u === activeStudentUnitTitle) ? '（目前啟用）' : '';
      html += '<option value="' + escapeHtml(u) + '">' + escapeHtml(u + suffix) + '</option>';
    });
    sel.innerHTML = html;

    if (prevValue && (prevValue === 'ALL' || teacherScoresUnitTitles.includes(prevValue))) {
      sel.value = prevValue;
    } else if (preferredUnit && teacherScoresUnitTitles.includes(preferredUnit)) {
      sel.value = preferredUnit;
    } else if (teacherScoresUnitTitles.length > 0) {
      sel.value = teacherScoresUnitTitles[0];
    } else {
      sel.value = 'ALL';
    }
  }

  function onScoreUnitFilterChange() {
    teacherScoresSelectedClass = 'ALL';
    renderScoreClassChips();
    renderTeacherScoresTable();
  }

  function renderScoreClassChips() {
    const chipBox = document.getElementById('score-class-chips');
    if (!chipBox) return;
    const selectedUnit = document.getElementById('score-filter-unit').value;
    const unitRecords = teacherScoresAllRecords.filter(function(r) {
      return selectedUnit === 'ALL' || r.unitTitle === selectedUnit;
    });

    const classDoneMap = {};
    const classTotalMap = {};
    unitRecords.forEach(function(r) {
      const cls = extractClassCode(r.classSeat);
      classDoneMap[cls] = (classDoneMap[cls] || 0) + 1;
    });
    if (selectedUnit !== 'ALL' && teacherScoresRoster.length > 0) {
      teacherScoresRoster.forEach(function(st) {
        const cls = extractClassCode(st.classSeat);
        classTotalMap[cls] = (classTotalMap[cls] || 0) + 1;
      });
    }

    const classKeySet = new Set(Object.keys(classDoneMap).concat(Object.keys(classTotalMap)));
    const classKeys = Array.from(classKeySet).filter(function(cls) { return cls.charAt(0) === '3'; }).sort();
    const totalAllLabel = (selectedUnit !== 'ALL' && teacherScoresRoster.length > 0)
      ? (unitRecords.length + '/' + teacherScoresRoster.length)
      : String(unitRecords.length);

    let html = '<button type="button" class="class-chip ' + (teacherScoresSelectedClass === 'ALL' ? 'active' : '') + '" data-cls="ALL" onclick="selectScoreClassChip(this.dataset.cls)">全部班級 (' + totalAllLabel + ')</button>';
    classKeys.forEach(function(cls) {
      const label = cls === '未分班' ? cls : cls + ' 班';
      const doneCnt = classDoneMap[cls] || 0;
      const totCnt = classTotalMap[cls] || 0;
      const countText = (selectedUnit !== 'ALL' && totCnt > 0) ? (doneCnt + '/' + totCnt) : String(doneCnt);
      html += '<button type="button" class="class-chip ' + (teacherScoresSelectedClass === cls ? 'active' : '') + '" data-cls="' + escapeHtml(cls) + '" onclick="selectScoreClassChip(this.dataset.cls)">' + escapeHtml(label) + ' (' + countText + ')</button>';
    });
    chipBox.innerHTML = html;
  }

  function selectScoreClassChip(cls) {
    teacherScoresSelectedClass = cls;
    renderScoreClassChips();
    renderTeacherScoresTable();
  }

  function isLeaveRecord(r) {
    if (!r) return false;
    return Boolean(
      r.isOnLeave ||
      String(r.bestScore == null ? '' : r.bestScore).trim() === '-' ||
      String(r.weaknessDiagnosis || '').trim() === '請假'
    );
  }

  function applyLocalLeaveChange(unitTitle, classSeat, studentName, mode, serverRecord) {
    const normSeat = normalizeLoginInput(classSeat).replace(/[-－]/g, '');
    const existingIdx = teacherScoresAllRecords.findIndex(function(r) {
      return r.unitTitle === unitTitle &&
        normalizeLoginInput(r.classSeat).replace(/[-－]/g, '') === normSeat;
    });

    if (mode === 'cancel') {
      if (existingIdx !== -1) {
        teacherScoresAllRecords.splice(existingIdx, 1);
      }
      const localKey = normSeat + '__' + unitTitle;
      if (localSessionRecords[localKey] && localSessionRecords[localKey].isOnLeave) {
        delete localSessionRecords[localKey];
      }
    } else {
      const leaveRec = serverRecord || {
        lastUpdated: '剛剛登記請假',
        unitTitle: unitTitle,
        classSeat: normSeat,
        studentName: studentName || '',
        isOnLeave: true,
        bestScore: '-',
        stage1Score: '-',
        stage2Score: '-',
        stage3Score: '-',
        stage4Score: '-',
        elapsedSeconds: '-',
        weaknessDiagnosis: '請假',
        attemptCount: 0,
        retryHistory: '教師登記請假'
      };
      if (existingIdx !== -1) {
        teacherScoresAllRecords[existingIdx] = leaveRec;
      } else {
        teacherScoresAllRecords.push(leaveRec);
      }
      if (!isCloudBackendEnabled()) {
        localSessionRecords[normSeat + '__' + unitTitle] = {
          hasRecord: true,
          isOnLeave: true,
          recordedName: studentName || '',
          bestScore: '-',
          stage1Score: '-',
          stage2Score: '-',
          stage3Score: '-',
          stage4Score: '-',
          elapsedSeconds: '-',
          attemptCount: 0,
          weaknessDiagnosis: '請假'
        };
      }
    }
    renderScoreClassChips();
    renderTeacherScoresTable();
  }

  function updateStudentLeaveStatus(unitTitle, classSeat, studentName, mode, triggerBtn) {
    const msgBox = document.getElementById('t-scores-msg');
    if (!unitTitle || unitTitle === 'ALL') {
      showInlineError(msgBox, '⚠️ 請先在上方「選擇單元」切換為特定單元後，再登記請假！');
      return;
    }

    const origText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = '同步中...';
    }

    if (!isCloudBackendEnabled()) {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = origText;
      }
      applyLocalLeaveChange(unitTitle, classSeat, studentName, mode, null);
      if (msgBox) {
        msgBox.className = 'feedback fb-ok';
        msgBox.textContent = mode === 'cancel'
          ? '💻 本機預覽：已取消 ' + classSeat + (studentName ? ' ' + studentName : '') + ' 的請假登記。'
          : '💻 本機預覽：已登記 ' + classSeat + (studentName ? ' ' + studentName : '') + ' 請假（成績顯示「-」）。';
        msgBox.classList.remove('hidden');
      }
      return;
    }

    gasApiCall('setStudentLeaveStatus', [verifiedTeacherPwd, {
      unitTitle: unitTitle,
      classSeat: classSeat,
      studentName: studentName || '',
      mode: mode
    }], function(res) {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = origText;
      }
      if (!res || !res.success) {
        showInlineError(msgBox, (res && res.message) || '⚠️ 更新請假狀態失敗，請再試一次！');
        return;
      }
      applyLocalLeaveChange(unitTitle, classSeat, studentName, mode, res.record || null);
      if (msgBox) {
        msgBox.className = 'feedback fb-ok';
        msgBox.textContent = res.message;
        msgBox.classList.remove('hidden');
      }
    }, function(err) {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = origText;
      }
      showInlineError(msgBox, '登記請假發生錯誤：' + err.message);
    }, 20000);
  }

  function markStudentLeaveFromBtn(btn) {
    if (!btn) return;
    const unitTitle = btn.dataset.unit || document.getElementById('score-filter-unit').value;
    const classSeat = btn.dataset.seat || '';
    const studentName = btn.dataset.name || '';
    const hasScore = btn.dataset.hasScore === '1';
    const label = classSeat + (studentName ? ' ' + studentName : '');

    if (hasScore) {
      if (!window.confirm('確定要將「' + label + '」在「' + unitTitle + '」的既有成績改登記為「請假（-）」嗎？')) {
        return;
      }
    }
    updateStudentLeaveStatus(unitTitle, classSeat, studentName, 'mark', btn);
  }

  function cancelStudentLeaveFromBtn(btn) {
    if (!btn) return;
    const unitTitle = btn.dataset.unit || document.getElementById('score-filter-unit').value;
    const classSeat = btn.dataset.seat || '';
    const studentName = btn.dataset.name || '';
    updateStudentLeaveStatus(unitTitle, classSeat, studentName, 'cancel', btn);
  }

  function getFilteredTeacherScoreRecords() {
    const selectedUnit = document.getElementById('score-filter-unit').value;
    const sortMode = document.getElementById('score-filter-sort').value;
    const keyword = String(document.getElementById('score-filter-search').value || '').trim().toLowerCase();

    const filtered = teacherScoresAllRecords.filter(function(r) {
      if (selectedUnit !== 'ALL' && r.unitTitle !== selectedUnit) return false;
      if (teacherScoresSelectedClass !== 'ALL' && extractClassCode(r.classSeat) !== teacherScoresSelectedClass) return false;
      if (keyword) {
        const seatStr = String(r.classSeat || '').toLowerCase();
        const nameStr = String(r.studentName || '').toLowerCase();
        if (!seatStr.includes(keyword) && !nameStr.includes(keyword)) return false;
      }
      return true;
    });

    filtered.sort(function(a, b) {
      const aLeave = isLeaveRecord(a);
      const bLeave = isLeaveRecord(b);
      if (sortMode === 'score_desc') {
        if (aLeave !== bLeave) return aLeave ? 1 : -1;
        return (Number(b.bestScore || 0) - Number(a.bestScore || 0)) || String(a.classSeat || '').localeCompare(String(b.classSeat || ''), 'zh-TW', { numeric: true });
      }
      if (sortMode === 'score_asc') {
        if (aLeave !== bLeave) return aLeave ? 1 : -1;
        return (Number(a.bestScore || 0) - Number(b.bestScore || 0)) || String(a.classSeat || '').localeCompare(String(b.classSeat || ''), 'zh-TW', { numeric: true });
      }
      if (sortMode === 'attempts_desc') {
        return (Number(b.attemptCount || 0) - Number(a.attemptCount || 0)) || String(a.classSeat || '').localeCompare(String(b.classSeat || ''), 'zh-TW', { numeric: true });
      }
      if (sortMode === 'time_desc') {
        return String(b.lastUpdated || '').localeCompare(String(a.lastUpdated || ''));
      }
      return String(a.classSeat || '').localeCompare(String(b.classSeat || ''), 'zh-TW', { numeric: true });
    });

    return filtered;
  }

  function copyMissingStudentsList() {
    const msgBox = document.getElementById('t-scores-msg');
    if (!currentMissingStudents || currentMissingStudents.length === 0) return;
    const unitLabel = document.getElementById('score-filter-unit').value;
    const clsLabel = teacherScoresSelectedClass === 'ALL' ? '全部班級' : (teacherScoresSelectedClass + ' 班');
    const text = '【' + unitLabel + '｜' + clsLabel + ' 尚未作答名單（共 ' + currentMissingStudents.length + ' 人）】\n' +
      currentMissingStudents.map(function(st) {
        return st.classSeat + (st.studentName ? ' ' + st.studentName : '');
      }).join('、');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function() {
        if (msgBox) {
          msgBox.className = 'feedback fb-ok';
          msgBox.textContent = '📋 已複製 ' + currentMissingStudents.length + ' 位未作答學生名單至剪貼簿！';
          msgBox.classList.remove('hidden');
        }
      }).catch(function() {
        window.prompt('請手動複製未作答名單：', text);
      });
    } else {
      window.prompt('請手動複製未作答名單：', text);
    }
  }

  function renderTeacherScoresTable() {
    const records = getFilteredTeacherScoreRecords();
    const kpiBox = document.getElementById('score-kpi-row');
    const analyticsBox = document.getElementById('score-analytics-row');
    const missingBox = document.getElementById('score-missing-panel');
    const tbody = document.getElementById('teacher-scores-tbody');
    const selectedUnit = document.getElementById('score-filter-unit').value;
    const keyword = String(document.getElementById('score-filter-search').value || '').trim().toLowerCase();

    const scoredRecords = records.filter(function(r) { return !isLeaveRecord(r); });
    const leaveRecords = records.filter(isLeaveRecord);
    const count = scoredRecords.length;
    const leaveCount = leaveRecords.length;
    const avg = count > 0
      ? (scoredRecords.reduce(function(sum, r) { return sum + Number(r.bestScore || 0); }, 0) / count).toFixed(1)
      : '0.0';
    const highCount = scoredRecords.filter(function(r) { return Number(r.bestScore || 0) >= 80; }).length;
    const lowCount = scoredRecords.filter(function(r) { return Number(r.bestScore || 0) < 60; }).length;

    // 比對名單計算未作答學生（選取單一單元時啟用；已登記請假者不再列入未作答）
    currentMissingStudents = [];
    let rosterInScopeCount = 0;
    if (selectedUnit !== 'ALL' && teacherScoresRoster.length > 0) {
      const doneSeatSet = new Set();
      teacherScoresAllRecords.forEach(function(r) {
        if (r.unitTitle === selectedUnit) {
          doneSeatSet.add(normalizeLoginInput(r.classSeat).replace(/[-－]/g, ''));
        }
      });
      teacherScoresRoster.forEach(function(st) {
        if (teacherScoresSelectedClass !== 'ALL' && extractClassCode(st.classSeat) !== teacherScoresSelectedClass) return;
        if (keyword) {
          const seatStr = String(st.classSeat || '').toLowerCase();
          const nameStr = String(st.studentName || '').toLowerCase();
          if (!seatStr.includes(keyword) && !nameStr.includes(keyword)) return;
        }
        rosterInScopeCount++;
        const normSeat = normalizeLoginInput(st.classSeat).replace(/[-－]/g, '');
        if (!doneSeatSet.has(normSeat)) {
          currentMissingStudents.push(st);
        }
      });
    }

    if (kpiBox) {
      const subParts = [];
      if (rosterInScopeCount > 0) subParts.push('名單 ' + rosterInScopeCount + ' 人');
      if (leaveCount > 0) subParts.push('請假 ' + leaveCount + ' 人');
      if (rosterInScopeCount > 0) subParts.push('未作答 ' + currentMissingStudents.length + ' 人');
      const doneSubText = subParts.length > 0
        ? ('<div style="font-size:0.8rem; color:#94a3b8; margin-top:2px;">' + subParts.join('｜') + '</div>')
        : '';
      kpiBox.innerHTML =
        '<div class="portal-stat-box">' +
          '<div style="color:#94a3b8; font-size:0.86rem;">已作答人數</div>' +
          '<div style="font-size:1.5rem; font-weight:800; color:var(--primary);">' + count + ' 人</div>' +
          doneSubText +
        '</div>' +
        '<div class="portal-stat-box">' +
          '<div style="color:#94a3b8; font-size:0.86rem;">平均最高分（不含請假）</div>' +
          '<div style="font-size:1.5rem; font-weight:800; color:var(--warm);">' + avg + ' 分</div>' +
        '</div>' +
        '<div class="portal-stat-box">' +
          '<div style="color:#94a3b8; font-size:0.86rem;">80 分以上精熟</div>' +
          '<div style="font-size:1.5rem; font-weight:800; color:var(--success);">' + highCount + ' 人</div>' +
        '</div>' +
        '<div class="portal-stat-box">' +
          '<div style="color:#94a3b8; font-size:0.86rem;">未滿 60 分需關注</div>' +
          '<div style="font-size:1.5rem; font-weight:800; color:var(--danger);">' + lowCount + ' 人</div>' +
        '</div>';
    }

    // 渲染各關平均與全班弱點統計（僅計算實際有作答分數的學生，排除請假 "-"）
    if (analyticsBox) {
      if (count > 0) {
        const avgS1 = (scoredRecords.reduce(function(s, r) { return s + Number(r.stage1Score || 0); }, 0) / count).toFixed(1);
        const avgS2 = (scoredRecords.reduce(function(s, r) { return s + Number(r.stage2Score || 0); }, 0) / count).toFixed(1);
        const avgS3 = (scoredRecords.reduce(function(s, r) { return s + Number(r.stage3Score || 0); }, 0) / count).toFixed(1);
        const avgS4 = (scoredRecords.reduce(function(s, r) { return s + Number(r.stage4Score || 0); }, 0) / count).toFixed(1);
        const avgSec = Math.round(scoredRecords.reduce(function(s, r) { return s + Number(r.elapsedSeconds || 0); }, 0) / count);

        const weakCounts = {};
        scoredRecords.forEach(function(r) {
          const raw = String(r.weaknessDiagnosis || '').trim();
          if (!raw || raw.includes('四關概念通透') || raw === '請假') return;
          raw.split(/[；;]+/).forEach(function(part) {
            const p = part.trim();
            if (p) weakCounts[p] = (weakCounts[p] || 0) + 1;
          });
        });
        const topWeak = Object.keys(weakCounts)
          .sort(function(a, b) { return weakCounts[b] - weakCounts[a]; })
          .slice(0, 3);
        const weakHtml = topWeak.length > 0
          ? topWeak.map(function(w) {
              return '<span class="weakness-pill" style="margin:2px 6px 2px 0; font-size:0.82rem;">⚠️ ' + escapeHtml(w) + '（' + weakCounts[w] + ' 人）</span>';
            }).join('')
          : '<span style="color:#86efac; font-size:0.88rem; font-weight:700;">🌟 目前篩選學生表現穩定，無明顯集中弱點</span>';

        analyticsBox.innerHTML =
          '<div style="display:flex; flex-wrap:wrap; gap:14px; justify-content:space-between; align-items:center;">' +
            '<div style="font-size:0.9rem; color:#e2e8f0;">' +
              '<strong style="color:#7dd3fc;">📈 各關平均：</strong>' +
              '一、填空 <strong>' + avgS1 + '</strong>/20 ｜ ' +
              '二、重組 <strong>' + avgS2 + '</strong>/30 ｜ ' +
              '三、詠唱 <strong>' + avgS3 + '</strong>/30 ｜ ' +
              '四、迷宮 <strong>' + avgS4 + '</strong>/20 ｜ ' +
              '平均耗時 <strong>' + avgSec + '</strong> 秒' +
            '</div>' +
          '</div>' +
          '<div style="margin-top:8px; font-size:0.88rem; color:#cbd5e1;">' +
            '<strong style="color:#fde68a;">🩺 常見邏輯弱點排行：</strong>' + weakHtml +
          '</div>';
        analyticsBox.classList.remove('hidden');
      } else {
        analyticsBox.classList.add('hidden');
      }
    }

    // 渲染尚未完成作答學生名單（每位同學旁附「📝 請假」一鍵登記按鈕）
    if (missingBox) {
      if (selectedUnit !== 'ALL' && teacherScoresRoster.length > 0) {
        if (currentMissingStudents.length === 0) {
          missingBox.innerHTML =
            '<div style="color:#86efac; font-weight:800; font-size:0.95rem;">🎉 目前篩選範圍內的名單學生（共 ' + rosterInScopeCount + ' 人）已全數完成作答或登記請假！</div>';
        } else {
          const chips = currentMissingStudents.map(function(st) {
            return '<span class="missing-student-chip">' +
              '<span>' + escapeHtml(st.classSeat + (st.studentName ? ' ' + st.studentName : '')) + '</span>' +
              '<button type="button" class="btn-leave-mini" data-unit="' + escapeHtml(selectedUnit) + '" data-seat="' + escapeHtml(st.classSeat) + '" data-name="' + escapeHtml(st.studentName || '') + '" data-has-score="0" onclick="markStudentLeaveFromBtn(this)">📝 請假</button>' +
            '</span>';
          }).join('');
          missingBox.innerHTML =
            '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">' +
              '<div style="font-weight:800; color:#fde68a; font-size:0.95rem;">📋 尚未完成本單元學生名單（共 ' + currentMissingStudents.length + ' / ' + rosterInScopeCount + ' 人未作答｜點擊「📝 請假」即可在試算表將成績記為「-」）：</div>' +
              '<button type="button" class="btn btn-outline btn-sm" style="padding:4px 10px; font-size:0.82rem;" onclick="copyMissingStudentsList()">📋 複製未交名單</button>' +
            '</div>' +
            '<div style="max-height:175px; overflow-y:auto;">' + chips + '</div>';
        }
        missingBox.classList.remove('hidden');
      } else {
        missingBox.classList.add('hidden');
      }
    }

    if (!tbody) return;
    if (records.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:26px; color:#94a3b8;">目前篩選條件下尚無學生作答或請假紀錄。</td></tr>';
      return;
    }

    tbody.innerHTML = records.map(function(r) {
      const isLeave = isLeaveRecord(r);
      const unitForRow = r.unitTitle || (selectedUnit !== 'ALL' ? selectedUnit : '');
      const unitBadge = (selectedUnit === 'ALL' && r.unitTitle)
        ? '<div style="font-size:0.82rem; color:#7dd3fc; margin-bottom:2px;">[' + escapeHtml(r.unitTitle) + ']</div>'
        : '';

      if (isLeave) {
        return '<tr>' +
          '<td style="font-family:Consolas,monospace; font-weight:800; color:#e2e8f0; white-space:nowrap;">' + escapeHtml(r.classSeat) + '</td>' +
          '<td style="font-weight:700; white-space:nowrap;">' + escapeHtml(r.studentName) + '</td>' +
          '<td style="min-width:108px; white-space:nowrap;"><span class="score-pill score-pill-leave">📝 請假 (-)</span></td>' +
          '<td>' +
            '<div style="font-size:0.84rem; color:#94a3b8; font-family:Consolas,\'Microsoft JhengHei\',monospace;">填 -/20 ｜ 組 -/30 ｜ 戰 -/30 ｜ 迷 -/20</div>' +
            '<div style="font-size:0.8rem; color:#cbd5e1; margin-top:3px;">📝 已登記請假（試算表成績顯示「-」，學生日後補作將自動覆蓋）</div>' +
          '</td>' +
          '<td style="white-space:nowrap; color:#94a3b8;">-</td>' +
          '<td>' +
            unitBadge +
            '<div style="font-size:0.9rem; color:#e2e8f0;">' + escapeHtml(r.lastUpdated || '-') + '</div>' +
            '<div style="font-size:0.84rem; color:#94a3b8; margin-top:4px;">教師登記請假</div>' +
          '</td>' +
          '<td style="white-space:nowrap;">' +
            '<button type="button" class="btn-leave-cancel" data-unit="' + escapeHtml(unitForRow) + '" data-seat="' + escapeHtml(r.classSeat) + '" data-name="' + escapeHtml(r.studentName || '') + '" onclick="cancelStudentLeaveFromBtn(this)">↩ 取消請假</button>' +
          '</td>' +
        '</tr>';
      }

      const score = Number(r.bestScore || 0);
      const pillCls = score >= 80 ? 'score-pill-high' : (score >= 60 ? 'score-pill-mid' : 'score-pill-low');
      const retryText = (r.retryHistory && r.retryHistory !== '尚無重試紀錄')
        ? '<div style="font-size:0.84rem; color:#94a3b8; margin-top:4px;">' + escapeHtml(r.retryHistory) + '</div>'
        : '<div style="font-size:0.84rem; color:#64748b; margin-top:4px;">尚無重試紀錄</div>';
      const stageDetail =
        '<div style="font-size:0.84rem; color:#e2e8f0; font-family:Consolas,\'Microsoft JhengHei\',monospace;">' +
          '填 <strong>' + Number(r.stage1Score || 0) + '</strong>/20 ｜ ' +
          '組 <strong>' + Number(r.stage2Score || 0) + '</strong>/30 ｜ ' +
          '戰 <strong>' + Number(r.stage3Score || 0) + '</strong>/30 ｜ ' +
          '迷 <strong>' + Number(r.stage4Score || 0) + '</strong>/20' +
          (Number(r.elapsedSeconds || 0) > 0 ? ' <span style="color:#94a3b8;">(' + Number(r.elapsedSeconds) + '秒)</span>' : '') +
        '</div>';
      const weakText = r.weaknessDiagnosis
        ? '<div style="font-size:0.8rem; color:' + (r.weaknessDiagnosis.includes('四關概念通透') ? '#86efac' : '#fde68a') + '; margin-top:3px;">🩺 ' + escapeHtml(r.weaknessDiagnosis) + '</div>'
        : '';

      return '<tr>' +
        '<td style="font-family:Consolas,monospace; font-weight:800; color:#e2e8f0; white-space:nowrap;">' + escapeHtml(r.classSeat) + '</td>' +
        '<td style="font-weight:700; white-space:nowrap;">' + escapeHtml(r.studentName) + '</td>' +
        '<td style="min-width:108px; white-space:nowrap;"><span class="score-pill ' + pillCls + '">' + score + ' 分</span></td>' +
        '<td>' + stageDetail + weakText + '</td>' +
        '<td style="white-space:nowrap; color:#cbd5e1;">' + Number(r.attemptCount || 1) + ' 次</td>' +
        '<td>' +
          unitBadge +
          '<div style="font-size:0.9rem; color:#e2e8f0;">' + escapeHtml(r.lastUpdated || '-') + '</div>' +
          retryText +
        '</td>' +
        '<td style="white-space:nowrap;">' +
          '<button type="button" class="btn-leave-mini" data-unit="' + escapeHtml(unitForRow) + '" data-seat="' + escapeHtml(r.classSeat) + '" data-name="' + escapeHtml(r.studentName || '') + '" data-has-score="1" onclick="markStudentLeaveFromBtn(this)">📝 登記請假</button>' +
        '</td>' +
      '</tr>';
    }).join('');
  }

  function formatSafeCsvCell(v) {
    let s = String(v == null ? '' : v);
    // 單獨的 "-" 代表請假標記直接原樣匯出；其餘以 = + - @ 或控制字元開頭的潛在公式字串加上前導單引號防注入
    if (s !== '-' && /^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function exportFilteredScoresCsv() {
    const records = getFilteredTeacherScoreRecords();
    const msgBox = document.getElementById('t-scores-msg');
    if (records.length === 0) {
      showInlineError(msgBox, '⚠️ 目前篩選清單沒有資料可供匯出！');
      return;
    }

    const headers = [
      '單元名稱', '班級座號', '姓名', '最高總分',
      '第一關(填空20)', '第二關(重組30)', '第三關(詠唱戰30)', '第四關(迷宮20)',
      '採計作答秒數', '主要邏輯弱點診斷', '挑戰次數', '最後更新時間', '重試紀錄'
    ];

    const lines = [headers.map(formatSafeCsvCell).join(',')];
    records.forEach(function(r) {
      const isLeave = isLeaveRecord(r);
      lines.push([
        r.unitTitle || '',
        r.classSeat,
        r.studentName,
        isLeave ? '-' : r.bestScore,
        isLeave ? '-' : Number(r.stage1Score || 0),
        isLeave ? '-' : Number(r.stage2Score || 0),
        isLeave ? '-' : Number(r.stage3Score || 0),
        isLeave ? '-' : Number(r.stage4Score || 0),
        isLeave ? '-' : Number(r.elapsedSeconds || 0),
        isLeave ? '請假' : (r.weaknessDiagnosis || ''),
        isLeave ? 0 : r.attemptCount,
        r.lastUpdated,
        r.retryHistory
      ].map(formatSafeCsvCell).join(','));
    });

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const unitLabel = document.getElementById('score-filter-unit').value === 'ALL' ? '全部單元' : document.getElementById('score-filter-unit').value;
    const classLabel = teacherScoresSelectedClass === 'ALL' ? '全部班級' : teacherScoresSelectedClass + '班';
    a.href = url;
    a.download = 'Python邏輯解碼成績_' + unitLabel.replace(/[\\/:*?"<>|]/g, '_') + '_' + classLabel + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (msgBox) {
      msgBox.className = 'feedback fb-ok';
      msgBox.textContent = '📥 已匯出 ' + records.length + ' 筆含四關明細與弱點診斷的成績至 CSV 檔案！';
      msgBox.classList.remove('hidden');
    }
  }

  /* ================= 教師後台：AI 提示詞調題助手（Gemini Structured Output） ================= */

  function toggleAiKeyBox() {
    const wrap = document.getElementById('t-ai-key-wrap');
    if (wrap) {
      wrap.classList.toggle('hidden');
      if (!wrap.classList.contains('hidden')) {
        refreshServerAiKeyStatus();
      }
    }
  }

  function saveOptionalAiApiKey(val) {
    // 僅在離線本機預覽環境暫存於 localStorage；正式環境由 GAS 伺服器端安全保管
    if (isCloudBackendEnabled()) return;
    try {
      const trimmed = String(val || '').trim();
      if (trimmed) localStorage.setItem('PY_GAME_GEMINI_KEY', trimmed);
      else localStorage.removeItem('PY_GAME_GEMINI_KEY');
    } catch (e) {}
  }

  function refreshServerAiKeyStatus() {
    const statusEl = document.getElementById('t-ai-key-status');
    const saveBtn = document.getElementById('btn-save-ai-key');
    const clearBtn = document.getElementById('btn-clear-ai-key');
    if (!statusEl) return;

    if (!isCloudBackendEnabled()) {
      statusEl.style.color = '#bae6fd';
      statusEl.textContent = '💻 本機預覽模式：可直接在下方輸入 Gemini API Key 測試（正式網頁會改由 GAS 伺服器端安全儲存）。';
      if (saveBtn) saveBtn.classList.add('hidden');
      if (clearBtn) clearBtn.classList.add('hidden');
      return;
    }

    if (saveBtn) saveBtn.classList.remove('hidden');
    if (clearBtn) clearBtn.classList.remove('hidden');
    gasApiCall('getTeacherAiKeyStatus', [verifiedTeacherPwd], function(res) {
      if (res && res.success) {
        if (res.hasServerKey) {
          statusEl.style.color = '#86efac';
          statusEl.textContent = '✅ 伺服器端已安全儲存 Gemini API Key（' + res.maskedKey + '），可直接點選「AI 調整題目」。';
        } else {
          statusEl.style.color = '#fde68a';
          statusEl.textContent = '⚠️ 伺服器端尚未設定 Gemini API Key，請貼上金鑰後按「💾 安全儲存至伺服器」。';
        }
      }
    }, function() {
      statusEl.style.color = '#fca5a5';
      statusEl.textContent = '⚠️ 無法檢查伺服器端 API Key 狀態（請確認 GAS 後端已更新部署版本）。';
    }, 15000);
  }

  function saveServerAiApiKey() {
    const keyInputEl = document.getElementById('t-ai-apikey');
    const aiMsg = document.getElementById('t-ai-msg');
    const saveBtn = document.getElementById('btn-save-ai-key');
    const keyVal = keyInputEl ? String(keyInputEl.value || '').trim() : '';

    if (!keyVal) {
      showInlineError(aiMsg, '⚠️ 請先輸入 Gemini API Key（AIza...）再點選儲存；若要移除請按「🗑️ 清除金鑰」。');
      return;
    }
    if (!isCloudBackendEnabled()) {
      saveOptionalAiApiKey(keyVal);
      aiMsg.className = 'feedback fb-ok';
      aiMsg.textContent = '💻 已於本機預覽暫存 API Key。';
      aiMsg.classList.remove('hidden');
      return;
    }

    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '儲存中...'; }
    gasApiCall('saveTeacherGeminiApiKey', [verifiedTeacherPwd, keyVal], function(res) {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 安全儲存至伺服器'; }
      if (res && res.success) {
        if (keyInputEl) keyInputEl.value = '';
        aiMsg.className = 'feedback fb-ok';
        aiMsg.textContent = res.message;
        aiMsg.classList.remove('hidden');
        refreshServerAiKeyStatus();
      } else {
        showInlineError(aiMsg, (res && res.message) || '儲存 API Key 失敗！');
      }
    }, function(err) {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 安全儲存至伺服器'; }
      showInlineError(aiMsg, '儲存 API Key 發生錯誤：' + err.message);
    }, 15000);
  }

  function clearServerAiApiKey() {
    const keyInputEl = document.getElementById('t-ai-apikey');
    const aiMsg = document.getElementById('t-ai-msg');
    if (keyInputEl) keyInputEl.value = '';
    if (!isCloudBackendEnabled()) {
      saveOptionalAiApiKey('');
      aiMsg.className = 'feedback fb-ok';
      aiMsg.textContent = '🗑️ 已清除本機預覽暫存的 API Key。';
      aiMsg.classList.remove('hidden');
      return;
    }
    gasApiCall('saveTeacherGeminiApiKey', [verifiedTeacherPwd, ''], function(res) {
      if (res && res.success) {
        aiMsg.className = 'feedback fb-ok';
        aiMsg.textContent = res.message;
        aiMsg.classList.remove('hidden');
        refreshServerAiKeyStatus();
      } else {
        showInlineError(aiMsg, (res && res.message) || '清除 API Key 失敗！');
      }
    }, function(err) {
      showInlineError(aiMsg, '清除 API Key 發生錯誤：' + err.message);
    }, 15000);
  }

  function invokeServerGeminiAdjust(payload) {
    return new Promise(function(resolve, reject) {
      gasApiCall('runTeacherAiAdjustServer', [verifiedTeacherPwd, payload], function(res) {
        if (res && res.success && res.rawText) {
          resolve(res.rawText);
        } else {
          reject(new Error((res && res.message) || '伺服器呼叫 Gemini AI 失敗'));
        }
      }, function(err) {
        reject(new Error(err && err.message ? err.message : '伺服器呼叫失敗'));
      }, 60000);
    });
  }

  function applyAiPromptPreset(text) {
    const promptEl = document.getElementById('t-ai-prompt');
    if (!promptEl) return;
    promptEl.value = text;
    promptEl.focus();
  }

  function buildAiAdjustmentSchema(scope) {
    const properties = {
      summary: {
        type: 'STRING',
        description: '以繁體中文簡要條列說明本次根據教師提示詞調整了哪些題目內容（50～120字）。'
      }
    };
    const required = ['summary'];

    if (scope === 'all' || scope === 's1') {
      properties.blanks = {
        type: 'ARRAY',
        description: '第一關邏輯填空題清單（2～4題），lineIndex 為程式碼 0-based 行號，target 必須完全存在於該行程式碼中，options 須包含 target 及 3 個誘答選項。',
        items: {
          type: 'OBJECT',
          properties: {
            lineIndex: { type: 'INTEGER' },
            target: { type: 'STRING' },
            options: { type: 'ARRAY', items: { type: 'STRING' } }
          },
          required: ['lineIndex', 'target', 'options']
        }
      };
      required.push('blanks');
    }

    if (scope === 'all' || scope === 's2') {
      properties.stage1Distractor = {
        type: 'STRING',
        description: '第二關積木重組用的 1 行無效干擾 Python 程式碼（具邏輯迷惑性但不屬於原程式）。'
      };
      required.push('stage1Distractor');
    }

    if (scope === 'all' || scope === 's3') {
      properties.traceScenarios = {
        type: 'ARRAY',
        description: '第三關邏輯詠唱戰（2 組平行測資：測資 A 與測資 B），每組包含 5 回合 steps；每回合 answer 必須精準正確且完全存在於 options 中。',
        items: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' },
            inputDesc: { type: 'STRING' },
            steps: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  lineIndex: { type: 'INTEGER' },
                  prompt: { type: 'STRING' },
                  targetVar: { type: 'STRING' },
                  answer: { type: 'STRING' },
                  options: { type: 'ARRAY', items: { type: 'STRING' } },
                  hint: { type: 'STRING' }
                },
                required: ['lineIndex', 'prompt', 'targetVar', 'answer', 'options', 'hint']
              }
            }
          },
          required: ['title', 'inputDesc', 'steps']
        }
      };
      required.push('traceScenarios');
    }

    if (scope === 'all' || scope === 's4') {
      properties.robotMazes = {
        type: 'ARRAY',
        description: '第四關機器人尋寶導航（共 3 題 5x5 地圖），座標 r、c 皆為 0～4 整數，start 與 goal 絕對不可在同一格！codeLines 可使用本單元會用到的 Python 語法：變數賦值（=、+=、-=、*=、/=、//=、%=）、if/elif/else:、for i in range(...):、while 條件:、break、continue，搭配機器人移動指令「前進 N 格()」（N 可為整數或變數）、「右轉 90 度()」、「左轉 90 度()」，挖空處寫 ___；choices 每題的 correctOp 與 options（4 個不重複選項）不限於關係運算子，可依本單元程式碼與教師提示詞考驗關係運算子、邏輯運算子（and/or/not）、算術/餘數（+//%/**）、複合指定（+=/ -=）或迴圈條件/range 參數，代入 correctOp 後機器人須能避開邊界與 traps、收集 gems 並移動到 goal。',
        items: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' },
            description: { type: 'STRING' },
            gridSize: { type: 'INTEGER' },
            start: {
              type: 'OBJECT',
              properties: {
                r: { type: 'INTEGER' },
                c: { type: 'INTEGER' },
                dir: { type: 'STRING' }
              },
              required: ['r', 'c', 'dir']
            },
            goal: {
              type: 'OBJECT',
              properties: {
                r: { type: 'INTEGER' },
                c: { type: 'INTEGER' }
              },
              required: ['r', 'c']
            },
            traps: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: { r: { type: 'INTEGER' }, c: { type: 'INTEGER' } },
                required: ['r', 'c']
              }
            },
            gems: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: { r: { type: 'INTEGER' }, c: { type: 'INTEGER' } },
                required: ['r', 'c']
              }
            },
            codeLines: { type: 'ARRAY', items: { type: 'STRING' } },
            choices: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  lineIndex: { type: 'INTEGER' },
                  placeholder: { type: 'STRING' },
                  correctOp: { type: 'STRING' },
                  options: { type: 'ARRAY', items: { type: 'STRING' } },
                  prompt: { type: 'STRING' }
                },
                required: ['lineIndex', 'placeholder', 'correctOp', 'options', 'prompt']
              }
            },
            explanation: { type: 'STRING' }
          },
          required: ['title', 'description', 'gridSize', 'start', 'goal', 'traps', 'gems', 'codeLines', 'choices', 'explanation']
        }
      };
      required.push('robotMazes');
    }

    if (scope === 'all' || scope === 'instructions') {
      properties.stageInstructions = {
        type: 'OBJECT',
        description: '第一至第四關上方提示欄的繁體中文操作說明。',
        properties: {
          s1: { type: 'STRING' },
          s2: { type: 'STRING' },
          s3: { type: 'STRING' },
          s4: { type: 'STRING' }
        },
        required: ['s1', 's2', 's3', 's4']
      };
      required.push('stageInstructions');
    }

    return {
      type: 'OBJECT',
      properties: properties,
      required: required
    };
  }

  async function fetchGeminiWithBackoff(url, payload, maxRetries) {
    const retries = maxRetries || 3;
    let delay = 1000;
    let lastError = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          return await res.json();
        }

        const errText = await res.text().catch(function() { return ''; });
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          await new Promise(function(resolve) { setTimeout(resolve, delay); });
          delay *= 2;
          continue;
        }
        throw new Error('HTTP ' + res.status + (errText ? '：' + errText.slice(0, 160) : ''));
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise(function(resolve) { setTimeout(resolve, delay); });
          delay *= 2;
          continue;
        }
      }
    }
    throw lastError || new Error('無法連線至 Gemini AI 服務');
  }

  async function runTeacherAiAdjust() {
    const promptInput = document.getElementById('t-ai-prompt');
    const scopeSel = document.getElementById('t-ai-scope');
    const aiMsg = document.getElementById('t-ai-msg');
    const aiBtn = document.getElementById('btn-ai-adjust');
    const undoBtn = document.getElementById('btn-ai-undo');
    const codeText = document.getElementById('t-code').value;

    const userPrompt = String(promptInput ? promptInput.value : '').trim();
    const scope = scopeSel ? scopeSel.value : 'all';

    if (!codeText.trim()) {
      showInlineError(aiMsg, '⚠️ 請先在下方「2. 貼上本週 Python 程式碼」填入程式碼後再使用 AI 調整題目！');
      return;
    }
    if (!userPrompt) {
      showInlineError(aiMsg, '⚠️ 請輸入想要調整題目的提示詞，或直接點擊下方的常用範本！');
      if (promptInput) promptInput.focus();
      return;
    }

    // 取得目前完整草稿並備份供「復原」使用
    const currentDraft = collectTeacherDraftConfig();
    lastBeforeAiSnapshot = JSON.parse(JSON.stringify(currentDraft));

    const numberedCode = currentDraft.code.split('\n').map(function(line, idx) {
      return 'lineIndex ' + idx + ' (第' + (idx + 1) + '行): ' + line;
    }).join('\n');

    const scopeLabelMap = {
      all: '全部四關與各關文字說明',
      s1: '僅第一關（邏輯填空 blanks）',
      s2: '僅第二關（無效干擾積木 stage1Distractor）',
      s3: '僅第三關（邏輯詠唱戰 5 回合 traceScenarios）',
      s4: '僅第四關（機器人迷宮 3 題 robotMazes）',
      instructions: '僅各關卡文字說明（stageInstructions）'
    };

    const systemInstructionText = [
      '你是專為台灣國中三年級資訊科技課程設計 Python 互動闖關題目的教學設計專家。',
      '請嚴格依據教師提供的「單元 Python 程式碼」、「現有題目草稿」以及「教師調整提示詞」，輸出符合 JSON Schema 的調整後題目資料。',
      '核心準則：',
      '1. 全程使用台灣繁體中文，語氣友善且符合國三學生程度。',
      '2. 第一關 blanks：lineIndex 為 0-based 行號，target 必須完全逐字出現於該行程式碼中，options 必須包含 target 且共 4 個不重複選項。',
      '3. 第三關 traceScenarios：提供 2 組測資（測資 A 與平行測資 B），每組預設 5 回合（除非教師明確要求其他回合數）。所有數學運算、條件布林值與字串輸出必須 100% 精準無誤，且每回合 answer 必須完全存在於 options 中。',
      '4. 第四關 robotMazes：提供 3 題 5x5 機器人尋寶導航（gridSize=5，r 與 c 皆介於 0～4），start 與 goal 絕對不可在同一格！codeLines 支援：變數賦值（=、+=、-=、*=、/=、//=、%=）、if/elif/else:、for i in range(...):、while 條件:、break、continue、前進 N 格()（N 可為整數或變數名稱）、右轉 90 度()、左轉 90 度()，且必須使用 4 格空白縮排，挖空處寫 ___；choices 每題 options 共 4 個不重複選項且必含 correctOp，不限關係運算子，請優先配合「本週 Python 程式碼」實際用到的指令／運算子（如 if/elif、and/or/not、% // **、+=、for range、while 等）與教師提示詞出題！請確認代入 correctOp 後機器人會實際移動（不可停在起點）、不陷入無窮迴圈、不出 5x5 邊界且避開 traps。',
      '5. 若教師只要求微調局部細節，其餘未提及的部分請盡量維持原本的優良結構與準確性。'
    ].join('\n');

    const userMessageText = [
      '【單元名稱】' + currentDraft.unitTitle,
      '【本次調整範圍】' + (scopeLabelMap[scope] || scope),
      '【教師調整提示詞】\n' + userPrompt,
      '\n【本週 Python 程式碼（附 0-based 行號）】\n' + numberedCode,
      '\n【目前現有題目草稿 JSON】\n' + JSON.stringify({
        stage1Distractor: currentDraft.stage1Distractor,
        blanks: currentDraft.blanks,
        traceScenarios: currentDraft.traceScenarios,
        robotMazes: currentDraft.robotMazes,
        stageInstructions: currentDraft.stageInstructions
      })
    ].join('\n');

    const payload = {
      contents: [{ role: 'user', parts: [{ text: userMessageText }] }],
      systemInstruction: {
        parts: [{ text: systemInstructionText }]
      },
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: buildAiAdjustmentSchema(scope)
      }
    };

    aiBtn.disabled = true;
    aiBtn.innerHTML = '<span class="ai-spinner"></span> AI 正在依提示詞調整題目...';
    aiMsg.className = 'feedback';
    aiMsg.style.background = 'rgba(99, 102, 241, 0.16)';
    aiMsg.style.border = '1.5px solid #818cf8';
    aiMsg.style.color = '#e0e7ff';
    aiMsg.textContent = '🤖 AI 正在透過伺服器分析程式碼邏輯並依據你的提示詞重新編修題目，請稍候幾秒...';
    aiMsg.classList.remove('hidden');

    try {
      let rawText = '';
      if (isCloudBackendEnabled()) {
        rawText = await invokeServerGeminiAdjust(payload);
      } else {
        const keyInputEl = document.getElementById('t-ai-apikey');
        const apiKey = keyInputEl ? String(keyInputEl.value || '').trim() : '';
        const apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=' + encodeURIComponent(apiKey);
        const result = await fetchGeminiWithBackoff(apiUrl, payload, 3);
        const parts = result && result.candidates && result.candidates[0] &&
          result.candidates[0].content && Array.isArray(result.candidates[0].content.parts)
          ? result.candidates[0].content.parts
          : [];
        const answerPart = parts.find(function(p) { return p && !p.thought && typeof p.text === 'string' && p.text.trim(); }) || parts[0];
        rawText = answerPart && answerPart.text;
      }

      if (!rawText) {
        throw new Error('AI 未回傳有效的題目內容，請稍後再試一次。');
      }

      const aiData = JSON.parse(rawText);
      const codeLinesArr = currentDraft.code.split('\n');
      const appliedParts = [];
      const warningParts = [];

      // 套用第一關填空調整（驗證 target 是否實際存在於該行，並容錯 AI 偶發給 1-based 行號）
      if ((scope === 'all' || scope === 's1') && Array.isArray(aiData.blanks) && aiData.blanks.length > 0) {
        const validBlanks = [];
        aiData.blanks.forEach(function(b) {
          let lineIdx = Math.max(0, Math.min(codeLinesArr.length - 1, Number(b.lineIndex) || 0));
          const target = String(b.target || '').trim();
          if (!target) return;
          const lineMatches = function(idx) {
            if (idx < 0 || idx >= codeLinesArr.length) return false;
            const ln = String(codeLinesArr[idx] || '');
            return Boolean(findPythonTokenSpan(ln, target, 0)) || ln.includes(target);
          };
          if (!lineMatches(lineIdx)) {
            if (lineMatches(lineIdx - 1)) {
              lineIdx = lineIdx - 1;
            } else {
              const foundIdx = codeLinesArr.findIndex(function(_, idx) { return lineMatches(idx); });
              if (foundIdx !== -1) lineIdx = foundIdx;
              else return;
            }
          }
          const opts = Array.isArray(b.options)
            ? b.options.map(function(o) { return String(o).trim(); }).filter(Boolean)
            : [];
          if (!opts.includes(target)) opts.unshift(target);
          validBlanks.push({ lineIndex: lineIdx, target: target, options: Array.from(new Set(opts)) });
        });
        if (validBlanks.length > 0) {
          draftBlanks = validBlanks;
          renderTeacherBlanks();
          appliedParts.push('第一關填空 ' + validBlanks.length + ' 題');
        } else {
          warningParts.push('第一關：AI 回傳的挖空字詞與主程式碼不符，已保留原填空題');
        }
      }

      // 套用第二關干擾積木調整
      if ((scope === 'all' || scope === 's2') && typeof aiData.stage1Distractor === 'string') {
        document.getElementById('t-distractor').value = aiData.stage1Distractor.trim();
        teacherDistractorEdited = true;
        appliedParts.push('第二關干擾積木');
      }

      // 套用第三關邏輯詠唱戰調整
      if ((scope === 'all' || scope === 's3') && Array.isArray(aiData.traceScenarios) && aiData.traceScenarios.length > 0) {
        draftTraceScenarios = aiData.traceScenarios.map(function(sc, sIdx) {
          const cleanSteps = (Array.isArray(sc.steps) ? sc.steps : []).map(function(st) {
            const ans = String(st.answer == null ? '' : st.answer).trim();
            const opts = Array.isArray(st.options)
              ? st.options.map(function(o) { return String(o).trim(); }).filter(Boolean)
              : [];
            if (ans && !opts.includes(ans)) opts.unshift(ans);
            return {
              lineIndex: Math.max(0, Math.min(codeLinesArr.length - 1, Number(st.lineIndex) || 0)),
              prompt: String(st.prompt || '').trim(),
              targetVar: String(st.targetVar || '變數追蹤').trim(),
              answer: ans,
              options: Array.from(new Set(opts)),
              hint: String(st.hint || '請代入目前變數值再推算一次。').trim()
            };
          });
          return {
            title: String(sc.title || (sIdx === 0 ? '測資 A：情境一' : '測資 B（平行變化題）：情境二')).trim(),
            inputDesc: String(sc.inputDesc || '使用程式內建初始值').trim(),
            customizedByTeacher: true,
            steps: cleanSteps
          };
        });
        currentTeacherTraceScenarioIdx = 0;
        renderTeacherTraceSummary();
        appliedParts.push('第三關邏輯詠唱戰 ' + draftTraceScenarios.length + ' 組');
      }

      // 套用第四關機器人尋寶導航調整，並透過自動路徑校正＋模擬驗證確保 100% 可通關（絕不靜默還原成預設題庫）
      if ((scope === 'all' || scope === 's4') && Array.isArray(aiData.robotMazes) && aiData.robotMazes.length > 0) {
        const prevMazes = Array.isArray(currentDraft.robotMazes) && currentDraft.robotMazes.length > 0
          ? currentDraft.robotMazes
          : DEFAULT_CONFIG.robotMazes;
        let s4UpdatedCount = 0;
        let s4RepairedCount = 0;

        draftRobotMazes = aiData.robotMazes.slice(0, 3).map(function(mz, idx) {
          const prevMz = prevMazes[idx] || DEFAULT_CONFIG.robotMazes[idx % 3];
          const cleanMz = normalizeRobotMazeConfig({
            mode: 'relational_mcq',
            title: String(mz.title || ('第 ' + (idx + 1) + ' 題尋寶')).trim(),
            description: String(mz.description || '').trim(),
            gridSize: 5,
            start: {
              r: Math.max(0, Math.min(4, Number(mz.start && mz.start.r) || 0)),
              c: Math.max(0, Math.min(4, Number(mz.start && mz.start.c) || 0)),
              dir: ['U', 'R', 'D', 'L'].includes(mz.start && mz.start.dir) ? mz.start.dir : 'U'
            },
            goal: {
              r: Math.max(0, Math.min(4, Number(mz.goal && mz.goal.r) || 0)),
              c: Math.max(0, Math.min(4, Number(mz.goal && mz.goal.c) || 0))
            },
            traps: (Array.isArray(mz.traps) ? mz.traps : []).map(function(t) {
              return { r: Math.max(0, Math.min(4, Number(t.r) || 0)), c: Math.max(0, Math.min(4, Number(t.c) || 0)) };
            }),
            gems: (Array.isArray(mz.gems) ? mz.gems : []).map(function(g) {
              return { r: Math.max(0, Math.min(4, Number(g.r) || 0)), c: Math.max(0, Math.min(4, Number(g.c) || 0)) };
            }),
            codeLines: Array.isArray(mz.codeLines) && mz.codeLines.length > 0 ? mz.codeLines : prevMz.codeLines.slice(),
            choices: Array.isArray(mz.choices) && mz.choices.length > 0 ? mz.choices : prevMz.choices,
            explanation: String(mz.explanation || '').trim()
          }, idx);

          const repaired = autoRepairRobotMaze(cleanMz);
          if (repaired.ok) {
            s4UpdatedCount++;
            if (repaired.repaired) s4RepairedCount++;
            ensureDistinctStartAndGoal(repaired.maze);
            return repaired.maze;
          }
          warningParts.push('第四關第 ' + (idx + 1) + ' 題模擬未通過（' + repaired.message + '），已保留原題');
          return JSON.parse(JSON.stringify(prevMz));
        });

        while (draftRobotMazes.length < 3) {
          const fillIdx = draftRobotMazes.length;
          draftRobotMazes.push(JSON.parse(JSON.stringify(prevMazes[fillIdx] || DEFAULT_CONFIG.robotMazes[fillIdx])));
        }
        draftRobotMaze = draftRobotMazes[0];
        loadTeacherMazeEditorByIndex(currentTeacherMazeEditIdx);
        if (s4UpdatedCount > 0) {
          appliedParts.push('第四關機器人尋寶 ' + s4UpdatedCount + '/3 題' + (s4RepairedCount > 0 ? '（自動校正路線 ' + s4RepairedCount + ' 題）' : ''));
        }
      }

      // 套用各關卡文字說明調整
      if ((scope === 'all' || scope === 'instructions') && aiData.stageInstructions) {
        if (aiData.stageInstructions.s1) document.getElementById('t-inst-s1').value = aiData.stageInstructions.s1;
        if (aiData.stageInstructions.s2) document.getElementById('t-inst-s2').value = aiData.stageInstructions.s2;
        if (aiData.stageInstructions.s3) document.getElementById('t-inst-s3').value = aiData.stageInstructions.s3;
        if (aiData.stageInstructions.s4) document.getElementById('t-inst-s4').value = aiData.stageInstructions.s4;
        appliedParts.push('各關卡文字說明');
      }

      aiMsg.style.background = '';
      aiMsg.style.border = '';
      aiMsg.style.color = '';

      if (appliedParts.length === 0) {
        aiMsg.className = 'feedback fb-err';
        aiMsg.innerHTML = '⚠️ <strong>本次 AI 調整未能套用至表單（已保留原本題目）：</strong>' +
          escapeHtml(warningParts.join('；') || 'AI 未產生可套用的有效變更，請換個說法或簡化提示詞後重試。');
        aiMsg.classList.remove('hidden');
      } else {
        teacherManualEdited = true;
        if (undoBtn) undoBtn.classList.remove('hidden');
        aiMsg.className = 'feedback fb-ok';
        const warnHtml = warningParts.length > 0
          ? '<div style="margin-top:6px; color:#fde68a;">⚠️ 注意：' + escapeHtml(warningParts.join('；')) + '</div>'
          : '';
        aiMsg.innerHTML =
          '✅ <strong>AI 題目調整完成！</strong>' + escapeHtml(aiData.summary || '') +
          '<div style="margin-top:6px; font-size:0.9rem; color:#bbf7d0;">📋 實際已更新：' + escapeHtml(appliedParts.join('、')) + '</div>' +
          warnHtml +
          '<div style="margin-top:6px; font-size:0.88rem; color:#fef08a;">📌 提醒：目前僅套用至下方草稿表單，確認後請記得點擊頁面最下方「🚀 儲存並發布至全班」才會同步給學生！</div>';
        aiMsg.classList.remove('hidden');
      }
    } catch (err) {
      aiMsg.style.background = '';
      aiMsg.style.border = '';
      aiMsg.style.color = '';
      showInlineError(
        aiMsg,
        '❌ AI 調整失敗（' + err.message + '）。若是在 Google Apps Script 正式網頁操作，請點擊右上角「🔑 API Key 設定」填入有效的 Gemini API Key 後重試。'
      );
    } finally {
      aiBtn.disabled = false;
      aiBtn.textContent = '✨ 依提示詞 AI 調整題目';
    }
  }

  function undoLastAiAdjust() {
    if (!lastBeforeAiSnapshot) return;
    initTeacherForm(lastBeforeAiSnapshot);
    teacherManualEdited = true;
    const aiMsg = document.getElementById('t-ai-msg');
    const undoBtn = document.getElementById('btn-ai-undo');
    if (undoBtn) undoBtn.classList.add('hidden');
    if (aiMsg) {
      aiMsg.className = 'feedback fb-ok';
      aiMsg.textContent = '↩ 已復原至上一次 AI 調整前的題目內容！';
      aiMsg.classList.remove('hidden');
    }
    lastBeforeAiSnapshot = null;
  }

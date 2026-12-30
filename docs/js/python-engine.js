/* ================= Python 語法解析、運算式直譯、追蹤與迷宮模擬引擎 ================= */
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------- 程式碼解析輔助：註解清理、縮排偵測與語法 Token 定位 ---------- */

  function stripPythonInlineComment(line) {
    const s = String(line || '');
    let inQuote = null;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQuote) {
        if (ch === '\\' && i + 1 < s.length) {
          i++;
        } else if (ch === inQuote) {
          inQuote = null;
        }
      } else if (ch === '"' || ch === "'") {
        inQuote = ch;
      } else if (ch === '#') {
        return s.slice(0, i).trimEnd();
      }
    }
    return s;
  }

  function detectIndentUnit(rawCodeOrLines) {
    const lines = Array.isArray(rawCodeOrLines)
      ? rawCodeOrLines
      : String(rawCodeOrLines || '').split('\n');
    const indents = [];
    lines.forEach(function(raw) {
      const normalized = String(raw || '').replace(/\t/g, '    ');
      const trimmed = normalized.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const spaces = normalized.match(/^ */)[0].length;
      if (spaces > 0) indents.push(spaces);
    });
    if (indents.length === 0) return 4;
    function gcd(a, b) {
      let x = Math.abs(a), y = Math.abs(b);
      while (y) { const t = y; y = x % y; x = t; }
      return x;
    }
    let unit = indents[0];
    for (let i = 1; i < indents.length; i++) {
      unit = gcd(unit, indents[i]);
    }
    if (unit < 2) {
      const minPos = Math.min.apply(null, indents);
      return minPos >= 2 ? minPos : 2;
    }
    return unit;
  }

  function findPythonTokenSpan(trimmedLine, token, startFrom) {
    const s = String(trimmedLine || '');
    const tok = String(token || '');
    if (!tok) return null;
    const isWordToken = /^[a-zA-Z_]\w*$/.test(tok);
    const from = Math.max(0, startFrom || 0);
    let inQuote = null;

    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQuote) {
        if (ch === '\\' && i + 1 < s.length) {
          i++;
        } else if (ch === inQuote) {
          inQuote = null;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch;
        continue;
      }
      if (ch === '#') break;
      if (i < from) continue;

      if (s.slice(i, i + tok.length) === tok) {
        const prevCh = i > 0 ? s[i - 1] : '';
        const nextCh = i + tok.length < s.length ? s[i + tok.length] : '';
        if (isWordToken) {
          if (/[a-zA-Z0-9_]/.test(prevCh) || /[a-zA-Z0-9_]/.test(nextCh)) {
            continue;
          }
        } else {
          // 避免單字元運算子誤配雙字元運算子（例如 < 誤配 <=、* 誤配 **、= 誤配 == / != / <= / >=）
          if (tok === '<' && (nextCh === '=' || nextCh === '<' || prevCh === '<')) continue;
          if (tok === '>' && (nextCh === '=' || nextCh === '>' || prevCh === '>')) continue;
          if (tok === '*' && (prevCh === '*' || nextCh === '*' || nextCh === '=')) continue;
          if (tok === '/' && (prevCh === '/' || nextCh === '/' || nextCh === '=')) continue;
          if (tok === '=' && ('=!<>+-*/%'.includes(prevCh) || nextCh === '=')) continue;
          if (tok === '%' && nextCh === '=') continue;
        }
        return { start: i, end: i + tok.length };
      }
    }
    return null;
  }


  function parseCodeLines(rawCode) {
    const indentUnit = detectIndentUnit(rawCode);
    return String(rawCode || '').split('\n')
      .filter(function(line) { return line.trim().length > 0 && !line.trim().startsWith('#'); })
      .map(function(line) {
        const normalized = line.replace(/\t/g, '    ');
        const leadingSpaces = normalized.match(/^ */)[0].length;
        return {
          text: normalized.trim(),
          indent: Math.floor(leadingSpaces / indentUnit)
        };
      });
  }

  /**
   * 靜態分析同縮排相鄰且彼此無資料相依的獨立指派語句（例如 height=input 與 weight=input、total=0 與 count=0）
   * 讓第二關 Parsons 重組在等價順序下不會誤判扣分
   */
  function computeCommutativeGroups(lines) {
    const BUILTINS_AND_KW = new Set([
      'int', 'float', 'str', 'bool', 'input', 'print', 'len', 'abs', 'round',
      'min', 'max', 'sum', 'range', 'list', 'dict', 'set', 'tuple',
      'True', 'False', 'None', 'and', 'or', 'not', 'in', 'is'
    ]);

    function analyzeSimpleAssign(text) {
      const clean = stripPythonInlineComment(text).trim();
      if (!clean || clean.endsWith(':')) return null;
      if (/^(if|elif|else|for|while|def|class|return|break|continue|import|from|pass|print)\b/.test(clean)) return null;
      const m = clean.match(/^([a-zA-Z_]\w*)\s*=(?!=)\s*(.+)$/);
      if (!m) return null;
      const lhs = m[1];
      const rhs = m[2];
      // 去除字串字面值後抽取 RHS 參考的變數識別字
      const rhsNoStr = rhs.replace(/f?"(?:\\.|[^"\\])*"|f?'(?:\\.|[^'\\])*'/g, ' ');
      const refs = new Set();
      const idMatches = rhsNoStr.match(/[a-zA-Z_]\w*/g) || [];
      idMatches.forEach(function(id) {
        if (!BUILTINS_AND_KW.has(id)) refs.add(id);
      });
      return { lhs: lhs, refs: refs };
    }

    const groups = [];
    let i = 0;
    while (i < lines.length) {
      const firstInfo = analyzeSimpleAssign(lines[i].text);
      if (!firstInfo) {
        groups.push({ start: i, end: i, commutative: false });
        i++;
        continue;
      }
      const groupLhs = new Set([firstInfo.lhs]);
      const groupRefs = new Set(firstInfo.refs);
      let end = i;
      let j = i + 1;
      while (j < lines.length && lines[j].indent === lines[i].indent) {
        const nextInfo = analyzeSimpleAssign(lines[j].text);
        if (!nextInfo) break;
        // 不可重複指派同一變數，且不可互為資料相依
        if (groupLhs.has(nextInfo.lhs) || groupRefs.has(nextInfo.lhs)) break;
        let dependsOnGroup = false;
        nextInfo.refs.forEach(function(r) {
          if (groupLhs.has(r)) dependsOnGroup = true;
        });
        if (dependsOnGroup) break;
        groupLhs.add(nextInfo.lhs);
        nextInfo.refs.forEach(function(r) { groupRefs.add(r); });
        end = j;
        j++;
      }
      groups.push({ start: i, end: end, commutative: end > i });
      i = end + 1;
    }
    return groups;
  }


  function simulateRobotProgram(mazeCfg, programLines) {
    const size = (mazeCfg && mazeCfg.gridSize) || 5;
    const trapSet = new Set(((mazeCfg && mazeCfg.traps) || []).map(function(t) { return t.r + ',' + t.c; }));
    const gemSet = new Set(((mazeCfg && mazeCfg.gems) || []).map(function(g) { return g.r + ',' + g.c; }));
    const goalObj = (mazeCfg && mazeCfg.goal) || { r: 0, c: 0 };
    const startObj = (mazeCfg && mazeCfg.start) || { r: 4, c: 0, dir: 'U' };
    const goalKey = goalObj.r + ',' + goalObj.c;

    let r = Number(startObj.r) || 0;
    let c = Number(startObj.c) || 0;
    let dir = startObj.dir || 'U';
    const collectedGems = new Set();
    const startKey = r + ',' + c;
    if (gemSet.has(startKey)) collectedGems.add(startKey);

    const frames = [{
      r: r,
      c: c,
      dir: dir,
      status: 'start',
      lineIndex: -1,
      collectedGems: Array.from(collectedGems),
      justCollectedGem: gemSet.has(startKey)
    }];

    const inputItems = Array.isArray(programLines) ? programLines : [];
    const rawStrings = inputItems.map(function(item) {
      if (typeof item === 'string') return item;
      const indentLevel = Math.max(0, Number(item && item.indent) || 0);
      return '    '.repeat(indentLevel) + String((item && item.text) || '').trim();
    });

    const mazeIndentUnit = detectIndentUnit(rawStrings);
    const parsed = [];
    rawStrings.forEach(function(raw, origIdx) {
      const normalized = String(raw || '').replace(/\t/g, '    ');
      const cleaned = stripPythonInlineComment(normalized).trim();
      if (!cleaned || cleaned.startsWith('#')) return;
      parsed.push({
        origIdx: origIdx,
        indent: Math.floor((normalized.match(/^ */)[0].length) / mazeIndentUnit),
        text: cleaned
      });
    });

    if (parsed.length === 0) {
      return {
        frames: frames,
        finalPos: frames[0],
        haltedReason: 'empty',
        errorLineIndex: -1,
        collectedGems: Array.from(collectedGems),
        totalGems: gemSet.size,
        allGemsCollected: gemSet.size === 0,
        reachedGoal: false,
        missionComplete: false
      };
    }

    const env = {};
    let haltedReason = '';
    let errorLineIndex = -1;
    let totalActionSteps = 0;
    const MAX_ACTION_STEPS = 80;

    function turnRight(d) {
      return d === 'U' ? 'R' : (d === 'R' ? 'D' : (d === 'D' ? 'L' : 'U'));
    }
    function turnLeft(d) {
      return d === 'U' ? 'L' : (d === 'L' ? 'D' : (d === 'D' ? 'R' : 'U'));
    }
    function stepForward(steps, lineIdx) {
      const parsedNum = Number(steps);
      if (!Number.isFinite(parsedNum) || parsedNum <= 0) return;
      const count = Math.max(0, Math.min(10, Math.trunc(parsedNum)));
      for (let s = 0; s < count; s++) {
        if (haltedReason) return;
        totalActionSteps++;
        if (totalActionSteps > MAX_ACTION_STEPS) {
          haltedReason = 'limit';
          errorLineIndex = lineIdx;
          return;
        }
        const nr = r + (dir === 'U' ? -1 : (dir === 'D' ? 1 : 0));
        const nc = c + (dir === 'R' ? 1 : (dir === 'L' ? -1 : 0));
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
          haltedReason = 'wall';
          errorLineIndex = lineIdx;
          frames.push({
            r: r,
            c: c,
            dir: dir,
            status: 'wall',
            lineIndex: lineIdx,
            collectedGems: Array.from(collectedGems),
            justCollectedGem: false
          });
          return;
        }
        r = nr;
        c = nc;
        const key = r + ',' + c;
        if (trapSet.has(key)) {
          haltedReason = 'trap';
          errorLineIndex = lineIdx;
          frames.push({
            r: r,
            c: c,
            dir: dir,
            status: 'trap',
            lineIndex: lineIdx,
            collectedGems: Array.from(collectedGems),
            justCollectedGem: false
          });
          return;
        }
        let justCollected = false;
        if (gemSet.has(key) && !collectedGems.has(key)) {
          collectedGems.add(key);
          justCollected = true;
        }
        const stepStatus = justCollected ? 'gem' : (key === goalKey ? 'goal' : 'move');
        frames.push({
          r: r,
          c: c,
          dir: dir,
          status: stepStatus,
          lineIndex: lineIdx,
          collectedGems: Array.from(collectedGems),
          justCollectedGem: justCollected
        });
      }
    }

    function execBlock(startIdx, baseIndent) {
      let i = startIdx;
      let lastIfMatched = false;

      while (i < parsed.length && !haltedReason) {
        const line = parsed[i];
        if (line.indent < baseIndent) break;
        if (line.indent > baseIndent) {
          haltedReason = 'indent';
          errorLineIndex = line.origIdx;
          return;
        }

        const t = line.text;
        const lineIdx = line.origIdx;
        if (t === 'break') return 'break';
        if (t === 'continue') return 'continue';

        if (t.startsWith('if ') && t.endsWith(':')) {
          const cond = t.slice(3, -1).trim();
          let res = false;
          try { res = Boolean(safeEvalPythonExpr(cond, env)); } catch (e) {}
          lastIfMatched = res;
          i++;
          if (i >= parsed.length || parsed[i].indent <= baseIndent) {
            haltedReason = 'indent';
            errorLineIndex = lineIdx;
            return null;
          }
          let flowSig = null;
          if (res) flowSig = execBlock(i, baseIndent + 1);
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
          if (flowSig) return flowSig;
        } else if (t.startsWith('elif ') && t.endsWith(':')) {
          const cond = t.slice(5, -1).trim();
          let res = false;
          if (!lastIfMatched) {
            try { res = Boolean(safeEvalPythonExpr(cond, env)); } catch (e) {}
            if (res) lastIfMatched = true;
          }
          i++;
          if (i >= parsed.length || parsed[i].indent <= baseIndent) {
            haltedReason = 'indent';
            errorLineIndex = lineIdx;
            return null;
          }
          let flowSig = null;
          if (res) flowSig = execBlock(i, baseIndent + 1);
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
          if (flowSig) return flowSig;
        } else if (t === 'else:') {
          const enterElse = !lastIfMatched;
          i++;
          if (i >= parsed.length || parsed[i].indent <= baseIndent) {
            haltedReason = 'indent';
            errorLineIndex = lineIdx;
            return null;
          }
          let flowSig = null;
          if (enterElse) flowSig = execBlock(i, baseIndent + 1);
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
          if (flowSig) return flowSig;
        } else if (t.startsWith('for ') && t.includes('range(') && t.endsWith(':')) {
          const m = t.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+range\(([^)]+)\):/);
          i++;
          if (i >= parsed.length || parsed[i].indent <= baseIndent) {
            haltedReason = 'indent';
            errorLineIndex = lineIdx;
            return null;
          }
          if (m) {
            const loopVar = m[1];
            const args = m[2].split(',').map(function(a) { return Number(safeEvalPythonExpr(a.trim(), env)); });
            let start = 0, end = 0, step = 1;
            if (args.length === 1) end = args[0];
            else if (args.length === 2) { start = args[0]; end = args[1]; }
            else if (args.length >= 3) { start = args[0]; end = args[1]; step = args[2]; }
            if (step !== 0) {
              let guard = 0;
              for (let v = start; step > 0 ? v < end : v > end; v += step) {
                if (haltedReason || guard++ >= 30) break;
                env[loopVar] = v;
                const sig = execBlock(i, baseIndent + 1);
                if (sig === 'break') break;
              }
            }
          }
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
        } else if (t.startsWith('while ') && t.endsWith(':')) {
          const cond = t.slice(6, -1).trim();
          i++;
          if (i >= parsed.length || parsed[i].indent <= baseIndent) {
            haltedReason = 'indent';
            errorLineIndex = lineIdx;
            return null;
          }
          let guard = 0;
          while (!haltedReason && guard < 30) {
            let condOk = false;
            try { condOk = Boolean(safeEvalPythonExpr(cond, env)); } catch (e) {}
            if (!condOk) break;
            guard++;
            const sig = execBlock(i, baseIndent + 1);
            if (sig === 'break') break;
          }
          if (!haltedReason && guard >= 30) {
            let stillTrue = false;
            try { stillTrue = Boolean(safeEvalPythonExpr(cond, env)); } catch (e) {}
            if (stillTrue) {
              haltedReason = 'limit';
              errorLineIndex = lineIdx;
              return null;
            }
          }
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
        } else if (t.startsWith('前進') || /^(?:move_forward|forward)\s*\(/.test(t)) {
          let stepsVal = 1;
          const mFn = t.match(/^(?:前進|move_forward|forward)\s*\(([^)]*)\)/);
          const mZh = t.match(/^前進\s+(.+?)\s*格(?:\s*\(\s*\))?$/);
          if (mFn && mFn[1].trim()) {
            try { stepsVal = Number(safeEvalPythonExpr(mFn[1].trim(), env)); } catch (e) { stepsVal = 1; }
          } else if (mZh && mZh[1].trim()) {
            try { stepsVal = Number(safeEvalPythonExpr(mZh[1].trim(), env)); } catch (e) { stepsVal = 1; }
          } else {
            const mNum = t.match(/(\d+)/);
            if (mNum) stepsVal = Number(mNum[1]);
          }
          stepForward(stepsVal, lineIdx);
          i++;
        } else if (t.startsWith('右轉') || /^turn_right\s*\(/.test(t)) {
          totalActionSteps++;
          dir = turnRight(dir);
          frames.push({
            r: r,
            c: c,
            dir: dir,
            status: 'turn',
            lineIndex: lineIdx,
            collectedGems: Array.from(collectedGems),
            justCollectedGem: false
          });
          i++;
        } else if (t.startsWith('左轉') || /^turn_left\s*\(/.test(t)) {
          totalActionSteps++;
          dir = turnLeft(dir);
          frames.push({
            r: r,
            c: c,
            dir: dir,
            status: 'turn',
            lineIndex: lineIdx,
            collectedGems: Array.from(collectedGems),
            justCollectedGem: false
          });
          i++;
        } else if (/^[a-zA-Z_]\w*\s*(\+=|-=|\*=|\/=|\/\/=|%=|=)(?!=)/.test(t)) {
          const mAssign = t.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=|\/\/=|%=|=)\s*(.+)$/);
          if (mAssign) {
            const varName = mAssign[1];
            const assignOp = mAssign[2];
            const rhs = mAssign[3].trim();
            const prevVal = Object.prototype.hasOwnProperty.call(env, varName) ? env[varName] : 0;
            try {
              const rhsVal = safeEvalPythonExpr(rhs, env);
              let val = rhsVal;
              if (assignOp === '+=') val = prevVal + rhsVal;
              else if (assignOp === '-=') val = prevVal - rhsVal;
              else if (assignOp === '*=') val = prevVal * rhsVal;
              else if (assignOp === '/=') val = rhsVal === 0 ? 0 : (prevVal / rhsVal);
              else if (assignOp === '//=') val = rhsVal === 0 ? 0 : Math.floor(prevVal / rhsVal);
              else if (assignOp === '%=') val = rhsVal === 0 ? 0 : (((prevVal % rhsVal) + rhsVal) % rhsVal);
              env[varName] = val;
            } catch (e) {}
          }
          i++;
        } else {
          i++;
        }
      }
    }

    execBlock(0, 0);
    const finalFrame = frames[frames.length - 1];
    const reachedGoal = (!haltedReason && (finalFrame.r + ',' + finalFrame.c) === goalKey);
    const allGemsCollected = collectedGems.size === gemSet.size;
    return {
      frames: frames,
      finalPos: finalFrame,
      haltedReason: haltedReason,
      errorLineIndex: errorLineIndex,
      collectedGems: Array.from(collectedGems),
      totalGems: gemSet.size,
      allGemsCollected: allGemsCollected,
      reachedGoal: reachedGoal,
      missionComplete: reachedGoal && allGemsCollected
    };
  }

  const VALID_RELATIONAL_OPS = ['>', '<', '>=', '<=', '==', '!='];

  function applyMazeChoiceOpsToLines(mazeCfg, selectedOps) {
    const rawLines = ((mazeCfg && mazeCfg.codeLines) || []).slice();
    const choices = Array.isArray(mazeCfg && mazeCfg.choices) ? mazeCfg.choices : [];
    const opsArr = Array.isArray(selectedOps) ? selectedOps : [selectedOps];

    if (choices.length > 0) {
      choices.forEach(function(ch, cIdx) {
        const lineIdx = Number(ch && ch.lineIndex);
        if (!Number.isInteger(lineIdx) || lineIdx < 0 || lineIdx >= rawLines.length) return;
        const chosen = opsArr[cIdx] != null ? String(opsArr[cIdx]).trim() : '';
        if (!chosen) return;
        const line = String(rawLines[lineIdx] || '');
        const ph = String((ch && ch.placeholder) || '___');
        if (line.includes(ph)) {
          rawLines[lineIdx] = line.replace(ph, chosen);
          return;
        }
        const origTok = String((ch && ch.correctOp) || '').trim();
        if (origTok) {
          const span = findPythonTokenSpan(line, origTok, 0);
          if (span) {
            rawLines[lineIdx] = line.slice(0, span.start) + chosen + line.slice(span.end);
            return;
          }
        }
        const mOp = line.match(/(<=|>=|==|!=|<|>)/);
        if (mOp) {
          rawLines[lineIdx] = line.replace(mOp[0], chosen);
        }
      });
      return rawLines;
    }

    const fixIdx = Number((mazeCfg && mazeCfg.fixLineIndex) || 0);
    const bugTok = String((mazeCfg && mazeCfg.bugToken) || '<');
    const chosenOperator = opsArr[0];
    return rawLines.map(function(line, idx) {
      if (chosenOperator != null && idx === fixIdx) {
        const span = findPythonTokenSpan(line, bugTok, 0);
        if (span) {
          return line.slice(0, span.start) + chosenOperator + line.slice(span.end);
        }
        if (line.includes(bugTok)) {
          return line.replace(bugTok, chosenOperator);
        }
      }
      return line;
    });
  }

  function simulateRobotChoices(mazeCfg, selectedOps) {
    const rawLines = applyMazeChoiceOpsToLines(mazeCfg, selectedOps);
    return simulateRobotProgram(mazeCfg, rawLines);
  }

  function simulateRobotPath(mazeCfg, chosenOperator) {
    return simulateRobotChoices(mazeCfg, [chosenOperator]);
  }

  /**
   * 驗證並自動修復 AI 生成的第四關機器人尋寶題：
   * - 保留 AI 設計的單元程式碼、情境與選擇題
   * - 若因陷阱擋路或起點座標些微偏移撞牆，自動移開擋路陷阱／平移起終點並校正寶石與終點
   * - 若程式碼確實無法執行（如縮排錯誤、無窮迴圈或完全未移動），回傳 ok: false 與原因供上層回報教師
   */
  function autoRepairRobotMaze(mazeObj) {
    if (!mazeObj || typeof mazeObj !== 'object') {
      return { ok: false, reason: 'empty', message: '題目資料為空' };
    }
    const cleanMz = JSON.parse(JSON.stringify(mazeObj));
    const size = Number(cleanMz.gridSize) || 5;
    cleanMz.gridSize = size;
    const choices = Array.isArray(cleanMz.choices) ? cleanMz.choices : [];
    if (choices.length === 0) {
      return { ok: false, reason: 'no_choices', message: '缺少選擇題設定' };
    }
    const correctOps = choices.map(function(ch) { return String(ch.correctOp || '').trim(); });
    const repairNotes = [];

    let simCheck = simulateRobotChoices(cleanMz, correctOps);

    // 1. 若僅因陷阱擋路，改以無陷阱重跑並稍後移除擋路陷阱
    if (simCheck.haltedReason === 'trap') {
      const noTrapMz = Object.assign({}, cleanMz, { traps: [] });
      const retrySim = simulateRobotChoices(noTrapMz, correctOps);
      if (!retrySim.haltedReason && retrySim.finalPos &&
          (retrySim.finalPos.r !== cleanMz.start.r || retrySim.finalPos.c !== cleanMz.start.c)) {
        simCheck = retrySim;
        repairNotes.push('已移除擋路的陷阱座標');
      }
    }

    // 2. 若撞牆（超界），嘗試在 5x5 內尋找最接近原起點的合法起點位置，並同步平移陷阱與寶石
    if (simCheck.haltedReason === 'wall') {
      const origR = Number(cleanMz.start && cleanMz.start.r) || 0;
      const origC = Number(cleanMz.start && cleanMz.start.c) || 0;
      const origDir = (cleanMz.start && cleanMz.start.dir) || 'U';
      const candidates = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (r === origR && c === origC) continue;
          candidates.push({ r: r, c: c, dist: Math.abs(r - origR) + Math.abs(c - origC) });
        }
      }
      candidates.sort(function(a, b) { return a.dist - b.dist; });

      for (let k = 0; k < candidates.length; k++) {
        const cand = candidates[k];
        const testMz = Object.assign({}, cleanMz, {
          start: { r: cand.r, c: cand.c, dir: origDir },
          traps: []
        });
        const testSim = simulateRobotChoices(testMz, correctOps);
        if (!testSim.haltedReason && testSim.finalPos &&
            (testSim.finalPos.r !== cand.r || testSim.finalPos.c !== cand.c)) {
          const dr = cand.r - origR;
          const dc = cand.c - origC;
          cleanMz.start = { r: cand.r, c: cand.c, dir: origDir };
          cleanMz.traps = (cleanMz.traps || [])
            .map(function(t) { return { r: t.r + dr, c: t.c + dc }; })
            .filter(function(t) { return t.r >= 0 && t.r < size && t.c >= 0 && t.c < size; });
          cleanMz.gems = (cleanMz.gems || [])
            .map(function(g) { return { r: g.r + dr, c: g.c + dc }; })
            .filter(function(g) { return g.r >= 0 && g.r < size && g.c >= 0 && g.c < size; });
          simCheck = testSim;
          repairNotes.push('已自動平移起終點座標避免撞牆');
          break;
        }
      }
    }

    if (simCheck.haltedReason) {
      const reasonMap = {
        wall: '機器人路徑超出 5×5 邊界（撞牆）',
        trap: '機器人路線踩到陷阱',
        indent: '程式碼縮排語法不合法',
        limit: '迴圈超過步數上限（疑似無窮迴圈）',
        empty: '導航程式碼為空'
      };
      return {
        ok: false,
        reason: simCheck.haltedReason,
        message: reasonMap[simCheck.haltedReason] || ('模擬失敗：' + simCheck.haltedReason)
      };
    }

    if (!simCheck.finalPos ||
        (simCheck.finalPos.r === cleanMz.start.r && simCheck.finalPos.c === cleanMz.start.c)) {
      return {
        ok: false,
        reason: 'no_movement',
        message: '代入正確答案後機器人原地停在起點未移動'
      };
    }

    // 3. 依模擬終點校正 goal、清掉路徑上的陷阱、確保所有寶石位於路徑上
    if (cleanMz.goal.r !== simCheck.finalPos.r || cleanMz.goal.c !== simCheck.finalPos.c) {
      cleanMz.goal = { r: simCheck.finalPos.r, c: simCheck.finalPos.c };
      repairNotes.push('已對齊模擬終點座標');
    }

    const visitedSet = new Set(simCheck.frames.map(function(f) { return f.r + ',' + f.c; }));
    const startKey = cleanMz.start.r + ',' + cleanMz.start.c;
    const goalKey = cleanMz.goal.r + ',' + cleanMz.goal.c;

    const origTrapCount = (cleanMz.traps || []).length;
    cleanMz.traps = (cleanMz.traps || []).filter(function(t) {
      const k = t.r + ',' + t.c;
      return t.r >= 0 && t.r < size && t.c >= 0 && t.c < size && !visitedSet.has(k);
    });
    if (cleanMz.traps.length < origTrapCount && repairNotes.indexOf('已移除擋路的陷阱座標') === -1) {
      repairNotes.push('已移除擋路的陷阱座標');
    }

    // 若移除後完全沒陷阱，在路徑旁安全空格補上最多 3 個陷阱維持遊戲視覺張力
    if (cleanMz.traps.length === 0) {
      const trapSet = new Set();
      for (let r = 0; r < size && cleanMz.traps.length < 3; r++) {
        for (let c = 0; c < size && cleanMz.traps.length < 3; c++) {
          const k = r + ',' + c;
          if (visitedSet.has(k) || trapSet.has(k)) continue;
          const nearPath = visitedSet.has((r - 1) + ',' + c) || visitedSet.has((r + 1) + ',' + c) ||
            visitedSet.has(r + ',' + (c - 1)) || visitedSet.has(r + ',' + (c + 1));
          if (nearPath) {
            trapSet.add(k);
            cleanMz.traps.push({ r: r, c: c });
          }
        }
      }
    }

    const validGems = (cleanMz.gems || []).filter(function(g) {
      const k = g.r + ',' + g.c;
      return k !== startKey && k !== goalKey && visitedSet.has(k);
    });
    if (validGems.length > 0) {
      cleanMz.gems = validGems;
    } else {
      const midCells = [];
      simCheck.frames.forEach(function(f) {
        const k = f.r + ',' + f.c;
        if (k !== startKey && k !== goalKey && !midCells.some(function(m) { return m.r === f.r && m.c === f.c; })) {
          midCells.push({ r: f.r, c: f.c });
        }
      });
      if (midCells.length >= 2) {
        cleanMz.gems = [midCells[Math.floor(midCells.length / 3)], midCells[Math.floor((midCells.length * 2) / 3)]];
      } else if (midCells.length === 1) {
        cleanMz.gems = [midCells[0]];
      } else {
        cleanMz.gems = [];
      }
    }

    // 4. 最終複驗：確保代入正確答案後 100% 達成 missionComplete
    const finalSim = simulateRobotChoices(cleanMz, correctOps);
    if (!finalSim.missionComplete) {
      return {
        ok: false,
        reason: finalSim.haltedReason || 'incomplete',
        message: '校正後複驗仍無法完整抵達終點'
      };
    }

    return {
      ok: true,
      maze: cleanMz,
      repaired: repairNotes.length > 0,
      repairNotes: repairNotes
    };
  }


  function buildDynamicTraceAndMaze(lines) {
    const inputVars = [];
    lines.forEach(function(l) {
      const m = l.trim().match(/^([a-zA-Z_]\w*)\s*=\s*(?:int|float)?\s*\(?\s*input\(/);
      if (m) inputVars.push(m[1]);
    });

    const presetA = { height: 1.6, weight: 64, score: 85, n: 4, x: 10, a: 8, b: 3, num: 15, age: 16 };
    const presetB = { height: 1.7, weight: 50, score: 52, n: 5, x: 7, a: 12, b: 5, num: 9, age: 12 };

    const traceA = simulatePythonTrace(lines, inputVars, presetA, '測資 A：情境一');
    const traceB = simulatePythonTrace(lines, inputVars, presetB, '測資 B（平行變化題）：情境二');

    // 第四關：機器人尋寶導航 3 題漸進關卡（讓學生選擇程式碼控制機器人收齊寶石並抵達終點）
    const generatedMazes = JSON.parse(JSON.stringify(DEFAULT_CONFIG.robotMazes));

    return {
      traceScenarios: [traceA, traceB],
      robotMaze: generatedMazes[0],
      robotMazes: generatedMazes
    };
  }

  /* 安全純 JS Python 運算式計算器（不使用 eval / new Function，完全相容 GAS 嚴格安全政策） */
  function evalPythonFString(template, env) {
    return String(template || '').replace(/\{([^{}]+)\}/g, function(_, exprPart) {
      const colonIdx = exprPart.indexOf(':');
      const exprOnly = colonIdx !== -1 ? exprPart.slice(0, colonIdx).trim() : exprPart.trim();
      const fmtSpec = colonIdx !== -1 ? exprPart.slice(colonIdx + 1).trim() : '';
      const val = safeEvalPythonExpr(exprOnly, env);
      if (fmtSpec && typeof val === 'number') {
        const mDec = fmtSpec.match(/\.(\d+)f$/);
        if (mDec) return val.toFixed(Number(mDec[1]));
      }
      return String(val == null ? '' : val);
    });
  }

  function splitTopLevelArgs(argStr) {
    const args = [];
    let current = '';
    let depth = 0;
    let inQuote = null;
    for (let i = 0; i < argStr.length; i++) {
      const ch = argStr[i];
      if (inQuote) {
        current += ch;
        if (ch === '\\' && i + 1 < argStr.length) {
          current += argStr[++i];
        } else if (ch === inQuote) {
          inQuote = null;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch;
        current += ch;
      } else if (ch === '(' || ch === '[' || ch === '{') {
        depth++;
        current += ch;
      } else if (ch === ')' || ch === ']' || ch === '}') {
        depth = Math.max(0, depth - 1);
        current += ch;
      } else if (ch === ',' && depth === 0) {
        args.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) args.push(current.trim());
    return args;
  }

  function safeEvalPythonExpr(expr, env) {
    const tokens = [];
    let i = 0;
    const s = stripPythonInlineComment(String(expr || '')).trim();
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '#') break;
      // 支援 Python f-string（f"..." / f'...'）變數插值計算
      if ((ch === 'f' || ch === 'F') && (s[i + 1] === '"' || s[i + 1] === "'")) {
        const quote = s[i + 1];
        let rawStr = '';
        i += 2;
        while (i < s.length && s[i] !== quote) {
          if (s[i] === '\\' && i + 1 < s.length) {
            rawStr += s[i + 1];
            i += 2;
          } else {
            rawStr += s[i++];
          }
        }
        if (i < s.length) i++;
        tokens.push({ type: 'STR', value: evalPythonFString(rawStr, env) });
        continue;
      }
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let strVal = '';
        i++;
        while (i < s.length && s[i] !== quote) {
          if (s[i] === '\\' && i + 1 < s.length) {
            strVal += s[i + 1];
            i += 2;
          } else {
            strVal += s[i++];
          }
        }
        if (i < s.length) i++;
        tokens.push({ type: 'STR', value: strVal });
        continue;
      }
      if (/\d/.test(ch)) {
        let numStr = '';
        while (i < s.length && /[\d.]/.test(s[i])) {
          numStr += s[i++];
        }
        tokens.push({ type: 'NUM', value: Number(numStr) });
        continue;
      }
      const twoChar = s.slice(i, i + 2);
      if (['**', '//', '==', '!=', '<=', '>='].includes(twoChar)) {
        tokens.push({ type: 'OP', value: twoChar });
        i += 2;
        continue;
      }
      if ('+-*/%<>(),'.includes(ch)) {
        tokens.push({ type: 'OP', value: ch });
        i++;
        continue;
      }
      if (/[a-zA-Z_]/.test(ch)) {
        let ident = '';
        while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
          ident += s[i++];
        }
        if (ident === 'True') tokens.push({ type: 'BOOL', value: true });
        else if (ident === 'False') tokens.push({ type: 'BOOL', value: false });
        else if (ident === 'and' || ident === 'or' || ident === 'not') tokens.push({ type: 'OP', value: ident });
        else tokens.push({ type: 'VAR', value: ident });
        continue;
      }
      i++;
    }

    let pos = 0;
    function peek() { return tokens[pos]; }
    function consume() { return tokens[pos++]; }

    function parseOr() {
      let left = parseAnd();
      while (peek() && peek().type === 'OP' && peek().value === 'or') {
        consume();
        const right = parseAnd();
        left = Boolean(left || right);
      }
      return left;
    }

    function parseAnd() {
      let left = parseNot();
      while (peek() && peek().type === 'OP' && peek().value === 'and') {
        consume();
        const right = parseNot();
        left = Boolean(left && right);
      }
      return left;
    }

    function parseNot() {
      if (peek() && peek().type === 'OP' && peek().value === 'not') {
        consume();
        return !parseNot();
      }
      return parseCompare();
    }

    function parseCompare() {
      let left = parseAddSub();
      const cmpOps = ['==', '!=', '<', '<=', '>', '>='];
      if (!(peek() && peek().type === 'OP' && cmpOps.includes(peek().value))) {
        return left;
      }
      // 支援 Python 鏈式比較（例如 18.5 <= bmi < 24）
      let allTrue = true;
      while (peek() && peek().type === 'OP' && cmpOps.includes(peek().value)) {
        const op = consume().value;
        const right = parseAddSub();
        if (allTrue) {
          if (op === '==') allTrue = (left === right);
          else if (op === '!=') allTrue = (left !== right);
          else if (op === '<') allTrue = (left < right);
          else if (op === '<=') allTrue = (left <= right);
          else if (op === '>') allTrue = (left > right);
          else if (op === '>=') allTrue = (left >= right);
        }
        left = right;
      }
      return allTrue;
    }

    function parseAddSub() {
      let left = parseMulDiv();
      while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMulDiv();
        left = (op === '+') ? (left + right) : (left - right);
      }
      return left;
    }

    function parseMulDiv() {
      let left = parseUnary();
      while (peek() && peek().type === 'OP' && ['*', '/', '//', '%'].includes(peek().value)) {
        const op = consume().value;
        const right = parseUnary();
        if (op === '*') {
          // 支援 Python 字串重複（例如 "*" * i）
          if (typeof left === 'string' && typeof right === 'number') {
            left = left.repeat(Math.max(0, Math.min(200, Math.trunc(right))));
          } else if (typeof left === 'number' && typeof right === 'string') {
            left = right.repeat(Math.max(0, Math.min(200, Math.trunc(left))));
          } else {
            left = left * right;
          }
        } else if (op === '/') {
          left = right === 0 ? 0 : (left / right);
        } else if (op === '//') {
          left = right === 0 ? 0 : Math.floor(left / right);
        } else if (op === '%') {
          // 符合 Python 餘數語義（與除數同號）
          if (right === 0) {
            left = 0;
          } else {
            const modVal = ((left % right) + right) % right;
            left = modVal === 0 ? 0 : modVal;
          }
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'OP' && (peek().value === '-' || peek().value === '+')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : +val;
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePrimary();
      if (peek() && peek().type === 'OP' && peek().value === '**') {
        consume();
        const exp = parseUnary();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parsePrimary() {
      const tok = consume();
      if (!tok) return 0;
      if (tok.type === 'NUM' || tok.type === 'STR' || tok.type === 'BOOL') return tok.value;
      if (tok.type === 'VAR') {
        if (peek() && peek().type === 'OP' && peek().value === '(') {
          consume();
          const fnArgs = [];
          while (peek() && !(peek().type === 'OP' && peek().value === ')')) {
            const beforePos = pos;
            fnArgs.push(parseOr());
            if (peek() && peek().type === 'OP' && peek().value === ',') consume();
            else if (pos === beforePos) consume();
          }
          if (peek() && peek().type === 'OP' && peek().value === ')') consume();
          if (tok.value === 'int') return Math.trunc(Number(fnArgs[0] || 0));
          if (tok.value === 'float') return Number(fnArgs[0] || 0);
          if (tok.value === 'str') return String(fnArgs[0] == null ? '' : fnArgs[0]);
          if (tok.value === 'bool') return Boolean(fnArgs[0]);
          if (tok.value === 'abs') return Math.abs(Number(fnArgs[0] || 0));
          if (tok.value === 'len') return String(fnArgs[0] == null ? '' : fnArgs[0]).length;
          if (tok.value === 'max') return fnArgs.length > 0 ? Math.max.apply(null, fnArgs.map(Number)) : 0;
          if (tok.value === 'min') return fnArgs.length > 0 ? Math.min.apply(null, fnArgs.map(Number)) : 0;
          if (tok.value === 'round') {
            const num = Number(fnArgs[0] || 0);
            const digits = fnArgs.length > 1 ? Number(fnArgs[1]) : 0;
            const factor = Math.pow(10, digits);
            return Math.round(num * factor) / factor;
          }
          return fnArgs[0] !== undefined ? fnArgs[0] : 0;
        }
        return Object.prototype.hasOwnProperty.call(env, tok.value) ? env[tok.value] : 0;
      }
      if (tok.type === 'OP' && tok.value === '(') {
        const val = parseOr();
        if (peek() && peek().type === 'OP' && peek().value === ')') consume();
        return val;
      }
      return 0;
    }

    const res = parseOr();
    return res;
  }

  function formatTraceValue(val) {
    if (typeof val === 'number' && Number.isFinite(val) && !Number.isInteger(val)) {
      return Number(val.toFixed(2));
    }
    return val;
  }

  function shuffleTraceOptions(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function buildTraceNumberOptions(val) {
    const num = Number(val);
    const ansStr = String(val);
    const set = new Set([ansStr]);
    let step = 1;
    if (num !== 0 && Math.abs(num) >= 100 && num % 50 === 0) step = 50;
    else if (num !== 0 && Math.abs(num) >= 50 && num % 10 === 0) step = 10;
    else if (num !== 0 && Math.abs(num) >= 20 && num % 5 === 0) step = 5;
    else if (!Number.isInteger(num)) step = 2.5;

    const candidates = [num + step];
    if (num - step >= 0 || num < 0) candidates.push(num - step);
    candidates.push(num + step * 2);
    if (num !== 0) candidates.push(num * 2);
    else candidates.push(10, 50);
    candidates.push(num + 1, num + 2, Math.max(0, num - 1));

    for (let i = 0; i < candidates.length && set.size < 4; i++) {
      const c = candidates[i];
      if (!Number.isFinite(c)) continue;
      const formatted = Number.isInteger(c) ? String(c) : String(Number(c.toFixed(2)));
      if (formatted !== ansStr) set.add(formatted);
    }
    return shuffleTraceOptions(Array.from(set).slice(0, 4));
  }

  function buildTracePrintOptions(rawInner, outVal, env, codeStringLiterals) {
    if (typeof outVal === 'number') {
      return buildTraceNumberOptions(outVal);
    }
    const outStr = String(outVal);
    const set = new Set([outStr]);

    // 若為 f-string，針對插值變數製造具鑑別度的誘答選項（例如 off-by-one 與忘記寫 f）
    const fMatch = String(rawInner || '').trim().match(/^[fF](["'])([\s\S]*)\1$/);
    if (fMatch) {
      const tpl = fMatch[2];
      const exprVars = [];
      tpl.replace(/\{([^{}]+)\}/g, function(_, exprPart) {
        const name = exprPart.split(':')[0].trim();
        if (/^[a-zA-Z_]\w*$/.test(name) && typeof env[name] === 'number') {
          exprVars.push(name);
        }
      });

      if (exprVars.length > 0) {
        const targetVar = exprVars[exprVars.length - 1];
        const baseVal = Number(env[targetVar] || 0);
        let delta = 1;
        if (baseVal !== 0 && Math.abs(baseVal) >= 100 && baseVal % 50 === 0) delta = 50;
        else if (baseVal !== 0 && Math.abs(baseVal) >= 50 && baseVal % 10 === 0) delta = 10;
        else if (baseVal !== 0 && Math.abs(baseVal) >= 20 && baseVal % 5 === 0) delta = 5;

        const shifts = [delta, -delta, delta * 2, -baseVal];
        for (let k = 0; k < shifts.length && set.size < 3; k++) {
          const nextVal = baseVal + shifts[k];
          if (nextVal < 0 && baseVal >= 0) continue;
          const altEnv = Object.assign({}, env);
          altEnv[targetVar] = nextVal;
          const altStr = evalPythonFString(tpl, altEnv);
          if (altStr !== outStr) set.add(altStr);
        }
      }

      if (set.size < 4 && tpl !== outStr) set.add(tpl);
      if (set.size < 4) set.add('None');
      if (set.size < 4) set.add('0');
      return shuffleTraceOptions(Array.from(set).slice(0, 4));
    }

    (codeStringLiterals || []).forEach(function(lit) {
      if (set.size < 4 && lit && lit !== outStr) set.add(lit);
    });
    if (set.size < 4 && /^[a-zA-Z_]\w*$/.test(rawInner) && rawInner !== outStr) {
      set.add(rawInner);
    }
    ['None', '0', '無輸出'].forEach(function(fbVal) {
      if (set.size < 4 && fbVal !== outStr) set.add(fbVal);
    });
    return shuffleTraceOptions(Array.from(set).slice(0, 4));
  }

  function selectFiveTraceSteps(allEvents) {
    if (allEvents.length <= 5) {
      return allEvents.map(function(e) { return e.step; });
    }

    // 若事件充足，略過開頭單純常數初始化（例如 total = 0），把 5 回合留給核心運算、迴圈與輸出
    const nonInit = allEvents.filter(function(e) { return e.kind !== 'init'; });
    const pool = nonInit.length >= 5 ? nonInit : allEvents;
    if (pool.length <= 5) {
      return pool.map(function(e) { return e.step; });
    }

    const pickedIndices = new Set();
    // 1. 優先保留第一個迴圈標題題（訓練 range 次數判斷）
    const firstLoopIdx = pool.findIndex(function(e) { return e.kind === 'loop_header'; });
    if (firstLoopIdx !== -1) pickedIndices.add(firstLoopIdx);

    // 2. 優先保留最後一個事件（通常是最終 print 或最終變數結果）
    pickedIndices.add(pool.length - 1);

    // 3. 從中間事件中均勻取樣（優先挑選變數計算與條件判斷，避免連續重複問迴圈內 print）
    const needCount = 5 - pickedIndices.size;
    const middleAll = [];
    const middleCore = [];
    for (let i = 0; i < pool.length; i++) {
      if (pickedIndices.has(i)) continue;
      middleAll.push(i);
      if (pool[i].kind !== 'print' || pool[i].depth === 0) {
        middleCore.push(i);
      }
    }

    const sampleSource = middleCore.length >= needCount ? middleCore : middleAll;
    if (sampleSource.length <= needCount) {
      sampleSource.forEach(function(idx) { pickedIndices.add(idx); });
    } else if (needCount === 1) {
      pickedIndices.add(sampleSource[Math.floor(sampleSource.length / 2)]);
    } else {
      for (let k = 0; k < needCount; k++) {
        const pos = Math.round(k * (sampleSource.length - 1) / (needCount - 1));
        pickedIndices.add(sampleSource[pos]);
      }
    }

    for (let i = 0; i < pool.length && pickedIndices.size < 5; i++) {
      pickedIndices.add(i);
    }

    return Array.from(pickedIndices)
      .sort(function(a, b) { return a - b; })
      .slice(0, 5)
      .map(function(idx) { return pool[idx].step; });
  }

  function simulatePythonTrace(lines, inputVars, presetDict, title) {
    const env = {};
    const inputDescList = [];
    inputVars.forEach(function(v, idx) {
      const val = presetDict[v] !== undefined ? presetDict[v] : (idx === 0 ? 6 : 3);
      env[v] = val;
      inputDescList.push(v + ' = ' + val);
    });

    // 蒐集程式碼內非 input() 的字串常數，供字串題目作為貼合情境的誘答選項
    const codeStringLiterals = [];
    lines.forEach(function(raw) {
      const t = raw.trim();
      if (!t || t.startsWith('#') || t.includes('input(')) return;
      const matches = t.match(/["']([^"']+)["']/g) || [];
      matches.forEach(function(m) {
        const clean = m.slice(1, -1);
        if (clean && !clean.includes('{') && !codeStringLiterals.includes(clean)) {
          codeStringLiterals.push(clean);
        }
      });
    });

    const allEvents = [];
    const traceIndentUnit = detectIndentUnit(lines);
    const parsed = lines.map(function(raw, idx) {
      const normalized = raw.replace(/\t/g, '    ');
      return {
        idx: idx,
        indent: Math.floor((normalized.match(/^ */)[0].length) / traceIndentUnit),
        text: stripPythonInlineComment(normalized).trim()
      };
    }).filter(function(l) { return l.text && !l.text.startsWith('#'); });

    function pushEvent(kind, depth, stepObj) {
      if (allEvents.length < 80) {
        allEvents.push({ kind: kind, depth: depth, step: stepObj });
      }
    }

    function runBlock(startIdx, baseIndent, loopCtx) {
      let i = startIdx;
      let lastIfMatched = false;

      while (i < parsed.length) {
        const line = parsed[i];
        if (line.indent < baseIndent) break;
        if (line.indent > baseIndent) { i++; continue; }

        const t = line.text;
        if (t.includes('input(')) {
          i++;
          continue;
        }
        if (t === 'break') return 'break';
        if (t === 'continue') return 'continue';

        const loopPrefix = loopCtx
          ? '【第 ' + loopCtx.iter + ' 圈' + (loopCtx.isLast ? '（最後一圈）' : '') + '：' + loopCtx.varName + ' = ' + loopCtx.varVal + '】'
          : '';
        const loopVarSuffix = loopCtx ? ' (' + loopCtx.varName + '=' + loopCtx.varVal + ')' : '';

        if (t.startsWith('if ') && t.endsWith(':')) {
          const cond = t.slice(3, -1).trim();
          let res = false;
          try { res = Boolean(safeEvalPythonExpr(cond, env)); } catch (e) {}
          lastIfMatched = res;
          pushEvent('cond', baseIndent, {
            lineIndex: line.idx,
            prompt: loopPrefix + '執行到「' + t + '」，此時條件判斷結果為 True 還是 False？',
            targetVar: '條件判斷' + loopVarSuffix,
            answer: res ? 'True' : 'False',
            options: ['True', 'False'],
            hint: '將目前變數代入「' + cond + '」計算即可得知結果。'
          });
          i++;
          let flowSig = null;
          if (res) flowSig = runBlock(i, baseIndent + 1, loopCtx);
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
          if (flowSig) return flowSig;
        } else if (t.startsWith('elif ') && t.endsWith(':')) {
          const cond = t.slice(5, -1).trim();
          let res = false;
          if (!lastIfMatched) {
            try { res = Boolean(safeEvalPythonExpr(cond, env)); } catch (e) {}
            pushEvent('cond', baseIndent, {
              lineIndex: line.idx,
              prompt: loopPrefix + '前一個條件不成立，接著檢查「' + t + '」，結果為何？',
              targetVar: 'elif 判斷' + loopVarSuffix,
              answer: res ? 'True' : 'False',
              options: ['True', 'False'],
              hint: '將目前變數代入「' + cond + '」檢查是否成立。'
            });
            if (res) lastIfMatched = true;
          }
          i++;
          let flowSig = null;
          if (res) flowSig = runBlock(i, baseIndent + 1, loopCtx);
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
          if (flowSig) return flowSig;
        } else if (t === 'else:') {
          const enterElse = !lastIfMatched;
          i++;
          let flowSig = null;
          if (enterElse) flowSig = runBlock(i, baseIndent + 1, loopCtx);
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
          if (flowSig) return flowSig;
        } else if (t.startsWith('for ') && t.includes('range(') && t.endsWith(':')) {
          const m = t.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+range\(([^)]+)\):/);
          const headerLineIdx = line.idx;
          i++;
          if (m) {
            const loopVar = m[1];
            const rawArgsStr = m[2];
            const args = rawArgsStr.split(',').map(function(a) { return Number(safeEvalPythonExpr(a.trim(), env)); });
            let start = 0, end = 0, step = 1;
            if (args.length === 1) end = args[0];
            else if (args.length === 2) { start = args[0]; end = args[1]; }
            else if (args.length >= 3) { start = args[0]; end = args[1]; step = args[2]; }

            const loopValues = [];
            if (step !== 0) {
              for (let v = start; step > 0 ? v < end : v > end; v += step) {
                if (loopValues.length >= 25) break;
                loopValues.push(v);
              }
            }

            if (loopValues.length > 0) {
              const count = loopValues.length;
              const countAns = count + ' 次';
              const countOptSet = new Set([countAns]);
              [count + 1, Math.max(1, count - 1), count + 2, 1].forEach(function(n) {
                if (countOptSet.size < 4 && n > 0) countOptSet.add(n + ' 次');
              });
              const previewSeq = loopValues.length <= 6
                ? loopValues.join(', ')
                : loopValues.slice(0, 4).join(', ') + ' ... ' + loopValues[loopValues.length - 1];
              pushEvent('loop_header', baseIndent, {
                lineIndex: headerLineIdx,
                prompt: '執行「' + t + '」，這個 for 迴圈總共會執行幾次？',
                targetVar: '迴圈執行次數',
                answer: countAns,
                options: shuffleTraceOptions(Array.from(countOptSet)),
                hint: 'range(' + rawArgsStr + ') 不包含結尾數字，變數 ' + loopVar + ' 會依序帶入 ' + previewSeq + '，共執行 ' + count + ' 次。'
              });
            }

            for (let k = 0; k < loopValues.length; k++) {
              env[loopVar] = loopValues[k];
              const sig = runBlock(i, baseIndent + 1, {
                iter: k + 1,
                total: loopValues.length,
                isLast: k === loopValues.length - 1,
                varName: loopVar,
                varVal: loopValues[k]
              });
              if (sig === 'break') break;
            }
          }
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
        } else if (t.startsWith('while ') && t.endsWith(':')) {
          const cond = t.slice(6, -1).trim();
          i++;
          let guard = 0;
          while (guard < 25) {
            let condOk = false;
            try { condOk = Boolean(safeEvalPythonExpr(cond, env)); } catch (e) {}
            if (!condOk) break;
            guard++;
            const sig = runBlock(i, baseIndent + 1, {
              iter: guard,
              total: 0,
              isLast: false,
              varName: '第',
              varVal: guard + '輪'
            });
            if (sig === 'break') break;
          }
          while (i < parsed.length && parsed[i].indent > baseIndent) i++;
        } else if (t.startsWith('print(') && t.endsWith(')')) {
          const inner = t.slice(6, -1).trim();
          if (inner) {
            try {
              const parts = splitTopLevelArgs(inner);
              let sep = ' ';
              const valParts = [];
              parts.forEach(function(p) {
                const sepMatch = p.match(/^sep\s*=\s*(["'])(.*)\1$/);
                if (sepMatch) {
                  sep = sepMatch[2];
                } else if (!/^(end|flush)\s*=/.test(p)) {
                  valParts.push(formatTraceValue(safeEvalPythonExpr(p, env)));
                }
              });
              const outVal = valParts.length === 1 ? valParts[0] : valParts.map(String).join(sep);
              const outStr = String(outVal);
              pushEvent('print', baseIndent, {
                lineIndex: line.idx,
                prompt: loopPrefix + '執行「' + t + '」，螢幕' + (baseIndent === 0 ? '最終' : '') + '會印出什麼結果？',
                targetVar: baseIndent === 0 ? '螢幕最終輸出' : ('螢幕輸出' + loopVarSuffix),
                answer: outStr,
                options: buildTracePrintOptions(inner, outVal, env, codeStringLiterals),
                hint: '將目前變數的值代入 print() 括號內（若為 f"..." 字串，大括號 {變數} 會被替換成目前的數值）。'
              });
            } catch (e) {}
          }
          i++;
        } else if (/^[a-zA-Z_]\w*\s*(\+=|-=|\*=|\/=|\/\/=|%=|=)(?!=)/.test(t)) {
          const mAssign = t.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=|\/\/=|%=|=)\s*(.+)$/);
          if (mAssign) {
            const varName = mAssign[1];
            const assignOp = mAssign[2];
            const rhs = mAssign[3].trim();
            const prevVal = Object.prototype.hasOwnProperty.call(env, varName) ? env[varName] : undefined;
            try {
              const rhsVal = safeEvalPythonExpr(rhs, env);
              let val = rhsVal;
              if (assignOp === '+=') val = (prevVal !== undefined ? prevVal : (typeof rhsVal === 'string' ? '' : 0)) + rhsVal;
              else if (assignOp === '-=') val = (prevVal || 0) - rhsVal;
              else if (assignOp === '*=') {
                if (typeof prevVal === 'string' && typeof rhsVal === 'number') {
                  val = prevVal.repeat(Math.max(0, Math.min(200, Math.trunc(rhsVal))));
                } else {
                  val = (prevVal || 0) * rhsVal;
                }
              } else if (assignOp === '/=') val = rhsVal === 0 ? 0 : ((prevVal || 0) / rhsVal);
              else if (assignOp === '//=') val = rhsVal === 0 ? 0 : Math.floor((prevVal || 0) / rhsVal);
              else if (assignOp === '%=') {
                if (rhsVal === 0) val = 0;
                else {
                  const mv = (((prevVal || 0) % rhsVal) + rhsVal) % rhsVal;
                  val = mv === 0 ? 0 : mv;
                }
              }
              env[varName] = val;

              const displayVal = formatTraceValue(val);
              const ansStr = String(displayVal);
              const isSimpleInit = (baseIndent === 0 && !loopCtx && assignOp === '=' && /^(-?\d+(\.\d+)?|["'][^"']*["']|True|False)$/.test(rhs));
              const selfRef = assignOp !== '=' || (new RegExp('\\b' + varName + '\\b')).test(rhs);
              const preStateNote = (loopCtx && selfRef && prevVal !== undefined)
                ? '（執行前 ' + varName + ' = ' + formatTraceValue(prevVal) + '）'
                : '';

              const opts = typeof displayVal === 'number'
                ? buildTraceNumberOptions(displayVal)
                : buildTracePrintOptions(rhs, displayVal, env, codeStringLiterals);

              pushEvent(isSimpleInit ? 'init' : 'assign', baseIndent, {
                lineIndex: line.idx,
                prompt: loopPrefix + preStateNote + '執行「' + t + '」後，變數 ' + varName + ' 目前的值為何？',
                targetVar: varName + loopVarSuffix,
                answer: ansStr,
                options: opts,
                hint: '依照算式「' + t + '」代入目前變數值即可算出結果為 ' + ansStr + '。'
              });
            } catch (e) {}
          }
          i++;
        } else {
          i++;
        }
      }
      return null;
    }

    try { runBlock(0, 0, null); } catch (e) {}

    const selectedSteps = selectFiveTraceSteps(allEvents);

    return ensureFiveBattleRounds({
      title: title,
      inputDesc: inputDescList.length > 0 ? inputDescList.join('、') : '使用程式內建初始值',
      steps: selectedSteps
    }, lines.join('\n'));
  }

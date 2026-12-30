/* ================= 學生端狀態管理、登入入口與四階段闖關邏輯 ================= */
  // 各關卡預設文字說明
  const DEFAULT_STAGE_INSTRUCTIONS = {
    s1: '先閱讀整段程式碼的流程，再為藍色的下拉選單挑選出正確的 Python 運算子或關鍵字！',
    s2: '裡面藏了 1 行無效干擾積木，請先按「🚫 排除」移至下方排除區；其餘積木可用滑鼠拖曳調整順序，並記得冒號 : 的下一行要按「縮排 ▶」！',
    s3: '【邏輯詠唱戰｜共 5 回合】化身邏輯勇者討伐 Bug 魔王！觀察目前魔力變數與黃色「⚡ 詠唱中」游標指到的那一行，連續 5 回合點擊正確的「詠唱技能卡」即可發動暴擊擊倒魔王；選錯則會遭到魔王反擊喔！',
    s4: '【機器人尋寶導航｜共 3 題】閱讀右側機器人導航 Python 程式，透過「Python 指令／運算子選擇題」選出正確的語法或運算子！\n讓機器人從起點出發，避開 🔥 火焰陷阱、收齊地圖上全部 💎 寶石並順利抵達標示的 🏁 終點即可過關！'
  };

  // Google 雲端硬碟首頁橫幅圖片自動備援載入器（首筆與 <img> 初始 src 對齊，避免重複載入同一失效連結）
  const HERO_BANNER_URLS = [
    'https://lh3.googleusercontent.com/d/1G3U3iNVcetM3HVsyQ7jsiJGFC9u6F4z5',
    'https://drive.google.com/thumbnail?id=1G3U3iNVcetM3HVsyQ7jsiJGFC9u6F4z5&sz=w1600',
    'https://drive.google.com/uc?export=view&id=1G3U3iNVcetM3HVsyQ7jsiJGFC9u6F4z5'
  ];
  let heroBannerAttempt = 0;

  function handleHeroBannerError(imgEl) {
    handleBannerFallback(imgEl);
  }

  function handleBannerFallback(imgEl) {
    heroBannerAttempt++;
    if (heroBannerAttempt < HERO_BANNER_URLS.length) {
      imgEl.src = HERO_BANNER_URLS[heroBannerAttempt];
    } else {
      imgEl.classList.add('hidden');
      const fbBox = document.getElementById('banner-fallback-box');
      if (fbBox) fbBox.classList.remove('hidden');
    }
  }

  // 內建預設題庫（零等待立即啟動）
  const DEFAULT_CONFIG = {
    unitTitle: '第 5 週：BMI 健康體位判斷程式',
    code: [
      'height = float(input("請輸入身高(公尺): "))',
      'weight = float(input("請輸入體重(公斤): "))',
      'bmi = weight / (height ** 2)',
      'if bmi < 18.5:',
      '    status = "體重過輕"',
      'elif bmi < 24:',
      '    status = "健康體位"',
      'else:',
      '    status = "體位異常"',
      'print(status)'
    ].join('\n'),
    stage1Distractor: 'elif bmi == 18.5:',
    stageInstructions: {
      s1: DEFAULT_STAGE_INSTRUCTIONS.s1,
      s2: DEFAULT_STAGE_INSTRUCTIONS.s2,
      s3: DEFAULT_STAGE_INSTRUCTIONS.s3,
      s4: DEFAULT_STAGE_INSTRUCTIONS.s4
    },
    blanks: [
      { lineIndex: 2, target: '**', options: ['**', '*', '//', '%'] },
      { lineIndex: 3, target: '<', options: ['<', '<=', '>', '=='] },
      { lineIndex: 5, target: 'elif', options: ['elif', 'else if', 'if', 'else'] }
    ],
    traceScenarios: [
      {
        title: '測資 A：體重過重情境',
        inputDesc: 'height = 1.6、weight = 64',
        steps: [
          {
            lineIndex: 2,
            prompt: '執行 bmi = 64 / (1.6 ** 2)，此時變數 bmi 的值為何？',
            targetVar: 'bmi',
            answer: '25',
            options: ['25', '20', '40', '16'],
            hint: '1.6 的平方是 2.56，64 除以 2.56 等於 25。'
          },
          {
            lineIndex: 3,
            prompt: '檢查 if bmi < 18.5:（即 25 < 18.5），條件成立嗎？',
            targetVar: 'if 條件判斷',
            answer: 'False',
            options: ['True', 'False'],
            hint: '25 並沒有小於 18.5，因此條件為 False，程式會跳過縮排區塊往下檢查 elif。'
          },
          {
            lineIndex: 5,
            prompt: '接著檢查 elif bmi < 24:（即 25 < 24），條件成立嗎？',
            targetVar: 'elif 條件判斷',
            answer: 'False',
            options: ['True', 'False'],
            hint: '25 也不小於 24，因此條件同樣為 False，程式會進入最後的 else: 區塊。'
          },
          {
            lineIndex: 8,
            prompt: '進入 else: 區塊執行後，變數 status 的最終值為何？',
            targetVar: 'status',
            answer: '體位異常',
            options: ['體重過輕', '健康體位', '體位異常', '25'],
            hint: '因為前面兩個條件都不成立，程式執行 else 內的 status = "體位異常"。'
          },
          {
            lineIndex: 9,
            prompt: '執行最後一行 print(status)，螢幕最終會印出什麼結果？',
            targetVar: '螢幕輸出',
            answer: '體位異常',
            options: ['體重過輕', '健康體位', '體位異常', 'status'],
            hint: 'print(status) 會印出變數 status 裡儲存的文字內容「體位異常」，而不是變數名稱 status。'
          }
        ]
      },
      {
        title: '測資 B（平行變化題）：偏瘦體位情境',
        inputDesc: 'height = 1.7、weight = 50',
        steps: [
          {
            lineIndex: 2,
            prompt: '執行 bmi = 50 / (1.7 ** 2)，此時 bmi 約為多少？',
            targetVar: 'bmi',
            answer: '17.3',
            options: ['17.3', '29.41', '21.5', '14.71'],
            hint: '1.7 的平方為 2.89，50 除以 2.89 約為 17.3。'
          },
          {
            lineIndex: 3,
            prompt: '檢查 if bmi < 18.5:（即 17.3 < 18.5），條件成立嗎？',
            targetVar: 'if 條件判斷',
            answer: 'True',
            options: ['True', 'False'],
            hint: '17.3 小於 18.5，因此第一個 if 條件即為 True！'
          },
          {
            lineIndex: 4,
            prompt: '進入 if 縮排區塊執行後，變數 status 被設定為何？',
            targetVar: 'status',
            answer: '體重過輕',
            options: ['體重過輕', '健康體位', '體位異常', 'None'],
            hint: '條件成立後執行 status = "體重過輕"。'
          },
          {
            lineIndex: 5,
            prompt: '因為第一個 if 已經成立，程式還會繼續檢查後面的 elif 或 else 嗎？',
            targetVar: '分支跳過判斷',
            answer: '不會，直接跳過',
            options: ['不會，直接跳過', '會，繼續檢查 elif', '會，直接進入 else', '會重新計算 bmi'],
            hint: 'if / elif / else 是互斥條件分支，只要前面的條件成立，其餘分支會直接跳過！'
          },
          {
            lineIndex: 9,
            prompt: '最後執行 print(status)，螢幕最終會印出什麼結果？',
            targetVar: '螢幕輸出',
            answer: '體重過輕',
            options: ['體重過輕', '健康體位', '體位異常', '17.3'],
            hint: '變數 status 在 if 區塊中已被設為「體重過輕」，因此 print(status) 會印出「體重過輕」。'
          }
        ]
      }
    ],
    robotMaze: {
      mode: 'relational_mcq',
      title: '第 1 題：大於條件轉向尋寶',
      description: '【第 1 / 3 題】小派機器人從 (5, 1) 面向「上方 (↑)」出發，要避開 🔥 陷阱、收齊 2 顆 💎 寶石並抵達 🏁 終點 (2, 5)！請選出正確的關係運算子控制機器人轉向。',
      gridSize: 5,
      start: { r: 4, c: 0, dir: 'U' },
      goal: { r: 1, c: 4 },
      traps: [
        { r: 3, c: 1 },
        { r: 2, c: 2 },
        { r: 0, c: 2 },
        { r: 3, c: 3 }
      ],
      gems: [
        { r: 2, c: 0 },
        { r: 1, c: 2 }
      ],
      codeLines: [
        'energy = 25',
        'for i in range(3):',
        '    前進 1 格()',
        'if energy ___ 20:',
        '    右轉 90 度()',
        '    前進 4 格()',
        'else:',
        '    左轉 90 度()',
        '    前進 1 格()'
      ],
      choices: [
        {
          lineIndex: 3,
          placeholder: '___',
          correctOp: '>',
          options: ['>', '<', '==', '<='],
          prompt: '當 energy = 25 時，第 4 行應填入哪個關係運算子，機器人才會右轉前進 4 格收齊寶石並抵達終點？'
        }
      ],
      explanation: '因為 energy = 25 大於 20，填入「>」（25 > 20 為 True）才會右轉前進 4 格，沿途收集第 2 顆寶石並抵達終點 (2, 5)！'
    },
    robotMazes: [
      {
        mode: 'relational_mcq',
        title: '第 1 題：大於條件轉向尋寶',
        description: '【第 1 / 3 題】小派機器人從 (5, 1) 面向「上方 (↑)」出發，要避開 🔥 陷阱、收齊 2 顆 💎 寶石並抵達 🏁 終點 (2, 5)！請選出正確的關係運算子控制機器人轉向。',
        gridSize: 5,
        start: { r: 4, c: 0, dir: 'U' },
        goal: { r: 1, c: 4 },
        traps: [
          { r: 3, c: 1 },
          { r: 2, c: 2 },
          { r: 0, c: 2 },
          { r: 3, c: 3 }
        ],
        gems: [
          { r: 2, c: 0 },
          { r: 1, c: 2 }
        ],
        codeLines: [
          'energy = 25',
          'for i in range(3):',
          '    前進 1 格()',
          'if energy ___ 20:',
          '    右轉 90 度()',
          '    前進 4 格()',
          'else:',
          '    左轉 90 度()',
          '    前進 1 格()'
        ],
        choices: [
          {
            lineIndex: 3,
            placeholder: '___',
            correctOp: '>',
            options: ['>', '<', '==', '<='],
            prompt: '當 energy = 25 時，第 4 行應填入哪個關係運算子，機器人才會右轉前進 4 格收齊寶石並抵達終點？'
          }
        ],
        explanation: '因為 energy = 25 大於 20，填入「>」（25 > 20 為 True）才會右轉前進 4 格，沿途收集第 2 顆寶石並抵達終點 (2, 5)！'
      },
      {
        mode: 'relational_mcq',
        title: '第 2 題：邊界大於等於閃避陷阱',
        description: '【第 2 / 3 題】護盾值 shield 剛好等於 20！請小心邊界值判斷，選出正確的關係運算子讓機器人繞過 🔥 火焰陷阱、收齊 2 顆 💎 寶石並抵達左上角 🏁 終點 (1, 1)！',
        gridSize: 5,
        start: { r: 4, c: 4, dir: 'U' },
        goal: { r: 0, c: 0 },
        traps: [
          { r: 2, c: 3 },
          { r: 3, c: 3 },
          { r: 1, c: 2 },
          { r: 2, c: 1 }
        ],
        gems: [
          { r: 2, c: 4 },
          { r: 0, c: 2 }
        ],
        codeLines: [
          'shield = 20',
          'for i in range(2):',
          '    前進 1 格()',
          'if shield ___ 20:',
          '    前進 2 格()',
          '    左轉 90 度()',
          '    前進 4 格()',
          'else:',
          '    左轉 90 度()',
          '    前進 1 格()'
        ],
        choices: [
          {
            lineIndex: 3,
            placeholder: '___',
            correctOp: '>=',
            options: ['>=', '>', '<', '!='],
            prompt: '當 shield = 20 時，第 4 行應填入哪個關係運算子才能避開左側陷阱、收齊寶石並抵達 (1, 1) 終點？'
          }
        ],
        explanation: '因為 shield 剛好等於 20，20 > 20 會是 False 而掉進陷阱；必須使用「>=」（20 >= 20 為 True）才能順利繞行收集寶石並抵達終點！'
      },
      {
        mode: 'relational_mcq',
        title: '第 3 題：雙重條件運算子尋寶',
        description: '【第 3 / 3 題】最終挑戰有兩處條件轉向！請完成下方 2 題關係運算子選擇題，控制機器人閃避 🔥 陷阱、依序收齊 3 顆 💎 寶石並抵達右下角 🏁 終點 (5, 5)！',
        gridSize: 5,
        start: { r: 0, c: 0, dir: 'R' },
        goal: { r: 4, c: 4 },
        traps: [
          { r: 0, c: 3 },
          { r: 1, c: 1 },
          { r: 4, c: 1 },
          { r: 3, c: 3 },
          { r: 2, c: 4 }
        ],
        gems: [
          { r: 0, c: 2 },
          { r: 2, c: 2 },
          { r: 4, c: 3 }
        ],
        codeLines: [
          'power = 30',
          'level = 5',
          'for i in range(2):',
          '    前進 1 格()',
          'if level ___ 5:',
          '    右轉 90 度()',
          '    for j in range(4):',
          '        前進 1 格()',
          'else:',
          '    前進 1 格()',
          'if power ___ 30:',
          '    左轉 90 度()',
          '    前進 2 格()',
          'else:',
          '    右轉 90 度()',
          '    前進 1 格()'
        ],
        choices: [
          {
            lineIndex: 4,
            placeholder: '___',
            correctOp: '<=',
            options: ['<=', '<', '>', '!='],
            prompt: '【選擇題 ①｜第 5 行】當 level = 5 時，填入哪個關係運算子才能右轉往下收第 2 顆寶石（避免直走踩進陷阱）？'
          },
          {
            lineIndex: 10,
            placeholder: '___',
            correctOp: '==',
            options: ['==', '!=', '>', '<'],
            prompt: '【選擇題 ②｜第 11 行】當 power = 30 時，填入哪個關係運算子才能左轉朝右收第 3 顆寶石並進入終點 (5, 5)？'
          }
        ],
        explanation: 'level = 5 需用「<=」（5 <= 5 為 True）右轉往下走 4 格；power = 30 需用「==」（30 == 30 為 True）左轉朝右收集第 3 顆寶石並抵達終點 (5, 5)！'
      }
    ]
  };

  let gameConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  let studentInfo = {};
  let startTime = null;
  let stageStartTime = null;
  let timerInterval = null;
  let attemptNumber = 0;

  // 四關分數與診斷狀態（20 + 30 + 30 + 20 = 100）
  let scores = { s1: 20, s2: 30, s3: 30, s4: 20 };
  let stageDurations = { s1: 0, s2: 0, s3: 0, s4: 0 };
  let weaknessSet = new Set();

  // 第二關（積木重組）狀態
  let parsedLines = [];
  let userParsons = [];
  let trashedParsons = [];
  let dragSrcIndex = null;
  let parsonsErrorIndex = -1;
  let parsonsErrorKind = '';
  let touchDragIndex = null;
  let stage1ExpectedAnswers = {};
  let currentActiveStageNum = 1;

  // 第三關（邏輯詠唱戰）狀態
  let activeTraceScenario = null;
  let currentTraceStepIdx = 0;
  let traceCooldownActive = false;
  let traceCooldownInterval = null;
  let heroHp = 100;
  let demonHp = 100;
  let battleCombo = 0;
  let bossEnragedTriggered = false;
  let battleParticles = [];
  let battleVfxRafId = null;

  const BATTLE_BOSS_QUOTES = {
    start: '「哼！你的 Python 邏輯擋得住我的 Bug 嗎？」',
    hit: [
      '「嘖！竟然算對了…別太得意！」',
      '「可惡！這行程式碼居然被你看穿了！」',
      '「唔！這點傷害還動搖不了我！」'
    ],
    enrage: '「警告！半血狂暴覺醒！看你還怎麼推演！」',
    hitEnraged: [
      '「不可能！連我的狂暴防線都快撐不住了嗎！？」',
      '「可惡…邏輯超載的威力竟然這麼強！」'
    ],
    counter: [
      '「哈哈！抓到邏輯漏洞了，吃我一記反擊！」',
      '「變數算錯囉！趁現在發動 Bug 衝擊！」'
    ],
    defeat: '「唔哇…我的 Bug 領域竟然被徹底破解了…」'
  };

  // 第四關（機器人尋寶導航：關係運算子選擇題）狀態
  let activeMazeList = [];
  let currentMazeIndex = 0;
  let activeMazeConfig = null;
  let mazeSelectedOps = [];
  let mazeWrongChoiceIndices = new Set();
  let mazeActiveExecLineIdx = -1;
  let mazeSimAnimating = false;
  let mazeAnimTimer = null;
  let mazeFreeTrialsLeft = 1;
  let robotCurrentPos = { r: 4, c: 0, dir: 'U' };
  let robotVisitedKeys = new Set();
  let robotCollectedGemKeys = new Set();
  let robotCrashKey = '';
  let currentSubmissionId = '';
  let pendingFinalResult = null;

  // 教師狀態
  let isTeacherAuthenticated = false;
  let verifiedTeacherPwd = '';
  let isTeacherPreviewMode = false;
  let allUnitsMap = {};
  let activeStudentUnitTitle = '';
  let studentUnitRecords = [];
  let localSessionRecords = {};
  let loadedUnitCodeSnapshot = '';
  let draftBlanks = [];
  let draftTraceScenarios = [];
  let draftRobotMaze = null;
  let draftRobotMazes = [];
  let currentTeacherMazeEditIdx = 0;
  let currentTeacherTraceScenarioIdx = 0;
  let teacherManualEdited = false;
  let teacherDistractorEdited = false;
  let lastBeforeAiSnapshot = null;
  let appBooted = false;

  // 教師各班學生成績報表狀態
  let teacherScoresAllRecords = [];
  let teacherScoresUnitTitles = [];
  let teacherScoresRoster = [];
  let teacherScoresSelectedClass = 'ALL';
  let currentMissingStudents = [];

  const LOGIN_BTN_DEFAULT_TEXT = '驗證學號並查詢各單元成績 ▶';
  // 僅供本機離線／Canvas 預覽測試用（部署至 Google Apps Script 後完全比對「2+3年級的名單」工作表）
  const LOCAL_DEMO_ROSTER = {
    '30101': { studentId: '113001', studentName: '王小明' },
    '20102': { studentId: '114002', studentName: '林小華' }
  };

  const SESSION_STORAGE_KEY = 'PY_GAME_SESSION_V1';

  function saveActiveGameSession() {
    if (isTeacherPreviewMode || !studentInfo || !studentInfo.classSeat) return;
    try {
      const snapshot = {
        savedAt: Date.now(),
        studentInfo: studentInfo,
        gameConfig: gameConfig,
        currentStage: currentActiveStageNum,
        scores: scores,
        stageDurations: stageDurations,
        weaknessList: Array.from(weaknessSet),
        attemptNumber: attemptNumber,
        startTime: startTime,
        currentSubmissionId: currentSubmissionId,
        currentMazeIndex: currentMazeIndex
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snapshot));
    } catch (e) {}
  }

  function clearActiveGameSession() {
    try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
  }

  function tryRestoreActiveGameSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return false;
      const snap = JSON.parse(raw);
      if (!snap || !snap.studentInfo || !snap.studentInfo.classSeat || !snap.gameConfig || !snap.gameConfig.code) {
        clearActiveGameSession();
        return false;
      }
      // 超過 2 小時自動失效，避免共用電腦誤恢復舊進度
      if (Date.now() - Number(snap.savedAt || 0) > 2 * 60 * 60 * 1000) {
        clearActiveGameSession();
        return false;
      }

      studentInfo = snap.studentInfo;
      gameConfig = snap.gameConfig;
      allUnitsMap[gameConfig.unitTitle] = JSON.parse(JSON.stringify(gameConfig));
      scores = snap.scores || { s1: 20, s2: 30, s3: 30, s4: 20 };
      stageDurations = snap.stageDurations || { s1: 0, s2: 0, s3: 0, s4: 0 };
      weaknessSet = new Set(Array.isArray(snap.weaknessList) ? snap.weaknessList : []);
      attemptNumber = Number(snap.attemptNumber || 1);
      startTime = Number(snap.startTime || Date.now());
      currentSubmissionId = snap.currentSubmissionId || (Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8));
      isTeacherPreviewMode = false;
      pendingFinalResult = null;

      document.getElementById('header-unit').textContent = gameConfig.unitTitle || 'Python 邏輯解碼任務';
      renderStageInstructionsToGameUI(gameConfig);
      document.getElementById('teacher-preview-banner').classList.add('hidden');
      const topBar = document.getElementById('student-game-topbar');
      if (topBar) {
        topBar.classList.remove('hidden');
        document.getElementById('student-game-identity').textContent =
          '👤 ' + getStudentDisplayLabel(studentInfo) + ' ｜ 正在挑戰：' + gameConfig.unitTitle + '（第 ' + attemptNumber + ' 次挑戰・已自動恢復進度）';
      }
      if (timerInterval) clearInterval(timerInterval);
      updateTimer();
      timerInterval = setInterval(updateTimer, 1000);

      hideAllViews();
      document.getElementById('game-view').classList.remove('hidden');
      document.getElementById('result-view').classList.add('hidden');

      const resumeStage = Math.max(1, Math.min(4, Number(snap.currentStage || 1)));
      goToStage(resumeStage);
      if (resumeStage === 4 && Number(snap.currentMazeIndex || 0) > 0 && Number(snap.currentMazeIndex) < activeMazeList.length) {
        currentMazeIndex = Number(snap.currentMazeIndex);
        loadCurrentMazePuzzle();
      }
      return true;
    } catch (e) {
      clearActiveGameSession();
      return false;
    }
  }

  // 立即啟動介面（相容 Google Apps Script iframe 與一般瀏覽器）
  function bootApp() {
    if (appBooted) return;
    appBooted = true;

    const isCloudRuntime = isCloudBackendEnabled();
    try {
      if (isCloudRuntime) {
        // 正式雲端環境改由 GAS 伺服器端管理金鑰，主動清除舊版殘留於共用電腦瀏覽器的 API Key
        localStorage.removeItem('PY_GAME_GEMINI_KEY');
      } else {
        const savedKey = localStorage.getItem('PY_GAME_GEMINI_KEY');
        const keyInput = document.getElementById('t-ai-apikey');
        if (savedKey && keyInput) keyInput.value = savedKey;
      }
    } catch (e) {}

    // 若處於離線／本機預覽環境，顯示測試用班級座號與學號方便驗證阻擋與登入效果
    if (!isCloudRuntime) {
      const demoHint = document.getElementById('demo-roster-hint');
      if (demoHint) {
        demoHint.innerHTML = '💻 本機預覽測試名單（正式 GAS 環境會直接讀取「2+3年級的名單」）：班級座號 <code>30101</code> ／ 學號 <code>113001</code>，或 <code>20102</code> ／ <code>114002</code>';
        demoHint.classList.remove('hidden');
      }
    }

    activeStudentUnitTitle = gameConfig.unitTitle;
    allUnitsMap[gameConfig.unitTitle] = JSON.parse(JSON.stringify(gameConfig));
    applyConfigToUI(gameConfig);

    // 若學生在同一個分頁誤按 F5 重新整理，自動恢復闖關進度
    const restored = tryRestoreActiveGameSession();
    if (!restored) {
      syncCloudConfig(true);
    }
  }


  function applyConfigToUI(cfg) {
    document.getElementById('header-unit').textContent = cfg.unitTitle || 'Python 邏輯解碼任務';
    renderStageInstructionsToGameUI(cfg);
    renderTeacherUnitDropdown(cfg.unitTitle);
    initTeacherForm(cfg);
  }

  // 解析與套用各關卡文字說明（相容未自訂說明的舊單元，自動套用預設說明）
  function getResolvedStageInstructions(cfg) {
    const custom = (cfg && cfg.stageInstructions) ? cfg.stageInstructions : {};
    return {
      s1: (custom.s1 && String(custom.s1).trim()) ? String(custom.s1).trim() : DEFAULT_STAGE_INSTRUCTIONS.s1,
      s2: (custom.s2 && String(custom.s2).trim()) ? String(custom.s2).trim() : DEFAULT_STAGE_INSTRUCTIONS.s2,
      s3: (custom.s3 && String(custom.s3).trim()) ? String(custom.s3).trim() : DEFAULT_STAGE_INSTRUCTIONS.s3,
      s4: (custom.s4 && String(custom.s4).trim()) ? String(custom.s4).trim() : DEFAULT_STAGE_INSTRUCTIONS.s4
    };
  }

  function formatInstructionHtml(text) {
    return escapeHtml(text).replace(/\n/g, '<br>');
  }

  function renderStageInstructionsToGameUI(cfg) {
    const inst = getResolvedStageInstructions(cfg);
    const el1 = document.getElementById('stage1-instruction-text');
    const el2 = document.getElementById('stage2-instruction-text');
    const el3 = document.getElementById('stage3-instruction-text');
    const el4 = document.getElementById('stage4-instruction-text');
    if (el1) el1.innerHTML = '<strong>第一關暖身提示：</strong>' + formatInstructionHtml(inst.s1);
    if (el2) el2.innerHTML = '<strong>第二關結構提示：</strong>' + formatInstructionHtml(inst.s2);
    if (el3) el3.innerHTML = '<strong>第三關邏輯詠唱戰：</strong>' + formatInstructionHtml(inst.s3);
    const s4Text = (inst.s4 && !inst.s4.includes('寫反的運算子') && !inst.s4.includes('停下的傳送門格子') && !inst.s4.includes('點選右側 Python 指令卡'))
      ? inst.s4
      : DEFAULT_STAGE_INSTRUCTIONS.s4;
    if (el4) el4.innerHTML = '<strong>第四關機器人尋寶導航：</strong>' + formatInstructionHtml(s4Text);
  }

  function resetStageInstructionsToDefault() {
    document.getElementById('t-inst-s1').value = DEFAULT_STAGE_INSTRUCTIONS.s1;
    document.getElementById('t-inst-s2').value = DEFAULT_STAGE_INSTRUCTIONS.s2;
    document.getElementById('t-inst-s3').value = DEFAULT_STAGE_INSTRUCTIONS.s3;
    document.getElementById('t-inst-s4').value = DEFAULT_STAGE_INSTRUCTIONS.s4;
    const msgBox = document.getElementById('t-msg');
    if (msgBox) {
      msgBox.className = 'feedback fb-ok';
      msgBox.textContent = '↩ 已恢復四個關卡的系統預設文字說明（記得按「💾 僅儲存此單元」或「🚀 儲存並發布至全班」才會寫入試算表）。';
      msgBox.classList.remove('hidden');
    }
  }

  function syncCloudConfig(silent) {
    const statusBadge = document.getElementById('cloud-status');
    const helpBox = document.getElementById('cloud-help-box');
    if (!statusBadge) return;

    if (!isCloudBackendEnabled()) {
      statusBadge.textContent = '💻 本機預覽模式';
      return;
    }

    statusBadge.textContent = '🔄 雲端題庫同步中...';
    statusBadge.style.borderColor = '#475569';
    statusBadge.style.color = '#f1f5f9';

    let finished = false;
    const timeoutId = setTimeout(function() {
      if (finished) return;
      finished = true;
      statusBadge.textContent = '⚠️ 雲端逾時（已啟用本機備援）';
      statusBadge.style.borderColor = '#fbbf24';
      statusBadge.style.color = '#fde68a';
      if (helpBox) {
        helpBox.innerHTML = '💡 <strong>雲端連線逾時提示：</strong>目前以預設題庫運作，你仍可直接開始闖關或點擊上方狀態列重新連線。<br>若持續逾時，請確認 GAS 後端已部署最新版本且存取權限設為「所有人」。';
        helpBox.classList.remove('hidden');
      }
    }, 15000);

    gasApiCall('getGameConfig', [], function(cfg) {
      if (finished) return;
      finished = true;
      clearTimeout(timeoutId);
      if (cfg && cfg.code) {
        gameConfig = cfg;
        activeStudentUnitTitle = cfg.unitTitle || gameConfig.unitTitle;
        allUnitsMap[activeStudentUnitTitle] = JSON.parse(JSON.stringify(cfg));
        applyConfigToUI(cfg);
      }
      statusBadge.textContent = '☁️ 已連線雲端題庫';
      statusBadge.style.borderColor = '#22c55e';
      statusBadge.style.color = '#86efac';
      if (helpBox) helpBox.classList.add('hidden');
    }, function(err) {
      if (finished) return;
      finished = true;
      clearTimeout(timeoutId);
      statusBadge.textContent = '⚠️ 離線備援題庫';
      statusBadge.style.borderColor = '#f87171';
      statusBadge.style.color = '#fecaca';
      if (helpBox && err && err.message) {
        helpBox.textContent = '⚠️ 雲端讀取失敗（' + err.message + '），已自動切換為本機題庫。';
        helpBox.classList.remove('hidden');
      }
    }, 15000);
  }

  /* ================= 工具函式：防盲猜 5 秒冷卻鎖與畫面切換 ================= */

  function triggerCooldown(btnId, originalText, seconds) {
    const waitSec = seconds || 5;
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.disabled = true;
    let left = waitSec;
    btn.textContent = '⏳ 請閱讀提示並思考 (' + left + ' 秒)...';
    const iv = setInterval(function() {
      left--;
      if (left <= 0) {
        clearInterval(iv);
        btn.disabled = false;
        btn.textContent = originalText;
      } else {
        btn.textContent = '⏳ 請閱讀提示並思考 (' + left + ' 秒)...';
      }
    }, 1000);
  }

  function hideAllViews() {
    ['login-view', 'student-portal-view', 'game-view', 'teacher-auth-view', 'teacher-view', 'teacher-scores-view'].forEach(function(id) {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
  }

  function showInlineError(el, msg) {
    if (!el) return;
    el.className = 'feedback fb-err';
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  /* ---------- 學生登入查詢各單元成績與關卡選擇流程 ---------- */

  function normalizeLoginInput(val) {
    return String(val == null ? '' : val)
      .replace(/[\uFF01-\uFF5E]/g, function(ch) {
        return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
      })
      .replace(/\u3000/g, ' ')
      .replace(/\s+/g, '')
      .trim();
  }

  function getStudentDisplayLabel(info) {
    if (!info) return '';
    const seat = String(info.classSeat || '').trim();
    const name = String(info.studentName || '').trim();
    return name ? (seat + ' ' + name) : (seat ? seat + ' 同學' : '');
  }

  function toggleStudentIdVisibility() {
    const idInput = document.getElementById('stu-student-id');
    const toggleBtn = document.getElementById('btn-toggle-stu-id');
    if (!idInput || !toggleBtn) return;
    if (idInput.type === 'password') {
      idInput.type = 'text';
      toggleBtn.textContent = '🙈';
    } else {
      idInput.type = 'password';
      toggleBtn.textContent = '👁️';
    }
  }

  function clearLoginFieldError(el) {
    if (el) el.classList.remove('input-error');
    const loginMsg = document.getElementById('login-msg');
    if (loginMsg) loginMsg.classList.add('hidden');
  }

  function triggerLoginError(message, errorCode) {
    const seatEl = document.getElementById('stu-class-seat');
    const idEl = document.getElementById('stu-student-id');
    const loginMsg = document.getElementById('login-msg');
    if (seatEl) seatEl.classList.remove('input-error');
    if (idEl) idEl.classList.remove('input-error');

    hideAllViews();
    document.getElementById('login-view').classList.remove('hidden');
    showInlineError(loginMsg, message);

    if (errorCode === 'WRONG_STUDENT_ID' || errorCode === 'EMPTY_STUDENT_ID') {
      if (idEl) {
        void idEl.offsetWidth;
        idEl.classList.add('input-error');
        if (errorCode === 'WRONG_STUDENT_ID') idEl.value = '';
        idEl.focus();
      }
    } else if (errorCode === 'SEAT_NOT_FOUND' || errorCode === 'EMPTY_CLASS_SEAT') {
      if (seatEl) {
        void seatEl.offsetWidth;
        seatEl.classList.add('input-error');
        seatEl.focus();
        seatEl.select();
      }
    }
  }

  function startGame() {
    loginStudentPortal();
  }

  function loginStudentPortal() {
    const classSeat = normalizeLoginInput(document.getElementById('stu-class-seat').value);
    const studentId = normalizeLoginInput(document.getElementById('stu-student-id').value);
    const loginMsg = document.getElementById('login-msg');

    if (!classSeat) {
      triggerLoginError('⚠️ 請輸入你的班級座號（例如：30101）！', 'EMPTY_CLASS_SEAT');
      return;
    }
    if (!studentId) {
      triggerLoginError('⚠️ 請輸入你的學號以驗證身分！', 'EMPTY_STUDENT_ID');
      return;
    }

    loginMsg.classList.add('hidden');
    isTeacherPreviewMode = false;
    fetchAndRenderStudentPortal(false, {
      classSeat: classSeat,
      studentId: studentId
    });
  }

  function resetPortalActionButtons(startBtn, refreshBtn) {
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.textContent = LOGIN_BTN_DEFAULT_TEXT;
    }
    if (refreshBtn) {
      refreshBtn.disabled = false;
      refreshBtn.textContent = '🔄 重新整理成績';
    }
  }

  function fetchAndRenderStudentPortal(isRefresh, pendingCreds) {
    const startBtn = document.getElementById('btn-start-game');
    const refreshBtn = document.getElementById('btn-refresh-portal');
    const portalMsg = document.getElementById('portal-sync-msg');
    const creds = pendingCreds || studentInfo || {};

    if (!creds.classSeat || !creds.studentId) {
      triggerLoginError('⚠️ 請重新輸入班級座號與學號以完成登入！', 'EMPTY_STUDENT_ID');
      return;
    }

    if (startBtn) {
      startBtn.disabled = true;
      startBtn.textContent = '🔐 正在比對名單並驗證學號...';
    }
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = '🔄 同步中...';
    }

    if (!isCloudBackendEnabled()) {
      resetPortalActionButtons(startBtn, refreshBtn);
      const demoSeat = creds.classSeat.replace(/[-－]/g, '');
      const matchedDemo = LOCAL_DEMO_ROSTER[demoSeat];
      if (!matchedDemo) {
        triggerLoginError('❌ 名單中查無班級座號「' + demoSeat + '」，請確認後再試一次！', 'SEAT_NOT_FOUND');
        return;
      }
      if (matchedDemo.studentId.toUpperCase() !== creds.studentId.toUpperCase()) {
        triggerLoginError('❌ 學號輸入錯誤，無法登入！請確認學號後再試一次。', 'WRONG_STUDENT_ID');
        return;
      }
      studentInfo = {
        classSeat: demoSeat,
        studentId: creds.studentId,
        studentName: matchedDemo.studentName
      };
      studentUnitRecords = buildLocalUnitRecords();
      hideAllViews();
      document.getElementById('student-portal-view').classList.remove('hidden');
      renderStudentPortalView();
      return;
    }

    let queryDone = false;
    const queryTimeout = setTimeout(function() {
      if (queryDone) return;
      queryDone = true;
      resetPortalActionButtons(startBtn, refreshBtn);
      if (!isRefresh) {
        // 驗證逾時時阻擋登入，避免繞過學號比對
        triggerLoginError('⚠️ 雲端名單驗證連線逾時，無法確認學號，請稍後再試一次！', 'TIMEOUT');
      } else if (portalMsg) {
        showInlineError(portalMsg, '⚠️ 雲端同步逾時，請稍後再點擊「🔄 重新整理成績」重試。');
      }
    }, 20000);

    gasApiCall('getStudentUnitPortal', [creds.classSeat, creds.studentId], function(res) {
      if (queryDone) return;
      queryDone = true;
      clearTimeout(queryTimeout);
      resetPortalActionButtons(startBtn, refreshBtn);

      if (!res || !res.success) {
        const errMsg = (res && res.message) || '❌ 學號驗證失敗，請再試一次！';
        const errCode = (res && res.errorCode) || 'WRONG_STUDENT_ID';
        if (!isRefresh || (res && res.authFailed)) {
          studentInfo = {};
          studentUnitRecords = [];
          triggerLoginError(errMsg, errCode);
        } else {
          showInlineError(portalMsg, errMsg);
        }
        return;
      }

      studentInfo = {
        classSeat: res.classSeat || creds.classSeat,
        studentId: creds.studentId,
        studentName: res.studentName || ''
      };

      if (res.units && Object.keys(res.units).length > 0) {
        allUnitsMap = res.units;
      }
      if (res.activeUnitTitle) {
        activeStudentUnitTitle = res.activeUnitTitle;
      }
      studentUnitRecords = Array.isArray(res.unitRecords) ? res.unitRecords : buildLocalUnitRecords();

      hideAllViews();
      document.getElementById('student-portal-view').classList.remove('hidden');
      if (portalMsg) {
        if (isRefresh) {
          portalMsg.className = 'feedback fb-ok';
          portalMsg.textContent = '✅ 已從 Google 試算表同步最新各單元成績！';
          portalMsg.classList.remove('hidden');
        } else {
          portalMsg.classList.add('hidden');
        }
      }
      renderStudentPortalView();
    }, function(err) {
      if (queryDone) return;
      queryDone = true;
      clearTimeout(queryTimeout);
      resetPortalActionButtons(startBtn, refreshBtn);
      if (!isRefresh) {
        triggerLoginError('⚠️ 驗證學號發生錯誤（' + err.message + '），請再試一次！', 'VERIFY_ERROR');
      } else {
        showInlineError(portalMsg, '重新整理成績發生錯誤：' + err.message);
      }
    }, 20000);
  }

  function buildLocalUnitRecords() {
    const titles = Object.keys(allUnitsMap);
    titles.sort(function(a, b) {
      if (a === activeStudentUnitTitle) return -1;
      if (b === activeStudentUnitTitle) return 1;
      return 0;
    });
    return titles.map(function(uTitle) {
      const localKey = studentInfo.classSeat + '__' + uTitle;
      const saved = localSessionRecords[localKey];
      if (saved) {
        return Object.assign({ unitTitle: uTitle, isActiveUnit: (uTitle === activeStudentUnitTitle) }, saved);
      }
      return {
        unitTitle: uTitle,
        isActiveUnit: (uTitle === activeStudentUnitTitle),
        hasRecord: false,
        recordedName: studentInfo.studentName,
        bestScore: null,
        stage1Score: 0,
        stage2Score: 0,
        stage3Score: 0,
        stage4Score: 0,
        attemptCount: 0,
        weaknessDiagnosis: ''
      };
    });
  }

  function renderStudentPortalView() {
    document.getElementById('portal-student-greeting').textContent =
      '👋 ' + getStudentDisplayLabel(studentInfo) + ' 的各單元學習與成績總覽';

    const totalUnits = studentUnitRecords.length;
    const isPortalLeave = function(r) {
      return Boolean(r && (r.isOnLeave || String(r.bestScore == null ? '' : r.bestScore).trim() === '-'));
    };
    const completedRecords = studentUnitRecords.filter(function(r) { return r.hasRecord && !isPortalLeave(r); });
    const completedCount = completedRecords.length;
    const avgScore = completedCount > 0
      ? Math.round(completedRecords.reduce(function(sum, r) { return sum + Number(r.bestScore || 0); }, 0) / completedCount)
      : 0;

    document.getElementById('portal-stats-row').innerHTML =
      '<div class="portal-stat-box">' +
        '<div style="color:#94a3b8; font-size:0.9rem;">已開放單元數</div>' +
        '<div style="font-size:1.65rem; font-weight:800; color:var(--primary); margin-top:2px;">' + totalUnits + ' 個單元</div>' +
      '</div>' +
      '<div class="portal-stat-box">' +
        '<div style="color:#94a3b8; font-size:0.9rem;">已完成挑戰單元</div>' +
        '<div style="font-size:1.65rem; font-weight:800; color:var(--success); margin-top:2px;">' + completedCount + ' / ' + totalUnits + '</div>' +
      '</div>' +
      '<div class="portal-stat-box">' +
        '<div style="color:#94a3b8; font-size:0.9rem;">已挑戰單元平均最高分</div>' +
        '<div style="font-size:1.65rem; font-weight:800; color:var(--warm); margin-top:2px;">' + (completedCount > 0 ? avgScore + ' 分' : '尚未作答') + '</div>' +
      '</div>';

    const listBox = document.getElementById('portal-units-list');
    if (studentUnitRecords.length === 0) {
      listBox.innerHTML = '<div class="trace-box" style="text-align:center; color:#94a3b8;">目前尚未建立任何單元題庫。</div>';
      return;
    }

    listBox.innerHTML = studentUnitRecords.map(function(rec, idx) {
      const onLeave = isPortalLeave(rec);
      const tagHtml = rec.isActiveUnit
        ? '<span class="unit-active-tag">🔥 本週最新單元</span>'
        : '<span class="unit-history-tag">📚 歷次單元</span>';

      const nameNote = (rec.hasRecord && rec.recordedName && studentInfo.studentName && rec.recordedName !== studentInfo.studentName)
        ? '<span style="color:#fde68a; font-size:0.86rem; margin-left:8px;">（試算表登記姓名：' + escapeHtml(rec.recordedName) + '）</span>'
        : '';

      const detailHtml = onLeave
        ? '<div style="color:#cbd5e1; font-size:0.92rem; margin-top:6px;">📝 老師已登記本單元請假（成績記為 <strong>-</strong>）；若要補作可點擊右側按鈕開始挑戰，完成後會自動更新為實得分數！</div>'
        : (rec.hasRecord
          ? '<div style="color:#cbd5e1; font-size:0.92rem; margin-top:6px;">' +
              '已挑戰 <strong>' + rec.attemptCount + '</strong> 次 ｜ ' +
              '各關最高明細：填空 <strong>' + rec.stage1Score + '</strong>/20、重組 <strong>' + rec.stage2Score + '</strong>/30、詠唱戰 <strong>' + rec.stage3Score + '</strong>/30、迷宮 <strong>' + rec.stage4Score + '</strong>/20' +
            '</div>' +
            (rec.weaknessDiagnosis
              ? '<div style="color:#fde68a; font-size:0.86rem; margin-top:4px;">🩺 診斷紀錄：' + escapeHtml(rec.weaknessDiagnosis) + '</div>'
              : '')
          : '<div style="color:#94a3b8; font-size:0.92rem; margin-top:6px;">尚未挑戰此單元，點擊右側按鈕開始第一輪邏輯解碼！</div>');

      const scorePillHtml = onLeave
        ? '<div class="unit-score-pill" style="border-color:rgba(148,163,184,0.6);">' +
            '<div style="font-size:0.8rem; color:#cbd5e1; font-weight:700;">目前狀態</div>' +
            '<div style="font-size:1.35rem; font-weight:900; color:#e2e8f0;">請假 (-)</div>' +
          '</div>'
        : (rec.hasRecord
          ? '<div class="unit-score-pill" style="border-color:rgba(34,197,94,0.55);">' +
              '<div style="font-size:0.8rem; color:#86efac; font-weight:700;">最高採計成績</div>' +
              '<div style="font-size:1.55rem; font-weight:900; color:#ffffff;">' + rec.bestScore + ' <span style="font-size:0.95rem; font-weight:600; color:#cbd5e1;">分</span></div>' +
            '</div>'
          : '<div class="unit-score-pill">' +
              '<div style="font-size:0.8rem; color:#94a3b8; font-weight:700;">目前成績</div>' +
              '<div style="font-size:1.35rem; font-weight:800; color:#64748b;">尚未挑戰</div>' +
            '</div>');

      const btnClass = (rec.hasRecord && !onLeave) ? 'btn btn-warning' : 'btn btn-success';
      const btnText = onLeave ? '🚀 補作挑戰' : (rec.hasRecord ? '🔄 再次挑戰' : '🚀 開始挑戰');

      return '<div class="unit-record-card ' + (rec.isActiveUnit ? 'is-current-week' : '') + '">' +
        '<div style="flex:1; min-width:260px;">' +
          '<div style="display:flex; align-items:center; flex-wrap:wrap; gap:4px;">' +
            tagHtml +
            '<span style="font-size:1.22rem; font-weight:800; color:#f8fafc;">' + escapeHtml(rec.unitTitle) + '</span>' +
            nameNote +
          '</div>' +
          detailHtml +
        '</div>' +
        '<div class="unit-score-area">' +
          scorePillHtml +
          '<button type="button" class="' + btnClass + '" style="min-width:138px; padding:12px 18px;" onclick="startUnitChallengeByIndex(' + idx + ')">' + btnText + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function startUnitChallengeByIndex(idx) {
    const rec = studentUnitRecords[idx];
    if (!rec) return;
    const targetCfg = allUnitsMap[rec.unitTitle] || gameConfig;
    gameConfig = JSON.parse(JSON.stringify(targetCfg));
    document.getElementById('header-unit').textContent = gameConfig.unitTitle || 'Python 邏輯解碼任務';

    isTeacherPreviewMode = false;
    attemptNumber = (rec.attemptCount || 0) + 1;

    document.getElementById('teacher-preview-banner').classList.add('hidden');
    const topBar = document.getElementById('student-game-topbar');
    if (topBar) {
      topBar.classList.remove('hidden');
      document.getElementById('student-game-identity').textContent =
        '👤 ' + getStudentDisplayLabel(studentInfo) + ' ｜ 正在挑戰：' + gameConfig.unitTitle + '（第 ' + attemptNumber + ' 次挑戰）';
    }
    const backPortalBtn = document.getElementById('btn-result-back-portal');
    if (backPortalBtn) backPortalBtn.classList.remove('hidden');

    launchGameSession();
  }

  function backToStudentPortal() {
    if (timerInterval) clearInterval(timerInterval);
    clearStage3Cooldown();
    stopMazeAnimation();
    clearActiveGameSession();
    pendingFinalResult = null;
    document.getElementById('timer-badge').textContent = '⏱ 00:00';
    if (activeStudentUnitTitle && allUnitsMap[activeStudentUnitTitle]) {
      document.getElementById('header-unit').textContent = activeStudentUnitTitle;
    }
    if (!studentInfo || !studentInfo.classSeat) {
      hideAllViews();
      document.getElementById('login-view').classList.remove('hidden');
      return;
    }
    fetchAndRenderStudentPortal(false);
  }

  function logoutStudentPortal() {
    if (timerInterval) clearInterval(timerInterval);
    clearStage3Cooldown();
    stopMazeAnimation();
    clearActiveGameSession();
    pendingFinalResult = null;
    studentInfo = {};
    studentUnitRecords = [];
    document.getElementById('timer-badge').textContent = '⏱ 00:00';
    const seatEl = document.getElementById('stu-class-seat');
    const idEl = document.getElementById('stu-student-id');
    const toggleBtn = document.getElementById('btn-toggle-stu-id');
    const loginMsg = document.getElementById('login-msg');
    if (seatEl) seatEl.classList.remove('input-error');
    if (idEl) {
      idEl.value = '';
      idEl.type = 'password';
      idEl.classList.remove('input-error');
    }
    if (toggleBtn) toggleBtn.textContent = '👁️';
    if (loginMsg) loginMsg.classList.add('hidden');
    if (activeStudentUnitTitle && allUnitsMap[activeStudentUnitTitle]) {
      gameConfig = JSON.parse(JSON.stringify(allUnitsMap[activeStudentUnitTitle]));
      document.getElementById('header-unit').textContent = activeStudentUnitTitle;
    }
    hideAllViews();
    document.getElementById('login-view').classList.remove('hidden');
  }

  function retryChallenge() {
    attemptNumber++;
    if (!isTeacherPreviewMode && studentInfo && studentInfo.classSeat) {
      const topBar = document.getElementById('student-game-topbar');
      if (topBar) {
        topBar.classList.remove('hidden');
        document.getElementById('student-game-identity').textContent =
          '👤 ' + getStudentDisplayLabel(studentInfo) + ' ｜ 正在挑戰：' + gameConfig.unitTitle + '（第 ' + attemptNumber + ' 次挑戰）';
      }
    }
    launchGameSession();
  }

  function launchGameSession() {
    clearStage3Cooldown();
    stopMazeAnimation();
    scores = { s1: 20, s2: 30, s3: 30, s4: 20 };
    stageDurations = { s1: 0, s2: 0, s3: 0, s4: 0 };
    weaknessSet = new Set();
    currentSubmissionId = Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    pendingFinalResult = null;

    renderStageInstructionsToGameUI(gameConfig);

    startTime = Date.now();
    stageStartTime = Date.now();
    if (timerInterval) clearInterval(timerInterval);
    document.getElementById('timer-badge').textContent = '⏱ 00:00';
    timerInterval = setInterval(updateTimer, 1000);

    hideAllViews();
    document.getElementById('game-view').classList.remove('hidden');
    document.getElementById('result-view').classList.add('hidden');

    goToStage(1);
  }

  function updateTimer() {
    if (!startTime) return;
    const sec = Math.floor((Date.now() - startTime) / 1000);
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    document.getElementById('timer-badge').textContent = '⏱ ' + m + ':' + s;
  }

  function handleStepTabClick(stageNum) {
    if (!isTeacherPreviewMode) return;
    goToStage(stageNum);
  }

  function goToStage(stageNum) {
    clearStage3Cooldown();
    stopMazeAnimation();
    currentActiveStageNum = stageNum;
    for (let i = 1; i <= 4; i++) {
      const stageEl = document.getElementById('stage-' + i);
      const fbEl = document.getElementById('stage' + i + '-fb');
      const tabEl = document.getElementById('step-tab-' + i);
      if (stageEl) stageEl.classList.add('hidden');
      if (fbEl) fbEl.classList.add('hidden');
      if (tabEl) {
        let cls = 'step';
        if (i < stageNum) cls += ' done';
        else if (i === stageNum) cls += ' active';
        if (isTeacherPreviewMode) cls += ' preview-clickable';
        tabEl.className = cls;
      }
    }
    document.getElementById('result-view').classList.add('hidden');
    stageStartTime = Date.now();

    if (stageNum === 1) setupStage1();
    else if (stageNum === 2) setupStage2();
    else if (stageNum === 3) setupStage3();
    else if (stageNum === 4) setupStage4();
    saveActiveGameSession();
  }

  /* ---------- 第一關：關鍵運算與邊界填空（20分） ---------- */

  function setupStage1() {
    document.getElementById('stage-1').classList.remove('hidden');
    const container = document.getElementById('blanks-container');
    container.innerHTML = '';
    stage1ExpectedAnswers = {};

    const rawLines = String(gameConfig.code || '').split('\n');
    const blanksByLine = {};
    (gameConfig.blanks || []).forEach(function(b, idx) {
      if (!b || !String(b.target || '').trim()) return;
      if (!blanksByLine[b.lineIndex]) blanksByLine[b.lineIndex] = [];
      blanksByLine[b.lineIndex].push({ target: String(b.target), options: b.options || [], blankId: idx });
    });

    rawLines.forEach(function(line, lineIdx) {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'code-line-row';
      const normalizedLine = line.replace(/\t/g, '    ');
      const leadingSpaces = normalizedLine.match(/^ */)[0].replace(/ /g, '&nbsp;');
      const trimmed = normalizedLine.trim();
      const lineNumHtml = '<span class="line-num">' + (lineIdx + 1) + '</span>';

      const lineBlanks = blanksByLine[lineIdx];
      if (lineBlanks && lineBlanks.length > 0) {
        const spans = [];
        let cursor = 0;
        lineBlanks.forEach(function(b) {
          let span = findPythonTokenSpan(trimmed, b.target, cursor);
          if (!span) {
            // 若教師刻意針對字串內文字挖空，退回一般子字串搜尋但不與前一個 span 重疊
            const fallbackPos = trimmed.indexOf(b.target, cursor);
            if (fallbackPos !== -1) {
              span = { start: fallbackPos, end: fallbackPos + b.target.length };
            }
          }
          if (span) {
            spans.push({ start: span.start, end: span.end, blank: b });
            cursor = span.end;
          }
        });

        if (spans.length > 0) {
          spans.sort(function(a, b) { return a.start - b.start; });
          let partsHtml = lineNumHtml + '<span>' + leadingSpaces;
          let lastPos = 0;
          spans.forEach(function(sp) {
            const b = sp.blank;
            const selectId = 'blank-' + b.blankId;
            stage1ExpectedAnswers[selectId] = b.target;
            const shuffledOpts = shuffleTraceOptions(b.options || []);
            const optTags = shuffledOpts.map(function(o) {
              return '<option value="' + escapeHtml(o) + '">' + escapeHtml(o) + '</option>';
            }).join('');
            partsHtml += escapeHtml(trimmed.slice(lastPos, sp.start)) + '</span>' +
              '<select class="blank-select" id="' + selectId + '" onchange="this.classList.remove(\'wrong-select\')">' +
                '<option value="">請選擇...</option>' + optTags +
              '</select><span>';
            lastPos = sp.end;
          });
          partsHtml += escapeHtml(trimmed.slice(lastPos)) + '</span>';
          rowDiv.innerHTML = partsHtml;
        } else {
          rowDiv.innerHTML = lineNumHtml + '<span>' + leadingSpaces + escapeHtml(trimmed) + '</span>';
        }
      } else {
        rowDiv.innerHTML = lineNumHtml + '<span>' + leadingSpaces + escapeHtml(trimmed) + '</span>';
      }
      container.appendChild(rowDiv);
    });
  }

  function checkStage1() {
    const selects = document.querySelectorAll('#blanks-container .blank-select');
    const fb = document.getElementById('stage1-fb');

    if (selects.length === 0) {
      stageDurations.s1 = Math.max(1, Math.round((Date.now() - stageStartTime) / 1000));
      goToStage(2);
      return;
    }

    let unanswered = 0;
    let wrongCount = 0;

    selects.forEach(function(sel) {
      sel.classList.remove('wrong-select');
      const expectedAns = stage1ExpectedAnswers[sel.id];
      if (!sel.value) {
        unanswered++;
        sel.classList.add('wrong-select');
      } else if (sel.value !== expectedAns) {
        wrongCount++;
        sel.classList.add('wrong-select');
      }
    });

    if (unanswered > 0) {
      showInlineError(fb, '⚠️ 還有 ' + unanswered + ' 個藍色下拉選單尚未選擇喔！');
      return;
    }

    if (wrongCount === 0) {
      stageDurations.s1 = Math.max(1, Math.round((Date.now() - stageStartTime) / 1000));
      fb.className = 'feedback fb-ok';
      fb.textContent = '✅ 第一關暖身成功！運算子與關鍵字完全正確，進入第二關積木重組...';
      fb.classList.remove('hidden');
      setTimeout(function() { goToStage(2); }, 650);
    } else {
      scores.s1 = Math.max(8, scores.s1 - 4);
      weaknessSet.add('Python 運算子與條件判斷關鍵字');
      showInlineError(fb, '❌ 紅框標示處有 ' + wrongCount + ' 個選項不正確喔！請重新思考語法與運算符號意義。（本關目前 ' + scores.s1 + ' 分）');
      triggerCooldown('btn-check-s1', '驗證第一關並前進 ➔', 5);
    }
  }

  /* ---------- 第二關：程式積木與縮排重組（30分） ---------- */

  function setupStage2() {
    document.getElementById('stage-2').classList.remove('hidden');
    parsedLines = parseCodeLines(gameConfig.code);
    parsonsErrorIndex = -1;
    parsonsErrorKind = '';

    const items = parsedLines.map(function(item, idx) {
      return {
        uid: 'valid-' + idx,
        text: item.text,
        indent: 0,
        isDistractor: false
      };
    });

    const distractorText = String(gameConfig.stage1Distractor || '').trim();
    if (distractorText) {
      items.push({
        uid: 'distractor-0',
        text: distractorText,
        indent: 0,
        isDistractor: true
      });
    }

    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }

    userParsons = items;
    trashedParsons = [];
    renderParsonsList();
  }

  function handleParsonsTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return;
    const itemEl = e.currentTarget.closest('.parsons-item');
    if (!itemEl) return;
    touchDragIndex = Number(itemEl.dataset.index);
    parsonsErrorIndex = -1;
    parsonsErrorKind = '';
    itemEl.classList.add('touch-dragging');
  }

  function handleParsonsTouchMove(e) {
    if (touchDragIndex === null || !e.touches || e.touches.length !== 1) return;
    e.preventDefault();
    const touch = e.touches[0];
    const overEl = document.elementFromPoint(touch.clientX, touch.clientY);
    const targetItem = overEl && overEl.closest ? overEl.closest('.parsons-item') : null;
    document.querySelectorAll('#parsons-list .parsons-item').forEach(function(el) {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });
    if (targetItem) {
      const targetIdx = Number(targetItem.dataset.index);
      if (targetIdx !== touchDragIndex) {
        targetItem.classList.add(targetIdx < touchDragIndex ? 'drag-over-top' : 'drag-over-bottom');
      }
    }
  }

  function handleParsonsTouchEnd(e) {
    if (touchDragIndex === null) return;
    const srcIdx = touchDragIndex;
    touchDragIndex = null;
    let targetIdx = srcIdx;
    if (e.changedTouches && e.changedTouches.length > 0) {
      const touch = e.changedTouches[0];
      const overEl = document.elementFromPoint(touch.clientX, touch.clientY);
      const targetItem = overEl && overEl.closest ? overEl.closest('.parsons-item') : null;
      if (targetItem) targetIdx = Number(targetItem.dataset.index);
    }
    document.querySelectorAll('#parsons-list .parsons-item').forEach(function(el) {
      el.classList.remove('touch-dragging', 'drag-over-top', 'drag-over-bottom');
    });
    if (targetIdx !== srcIdx && targetIdx >= 0 && targetIdx < userParsons.length) {
      const moved = userParsons.splice(srcIdx, 1)[0];
      userParsons.splice(targetIdx, 0, moved);
      renderParsonsList();
    }
  }

  function renderParsonsList() {
    const container = document.getElementById('parsons-list');
    container.innerHTML = '';

    userParsons.forEach(function(item, idx) {
      const div = document.createElement('div');
      const isErr = (idx === parsonsErrorIndex);
      div.className = 'parsons-item' + (isErr ? ' error-row' : '');
      div.draggable = true;
      div.dataset.index = idx;

      div.addEventListener('dragstart', handleDragStart);
      div.addEventListener('dragover', handleDragOver);
      div.addEventListener('dragleave', handleDragLeave);
      div.addEventListener('drop', handleDrop);
      div.addEventListener('dragend', handleDragEnd);

      let indentHtml = '';
      for (let k = 0; k < item.indent; k++) {
        indentHtml += '<span class="indent-guide"></span>';
      }
      const indentBadge = '<span class="indent-badge">縮排 ' + item.indent + ' 層</span>';
      const errBadge = isErr
        ? '<span class="parsons-error-tag">' + (parsonsErrorKind === 'indent' ? '⚠️ 縮排有誤' : '⚠️ 順序有誤') + '</span>'
        : '';

      div.innerHTML =
        '<span class="drag-handle" title="按住上下拖曳（支援滑鼠與觸控）">⋮⋮</span>' +
        indentBadge +
        errBadge +
        '<div class="parsons-code">' + indentHtml + '<span>' + escapeHtml(item.text) + '</span></div>' +
        '<div class="parsons-controls">' +
          '<button type="button" class="ctrl-btn" title="減少縮排" onclick="changeIndent(' + idx + ', -1)">◀ 縮排</button>' +
          '<button type="button" class="ctrl-btn" title="增加縮排" onclick="changeIndent(' + idx + ', 1)">縮排 ▶</button>' +
          '<button type="button" class="ctrl-btn" title="上移" onclick="moveLine(' + idx + ', -1)">▲</button>' +
          '<button type="button" class="ctrl-btn" title="下移" onclick="moveLine(' + idx + ', 1)">▼</button>' +
          '<button type="button" class="ctrl-btn ctrl-btn-danger" title="判定為干擾積木並排除" onclick="trashParsonsLine(' + idx + ')">🚫 排除</button>' +
        '</div>';

      const handleEl = div.querySelector('.drag-handle');
      if (handleEl) {
        handleEl.addEventListener('touchstart', handleParsonsTouchStart, { passive: true });
        handleEl.addEventListener('touchmove', handleParsonsTouchMove, { passive: false });
        handleEl.addEventListener('touchend', handleParsonsTouchEnd, { passive: true });
      }
      container.appendChild(div);
    });

    const trashBox = document.getElementById('parsons-trash-list');
    if (trashedParsons.length === 0) {
      trashBox.innerHTML = '<span style="color:#94a3b8;">目前尚未排除任何積木</span>';
    } else {
      trashBox.innerHTML = trashedParsons.map(function(item, tIdx) {
        return '<div class="trash-item">' +
          '<span>' + escapeHtml(item.text) + '</span>' +
          '<button type="button" class="ctrl-btn" onclick="restoreParsonsLine(' + tIdx + ')">↩ 還原回程式區</button>' +
        '</div>';
      }).join('');
    }
  }

  function handleDragStart(e) {
    dragSrcIndex = Number(this.dataset.index);
    parsonsErrorIndex = -1;
    parsonsErrorKind = '';
    this.classList.add('dragging');
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }
  function handleDragOver(e) {
    e.preventDefault();
    const targetIdx = Number(this.dataset.index);
    if (targetIdx === dragSrcIndex) return;
    this.classList.remove('drag-over-top', 'drag-over-bottom');
    this.classList.add(targetIdx < dragSrcIndex ? 'drag-over-top' : 'drag-over-bottom');
  }
  function handleDragLeave() {
    this.classList.remove('drag-over-top', 'drag-over-bottom');
  }
  function handleDrop(e) {
    e.stopPropagation();
    const targetIdx = Number(this.dataset.index);
    this.classList.remove('drag-over-top', 'drag-over-bottom');
    if (dragSrcIndex !== null && dragSrcIndex !== targetIdx) {
      parsonsErrorIndex = -1;
      parsonsErrorKind = '';
      const moved = userParsons.splice(dragSrcIndex, 1)[0];
      userParsons.splice(targetIdx, 0, moved);
      renderParsonsList();
    }
  }
  function handleDragEnd() {
    this.classList.remove('dragging');
    dragSrcIndex = null;
  }

  function changeIndent(idx, delta) {
    const next = userParsons[idx].indent + delta;
    if (next >= 0 && next <= 4) {
      parsonsErrorIndex = -1;
      parsonsErrorKind = '';
      userParsons[idx].indent = next;
      renderParsonsList();
    }
  }

  function moveLine(idx, dir) {
    const target = idx + dir;
    if (target < 0 || target >= userParsons.length) return;
    parsonsErrorIndex = -1;
    parsonsErrorKind = '';
    const tmp = userParsons[idx];
    userParsons[idx] = userParsons[target];
    userParsons[target] = tmp;
    renderParsonsList();
  }

  function trashParsonsLine(idx) {
    parsonsErrorIndex = -1;
    parsonsErrorKind = '';
    const removed = userParsons.splice(idx, 1)[0];
    trashedParsons.push(removed);
    renderParsonsList();
  }

  function restoreParsonsLine(tIdx) {
    parsonsErrorIndex = -1;
    parsonsErrorKind = '';
    const restored = trashedParsons.splice(tIdx, 1)[0];
    userParsons.push(restored);
    renderParsonsList();
  }

  function checkStage2() {
    const fb = document.getElementById('stage2-fb');
    parsonsErrorIndex = -1;
    parsonsErrorKind = '';

    const wronglyTrashed = trashedParsons.find(function(item) { return !item.isDistractor; });
    if (wronglyTrashed) {
      scores.s2 = Math.max(10, scores.s2 - 5);
      weaknessSet.add('程式核心語句辨識與干擾項判斷');
      showInlineError(fb, '❌ 你把正確的程式碼「' + wronglyTrashed.text + '」誤丟進排除區了，請將它還原！（本關目前 ' + scores.s2 + ' 分）');
      triggerCooldown('btn-check-s2', '驗證第二關並前進 ➔', 5);
      return;
    }

    const remainingDistractor = userParsons.find(function(item) { return item.isDistractor; });
    if (remainingDistractor) {
      scores.s2 = Math.max(10, scores.s2 - 5);
      weaknessSet.add('條件邏輯與干擾語句辨識');
      showInlineError(fb, '❌ 程式區裡還藏著 1 行無效干擾積木喔！請找出多餘的那一行並按下「🚫 排除」。（本關目前 ' + scores.s2 + ' 分）');
      triggerCooldown('btn-check-s2', '驗證第二關並前進 ➔', 5);
      return;
    }

    // 允許同縮排且無相依的獨立變數初始化順序互換（等價順序容錯）
    const groups = computeCommutativeGroups(parsedLines);
    let diagnosticMsg = '';
    for (let gIdx = 0; gIdx < groups.length; gIdx++) {
      const g = groups[gIdx];
      if (g.commutative) {
        const expectedTexts = {};
        for (let k = g.start; k <= g.end; k++) {
          const t = parsedLines[k].text;
          expectedTexts[t] = (expectedTexts[t] || 0) + 1;
        }
        const expectedIndent = parsedLines[g.start].indent;
        for (let k = g.start; k <= g.end; k++) {
          const uItem = userParsons[k];
          if (!uItem || !expectedTexts[uItem.text]) {
            parsonsErrorIndex = k;
            parsonsErrorKind = 'order';
            diagnosticMsg = '第 ' + (k + 1) + ' 行的執行順序不太對喔！請檢查紅框標示的積木位置。';
            weaknessSet.add('程式執行流程與語句先後順序');
            break;
          }
          expectedTexts[uItem.text]--;
          if (uItem.indent !== expectedIndent) {
            parsonsErrorIndex = k;
            parsonsErrorKind = 'indent';
            diagnosticMsg = '第 ' + (k + 1) + ' 行的縮排層級應為 ' + expectedIndent + ' 層，請調整紅框標示積木的縮排！';
            weaknessSet.add('Python 強制縮排與區塊隸屬關係');
            break;
          }
        }
        if (diagnosticMsg) break;
      } else {
        const i = g.start;
        if (!userParsons[i] || userParsons[i].text !== parsedLines[i].text) {
          parsonsErrorIndex = i;
          parsonsErrorKind = 'order';
          diagnosticMsg = '第 ' + (i + 1) + ' 行的執行順序不太對喔！想想看資料輸入、計算與條件判斷的先後順序（已用紅框標出）。';
          weaknessSet.add('程式執行流程與語句先後順序');
          break;
        }
        if (userParsons[i].indent !== parsedLines[i].indent) {
          parsonsErrorIndex = i;
          parsonsErrorKind = 'indent';
          if (i > 0 && parsedLines[i - 1].text.endsWith(':') && userParsons[i].indent <= userParsons[i - 1].indent) {
            diagnosticMsg = '第 ' + i + ' 行有冒號「:」，代表條件或迴圈開始，紅框標示的第 ' + (i + 1) + ' 行必須往右增加縮排一層喔！';
          } else {
            diagnosticMsg = '紅框標示的第 ' + (i + 1) + ' 行縮排層級應為 ' + parsedLines[i].indent + ' 層（檢查它是否屬於上方冒號區塊內，或已經結束該區塊）。';
          }
          weaknessSet.add('Python 強制縮排與區塊隸屬關係');
          break;
        }
      }
    }

    if (!diagnosticMsg) {
      stageDurations.s2 = Math.max(1, Math.round((Date.now() - stageStartTime) / 1000));
      renderParsonsList();
      fb.className = 'feedback fb-ok';
      fb.textContent = '✅ 干擾積木成功排除，程式順序與縮排完全正確！進入第三關邏輯詠唱戰...';
      fb.classList.remove('hidden');
      setTimeout(function() { goToStage(3); }, 650);
    } else {
      scores.s2 = Math.max(10, scores.s2 - 5);
      renderParsonsList();
      const errEl = document.querySelector('#parsons-list .parsons-item.error-row');
      if (errEl && errEl.scrollIntoView) {
        errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      showInlineError(fb, '❌ ' + diagnosticMsg + '（本關目前 ' + scores.s2 + ' 分）');
      triggerCooldown('btn-check-s2', '驗證第二關並前進 ➔', 5);
    }
  }

  /* ---------- 第三關：邏輯詠唱戰 — Python 魔王討伐（共 5 回合｜30分） ---------- */

  function ensureFiveBattleRounds(rawScenario, rawCode) {
    const scenario = JSON.parse(JSON.stringify(rawScenario || { title: '魔力測資', inputDesc: '使用程式內建初始值', steps: [] }));
    const steps = Array.isArray(scenario.steps) ? scenario.steps.slice() : [];

    // 若教師已手動編輯過此測資的回合題目，完整保留教師設定的回合數與內容
    if (scenario.customizedByTeacher && steps.length > 0) {
      scenario.steps = steps;
      return scenario;
    }

    const lines = String(rawCode || '').split('\n');
    const lastNonEmptyIdx = Math.max(0, lines.length - 1);

    // 尋找 print 行與條件分支行，用來自動補足舊單元或短程式到 5 回合
    let printLineIdx = -1;
    let branchLineIdx = -1;
    lines.forEach(function(l, idx) {
      const t = l.trim();
      if (t.startsWith('print(')) printLineIdx = idx;
      if (branchLineIdx === -1 && (t.startsWith('elif ') || t === 'else:')) branchLineIdx = idx;
    });

    const fallbackPool = [
      function() {
        const lastStep = steps[steps.length - 1];
        const ansVal = (lastStep && lastStep.answer && lastStep.answer !== 'True' && lastStep.answer !== 'False')
          ? lastStep.answer
          : '依條件輸出最終結果';
        const opts = ansVal === '依條件輸出最終結果'
          ? ['依條件輸出最終結果', '不會印出任何資料', '會印出變數名稱本身', '會發生語法錯誤']
          : Array.from(new Set([ansVal, 'None', '0', 'print'])).slice(0, 4);
        return {
          lineIndex: printLineIdx !== -1 ? printLineIdx : lastNonEmptyIdx,
          prompt: printLineIdx !== -1
            ? '執行最後的「' + lines[printLineIdx].trim() + '」，螢幕最終輸出與哪一項相符？'
            : '整段程式由上往下執行到最後一行時，最終的結果狀態為何？',
          targetVar: '最終輸出確認',
          answer: ansVal,
          options: opts,
          hint: '對照上一個步驟算出的最終變數值，print() 會將變數內容印到螢幕上。'
        };
      },
      function() {
        return {
          lineIndex: branchLineIdx !== -1 ? branchLineIdx : Math.min(lastNonEmptyIdx, 3),
          prompt: '在 Python 的 if / elif / else 結構中，若前面的條件已經成立，後面的分支會怎麼處理？',
          targetVar: '分支執行規則',
          answer: '直接跳過不執行',
          options: ['直接跳過不執行', '全部再執行一次', '跳回第一行重算', '發生縮排錯誤'],
          hint: 'if / elif / else 為互斥分支，同一組結構最多只會進入其中一個區塊。'
        };
      },
      function() {
        return {
          lineIndex: lastNonEmptyIdx,
          prompt: '這段程式在「' + (scenario.inputDesc || '預設資料') + '」下全部執行完畢後，程式狀態為何？',
          targetVar: '程式流程終點',
          answer: '正常執行完畢並結束',
          options: ['正常執行完畢並結束', '陷入無窮迴圈', '跳過所有程式碼', '會自動清空所有變數'],
          hint: '由上而下追蹤完每一行後，程式就會正常執行完畢並結束。'
        };
      }
    ];

    let poolIdx = 0;
    while (steps.length < 5) {
      const builder = fallbackPool[poolIdx % fallbackPool.length];
      steps.push(builder());
      poolIdx++;
    }

    scenario.steps = steps;
    return scenario;
  }

  function clearStage3Cooldown() {
    if (traceCooldownInterval) {
      clearInterval(traceCooldownInterval);
      traceCooldownInterval = null;
    }
    traceCooldownActive = false;
  }

  function shuffleScenarioStepOptions(scenario) {
    if (!scenario || !Array.isArray(scenario.steps)) return scenario;
    scenario.steps.forEach(function(st) {
      if (!st || !Array.isArray(st.options) || st.options.length <= 1) return;
      // 布林是非題保持 True / False 固定順序較好閱讀，其餘多選題以 Fisher-Yates 洗牌避免答案固定在第 1 項
      const isBoolPair = st.options.length === 2 &&
        st.options.includes('True') && st.options.includes('False');
      if (isBoolPair) {
        st.options = ['True', 'False'];
      } else {
        st.options = shuffleTraceOptions(st.options);
      }
    });
    return scenario;
  }

  function setupStage3() {
    clearStage3Cooldown();
    document.getElementById('stage-3').classList.remove('hidden');
    const scenarios = gameConfig.traceScenarios || [];
    if (scenarios.length === 0) {
      goToStage(4);
      return;
    }
    const scenarioIdx = (attemptNumber > 1 && scenarios.length > 1) ? 1 : 0;
    activeTraceScenario = shuffleScenarioStepOptions(
      ensureFiveBattleRounds(scenarios[scenarioIdx], gameConfig.code)
    );
    currentTraceStepIdx = 0;
    traceCooldownActive = false;
    heroHp = 100;
    demonHp = 100;
    battleCombo = 0;
    resetBattleSpriteStates();

    const heroNameEl = document.getElementById('battle-hero-name');
    if (heroNameEl) {
      heroNameEl.textContent = (studentInfo && studentInfo.studentName)
        ? '勇者 ' + studentInfo.studentName
        : ((studentInfo && studentInfo.classSeat) ? '勇者 ' + studentInfo.classSeat : '邏輯勇者');
    }

    renderStage3UI();
  }

  function switchPreviewScenario() {
    clearStage3Cooldown();
    const scenarios = gameConfig.traceScenarios || [];
    if (scenarios.length < 2) return;
    const isUsingFirst = activeTraceScenario && activeTraceScenario.title === scenarios[0].title;
    activeTraceScenario = shuffleScenarioStepOptions(
      ensureFiveBattleRounds(isUsingFirst ? scenarios[1] : scenarios[0], gameConfig.code)
    );
    currentTraceStepIdx = 0;
    traceCooldownActive = false;
    heroHp = 100;
    demonHp = 100;
    battleCombo = 0;
    resetBattleSpriteStates();
    renderStage3UI();
  }

  function clearBattleVfxCanvas() {
    if (battleVfxRafId) {
      cancelAnimationFrame(battleVfxRafId);
      battleVfxRafId = null;
    }
    battleParticles = [];
    const canvas = document.getElementById('battle-vfx-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function setBossDialogue(text, mood) {
    const bubble = document.getElementById('battle-boss-quote');
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.remove('quote-enraged', 'quote-defeated', 'quote-pop');
    if (mood === 'enraged') bubble.classList.add('quote-enraged');
    else if (mood === 'defeated') bubble.classList.add('quote-defeated');
    void bubble.offsetWidth;
    bubble.classList.add('quote-pop');
  }

  function updateBattlePhaseAndOverdriveUI() {
    const arena = document.getElementById('battle-arena-box');
    const heroImg = document.getElementById('battle-hero-sprite');
    const demonImg = document.getElementById('battle-demon-sprite');
    const phaseBadge = document.getElementById('battle-boss-phase-badge');
    const overdriveTag = document.getElementById('battle-hero-overdrive-tag');
    const comboPill = document.getElementById('battle-combo-pill');

    const isBossEnraged = demonHp > 0 && demonHp <= 50;
    const isOverdrive = battleCombo >= 3;

    if (arena) arena.classList.toggle('boss-enraged', isBossEnraged);
    if (demonImg) demonImg.classList.toggle('demon-enraged', isBossEnraged);
    if (phaseBadge) phaseBadge.classList.toggle('hidden', !isBossEnraged);

    if (heroImg) heroImg.classList.toggle('hero-overdrive', isOverdrive);
    if (overdriveTag) overdriveTag.classList.toggle('hidden', !isOverdrive);
    if (comboPill) {
      comboPill.classList.toggle('combo-overdrive', isOverdrive);
      comboPill.textContent = isOverdrive
        ? '⚡ 邏輯超載 Combo ×' + battleCombo
        : '🔥 連擊 Combo ×' + battleCombo;
    }
  }

  function spawnBattleSparks(kind, isOverdrive) {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const arena = document.getElementById('battle-arena-box');
    const canvas = document.getElementById('battle-vfx-canvas');
    if (!arena || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const arenaRect = arena.getBoundingClientRect();
    if (arenaRect.width < 10 || arenaRect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(arenaRect.width * dpr);
    const targetH = Math.round(arenaRect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    let originX = arenaRect.width * 0.5;
    let originY = arenaRect.height * 0.62;
    const targetEl = document.getElementById(kind === 'hurt' ? 'battle-hero-sprite' : 'battle-demon-sprite');
    if (targetEl && kind !== 'victory') {
      const tRect = targetEl.getBoundingClientRect();
      if (tRect.width > 0) {
        originX = (tRect.left - arenaRect.left) + tRect.width * 0.5;
        originY = (tRect.top - arenaRect.top) + tRect.height * 0.45;
      }
    }

    const palettes = {
      crit: isOverdrive ? ['#fde047', '#f59e0b', '#38bdf8', '#ffffff'] : ['#38bdf8', '#fde047', '#bae6fd', '#ffffff'],
      hurt: ['#ef4444', '#a855f7', '#fca5a5', '#f43f5e'],
      victory: ['#fde047', '#38bdf8', '#4ade80', '#ffffff', '#f59e0b']
    };
    const colors = palettes[kind] || palettes.crit;
    const count = kind === 'victory' ? 28 : (kind === 'crit' ? (isOverdrive ? 26 : 18) : 16);

    for (let i = 0; i < count; i++) {
      if (battleParticles.length >= 48) battleParticles.shift();
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (isOverdrive || kind === 'victory' ? 3.2 : 2.2) + Math.random() * 4.4;
      const startX = kind === 'victory'
        ? arenaRect.width * (0.2 + Math.random() * 0.6)
        : originX + (Math.random() - 0.5) * 26;
      const startY = kind === 'victory'
        ? arenaRect.height * (0.35 + Math.random() * 0.35)
        : originY + (Math.random() - 0.5) * 26;
      battleParticles.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'victory' ? 2.2 : 1.0),
        size: 2.4 + Math.random() * (isOverdrive ? 3.6 : 2.6),
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        decay: 0.022 + Math.random() * 0.02
      });
    }

    if (battleVfxRafId) return;

    function tickSparks() {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, arenaRect.width, arenaRect.height);

      for (let i = battleParticles.length - 1; i >= 0; i--) {
        const p = battleParticles[i];
        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.vx *= 0.96;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          battleParticles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.strokeStyle = p.color;
        ctx.fillStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.size * 0.7);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      if (battleParticles.length > 0) {
        battleVfxRafId = requestAnimationFrame(tickSparks);
      } else {
        battleVfxRafId = null;
      }
    }

    battleVfxRafId = requestAnimationFrame(tickSparks);
  }

  function resetBattleSpriteStates() {
    bossEnragedTriggered = false;
    clearBattleVfxCanvas();
    const arena = document.getElementById('battle-arena-box');
    const heroImg = document.getElementById('battle-hero-sprite');
    const demonImg = document.getElementById('battle-demon-sprite');
    const beam = document.getElementById('battle-fx-beam');
    const phaseBadge = document.getElementById('battle-boss-phase-badge');
    const overdriveTag = document.getElementById('battle-hero-overdrive-tag');
    const comboPill = document.getElementById('battle-combo-pill');

    if (arena) arena.classList.remove('boss-enraged', 'arena-impact-shake');
    if (heroImg) {
      heroImg.classList.remove('sprite-attack-right', 'sprite-hit', 'sprite-victory', 'hero-overdrive');
    }
    if (demonImg) {
      demonImg.classList.remove('sprite-attack-left', 'sprite-hit', 'sprite-defeated', 'demon-enraged');
    }
    if (beam) {
      beam.classList.remove('beam-crit', 'beam-hurt', 'beam-overdrive');
    }
    if (phaseBadge) phaseBadge.classList.add('hidden');
    if (overdriveTag) overdriveTag.classList.add('hidden');
    if (comboPill) comboPill.classList.remove('combo-overdrive');
    setBossDialogue(BATTLE_BOSS_QUOTES.start, 'normal');
  }

  function triggerBattlePopup(type, text, isOverdrive) {
    const arena = document.getElementById('battle-arena-box');
    if (!arena) return;
    const pop = document.createElement('div');
    pop.className = 'floating-dmg ' + (type === 'crit' ? (isOverdrive ? 'overdrive' : 'crit') : 'hurt');
    pop.textContent = text;
    arena.appendChild(pop);
    setTimeout(function() {
      if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
    }, 1150);

    arena.classList.remove('arena-impact-shake');
    void arena.offsetWidth;
    arena.classList.add('arena-impact-shake');

    const targetBox = document.getElementById(type === 'crit' ? 'demon-combatant-box' : 'hero-combatant-box');
    if (targetBox) {
      targetBox.classList.remove('shake-hit');
      void targetBox.offsetWidth;
      targetBox.classList.add('shake-hit');
    }

    const heroImg = document.getElementById('battle-hero-sprite');
    const demonImg = document.getElementById('battle-demon-sprite');
    const beam = document.getElementById('battle-fx-beam');

    if (beam) {
      beam.classList.remove('beam-crit', 'beam-hurt', 'beam-overdrive');
      void beam.offsetWidth;
      beam.classList.add(type === 'crit' ? (isOverdrive ? 'beam-overdrive' : 'beam-crit') : 'beam-hurt');
    }

    spawnBattleSparks(type === 'crit' ? 'crit' : 'hurt', Boolean(isOverdrive));

    if (type === 'crit') {
      if (heroImg) {
        heroImg.classList.remove('sprite-attack-right', 'sprite-hit');
        void heroImg.offsetWidth;
        heroImg.classList.add('sprite-attack-right');
      }
      if (demonImg) {
        demonImg.classList.remove('sprite-hit', 'sprite-attack-left');
        void demonImg.offsetWidth;
        demonImg.classList.add('sprite-hit');
      }
      setTimeout(function() {
        if (heroImg) heroImg.classList.remove('sprite-attack-right');
        if (demonImg) demonImg.classList.remove('sprite-hit');
        if (arena) arena.classList.remove('arena-impact-shake');
        if (demonHp <= 0) {
          if (demonImg) {
            demonImg.classList.remove('demon-enraged');
            demonImg.classList.add('sprite-defeated');
          }
          if (heroImg) heroImg.classList.add('sprite-victory');
          spawnBattleSparks('victory', true);
        }
      }, 560);
    } else {
      if (demonImg) {
        demonImg.classList.remove('sprite-attack-left', 'sprite-hit');
        void demonImg.offsetWidth;
        demonImg.classList.add('sprite-attack-left');
      }
      if (heroImg) {
        heroImg.classList.remove('sprite-hit', 'sprite-attack-right');
        void heroImg.offsetWidth;
        heroImg.classList.add('sprite-hit');
      }
      setTimeout(function() {
        if (demonImg) demonImg.classList.remove('sprite-attack-left');
        if (heroImg) heroImg.classList.remove('sprite-hit');
        if (arena) arena.classList.remove('arena-impact-shake');
      }, 560);
    }
  }

  function renderStage3UI() {
    const steps = activeTraceScenario.steps || [];

    const heroBar = document.getElementById('hero-hp-bar');
    const heroText = document.getElementById('hero-hp-text');
    const demonBar = document.getElementById('demon-hp-bar');
    const demonText = document.getElementById('demon-hp-text');
    const roundBadge = document.getElementById('battle-round-badge');
    const comboPill = document.getElementById('battle-combo-pill');

    if (heroBar) heroBar.style.width = Math.max(0, heroHp) + '%';
    if (heroText) heroText.textContent = 'HP ' + Math.max(0, heroHp) + ' / 100';
    if (demonBar) demonBar.style.width = Math.max(0, demonHp) + '%';
    if (demonText) demonText.textContent = 'HP ' + Math.max(0, demonHp) + ' / 100';
    if (roundBadge) {
      roundBadge.textContent = currentTraceStepIdx >= steps.length
        ? '🏆 魔王討伐成功'
        : '第 ' + (currentTraceStepIdx + 1) + ' / ' + steps.length + ' 回合';
    }
    if (comboPill) {
      comboPill.textContent = '🔥 連擊 Combo ×' + battleCombo;
    }
    updateBattlePhaseAndOverdriveUI();

    const varsContainer = document.getElementById('trace-condition-vars');
    const rawDesc = String(activeTraceScenario.inputDesc || '').trim();
    if (varsContainer) {
      if (!rawDesc || rawDesc === '使用程式內建初始值') {
        varsContainer.innerHTML = '<span class="var-chip" style="font-size:1.25rem;">使用程式內建初始值</span>';
      } else {
        const parts = rawDesc.split(/[、,，]+/).map(function(s) { return s.trim(); }).filter(Boolean);
        varsContainer.innerHTML = parts.map(function(item) {
          return '<span class="var-chip">' + escapeHtml(item) + '</span>';
        }).join('');
      }
    }

    const activeStep = steps[currentTraceStepIdx];
    const activeLineIndex = activeStep ? activeStep.lineIndex : -1;

    const codeViewer = document.getElementById('trace-code-viewer');
    const rawLines = gameConfig.code.split('\n');
    codeViewer.innerHTML = rawLines.map(function(line, idx) {
      const isCursor = (idx === activeLineIndex);
      const leadingSpaces = line.replace(/\t/g, '    ').match(/^ */)[0].replace(/ /g, '&nbsp;');
      return '<div class="trace-code-line ' + (isCursor ? 'active-cursor' : '') + '">' +
        '<div><span class="line-num">' + (idx + 1) + '</span><span>' + leadingSpaces + escapeHtml(line.trim()) + '</span></div>' +
        (isCursor ? '<span class="cursor-tag">⚡ 詠唱中</span>' : '') +
      '</div>';
    }).join('');

    const tbody = document.getElementById('trace-table-body');
    tbody.innerHTML = steps.map(function(st, idx) {
      if (idx < currentTraceStepIdx) {
        return '<tr class="done-row"><td>第 ' + (idx + 1) + ' 回合</td><td><code>' + escapeHtml(st.targetVar) + '</code></td><td style="color:#86efac; font-weight:bold;">⚔️ 命中！值為 ' + escapeHtml(st.answer) + '</td></tr>';
      } else if (idx === currentTraceStepIdx) {
        return '<tr class="current-row"><td>第 ' + (idx + 1) + ' 回合</td><td><code>' + escapeHtml(st.targetVar) + '</code></td><td style="color:#fde68a; font-weight:bold;">🔥 準備詠唱攻擊</td></tr>';
      } else {
        return '<tr><td>第 ' + (idx + 1) + ' 回合</td><td><code>' + escapeHtml(st.targetVar) + '</code></td><td style="color:#64748b;">等待下一回合</td></tr>';
      }
    }).join('');

    const promptBox = document.getElementById('trace-active-prompt-box');
    const fb = document.getElementById('stage3-fb');
    fb.classList.add('hidden');

    if (activeStep) {
      const optsHtml = activeStep.options.map(function(opt, oIdx) {
        return '<button type="button" class="spell-card-btn trace-opt-btn" onclick="submitTraceStepByIndex(' + oIdx + ')">' +
          '<span style="color:#fbbf24;">✨ 詠唱：</span><span>' + escapeHtml(opt) + '</span>' +
        '</button>';
      }).join('');
      promptBox.innerHTML =
        '<div style="color:#fde68a; font-weight:800; margin-bottom:6px;">⚔️ 回合 ' + (currentTraceStepIdx + 1) + ' / ' + steps.length + ' — 選擇正確的詠唱技能卡發動攻擊：</div>' +
        '<div style="font-size:1.06rem; font-weight:700; margin-bottom:12px;">' + escapeHtml(activeStep.prompt) + '</div>' +
        '<div class="opt-grid">' + optsHtml + '</div>';
    }
  }

  function submitTraceStepByIndex(optIdx) {
    if (traceCooldownActive) return;
    const steps = activeTraceScenario.steps || [];
    const currentStep = steps[currentTraceStepIdx];
    if (!currentStep) return;
    const chosenVal = currentStep.options[optIdx];
    const fb = document.getElementById('stage3-fb');

    if (chosenVal === currentStep.answer) {
      battleCombo++;
      const isOverdrive = battleCombo >= 3;
      const dmg = (currentTraceStepIdx === steps.length - 1)
        ? demonHp
        : Math.min(demonHp, Math.round(100 / steps.length));
      demonHp = Math.max(0, demonHp - dmg);
      currentTraceStepIdx++;

      const enteredPhase2 = !bossEnragedTriggered && demonHp > 0 && demonHp <= 50;
      if (enteredPhase2) bossEnragedTriggered = true;

      renderStage3UI();
      const popLabel = isOverdrive
        ? '⚡ 邏輯超載！-' + dmg + ' HP 💥'
        : '-' + dmg + ' HP 💥 邏輯暴擊！';
      triggerBattlePopup('crit', popLabel, isOverdrive);

      if (demonHp <= 0) {
        setBossDialogue(BATTLE_BOSS_QUOTES.defeat, 'defeated');
      } else if (enteredPhase2) {
        setBossDialogue(BATTLE_BOSS_QUOTES.enrage, 'enraged');
      } else if (demonHp <= 50) {
        const enragedPool = BATTLE_BOSS_QUOTES.hitEnraged;
        setBossDialogue(enragedPool[currentTraceStepIdx % enragedPool.length], 'enraged');
      } else {
        const hitPool = BATTLE_BOSS_QUOTES.hit;
        setBossDialogue(hitPool[currentTraceStepIdx % hitPool.length], 'normal');
      }

      if (currentTraceStepIdx >= steps.length) {
        stageDurations.s3 = Math.max(1, Math.round((Date.now() - stageStartTime) / 1000));
        document.getElementById('trace-active-prompt-box').innerHTML =
          '<div style="color:#86efac; font-weight:800; font-size:1.12rem;">🏆 終極詠唱命中！Bug 混沌魔王已被徹底擊敗，即將進入最後一關機器人尋寶...</div>';
        setTimeout(function() { goToStage(4); }, 1200);
      } else {
        fb.className = 'feedback fb-ok';
        const phaseNote = enteredPhase2 ? ' 🔥 魔王血量過半，進入第二階段狂暴！' : '';
        const overdriveNote = isOverdrive ? ' ⚡ 觸發 3 連擊超載！' : '';
        fb.textContent = '⚔️ 詠唱精準命中！對 Bug 魔王造成 ' + dmg + ' 點邏輯傷害（連擊 ×' + battleCombo + '）！' + overdriveNote + phaseNote;
        fb.classList.remove('hidden');
      }
    } else {
      battleCombo = 0;
      heroHp = Math.max(10, heroHp - 20);
      scores.s3 = Math.max(10, scores.s3 - 3);
      weaknessSet.add('迴圈與分支的變數狀態追蹤（Dry-Run 推演）');

      renderStage3UI();
      triggerBattlePopup('hurt', '-20 HP ⚠️ 魔王反擊！', false);
      const counterPool = BATTLE_BOSS_QUOTES.counter;
      setBossDialogue(
        counterPool[Math.floor(Math.random() * counterPool.length)],
        (demonHp > 0 && demonHp <= 50) ? 'enraged' : 'normal'
      );

      const baseErrMsg = '💥 詠唱失誤遭到魔王反擊！小提示：' + currentStep.hint + '（本關目前 ' + scores.s3 + ' 分）';
      let leftSec = 5;
      showInlineError(fb, baseErrMsg + ' ｜ ⏳ 冷卻思考倒數 ' + leftSec + ' 秒...');

      clearStage3Cooldown();
      traceCooldownActive = true;
      const btns = document.querySelectorAll('.trace-opt-btn');
      btns.forEach(function(b) { b.disabled = true; });
      traceCooldownInterval = setInterval(function() {
        leftSec--;
        if (leftSec <= 0) {
          clearStage3Cooldown();
          const currentBtns = document.querySelectorAll('.trace-opt-btn');
          currentBtns.forEach(function(b) { b.disabled = false; });
          showInlineError(fb, baseErrMsg + '（已可重新選擇技能卡）');
        } else {
          showInlineError(fb, baseErrMsg + ' ｜ ⏳ 冷卻思考倒數 ' + leftSec + ' 秒...');
        }
      }, 1000);
    }
  }

  /* ---------- 第四關：機器人尋寶導航 — Python 指令／運算子選擇題控制（共 3 題｜20分） ---------- */

  function sanitizeMazeChoiceToken(op, fallbackOp) {
    const clean = String(op == null ? '' : op).replace(/[\r\n]+/g, ' ').trim();
    if (clean) return clean.slice(0, 48);
    const fb = String(fallbackOp == null ? '' : fallbackOp).trim();
    return fb || '>';
  }

  function buildMazeChoiceOptionsList(rawOpts, correctOp) {
    const safeCorrect = sanitizeMazeChoiceToken(correctOp, '>');
    const filtered = (Array.isArray(rawOpts) ? rawOpts : [])
      .map(function(o) { return String(o == null ? '' : o).replace(/[\r\n]+/g, ' ').trim(); })
      .filter(Boolean);
    const set = new Set(filtered);
    set.add(safeCorrect);

    // 僅當選項不足 2 個（或關係運算子選項不足 4 個）時依語法類別自動補齊合理誘答選項
    let fallbackPool = [];
    if (VALID_RELATIONAL_OPS.includes(safeCorrect)) {
      fallbackPool = ['>', '<', '==', '<=', '>=', '!='];
    } else if (['and', 'or', 'not'].includes(safeCorrect)) {
      fallbackPool = ['and', 'or', 'not', '=='];
    } else if (['+', '-', '*', '/', '//', '%', '**'].includes(safeCorrect)) {
      fallbackPool = ['+', '-', '*', '//', '%', '**'];
    } else if (['+=', '-=', '*=', '/=', '//=', '%='].includes(safeCorrect)) {
      fallbackPool = ['+=', '-=', '*=', '//=', '%='];
    } else if (['if', 'elif', 'else', 'for', 'while'].includes(safeCorrect)) {
      fallbackPool = ['if', 'elif', 'else', 'for', 'while'];
    } else if (set.size < 2) {
      fallbackPool = ['>', '<', '==', '!='];
    }

    const minSize = VALID_RELATIONAL_OPS.includes(safeCorrect) ? 4 : Math.min(4, Math.max(2, fallbackPool.length));
    for (let i = 0; i < fallbackPool.length && set.size < minSize; i++) {
      set.add(fallbackPool[i]);
    }
    return Array.from(set).slice(0, 6);
  }

  // 保留舊函式名稱相容外部或既有呼叫
  function sanitizeRelationalOp(op, fallbackOp) {
    return sanitizeMazeChoiceToken(op, fallbackOp);
  }

  function buildRelationalOptionsList(rawOpts, correctOp) {
    return buildMazeChoiceOptionsList(rawOpts, correctOp);
  }

  function ensureDistinctStartAndGoal(mazeObj) {
    const size = Number(mazeObj.gridSize) || 5;
    const trapSet = new Set((mazeObj.traps || []).map(function(t) { return t.r + ',' + t.c; }));
    const sr = mazeObj.start.r;
    const sc = mazeObj.start.c;
    if (mazeObj.goal.r !== sr || mazeObj.goal.c !== sc) return;

    // 起點與終點絕不可在同一格：自動移至最遠的非陷阱格
    let best = { r: (sr === 0 ? size - 1 : 0), c: (sc === 0 ? size - 1 : 0) };
    let bestDist = -1;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r === sr && c === sc) continue;
        if (trapSet.has(r + ',' + c)) continue;
        const dist = Math.abs(r - sr) + Math.abs(c - sc);
        if (dist > bestDist) {
          bestDist = dist;
          best = { r: r, c: c };
        }
      }
    }
    mazeObj.goal = best;
  }

  function normalizeRobotMazeConfig(mz, idx) {
    const fallback = JSON.parse(JSON.stringify(DEFAULT_CONFIG.robotMazes[idx % 3]));
    if (!mz || typeof mz !== 'object') return fallback;

    // 若載入到先前 command_builder 舊版（不含 choices 且不含 bugToken），直接升級為新版關係運算子選擇題預設題目
    const hasChoices = Array.isArray(mz.choices) && mz.choices.length > 0;
    const hasLegacyBug = Boolean(mz.bugToken && mz.correctToken && Array.isArray(mz.codeLines) && mz.codeLines.length > 0);
    if (!hasChoices && !hasLegacyBug) {
      return fallback;
    }

    const clean = JSON.parse(JSON.stringify(mz));
    clean.mode = 'relational_mcq';
    clean.gridSize = Number(clean.gridSize) || 5;
    clean.title = String(clean.title || fallback.title).trim();

    if (!clean.start || typeof clean.start !== 'object') {
      clean.start = JSON.parse(JSON.stringify(fallback.start));
    } else {
      clean.start = {
        r: Math.max(0, Math.min(clean.gridSize - 1, Number(clean.start.r) || 0)),
        c: Math.max(0, Math.min(clean.gridSize - 1, Number(clean.start.c) || 0)),
        dir: ['U', 'R', 'D', 'L'].includes(clean.start.dir) ? clean.start.dir : 'U'
      };
    }

    if (!clean.goal || typeof clean.goal !== 'object') {
      clean.goal = JSON.parse(JSON.stringify(fallback.goal));
    } else {
      clean.goal = {
        r: Math.max(0, Math.min(clean.gridSize - 1, Number(clean.goal.r) || 0)),
        c: Math.max(0, Math.min(clean.gridSize - 1, Number(clean.goal.c) || 0))
      };
    }

    clean.traps = Array.isArray(clean.traps)
      ? clean.traps.map(function(t) {
          return {
            r: Math.max(0, Math.min(clean.gridSize - 1, Number(t && t.r) || 0)),
            c: Math.max(0, Math.min(clean.gridSize - 1, Number(t && t.c) || 0))
          };
        })
      : JSON.parse(JSON.stringify(fallback.traps));

    ensureDistinctStartAndGoal(clean);

    // 確保起點與終點不會同時落在陷阱上
    const startKey = clean.start.r + ',' + clean.start.c;
    const goalKey = clean.goal.r + ',' + clean.goal.c;
    clean.traps = clean.traps.filter(function(t) {
      const k = t.r + ',' + t.c;
      return k !== startKey && k !== goalKey;
    });

    clean.gems = Array.isArray(clean.gems)
      ? clean.gems.map(function(g) {
          return {
            r: Math.max(0, Math.min(clean.gridSize - 1, Number(g && g.r) || 0)),
            c: Math.max(0, Math.min(clean.gridSize - 1, Number(g && g.c) || 0))
          };
        }).filter(function(g) {
          const k = g.r + ',' + g.c;
          return k !== startKey && k !== goalKey;
        })
      : JSON.parse(JSON.stringify(fallback.gems));

    clean.codeLines = Array.isArray(clean.codeLines) && clean.codeLines.length > 0
      ? clean.codeLines.map(function(l) { return String(l == null ? '' : l); })
      : fallback.codeLines.slice();

    if (hasChoices) {
      clean.choices = clean.choices.map(function(ch, cIdx) {
        const lineIdx = Math.max(0, Math.min(clean.codeLines.length - 1, Number(ch && ch.lineIndex) || 0));
        const correctOp = sanitizeMazeChoiceToken(ch && ch.correctOp, '>');
        const options = buildMazeChoiceOptionsList(ch && ch.options, correctOp);
        return {
          lineIndex: lineIdx,
          placeholder: String((ch && ch.placeholder) || '___'),
          correctOp: correctOp,
          options: options,
          prompt: String((ch && ch.prompt) || ('【選擇題 ' + (cIdx + 1) + '｜第 ' + (lineIdx + 1) + ' 行】請選出正確的 Python 指令或運算子控制機器人前進至終點：')).trim()
        };
      });
    } else {
      // 相容舊版單一 bugToken 題庫：自動轉為選擇題
      const fixIdx = Math.max(0, Math.min(clean.codeLines.length - 1, Number(clean.fixLineIndex) || 0));
      const bugTok = String(clean.bugToken || '<').trim();
      const correctOp = sanitizeMazeChoiceToken(clean.correctToken, '>');
      if (clean.codeLines[fixIdx] && clean.codeLines[fixIdx].includes(bugTok)) {
        clean.codeLines[fixIdx] = clean.codeLines[fixIdx].replace(bugTok, '___');
      }
      clean.choices = [{
        lineIndex: fixIdx,
        placeholder: '___',
        correctOp: correctOp,
        options: buildMazeChoiceOptionsList(clean.tokenOptions, correctOp),
        prompt: '【選擇題 ①｜第 ' + (fixIdx + 1) + ' 行】請選出正確的 Python 指令或運算子填入程式，讓機器人收齊寶石並抵達終點：'
      }];
    }

    const rawDesc = String(clean.description || '').trim();
    if (!rawDesc || rawDesc.includes('點擊地圖上機器人最終會停下的傳送門格子') || rawDesc.includes('點擊傳送門格子') || rawDesc.includes('點選右側 Python 指令')) {
      const gemCount = clean.gems.length;
      const goalCoord = '(' + (clean.goal.r + 1) + ', ' + (clean.goal.c + 1) + ')';
      clean.description = '【第 ' + (idx + 1) + ' / 3 題】機器人從 (' + (clean.start.r + 1) + ', ' + (clean.start.c + 1) + ') 面向「' + getDirChineseLabel(clean.start.dir) + '」出發！請完成右側 Python 指令選擇題，控制機器人避開 🔥 陷阱、收齊 ' + gemCount + ' 顆 💎 寶石並抵達 🏁 終點 ' + goalCoord + '！';
    } else {
      clean.description = rawDesc;
    }

    clean.explanation = String(clean.explanation || fallback.explanation || '').trim();
    return clean;
  }

  function getResolvedRobotMazes(cfg) {
    const defaults = JSON.parse(JSON.stringify(DEFAULT_CONFIG.robotMazes));
    const rawList = [];
    if (cfg && Array.isArray(cfg.robotMazes) && cfg.robotMazes.length > 0) {
      cfg.robotMazes.slice(0, 3).forEach(function(m) {
        if (m && typeof m === 'object') rawList.push(m);
      });
    } else if (cfg && cfg.robotMaze && typeof cfg.robotMaze === 'object') {
      rawList.push(cfg.robotMaze);
    }
    while (rawList.length < 3) {
      rawList.push(defaults[rawList.length]);
    }
    return rawList.map(function(m, idx) {
      return normalizeRobotMazeConfig(m, idx);
    });
  }

  function getResolvedRobotMaze(cfg) {
    return getResolvedRobotMazes(cfg)[0];
  }

  function getDirChineseLabel(dir) {
    if (dir === 'U') return '上方 (↑)';
    if (dir === 'R') return '右方 (→)';
    if (dir === 'D') return '下方 (↓)';
    if (dir === 'L') return '左方 (←)';
    return '上方 (↑)';
  }

  function getMazeSubmitBtnLabel() {
    const total = activeMazeList.length || 3;
    if (currentMazeIndex < total - 1) {
      return '🚀 啟動機器人並前進下一題 (' + (currentMazeIndex + 1) + '/' + total + ') ➔';
    }
    return '🚀 啟動機器人並提交過關 (' + total + '/' + total + ') ✅';
  }

  function setupStage4() {
    document.getElementById('stage-4').classList.remove('hidden');
    activeMazeList = getResolvedRobotMazes(gameConfig);
    currentMazeIndex = 0;
    loadCurrentMazePuzzle();
  }

  function renderMazeProgressBar() {
    const bar = document.getElementById('maze-progress-bar');
    if (!bar) return;
    bar.innerHTML = activeMazeList.map(function(mz, idx) {
      let cls = 'maze-q-pill';
      let prefix = '🔒 ';
      if (idx < currentMazeIndex) {
        cls += ' done';
        prefix = '✅ ';
      } else if (idx === currentMazeIndex) {
        cls += ' active';
        prefix = '🤖 ';
      }
      if (isTeacherPreviewMode) cls += ' preview-clickable';
      const label = mz.title || ('第 ' + (idx + 1) + ' 題尋寶');
      return '<div class="' + cls + '" onclick="handleMazePillClick(' + idx + ')">' + prefix + escapeHtml(label) + '</div>';
    }).join('');
  }

  function handleMazePillClick(idx) {
    if (!isTeacherPreviewMode || mazeSimAnimating) return;
    currentMazeIndex = idx;
    loadCurrentMazePuzzle();
  }

  function stopMazeAnimation() {
    if (mazeAnimTimer) {
      clearInterval(mazeAnimTimer);
      mazeAnimTimer = null;
    }
    mazeSimAnimating = false;
    mazeActiveExecLineIdx = -1;
  }

  function updateMazeTrialBtnLabel() {
    const trialBtn = document.getElementById('btn-test-maze-sim');
    if (!trialBtn) return;
    if (isTeacherPreviewMode) {
      trialBtn.textContent = '🧪 試跑模擬（預覽無限制）';
    } else if (mazeFreeTrialsLeft > 0) {
      trialBtn.textContent = '🧪 試跑模擬（免費剩 ' + mazeFreeTrialsLeft + ' 次）';
    } else {
      trialBtn.textContent = '🧪 再次試跑（將扣 2 分）';
    }
  }

  function resetRobotVisualState() {
    if (!activeMazeConfig) return;
    robotCurrentPos = {
      r: activeMazeConfig.start.r,
      c: activeMazeConfig.start.c,
      dir: activeMazeConfig.start.dir || 'U'
    };
    const startKey = robotCurrentPos.r + ',' + robotCurrentPos.c;
    robotVisitedKeys = new Set([startKey]);
    robotCollectedGemKeys = new Set();
    const gemSet = new Set((activeMazeConfig.gems || []).map(function(g) { return g.r + ',' + g.c; }));
    if (gemSet.has(startKey)) robotCollectedGemKeys.add(startKey);
    robotCrashKey = '';
    mazeActiveExecLineIdx = -1;
  }

  function loadCurrentMazePuzzle() {
    stopMazeAnimation();
    activeMazeConfig = activeMazeList[currentMazeIndex] || normalizeRobotMazeConfig(DEFAULT_CONFIG.robotMazes[0], 0);
    const choiceCount = (activeMazeConfig.choices || []).length;
    mazeSelectedOps = new Array(choiceCount).fill('');
    mazeWrongChoiceIndices = new Set();
    pendingFinalResult = null;
    mazeFreeTrialsLeft = 1;
    resetRobotVisualState();

    renderMazeProgressBar();
    updateMazeTrialBtnLabel();
    document.getElementById('maze-task-desc').textContent = activeMazeConfig.description;
    document.getElementById('maze-sim-status').innerHTML =
      '💡 提示：機器人起點在 <strong>(' + (robotCurrentPos.r + 1) + ', ' + (robotCurrentPos.c + 1) + ')</strong>、面向 <strong>' + getDirChineseLabel(robotCurrentPos.dir) + '</strong>，終點 🏁 在 <strong>(' + (activeMazeConfig.goal.r + 1) + ', ' + (activeMazeConfig.goal.c + 1) + ')</strong>。請選擇右側 Python 指令／運算子控制機器人收齊寶石並抵達終點！';

    const fb = document.getElementById('stage4-fb');
    if (fb) fb.classList.add('hidden');
    const submitBtn = document.getElementById('btn-submit-all');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = getMazeSubmitBtnLabel();
    }

    renderMazeCodeViewer();
    renderMazeChoices();
    renderRobotMazeGrid();
    saveActiveGameSession();
  }

  function getChoiceCircleNum(idx) {
    const nums = ['①', '②', '③', '④', '⑤'];
    return nums[idx] || ('(' + (idx + 1) + ')');
  }

  function renderMazeCodeViewer() {
    const codeViewer = document.getElementById('maze-code-viewer');
    if (!codeViewer || !activeMazeConfig) return;
    const lines = activeMazeConfig.codeLines || [];
    const choices = activeMazeConfig.choices || [];

    codeViewer.innerHTML = lines.map(function(line, idx) {
      const normalized = String(line || '').replace(/\t/g, '    ');
      const leadingSpaces = normalized.match(/^ */)[0].replace(/ /g, '&nbsp;');
      const trimmed = normalized.trim();
      const isExec = (idx === mazeActiveExecLineIdx);
      const lineNumHtml = '<span class="line-num">' + (idx + 1) + '</span>';

      const choiceIdx = choices.findIndex(function(ch) { return Number(ch.lineIndex) === idx; });
      let contentHtml = escapeHtml(trimmed);
      if (choiceIdx !== -1) {
        const ch = choices[choiceIdx];
        const ph = String(ch.placeholder || '___');
        const chosen = mazeSelectedOps[choiceIdx] || '';
        const isWrong = mazeWrongChoiceIndices.has(choiceIdx);
        let slotCls = 'maze-code-slot';
        if (isWrong) slotCls += ' slot-wrong';
        else if (chosen) slotCls += ' slot-filled';
        const slotText = chosen ? chosen : (getChoiceCircleNum(choiceIdx) + ' ?');
        const slotHtml = '<span class="' + slotCls + '">' + escapeHtml(slotText) + '</span>';

        if (trimmed.includes(ph)) {
          const pos = trimmed.indexOf(ph);
          contentHtml = escapeHtml(trimmed.slice(0, pos)) + slotHtml + escapeHtml(trimmed.slice(pos + ph.length));
        } else {
          contentHtml = escapeHtml(trimmed) + ' ' + slotHtml;
        }
      }

      return '<div class="maze-code-line-row' + (isExec ? ' maze-line-exec' : '') + '">' +
        '<div>' + lineNumHtml + '<span>' + leadingSpaces + contentHtml + '</span></div>' +
        (isExec ? '<span class="cursor-tag">▶ 執行中</span>' : '') +
      '</div>';
    }).join('');
  }

  function renderMazeChoices() {
    const box = document.getElementById('maze-choices-container');
    if (!box || !activeMazeConfig) return;
    const choices = activeMazeConfig.choices || [];
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

    box.innerHTML = choices.map(function(ch, cIdx) {
      const chosen = mazeSelectedOps[cIdx] || '';
      const isWrong = mazeWrongChoiceIndices.has(cIdx);
      const opts = ch.options || ['>', '<', '==', '<='];
      const circle = getChoiceCircleNum(cIdx);
      const statusBadge = chosen
        ? '<span style="color:#86efac; font-size:0.84rem;">已選：<code>' + escapeHtml(chosen) + '</code></span>'
        : '<span style="color:#fde68a; font-size:0.84rem;">尚未作答</span>';

      const btnsHtml = opts.map(function(op, oIdx) {
        const isSel = (chosen === op);
        return '<button type="button" class="maze-op-choice-btn' + (isSel ? ' selected' : '') + '" onclick="selectMazeChoiceOption(' + cIdx + ', ' + oIdx + ')"' + (mazeSimAnimating ? ' disabled' : '') + '>' +
          '<span class="maze-op-letter">' + (letters[oIdx] || (oIdx + 1)) + '</span>' +
          '<span>' + escapeHtml(op) + '</span>' +
        '</button>';
      }).join('');

      return '<div class="maze-choice-card' + (isWrong ? ' choice-error' : '') + '">' +
        '<div class="maze-choice-title">' +
          '<span>' + escapeHtml(ch.prompt || ('選擇題 ' + circle + '（第 ' + (ch.lineIndex + 1) + ' 行）')) + '</span>' +
          statusBadge +
        '</div>' +
        '<div class="maze-choice-grid">' + btnsHtml + '</div>' +
      '</div>';
    }).join('');
  }

  function selectMazeChoiceOption(choiceIdx, optIdx) {
    if (mazeSimAnimating || !activeMazeConfig) return;
    const ch = (activeMazeConfig.choices || [])[choiceIdx];
    if (!ch || !ch.options || ch.options[optIdx] == null) return;
    mazeSelectedOps[choiceIdx] = ch.options[optIdx];
    mazeWrongChoiceIndices.delete(choiceIdx);
    const fb = document.getElementById('stage4-fb');
    if (fb) fb.classList.add('hidden');
    resetRobotVisualState();
    renderMazeCodeViewer();
    renderMazeChoices();
    renderRobotMazeGrid();
  }

  function getDirArrow(dir) {
    if (dir === 'U') return '🤖⬆';
    if (dir === 'R') return '🤖➡';
    if (dir === 'D') return '🤖⬇';
    if (dir === 'L') return '🤖⬅';
    return '🤖';
  }

  function updateMazeHud() {
    if (!activeMazeConfig) return;
    const totalGems = (activeMazeConfig.gems || []).length;
    const collectedCount = robotCollectedGemKeys.size;
    const allCollected = totalGems === 0 || collectedCount >= totalGems;
    const gemEl = document.getElementById('maze-gem-counter');
    const goalEl = document.getElementById('maze-goal-badge');

    if (gemEl) {
      gemEl.textContent = allCollected
        ? '💎 寶石收集：' + collectedCount + ' / ' + totalGems + '（已收齊！）'
        : '💎 寶石收集：' + collectedCount + ' / ' + totalGems;
      gemEl.className = 'maze-hud-pill gem-pill' + (allCollected ? ' all-collected' : '');
    }
    if (goalEl) {
      const coord = '(' + (activeMazeConfig.goal.r + 1) + ', ' + (activeMazeConfig.goal.c + 1) + ')';
      goalEl.textContent = allCollected
        ? '🏁 終點 ' + coord + '（可進入！）'
        : '🏁 終點 ' + coord;
      goalEl.className = 'maze-hud-pill goal-pill' + (allCollected ? ' goal-ready' : '');
    }
  }

  function renderRobotMazeGrid() {
    const gridEl = document.getElementById('robot-maze-grid');
    if (!gridEl || !activeMazeConfig) return;

    const size = activeMazeConfig.gridSize || 5;
    const trapSet = new Set((activeMazeConfig.traps || []).map(function(t) { return t.r + ',' + t.c; }));
    const gemSet = new Set((activeMazeConfig.gems || []).map(function(g) { return g.r + ',' + g.c; }));
    const goalKey = activeMazeConfig.goal.r + ',' + activeMazeConfig.goal.c;
    const robotKey = robotCurrentPos.r + ',' + robotCurrentPos.c;
    const allGemsCollected = gemSet.size === 0 || robotCollectedGemKeys.size >= gemSet.size;

    updateMazeHud();

    let html = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const key = r + ',' + c;
        const isGem = gemSet.has(key);
        const isGemCollected = isGem && robotCollectedGemKeys.has(key);
        const isGoal = key === goalKey;

        let cls = 'maze-cell';
        if (trapSet.has(key)) cls += ' cell-trap';
        else if (isGoal) cls += ' cell-goal' + (allGemsCollected ? ' goal-unlocked' : '');
        else if (isGem) cls += (isGemCollected ? ' cell-gem-collected' : ' cell-gem');

        if (robotVisitedKeys.has(key)) cls += ' cell-visited';
        if (key === robotKey) cls += ' cell-robot-now';
        if (key === robotCrashKey) cls += ' cell-crash';

        let icon = '';
        if (key === robotKey && isGoal) {
          icon = '<span class="maze-entity-icon">🤖🏁</span>';
        } else if (key === robotKey) {
          icon = '<span class="maze-entity-icon">' + getDirArrow(robotCurrentPos.dir) + '</span>';
        } else if (trapSet.has(key)) {
          icon = '<span class="maze-entity-icon">🔥</span>';
        } else if (isGoal) {
          icon = '<span class="maze-entity-icon">🏁</span>';
        } else if (isGem) {
          icon = '<span class="maze-entity-icon">' + (isGemCollected ? '✨' : '💎') + '</span>';
        }

        const goalTag = isGoal ? '<span class="maze-goal-tag">終點</span>' : '';
        html += '<div class="' + cls + '">' +
          '<span class="maze-coord-tag">(' + (r + 1) + ',' + (c + 1) + ')</span>' +
          icon +
          goalTag +
        '</div>';
      }
    }
    gridEl.innerHTML = html;
  }

  function playRobotFrames(frames, onComplete) {
    stopMazeAnimation();
    mazeSimAnimating = true;
    robotCrashKey = '';
    robotVisitedKeys = new Set([frames[0].r + ',' + frames[0].c]);
    robotCollectedGemKeys = new Set(frames[0].collectedGems || []);
    robotCurrentPos = { r: frames[0].r, c: frames[0].c, dir: frames[0].dir };
    mazeActiveExecLineIdx = frames[0].lineIndex != null ? frames[0].lineIndex : -1;
    renderMazeCodeViewer();
    renderMazeChoices();
    renderRobotMazeGrid();

    let idx = 1;
    mazeAnimTimer = setInterval(function() {
      if (idx >= frames.length) {
        stopMazeAnimation();
        renderMazeCodeViewer();
        renderMazeChoices();
        if (onComplete) onComplete();
        return;
      }
      const f = frames[idx];
      robotCurrentPos = { r: f.r, c: f.c, dir: f.dir };
      robotVisitedKeys.add(f.r + ',' + f.c);
      robotCollectedGemKeys = new Set(f.collectedGems || []);
      mazeActiveExecLineIdx = f.lineIndex != null ? f.lineIndex : -1;
      if (f.status === 'wall' || f.status === 'trap') {
        robotCrashKey = f.r + ',' + f.c;
      }
      renderMazeCodeViewer();
      renderRobotMazeGrid();
      idx++;
    }, 280);
  }

  function formatMazeFailureReason(simResult) {
    const coordText = '(' + (simResult.finalPos.r + 1) + ', ' + (simResult.finalPos.c + 1) + ')';
    const goalText = '(' + (activeMazeConfig.goal.r + 1) + ', ' + (activeMazeConfig.goal.c + 1) + ')';
    const missingGems = Math.max(0, simResult.totalGems - simResult.collectedGems.length);

    if (simResult.haltedReason === 'wall') {
      return '選項不正確，機器人在 ' + coordText + ' 撞到迷宮牆壁！請重新檢視程式邏輯與條件。';
    }
    if (simResult.haltedReason === 'trap') {
      return '選項不正確，機器人在 ' + coordText + ' 踩到火焰陷阱 🔥！請重新檢視程式邏輯與條件。';
    }
    if (simResult.haltedReason === 'limit') {
      return '選項造成迴圈次數過多（可能無窮迴圈），請重新檢查迴圈與條件！';
    }
    if (simResult.reachedGoal && !simResult.allGemsCollected) {
      return '機器人抵達終點 ' + goalText + ' 了，但還有 ' + missingGems + ' 顆寶石 💎 尚未收集！';
    }
    if (!simResult.allGemsCollected) {
      return '機器人最後停在 ' + coordText + '，尚未收齊寶石 💎 且未抵達終點 ' + goalText + '，請重新選擇程式指令！';
    }
    return '機器人最後停在 ' + coordText + '，沒有抵達標示的終點 ' + goalText + '，請重新檢查程式指令！';
  }

  function hasUnansweredMazeChoices() {
    const choices = (activeMazeConfig && activeMazeConfig.choices) || [];
    for (let i = 0; i < choices.length; i++) {
      if (!mazeSelectedOps[i]) return true;
    }
    return false;
  }

  function previewRobotSimulation() {
    if (mazeSimAnimating) return;
    const statusBox = document.getElementById('maze-sim-status');
    const fb = document.getElementById('stage4-fb');

    if (hasUnansweredMazeChoices()) {
      showInlineError(fb, '⚠️ 請先在「步驟 2」選出所有選擇題的答案，再試跑模擬！');
      return;
    }

    if (fb) fb.classList.add('hidden');
    mazeWrongChoiceIndices.clear();

    let penaltyNote = '';
    if (!isTeacherPreviewMode) {
      if (mazeFreeTrialsLeft > 0) {
        mazeFreeTrialsLeft--;
      } else {
        scores.s4 = Math.max(6, scores.s4 - 2);
        weaknessSet.add('關係運算子判讀與條件分支追蹤');
        penaltyNote = '（已超過每題 1 次免費試跑，扣 2 分，本關目前 ' + scores.s4 + ' 分）';
      }
      updateMazeTrialBtnLabel();
      saveActiveGameSession();
    }

    const simResult = simulateRobotChoices(activeMazeConfig, mazeSelectedOps);
    statusBox.innerHTML = '🤖 <strong>模擬執行中...</strong>觀察機器人依照你選擇的指令移動的軌跡！' + escapeHtml(penaltyNote);

    playRobotFrames(simResult.frames, function() {
      if (simResult.missionComplete) {
        statusBox.innerHTML = '🎉 <strong>試跑大成功！</strong>機器人已收齊全部 ' + simResult.totalGems + ' 顆 💎 寶石並抵達 🏁 終點！請按下右側綠色按鈕正式提交過關！' + escapeHtml(penaltyNote);
      } else {
        statusBox.innerHTML = '🧪 <strong>試跑結果：</strong>' + escapeHtml(formatMazeFailureReason(simResult)) + escapeHtml(penaltyNote);
      }
    });
  }

  function dispatchFinalResultUpload(frozenResult) {
    const fb = document.getElementById('stage4-fb');
    const btn = document.getElementById('btn-submit-all');
    btn.disabled = true;
    btn.textContent = '成績與診斷同步中...';

    if (!isCloudBackendEnabled()) {
      btn.disabled = false;
      btn.textContent = getMazeSubmitBtnLabel();
      const payload = frozenResult.payload;
      const localKey = studentInfo.classSeat + '__' + gameConfig.unitTitle;
      const prevLocal = localSessionRecords[localKey];
      const nextCount = (prevLocal ? prevLocal.attemptCount : 0) + 1;
      const bestTotal = prevLocal ? Math.max(prevLocal.bestScore, frozenResult.totalScore) : frozenResult.totalScore;
      localSessionRecords[localKey] = {
        hasRecord: true,
        recordedName: studentInfo.studentName,
        bestScore: bestTotal,
        stage1Score: (!prevLocal || frozenResult.totalScore > prevLocal.bestScore) ? payload.stage1Score : prevLocal.stage1Score,
        stage2Score: (!prevLocal || frozenResult.totalScore > prevLocal.bestScore) ? payload.stage2Score : prevLocal.stage2Score,
        stage3Score: (!prevLocal || frozenResult.totalScore > prevLocal.bestScore) ? payload.stage3Score : prevLocal.stage3Score,
        stage4Score: (!prevLocal || frozenResult.totalScore > prevLocal.bestScore) ? payload.stage4Score : prevLocal.stage4Score,
        attemptCount: nextCount,
        weaknessDiagnosis: payload.weaknessDiagnosis
      };
      pendingFinalResult = null;
      showFinalResultScreen(frozenResult.totalScore, frozenResult.elapsedSeconds, frozenResult.weaknessList, '💻 本機預覽模式：已完成結算（連線雲端 API 後將自動寫入試算表）');
      return;
    }

    gasApiCall('submitStudentResult', [frozenResult.payload], function(res) {
      btn.disabled = false;
      if (res && res.success) {
        btn.textContent = getMazeSubmitBtnLabel();
        pendingFinalResult = null;
        showFinalResultScreen(frozenResult.totalScore, frozenResult.elapsedSeconds, frozenResult.weaknessList, res.message);
      } else {
        btn.textContent = '重新上傳成績 ✅';
        showInlineError(fb, (res && res.message) || '成績寫入失敗，請再試一次！');
      }
    }, function(err) {
      btn.disabled = false;
      btn.textContent = '重新上傳成績 ✅';
      showInlineError(fb, '上傳失敗：' + err.message);
    }, 25000);
  }

  function checkStage4AndSubmit() {
    if (mazeSimAnimating) return;
    if (pendingFinalResult) {
      dispatchFinalResultUpload(pendingFinalResult);
      return;
    }

    const fb = document.getElementById('stage4-fb');
    const statusBox = document.getElementById('maze-sim-status');

    if (hasUnansweredMazeChoices()) {
      showInlineError(fb, '⚠️ 請先完成右側所有選擇題，再啟動機器人！');
      return;
    }

    if (fb) fb.classList.add('hidden');
    mazeWrongChoiceIndices.clear();
    if (statusBox) {
      statusBox.innerHTML = '🚀 <strong>正式啟動機器人！</strong>正在執行你選擇的 Python 導航指令...';
    }

    const simResult = simulateRobotChoices(activeMazeConfig, mazeSelectedOps);

    playRobotFrames(simResult.frames, function() {
      if (!simResult.missionComplete) {
        scores.s4 = Math.max(6, scores.s4 - 4);
        weaknessSet.add('關係運算子判讀與邊界條件判斷');
        (activeMazeConfig.choices || []).forEach(function(ch, cIdx) {
          if (mazeSelectedOps[cIdx] !== ch.correctOp) {
            mazeWrongChoiceIndices.add(cIdx);
          }
        });
        renderMazeCodeViewer();
        renderMazeChoices();
        const reasonMsg = formatMazeFailureReason(simResult);
        if (statusBox) statusBox.innerHTML = '⚠️ <strong>本次挑戰未過關：</strong>' + escapeHtml(reasonMsg);
        showInlineError(fb, '❌ ' + reasonMsg + '（本關目前 ' + scores.s4 + ' 分）');
        triggerCooldown('btn-submit-all', getMazeSubmitBtnLabel(), 4);
        return;
      }

      if (statusBox) {
        statusBox.innerHTML = '🏆 <strong>任務達成！</strong>已成功收齊全部 ' + simResult.totalGems + ' 顆 💎 寶石並抵達 🏁 終點！';
      }

      if (currentMazeIndex < activeMazeList.length - 1) {
        const nextNum = currentMazeIndex + 2;
        const submitBtn = document.getElementById('btn-submit-all');
        if (submitBtn) submitBtn.disabled = true;
        fb.className = 'feedback fb-ok';
        fb.textContent = '🎉 第 ' + (currentMazeIndex + 1) + ' 題尋寶成功（收齊全部寶石並抵達終點）！即將進入第 ' + nextNum + ' / ' + activeMazeList.length + ' 題...';
        fb.classList.remove('hidden');
        setTimeout(function() {
          currentMazeIndex++;
          loadCurrentMazePuzzle();
        }, 1050);
        return;
      }

      stageDurations.s4 = Math.max(1, Math.round((Date.now() - stageStartTime) / 1000));
      clearInterval(timerInterval);
      const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
      const totalScore = scores.s1 + scores.s2 + scores.s3 + scores.s4;
      const weaknessList = Array.from(weaknessSet);
      const weaknessDiagnosis = weaknessList.length > 0 ? weaknessList.join('；') : '四關概念通透（一次精準通關）';

      if (isTeacherPreviewMode) {
        showFinalResultScreen(totalScore, elapsedSeconds, weaknessList, '👁️ 教師預覽試玩完成（預覽模式不寫入正式學生成績試算表）');
        return;
      }

      pendingFinalResult = {
        totalScore: totalScore,
        elapsedSeconds: elapsedSeconds,
        weaknessList: weaknessList,
        payload: {
          submissionId: currentSubmissionId,
          unitTitle: gameConfig.unitTitle,
          classSeat: studentInfo.classSeat,
          studentId: studentInfo.studentId,
          studentName: studentInfo.studentName || '',
          totalScore: totalScore,
          stage1Score: scores.s1,
          stage2Score: scores.s2,
          stage3Score: scores.s3,
          stage4Score: scores.s4,
          elapsedSeconds: elapsedSeconds,
          weaknessDiagnosis: weaknessDiagnosis
        }
      };

      dispatchFinalResultUpload(pendingFinalResult);
    });
  }

  function showFinalResultScreen(totalScore, elapsedSeconds, weaknessList, statusMessage) {
    if (!isTeacherPreviewMode) clearActiveGameSession();
    for (let i = 1; i <= 4; i++) {
      document.getElementById('stage-' + i).classList.add('hidden');
      document.getElementById('step-tab-' + i).className = 'step done';
    }
    document.getElementById('result-view').classList.remove('hidden');

    const titleIdentity = isTeacherPreviewMode
      ? '👩‍🏫 教師預覽試玩結果'
      : escapeHtml(getStudentDisplayLabel(studentInfo)) + '（第 ' + attemptNumber + ' 次挑戰）';

    document.getElementById('result-summary').innerHTML =
      '<p style="font-size:1.2rem; margin:4px 0;"><strong>' + titleIdentity + '</strong></p>' +
      '<p style="font-size:2.3rem; font-weight:800; color:var(--primary); margin:8px 0;">總分：' + totalScore + ' 分</p>' +
      '<p style="color:#cbd5e1;">' +
        '第一關(填空)：<strong>' + scores.s1 + '</strong>/20 ｜ ' +
        '第二關(重組)：<strong>' + scores.s2 + '</strong>/30 ｜ ' +
        '第三關(詠唱戰)：<strong>' + scores.s3 + '</strong>/30 ｜ ' +
        '第四關(迷宮)：<strong>' + scores.s4 + '</strong>/20 ｜ ' +
        '總耗時：<strong>' + elapsedSeconds + '</strong> 秒' +
      '</p>';

    const tagsBox = document.getElementById('result-weakness-tags');
    if (weaknessList.length === 0) {
      tagsBox.innerHTML = '<span class="weakness-pill" style="border-color:#22c55e; color:#86efac; background:rgba(34,197,94,0.15);">🌟 太棒了！四個關卡皆無邏輯失誤，觀念非常紮實！</span>';
    } else {
      tagsBox.innerHTML = weaknessList.map(function(w) {
        return '<span class="weakness-pill">⚠️ 建議複習：' + escapeHtml(w) + '</span>';
      }).join('');
    }

    document.getElementById('result-stage-times').textContent =
      '各關思考時間：第一關 ' + stageDurations.s1 + ' 秒 ｜ 第二關 ' + stageDurations.s2 + ' 秒 ｜ 第三關 ' + stageDurations.s3 + ' 秒 ｜ 第四關 ' + stageDurations.s4 + ' 秒';
    document.getElementById('sync-status').textContent = statusMessage;
  }

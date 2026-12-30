/**
 * 國中三年級 Python 邏輯互動學習遊戲 - GAS 後端
 */

const TARGET_SPREADSHEET_ID = '15-N3gy2B9wFRqH-dLo1GziOVfNchw2XGXlibL_qHk78';
const SHEET_CONFIG = '題庫設定';
const SHEET_SCORES = '學生成績';
const SHEET_ROSTER = '2+3年級的名單';
const CACHE_KEY = 'WEEKLY_PYTHON_GAME_CONFIG';
const CACHE_KEY_SHEETS_INIT = 'PY_GAME_SHEETS_INIT_V2';
const CACHE_KEY_ROSTER = 'PY_GAME_ROSTER_INDEX_V1';
const CACHE_KEY_ROSTER_REFRESH_LOCK = 'PY_GAME_ROSTER_REFRESH_COOLDOWN';
const CACHE_KEY_ALL_UNITS = 'PY_GAME_ALL_UNITS_V1';
const CACHE_KEY_TEACHER_TOKEN_PREFIX = 'PY_TEACHER_TOK_';
const FRONTEND_HOMEPAGE_URL = 'https://python-games-coral.vercel.app/';
const DEFAULT_TEACHER_PWD = '1234';
const PROP_SPREADSHEET_ID = 'PYTHON_GAME_SPREADSHEET_ID';
const PROP_MIGRATION_DONE = 'PY_GAME_SCORE_MIGRATION_V2';
const PROP_GEMINI_API_KEY = 'PY_GAME_GEMINI_API_KEY';
const GEMINI_MODEL_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent';

/**
 * 安全寫入 CacheService（避免超過單筆 100KB 上限拋錯）
 */
function safeCachePut(cache, key, valueStr, ttlSeconds) {
  try {
    if (!valueStr) return false;
    if (Utilities.newBlob(valueStr).getBytes().length > 95000) return false;
    cache.put(key, valueStr, ttlSeconds);
    return true;
  } catch (e) {
    Logger.log('safeCachePut skipped (' + key + '): ' + e.message);
    return false;
  }
}

/**
 * 取得綁定的 Google 試算表（優先讀取 ScriptProperties，其次連線預設試算表 ID）
 */
function getOrCreateSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(PROP_SPREADSHEET_ID);
  if (savedId) {
    try {
      const existingSs = SpreadsheetApp.openById(savedId);
      if (existingSs) {
        return existingSs;
      }
    } catch (e) {
      Logger.log('Saved spreadsheet warning: ' + e.message);
    }
  }

  if (TARGET_SPREADSHEET_ID) {
    try {
      const targetSs = SpreadsheetApp.openById(TARGET_SPREADSHEET_ID);
      if (targetSs) {
        return targetSs;
      }
    } catch (e) {
      Logger.log('Target spreadsheet open warning: ' + e.message);
    }
  }

  const activeSs = SpreadsheetApp.getActiveSpreadsheet();
  if (activeSs) {
    return activeSs;
  }

  const newSs = SpreadsheetApp.create('國三Python互動學習遊戲_題庫與成績');
  props.setProperty(PROP_SPREADSHEET_ID, newSs.getId());
  return newSs;
}

/**
 * 內部共用：輸出標準 JSON 回應（支援跨網域 GitHub Pages 讀取）
 */
function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * 內部共用：受控 API 白名單路由（禁止動態呼叫未授權全域函式）
 */
function dispatchApiAction_(action, args) {
  const a = Array.isArray(args) ? args : [];
  switch (String(action || '').trim()) {
    case 'health':
      return { ok: true, service: 'Python Logic Challenge GAS API', version: '3.0', timestamp: new Date().toISOString() };
    case 'getGameConfig':
      return getGameConfig();
    case 'getStudentUnitPortal':
      return getStudentUnitPortal(a[0], a[1]);
    case 'verifyStudentLogin':
      return verifyStudentLogin(a[0], a[1]);
    case 'submitStudentResult':
      return submitStudentResult(a[0]);
    case 'verifyTeacherPassword':
      return verifyTeacherPassword(a[0]);
    case 'getAllUnitsData':
      return getAllUnitsData(a[0], a[1]);
    case 'saveTeacherConfig':
      return saveTeacherConfig(a[0], a[1], a[2]);
    case 'getTeacherScoresReport':
      return getTeacherScoresReport(a[0]);
    case 'setStudentLeaveStatus':
      return setStudentLeaveStatus(a[0], a[1]);
    case 'getTeacherAiKeyStatus':
      return getTeacherAiKeyStatus(a[0]);
    case 'saveTeacherGeminiApiKey':
      return saveTeacherGeminiApiKey(a[0], a[1]);
    case 'runTeacherAiAdjustServer':
      return runTeacherAiAdjustServer(a[0], a[1]);
    default:
      return { success: false, errorCode: 'UNKNOWN_ACTION', message: '未支援的 API 動作：' + String(action || '') };
  }
}

/**
 * Web App POST 進入點（供 GitHub Pages 前端以 text/plain;charset=utf-8 呼叫，避免 CORS Preflight）
 */
function doPost(e) {
  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const req = JSON.parse(rawBody);
    const result = dispatchApiAction_(req.action, req.args);
    return jsonResponse_({ ok: true, data: result });
  } catch (err) {
    Logger.log('doPost error: ' + err.message);
    return jsonResponse_({ ok: false, error: '後端 API 處理失敗：' + err.message });
  }
}

/**
 * Web App GET 進入點（?action=health 或 ?action=getGameConfig 回傳 JSON；直接開網址則導引至 GitHub Pages 前端）
 */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).trim() : '';
  if (action === 'health' || action === 'getGameConfig') {
    try {
      const data = dispatchApiAction_(action, []);
      return jsonResponse_({ ok: true, data: data });
    } catch (err) {
      return jsonResponse_({ ok: false, error: err.message });
    }
  }

  try {
    const cache = CacheService.getScriptCache();
    if (!cache.get(CACHE_KEY_SHEETS_INIT)) {
      initSheetsIfNeeded();
      safeCachePut(cache, CACHE_KEY_SHEETS_INIT, '1', 600);
    }
  } catch (err) {
    Logger.log('doGet init warning: ' + err.message);
  }

  const redirectHtml =
    '<!DOCTYPE html><html lang="zh-TW"><head><meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Python 邏輯解碼任務｜前往新版網站</title>' +
    '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#f8fafc;font-family:"Microsoft JhengHei",sans-serif;padding:20px;}' +
    '.box{max-width:520px;background:#1e293b;border:1.5px solid #38bdf8;border-radius:16px;padding:28px;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.45);}' +
    'a.btn{display:inline-block;margin-top:16px;padding:12px 24px;border-radius:10px;background:#38bdf8;color:#0f172a;font-weight:800;text-decoration:none;font-size:1.05rem;}' +
    'a.btn:hover{background:#7dd3fc;}</style></head><body>' +
    '<div class="box"><h2 style="margin-top:0;color:#38bdf8;">🐍 Python 邏輯解碼任務</h2>' +
    '<p style="color:#cbd5e1;line-height:1.7;">本網站已升級為高速前後端分離架構（Vercel 靜態前端＋GAS 雲端後端 API），請點擊下方按鈕前往新版首頁！</p>' +
    '<a class="btn" href="' + FRONTEND_HOMEPAGE_URL + '" target="_top" rel="noopener">🚀 前往 Python 邏輯解碼任務網站</a>' +
    '<p style="font-size:0.84rem;color:#94a3b8;margin-top:16px;word-break:break-all;">' + FRONTEND_HOMEPAGE_URL + '</p></div></body></html>';

  return HtmlService.createHtmlOutput(redirectHtml)
    .setTitle('Python 邏輯解碼任務｜國三資訊課')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * 清理單元名稱中的試算表非法字元
 */
function sanitizeSheetBaseName(unitTitle) {
  let clean = String(unitTitle || '未命名單元')
    .trim()
    .replace(/[:\\\/\?\*\[\]]/g, '_')
    .replace(/^'+|'+$/g, '');
  if (!clean) clean = '未命名單元';
  return clean.substring(0, 88);
}

/**
 * 取得單元題庫設定工作表名稱（題庫_單元名稱）
 */
function getUnitConfigSheetName(unitTitle) {
  return '題庫_' + sanitizeSheetBaseName(unitTitle);
}

/**
 * 取得單元學生成績工作表名稱（成績_單元名稱）
 */
function getUnitScoreSheetName(unitTitle) {
  return '成績_' + sanitizeSheetBaseName(unitTitle);
}

/**
 * 取得預設範例題庫物件
 */
function getDefaultUnitConfig() {
  return {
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
      s1: '先閱讀整段程式碼的流程，再為藍色的下拉選單挑選出正確的 Python 運算子或關鍵字！',
      s2: '裡面藏了 1 行無效干擾積木，請先按「🚫 排除」移至下方排除區；其餘積木可用滑鼠拖曳調整順序，並記得冒號 : 的下一行要按「縮排 ▶」！',
      s3: '【邏輯詠唱戰｜共 5 回合】化身邏輯勇者討伐 Bug 魔王！觀察目前魔力變數與黃色執行游標，連續 5 回合點擊正確的「詠唱技能卡」即可發動暴擊擊倒魔王；選錯則會遭到魔王反擊喔！',
      s4: '【機器人尋寶導航｜共 3 題】閱讀右側機器人導航 Python 程式，透過「關係運算子選擇題（>、<、>=、<=、==、!=）」選出正確的運算子！\n讓機器人從起點出發，避開 🔥 火焰陷阱、收齊地圖上全部 💎 寶石並順利抵達標示的 🏁 終點即可過關！'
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
}

/**
 * 取得或自動建立指定單元的「學生成績」獨立工作表（成績_單元名稱）
 */
function getOrCreateUnitScoreSheet(ss, unitTitle) {
  const scoreSheetName = getUnitScoreSheetName(unitTitle);
  let sheet = ss.getSheetByName(scoreSheetName);
  if (!sheet) {
    sheet = ss.insertSheet(scoreSheetName);
    ensureScoreSheetSchema(sheet);
  } else if (sheet.getLastRow() === 0) {
    ensureScoreSheetSchema(sheet);
  }
  return sheet;
}

/**
 * 將單一單元完整設定寫入試算表中的獨立題庫工作表，並同步準備該單元的成績工作表
 */
function saveUnitToDedicatedSheet(ss, configObj) {
  const unitTitle = String(configObj.unitTitle || '未命名單元').trim();
  const baseName = sanitizeSheetBaseName(unitTitle);
  const configSheetName = getUnitConfigSheetName(unitTitle);

  let unitSheet = ss.getSheetByName(configSheetName);
  if (!unitSheet) {
    unitSheet = ss.insertSheet(configSheetName);
  } else {
    unitSheet.clear();
  }

  const nowStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  const rows = [
    ['單元設定項目', '設定內容'],
    ['單元名稱', unitTitle],
    ['最後儲存時間', nowStr],
    ['Python 程式碼', configObj.code || ''],
    ['第二關干擾積木', configObj.stage1Distractor || ''],
    ['第一關邏輯填空數', ((configObj.blanks || []).length) + ' 題'],
    ['第三關追蹤測資數', ((configObj.traceScenarios || []).length) + ' 組（各 5 回合）'],
    ['第四關迷宮題數', ((Array.isArray(configObj.robotMazes) && configObj.robotMazes.length) ? configObj.robotMazes.length : 1) + ' 題'],
    ['完整關卡JSON資料', JSON.stringify(configObj)]
  ];

  // 先設定純文字格式，避免試算表將程式碼或 JSON 誤判為公式
  const dataRange = unitSheet.getRange(1, 1, rows.length, 2);
  dataRange.setNumberFormat('@');
  dataRange.setValues(rows);

  unitSheet.getRange('A1:B1')
    .setFontWeight('bold')
    .setBackground('#1e3a8a')
    .setFontColor('#ffffff');
  unitSheet.getRange('A2:A9').setFontWeight('bold').setBackground('#f1f5f9');
  unitSheet.getRange('B4').setWrap(true).setFontFamily('Consolas');
  unitSheet.setColumnWidth(1, 180);
  unitSheet.setColumnWidth(2, 680);

  // 若存在舊版未加「題庫_」前綴的同名設定工作表，自動移除以避免工作表分頁重複
  if (baseName !== configSheetName && baseName !== SHEET_CONFIG && baseName !== SHEET_SCORES) {
    const legacySheet = ss.getSheetByName(baseName);
    if (legacySheet && legacySheet.getLastRow() >= 1 && String(legacySheet.getRange('A1').getValue()).trim() === '單元設定項目') {
      ss.deleteSheet(legacySheet);
    }
  }

  // 同步建立該單元的學生成績工作表（成績_單元名稱），方便教師直接切換檢視
  getOrCreateUnitScoreSheet(ss, unitTitle);
}

/**
 * 將既有總表中的歷史成績自動補同步至各單元獨立成績工作表
 */
function migrateExistingScoresToUnitSheets(ss, masterScoreSheet) {
  if (!masterScoreSheet || masterScoreSheet.getLastRow() < 2) return;
  const lastRow = masterScoreSheet.getLastRow();
  const rows = masterScoreSheet.getRange(2, 1, lastRow - 1, 13).getValues();
  const groupedByUnit = {};

  rows.forEach(function(r) {
    const uTitle = String(r[1] || '').trim();
    if (!uTitle) return;
    if (!groupedByUnit[uTitle]) groupedByUnit[uTitle] = [];
    groupedByUnit[uTitle].push(r);
  });

  Object.keys(groupedByUnit).forEach(function(uTitle) {
    const unitScoreName = getUnitScoreSheetName(uTitle);
    if (!ss.getSheetByName(unitScoreName)) {
      const unitSheet = getOrCreateUnitScoreSheet(ss, uTitle);
      const unitRows = groupedByUnit[uTitle];
      const startRow = 2;
      unitSheet.getRange(startRow, 1, unitRows.length, 4).setNumberFormat('@');
      unitSheet.getRange(startRow, 11, unitRows.length, 1).setNumberFormat('@');
      unitSheet.getRange(startRow, 13, unitRows.length, 1).setNumberFormat('@');
      unitSheet.getRange(startRow, 1, unitRows.length, 13).setValues(unitRows);
    }
  });
}

/**
 * 自動初始化試算表結構（核心工作表建立後僅執行一次歷史遷移，避免每次請求重複掃描總表）
 */
function initSheetsIfNeeded(forceSchemaCheck) {
  const cache = CacheService.getScriptCache();
  if (!forceSchemaCheck && cache.get(CACHE_KEY_SHEETS_INIT)) {
    return;
  }

  const ss = getOrCreateSpreadsheet();
  let configSheet = ss.getSheetByName(SHEET_CONFIG);
  let scoreSheet = ss.getSheetByName(SHEET_SCORES);

  // 若核心工作表尚未建立，使用 ScriptLock 避免多位學生同時開啟網頁時重複建表報錯
  if (!configSheet || !scoreSheet) {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      configSheet = ss.getSheetByName(SHEET_CONFIG);
      scoreSheet = ss.getSheetByName(SHEET_SCORES);

      if (!configSheet) {
        configSheet = ss.insertSheet(SHEET_CONFIG);
        const defaultData = getDefaultUnitConfig();
        const initRows = [
          ['設定項目', '內容值'],
          ['教師密碼', DEFAULT_TEACHER_PWD],
          ['遊戲JSON設定', JSON.stringify(defaultData)],
          ['目前啟用單元', defaultData.unitTitle]
        ];
        const cfgRange = configSheet.getRange(1, 1, initRows.length, 2);
        cfgRange.setNumberFormat('@');
        cfgRange.setValues(initRows);

        configSheet.getRange('A1:B1')
          .setFontWeight('bold')
          .setBackground('#1e293b')
          .setFontColor('#ffffff');
        configSheet.setColumnWidth(1, 150);
        configSheet.setColumnWidth(2, 620);

        // 同步建立第一個單元的獨立題庫與成績工作表
        saveUnitToDedicatedSheet(ss, defaultData);
      }

      if (!scoreSheet) {
        scoreSheet = ss.insertSheet(SHEET_SCORES);
      }
      ensureScoreSheetSchema(scoreSheet);
      migrateExistingScoresToUnitSheets(ss, scoreSheet);
      PropertiesService.getScriptProperties().setProperty(PROP_MIGRATION_DONE, '1');
      safeCachePut(cache, CACHE_KEY_SHEETS_INIT, '1', 600);
    } finally {
      lock.releaseLock();
    }
    return;
  }

  // 確保第 4 列「目前啟用單元」存在
  if (configSheet.getLastRow() < 4) {
    const rawJson = configSheet.getRange('B3').getValue();
    let activeTitle = '第 5 週：BMI 健康體位判斷程式';
    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson);
        if (parsed && parsed.unitTitle) activeTitle = parsed.unitTitle;
      } catch (e) {}
    }
    const row4 = configSheet.getRange('A4:B4');
    row4.setNumberFormat('@');
    row4.setValues([['目前啟用單元', activeTitle]]);
  }

  // 歷史總表分表遷移僅執行一次（記錄於 ScriptProperties），避免每次開啟網頁全表掃描
  const props = PropertiesService.getScriptProperties();
  if (forceSchemaCheck || !props.getProperty(PROP_MIGRATION_DONE)) {
    ensureScoreSheetSchema(scoreSheet);
    migrateExistingScoresToUnitSheets(ss, scoreSheet);
    props.setProperty(PROP_MIGRATION_DONE, '1');
  }
  safeCachePut(cache, CACHE_KEY_SHEETS_INIT, '1', 600);
}

/**
 * 確保成績工作表具備完整 13 欄標題結構（含班級座號合併欄位與舊版自動相容升級）
 */
function ensureScoreSheetSchema(scoreSheet) {
  const headers = [
    '最後更新時間', '單元名稱', '班級座號', '姓名',
    '最高總分(採計)', '第一關(填空20)', '第二關(重組30)', '第三關(詠唱戰30)', '第四關(迷宮20)',
    '採計作答秒數', '主要邏輯弱點診斷', '挑戰次數', '第2次以後挑戰成績紀錄'
  ];

  if (scoreSheet.getLastRow() === 0) {
    scoreSheet.appendRow(headers);
    scoreSheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#0f766e')
      .setFontColor('#ffffff');
    scoreSheet.setFrozenRows(1);
    return;
  }

  // 若為舊版分開「班級」「座號」的 14 欄結構，自動合併為單一「班級座號」欄位
  if (
    scoreSheet.getLastColumn() >= 14 &&
    String(scoreSheet.getRange(1, 3).getValue()).trim() === '班級' &&
    String(scoreSheet.getRange(1, 4).getValue()).trim() === '座號'
  ) {
    const lastRow = scoreSheet.getLastRow();
    if (lastRow >= 2) {
      const oldCols = scoreSheet.getRange(2, 3, lastRow - 1, 2).getValues();
      const mergedCols = oldCols.map(function(r) {
        const c = String(r[0] || '').trim();
        const s = String(r[1] || '').trim();
        return [s && s !== '-' ? c + s : c];
      });
      const targetCol = scoreSheet.getRange(2, 3, lastRow - 1, 1);
      targetCol.setNumberFormat('@');
      targetCol.setValues(mergedCols);
    }
    scoreSheet.deleteColumn(4);
  }

  // 檢查標題列是否與最新 13 欄一致，若不一致則同步更新標題列
  const headerRange = scoreSheet.getRange(1, 1, 1, headers.length);
  const currentHeaders = headerRange.getValues()[0];
  let needsUpdate = false;
  for (let i = 0; i < headers.length; i++) {
    if (String(currentHeaders[i] || '').trim() !== headers[i]) {
      needsUpdate = true;
      break;
    }
  }

  if (needsUpdate) {
    headerRange.setValues([headers])
      .setFontWeight('bold')
      .setBackground('#0f766e')
      .setFontColor('#ffffff');
    scoreSheet.setFrozenRows(1);
  }
}

/**
 * 學生端取得目前啟用單元設定（優先讀取 CacheService，並具備 JSON 容錯保護）
 */
function getGameConfig() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(CACHE_KEY);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        cache.remove(CACHE_KEY);
      }
    }

    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_CONFIG);
    const rawJson = sheet.getRange('B3').getValue();

    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson);
        safeCachePut(cache, CACHE_KEY, rawJson, 300);
        return parsed;
      } catch (e) {}
    }
  } catch (err) {
    Logger.log('getGameConfig error: ' + err.message);
  }
  return getDefaultUnitConfig();
}

/**
 * 內部共用：驗證教師管理憑證（支援 60 分鐘有效 Session Token 或教師管理密碼）
 */
function verifyTeacherPasswordInternal_(ss, credential) {
  const input = String(credential == null ? '' : credential).trim();
  if (!input) return false;

  // 1. 優先檢查限時 Session Token（由 verifyTeacherPassword 核發，避免每次請求重傳明碼密碼）
  const cache = CacheService.getScriptCache();
  if (cache.get(CACHE_KEY_TEACHER_TOKEN_PREFIX + input) === '1') {
    return true;
  }

  // 2. 比對試算表 B2 教師管理密碼
  const sheet = ss.getSheetByName(SHEET_CONFIG);
  if (!sheet) return false;
  const storedPwd = String(sheet.getRange('B2').getValue()).trim();
  return Boolean(storedPwd) && input === storedPwd;
}

/**
 * 內部共用：取得「所有已儲存單元工作表清單與完整設定」以及「目前全班啟用單元」
 * 支援快取（5 分鐘）並批次讀取各單元工作表以減少 RPC 次數
 */
function getAllUnitsData_(skipCache) {
  const cache = CacheService.getScriptCache();
  if (!skipCache) {
    const cached = cache.get(CACHE_KEY_ALL_UNITS);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        cache.remove(CACHE_KEY_ALL_UNITS);
      }
    }
  }

  initSheetsIfNeeded();
  const ss = getOrCreateSpreadsheet();
  const configSheet = ss.getSheetByName(SHEET_CONFIG);

  const cfgVals = configSheet.getRange('B3:B4').getValues();
  const activeRawJson = cfgVals[0][0];
  let activeUnitTitle = String(cfgVals[1][0] || '').trim();
  let activeConfig = null;
  if (activeRawJson) {
    try {
      activeConfig = JSON.parse(activeRawJson);
      if (!activeUnitTitle && activeConfig && activeConfig.unitTitle) {
        activeUnitTitle = activeConfig.unitTitle;
      }
    } catch (e) {}
  }

  const unitsMap = {};
  const sheets = ss.getSheets();
  sheets.forEach(function(sh) {
    const name = sh.getName();
    // 略過系統表與成績工作表，避免多餘的試算表讀取
    if (name === SHEET_CONFIG || name === SHEET_SCORES || name === SHEET_ROSTER || name.indexOf('成績_') === 0) return;
    if (sh.getLastRow() >= 9) {
      // 一次批次讀取 A1:B9，將原本 3 次 RPC 降為 1 次
      const block = sh.getRange(1, 1, 9, 2).getValues();
      if (block[0][0] === '單元設定項目') {
        const uTitle = String(block[1][1] || name).trim();
        const uJson = block[8][1];
        if (uJson) {
          try {
            const parsed = JSON.parse(uJson);
            if (parsed && parsed.code !== undefined) {
              parsed.unitTitle = uTitle;
              unitsMap[uTitle] = parsed;
            }
          } catch (e) {}
        }
      }
    }
  });

  // 若目前啟用單元尚未建立獨立工作表，自動補建一份
  if (activeConfig && activeUnitTitle && !unitsMap[activeUnitTitle]) {
    activeConfig.unitTitle = activeUnitTitle;
    saveUnitToDedicatedSheet(ss, activeConfig);
    unitsMap[activeUnitTitle] = activeConfig;
  }

  const result = {
    activeUnitTitle: activeUnitTitle,
    units: unitsMap
  };
  safeCachePut(cache, CACHE_KEY_ALL_UNITS, JSON.stringify(result), 300);
  return result;
}

/**
 * 教師後台取得「所有已儲存單元工作表清單與完整設定」（需驗證教師密碼，避免未授權讀取全部草稿）
 */
function getAllUnitsData(password, skipCache) {
  try {
    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();
    if (!verifyTeacherPasswordInternal_(ss, password)) {
      return {
        success: false,
        authFailed: true,
        message: '教師密碼驗證失效，無法讀取題庫清單！'
      };
    }
    const data = getAllUnitsData_(Boolean(skipCache));
    return {
      success: true,
      activeUnitTitle: data.activeUnitTitle,
      units: data.units
    };
  } catch (err) {
    return { success: false, message: '讀取單元清單時發生錯誤：' + err.message };
  }
}

/**
 * 安全轉換數值（避免 NaN 導致 GAS google.script.run 序列化回傳 null）
 */
function safeNum(val, fallback) {
  if (typeof val === 'number' && !isNaN(val) && isFinite(val)) {
    return val;
  }
  const parsed = parseFloat(String(val == null ? '' : val).replace(/[^\d.\-]/g, ''));
  return (!isNaN(parsed) && isFinite(parsed)) ? parsed : (fallback || 0);
}

/**
 * 安全格式化儲存格日期或文字
 */
function formatCellDateOrStr(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  }
  return String(val == null ? '' : val).trim();
}

/**
 * 正規化登入代碼（班級座號／學號）：移除空白並將全形英數轉為半形
 */
function normalizeLoginCode(val) {
  return String(val == null ? '' : val)
    .replace(/[\uFF01-\uFF5E]/g, function(ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    })
    .replace(/\u3000/g, ' ')
    .replace(/\s+/g, '')
    .trim();
}

/**
 * 正規化工作表標題名稱（去除空白與常見連接符號，以利自動偵測欄位）
 */
function normalizeHeaderLabel(val) {
  return normalizeLoginCode(val)
    .replace(/[+＋_\-／\/（）()【】\[\]]/g, '')
    .toLowerCase();
}

/**
 * 建立名單列的班級座號比對候選值（同時相容單欄「班級座號」與分開的「班級」「座號」兩欄）
 */
function buildRosterClassSeatCandidates(rawCombined, rawClass, rawSeat) {
  const list = [];
  const combined = normalizeLoginCode(rawCombined);
  if (combined) {
    list.push(combined);
    const noDash = combined.replace(/[-－]/g, '');
    if (noDash && list.indexOf(noDash) === -1) {
      list.push(noDash);
    }
  }

  const cls = normalizeLoginCode(rawClass);
  const seat = normalizeLoginCode(rawSeat);
  if (cls && seat) {
    const paddedSeat = (/^\d+$/.test(seat) && seat.length === 1) ? ('0' + seat) : seat;
    const joinedPadded = cls + paddedSeat;
    const joinedRaw = cls + seat;
    if (list.indexOf(joinedPadded) === -1) list.push(joinedPadded);
    if (list.indexOf(joinedRaw) === -1) list.push(joinedRaw);
  }
  return list;
}

/**
 * 建立並快取「2+3年級的名單」索引，大幅降低全班同時登入的試算表讀取負載
 */
function loadRosterIndex(ss, forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    const cached = cache.get(CACHE_KEY_ROSTER);
    if (cached) {
      try {
        return { ok: true, fromCache: true, index: JSON.parse(cached) };
      } catch (e) {
        cache.remove(CACHE_KEY_ROSTER);
      }
    }
  }

  const rosterSheet = ss.getSheetByName(SHEET_ROSTER);
  if (!rosterSheet) {
    return {
      ok: false,
      code: 'ROSTER_NOT_FOUND',
      message: '⚠️ 系統找不到「' + SHEET_ROSTER + '」工作表，無法驗證身分，請通知資訊老師檢查試算表！'
    };
  }

  const lastRow = rosterSheet.getLastRow();
  const lastCol = rosterSheet.getLastColumn();
  if (lastRow < 2 || lastCol < 2) {
    return {
      ok: false,
      code: 'ROSTER_EMPTY',
      message: '⚠️ 「' + SHEET_ROSTER + '」工作表目前沒有學生資料，請通知資訊老師確認！'
    };
  }

  // 使用 getDisplayValues() 保留數字前導零，確保與試算表顯示文字完全一致
  const values = rosterSheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const maxScanRow = Math.min(5, values.length);
  let headerRowIdx = -1;
  let colClassSeat = -1;
  let colClass = -1;
  let colSeat = -1;
  let colStudentId = -1;
  let colName = -1;

  for (let r = 0; r < maxScanRow; r++) {
    let tmpClassSeatExact = -1;
    let tmpClassSeatPartial = -1;
    let tmpClass = -1;
    let tmpSeat = -1;
    let tmpIdExact = -1;
    let tmpIdPartial = -1;
    let tmpNameExact = -1;
    let tmpNamePartial = -1;

    for (let c = 0; c < values[r].length; c++) {
      const h = normalizeHeaderLabel(values[r][c]);
      if (!h) continue;
      if (tmpClassSeatExact === -1 && (h === '班級座號' || h === '班座')) {
        tmpClassSeatExact = c;
      } else if (tmpClassSeatPartial === -1 && (h.indexOf('班級座號') !== -1 || h.indexOf('班座') !== -1)) {
        tmpClassSeatPartial = c;
      } else if (tmpClass === -1 && (h === '班級' || h === '班別')) {
        tmpClass = c;
      } else if (tmpSeat === -1 && (h === '座號' || h === '號碼')) {
        tmpSeat = c;
      }

      if (tmpIdExact === -1 && h === '學號') {
        tmpIdExact = c;
      } else if (tmpIdPartial === -1 && h.indexOf('學號') !== -1) {
        tmpIdPartial = c;
      }

      if (tmpNameExact === -1 && (h === '姓名' || h === '學生姓名')) {
        tmpNameExact = c;
      } else if (tmpNamePartial === -1 && h.indexOf('姓名') !== -1) {
        tmpNamePartial = c;
      }
    }

    const pickedClassSeat = tmpClassSeatExact !== -1 ? tmpClassSeatExact : tmpClassSeatPartial;
    const pickedId = tmpIdExact !== -1 ? tmpIdExact : tmpIdPartial;
    const pickedName = tmpNameExact !== -1 ? tmpNameExact : tmpNamePartial;

    if (pickedId !== -1 && (pickedClassSeat !== -1 || (tmpClass !== -1 && tmpSeat !== -1))) {
      headerRowIdx = r;
      colClassSeat = pickedClassSeat;
      colClass = tmpClass;
      colSeat = tmpSeat;
      colStudentId = pickedId;
      colName = pickedName;
      break;
    }
  }

  if (headerRowIdx === -1) {
    return {
      ok: false,
      code: 'ROSTER_HEADER_ERROR',
      message: '⚠️ 無法在「' + SHEET_ROSTER + '」辨識「班級座號」與「學號」欄位標題，請通知資訊老師檢查第 1 列標題！'
    };
  }

  const index = {};
  for (let i = headerRowIdx + 1; i < values.length; i++) {
    const row = values[i];
    const rawCombined = colClassSeat !== -1 ? row[colClassSeat] : '';
    const rawClass = colClass !== -1 ? row[colClass] : '';
    const rawSeat = colSeat !== -1 ? row[colSeat] : '';
    const candidates = buildRosterClassSeatCandidates(rawCombined, rawClass, rawSeat);
    if (candidates.length === 0) continue;

    const expectedId = normalizeLoginCode(row[colStudentId]);
    const matchedName = colName !== -1 ? String(row[colName] || '').trim() : '';
    const canonicalSeat = candidates[candidates.length - 1].indexOf('-') === -1
      ? (normalizeLoginCode(rawCombined).replace(/[-－]/g, '') || candidates[0])
      : candidates[0];

    // 以精簡陣列 [學號, 姓名, 標準班級座號] 存入快取，減少記憶體與序列化體積
    const entry = [expectedId, matchedName, canonicalSeat];
    candidates.forEach(function(cand) {
      if (!index[cand]) index[cand] = [];
      index[cand].push(entry);
    });
  }

  safeCachePut(cache, CACHE_KEY_ROSTER, JSON.stringify(index), 300);
  return { ok: true, fromCache: false, index: index };
}

function matchStudentInRosterIndex(index, cleanClassSeat, cleanStudentId) {
  const inputSeatNoDash = cleanClassSeat.replace(/[-－]/g, '');
  const entries = (index[cleanClassSeat] || []).concat(
    inputSeatNoDash !== cleanClassSeat ? (index[inputSeatNoDash] || []) : []
  );

  if (entries.length === 0) {
    return {
      success: false,
      code: 'SEAT_NOT_FOUND',
      message: '❌ 名單中查無班級座號「' + cleanClassSeat + '」，請確認後再試一次！'
    };
  }

  let seatHasEmptyId = false;
  const targetIdUpper = cleanStudentId.toUpperCase();
  for (let i = 0; i < entries.length; i++) {
    const expectedId = String(entries[i][0] || '');
    if (!expectedId) {
      seatHasEmptyId = true;
      continue;
    }
    if (expectedId.toUpperCase() === targetIdUpper) {
      return {
        success: true,
        classSeat: entries[i][2] || cleanClassSeat,
        studentName: String(entries[i][1] || '')
      };
    }
  }

  if (seatHasEmptyId) {
    return {
      success: false,
      code: 'STUDENT_ID_MISSING',
      message: '⚠️ 名單中此班級座號尚未登記學號，暫時無法登入，請通知資訊老師協助確認！'
    };
  }

  return {
    success: false,
    code: 'WRONG_STUDENT_ID',
    message: '❌ 學號輸入錯誤，無法登入！請確認學號後再試一次。'
  };
}

/**
 * 透過「2+3年級的名單」工作表比對「班級座號」與「學號」
 * - 優先使用 5 分鐘快取索引加速全班登入
 * - 若快取比對失敗（例如老師剛補登轉學生），每 20 秒最多自動重載一次試算表名單複查
 */
function verifyStudentRosterLogin(ss, classSeat, studentId) {
  const cleanClassSeat = normalizeLoginCode(classSeat);
  const cleanStudentId = normalizeLoginCode(studentId);

  if (!cleanClassSeat) {
    return {
      success: false,
      code: 'EMPTY_CLASS_SEAT',
      message: '⚠️ 請輸入你的班級座號後再試一次！'
    };
  }
  if (!cleanStudentId) {
    return {
      success: false,
      code: 'EMPTY_STUDENT_ID',
      message: '⚠️ 請輸入你的學號以完成驗證！'
    };
  }

  const loaded = loadRosterIndex(ss, false);
  if (!loaded.ok) {
    return {
      success: false,
      code: loaded.code,
      message: loaded.message
    };
  }

  const firstAttempt = matchStudentInRosterIndex(loaded.index, cleanClassSeat, cleanStudentId);
  if (firstAttempt.success || !loaded.fromCache) {
    return firstAttempt;
  }

  // 快取未命中時，節流每 20 秒最多強制刷新一次名單，兼顧即時性與防雪崩
  const cache = CacheService.getScriptCache();
  if (!cache.get(CACHE_KEY_ROSTER_REFRESH_LOCK)) {
    safeCachePut(cache, CACHE_KEY_ROSTER_REFRESH_LOCK, '1', 20);
    const refreshed = loadRosterIndex(ss, true);
    if (refreshed.ok) {
      return matchStudentInRosterIndex(refreshed.index, cleanClassSeat, cleanStudentId);
    }
  }

  return firstAttempt;
}

/**
 * 供獨立驗證呼叫的學生登入函式
 */
function verifyStudentLogin(classSeat, studentId) {
  try {
    const ss = getOrCreateSpreadsheet();
    return verifyStudentRosterLogin(ss, classSeat, studentId);
  } catch (err) {
    return {
      success: false,
      code: 'VERIFY_ERROR',
      message: '驗證名單時發生錯誤：' + err.message
    };
  }
}

/**
 * 先透過「2+3年級的名單」驗證「班級座號」與「學號」，通過後依「班級座號」查詢學生所有單元成績
 */
function getStudentUnitPortal(classSeat, studentId) {
  const ss = getOrCreateSpreadsheet();
  const auth = verifyStudentRosterLogin(ss, classSeat, studentId);
  if (!auth.success) {
    return {
      success: false,
      authFailed: true,
      errorCode: auth.code,
      message: auth.message
    };
  }

  initSheetsIfNeeded();
  const cleanClassSeat = auth.classSeat;
  const rosterName = auth.studentName;
  let resolvedStudentName = rosterName;

  const allData = getAllUnitsData_(false);
  const unitsMap = allData.units || {};
  const activeUnitTitle = allData.activeUnitTitle || '';
  const masterSheet = ss.getSheetByName(SHEET_SCORES);

  // 一次讀取總表建立該學生跨單元成績索引，避免對每個單元分頁重複做全表讀取
  const masterRecordByUnit = {};
  if (masterSheet && masterSheet.getLastRow() >= 2) {
    const masterRows = masterSheet.getRange(2, 1, masterSheet.getLastRow() - 1, 13).getValues();
    for (let i = 0; i < masterRows.length; i++) {
      const r = masterRows[i];
      if (normalizeLoginCode(r[2]).replace(/[-－]/g, '') === cleanClassSeat) {
        const uKey = String(r[1] || '').trim();
        if (uKey && !masterRecordByUnit[uKey]) {
          masterRecordByUnit[uKey] = r;
        }
      }
    }
  }

  // 排序單元：將目前全班啟用單元置頂，其餘歷史單元依序排列
  const unitTitles = Object.keys(unitsMap);
  unitTitles.sort(function(a, b) {
    if (a === activeUnitTitle) return -1;
    if (b === activeUnitTitle) return 1;
    return 0;
  });

  const unitRecords = unitTitles.map(function(uTitle) {
    // 優先使用總表單次讀取結果；僅在總表查無紀錄時才備援查詢獨立成績分頁
    let matchedRow = masterRecordByUnit[uTitle] || null;
    if (!matchedRow) {
      const unitScoreSheetName = getUnitScoreSheetName(uTitle);
      const unitScoreSheet = ss.getSheetByName(unitScoreSheetName);
      if (unitScoreSheet && unitScoreSheet.getLastRow() >= 2) {
        const uRows = unitScoreSheet.getRange(2, 1, unitScoreSheet.getLastRow() - 1, 13).getValues();
        for (let i = 0; i < uRows.length; i++) {
          if (normalizeLoginCode(uRows[i][2]).replace(/[-－]/g, '') === cleanClassSeat) {
            matchedRow = uRows[i];
            break;
          }
        }
      }
    }

    if (matchedRow) {
      const rowName = String(matchedRow[3] || '').trim();
      if (!resolvedStudentName && rowName) {
        resolvedStudentName = rowName;
      }
      const isLeave = isLeaveScoreValue_(matchedRow[4], matchedRow[10]);
      if (isLeave) {
        return {
          unitTitle: uTitle,
          isActiveUnit: (uTitle === activeUnitTitle),
          hasRecord: true,
          isOnLeave: true,
          recordedName: rosterName || rowName,
          bestScore: '-',
          stage1Score: '-',
          stage2Score: '-',
          stage3Score: '-',
          stage4Score: '-',
          elapsedSeconds: '-',
          weaknessDiagnosis: '請假',
          attemptCount: 0,
          lastUpdated: formatCellDateOrStr(matchedRow[0])
        };
      }
      return {
        unitTitle: uTitle,
        isActiveUnit: (uTitle === activeUnitTitle),
        hasRecord: true,
        isOnLeave: false,
        recordedName: rosterName || rowName,
        bestScore: safeNum(matchedRow[4], 0),
        stage1Score: safeNum(matchedRow[5], 0),
        stage2Score: safeNum(matchedRow[6], 0),
        stage3Score: safeNum(matchedRow[7], 0),
        stage4Score: safeNum(matchedRow[8], 0),
        elapsedSeconds: safeNum(matchedRow[9], 0),
        weaknessDiagnosis: String(matchedRow[10] || '').trim(),
        attemptCount: safeNum(matchedRow[11], 1),
        lastUpdated: formatCellDateOrStr(matchedRow[0])
      };
    }

    return {
      unitTitle: uTitle,
      isActiveUnit: (uTitle === activeUnitTitle),
      hasRecord: false,
      isOnLeave: false,
      recordedName: rosterName,
      bestScore: null,
      stage1Score: 0,
      stage2Score: 0,
      stage3Score: 0,
      stage4Score: 0,
      elapsedSeconds: 0,
      weaknessDiagnosis: '',
      attemptCount: 0,
      lastUpdated: ''
    };
  });

  return {
    success: true,
    classSeat: cleanClassSeat,
    studentName: resolvedStudentName,
    activeUnitTitle: activeUnitTitle,
    units: unitsMap,
    unitRecords: unitRecords
  };
}

/**
 * 教師進入後台前驗證密碼（通過後核發 60 分鐘限時 Session Token）
 */
function verifyTeacherPassword(password) {
  try {
    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();
    if (verifyTeacherPasswordInternal_(ss, password)) {
      const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      safeCachePut(CacheService.getScriptCache(), CACHE_KEY_TEACHER_TOKEN_PREFIX + token, '1', 3600);
      return { success: true, token: token };
    }
    return { success: false, message: '密碼錯誤，請重新輸入！' };
  } catch (err) {
    return { success: false, message: '驗證時發生錯誤：' + err.message };
  }
}

/**
 * 教師儲存單元至獨立工作表（並可選擇是否同步設為全班啟用題庫）
 */
function saveTeacherConfig(password, newConfig, setAsActive) {
  try {
    if (!newConfig || typeof newConfig !== 'object') {
      return { success: false, message: '傳入的單元資料格式不正確！' };
    }

    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_CONFIG);

    if (!verifyTeacherPasswordInternal_(ss, password)) {
      return { success: false, message: '教師密碼驗證失效，無法儲存設定！' };
    }

    const shouldPublish = (setAsActive !== false);
    const unitTitle = String(newConfig.unitTitle || '未命名單元').trim();
    newConfig.unitTitle = unitTitle;

    // 1. 寫入或更新該單元的獨立工作表
    saveUnitToDedicatedSheet(ss, newConfig);

    // 2. 清除單元清單快取；若選擇發布至全班，同步更新「題庫設定」並清除學生端快取
    const cache = CacheService.getScriptCache();
    cache.remove(CACHE_KEY_ALL_UNITS);
    if (shouldPublish) {
      const jsonStr = JSON.stringify(newConfig);
      const targetRange = sheet.getRange('B3:B4');
      targetRange.setNumberFormat('@');
      targetRange.setValues([[jsonStr], [unitTitle]]);
      cache.remove(CACHE_KEY);
    }

    const allData = getAllUnitsData_(true);
    return {
      success: true,
      message: shouldPublish
        ? '🚀 已將「' + unitTitle + '」寫入專屬工作表並發布至全班！'
        : '💾 已將「' + unitTitle + '」儲存至試算表獨立工作表（尚未切換全班題目）！',
      activeUnitTitle: allData.activeUnitTitle,
      units: allData.units
    };
  } catch (err) {
    return { success: false, message: '儲存單元時發生錯誤：' + err.message };
  }
}

/**
 * 內部共用：判斷試算表成績列是否為「請假（-）」紀錄
 */
function isLeaveScoreValue_(scoreVal, diagVal) {
  const s = String(scoreVal == null ? '' : scoreVal).trim();
  const d = String(diagVal == null ? '' : diagVal).trim();
  return s === '-' || d === '請假';
}

/**
 * 內部共用：在指定成績工作表寫入或更新單一學生的「請假」紀錄（成績欄顯示 "-"）
 */
function upsertStudentLeaveRow_(sheet, unitTitle, classSeat, studentName, now) {
  if (sheet.getLastRow() === 0) {
    ensureScoreSheetSchema(sheet);
  }
  const lastRow = sheet.getLastRow();
  let existingRowIndex = -1;
  if (lastRow >= 2) {
    const existingData = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
    for (let i = 0; i < existingData.length; i++) {
      if (
        String(existingData[i][1]).trim() === unitTitle &&
        normalizeLoginCode(existingData[i][2]).replace(/[-－]/g, '') === classSeat
      ) {
        existingRowIndex = i + 2;
        break;
      }
    }
  }

  const targetRowIdx = existingRowIndex === -1 ? (lastRow + 1) : existingRowIndex;
  const targetRange = sheet.getRange(targetRowIdx, 1, 1, 13);
  // 將分數欄設為純文字 '@'，確保試算表精準顯示 "-" 不會被誤判為公式或數值
  sheet.getRange(targetRowIdx, 1, 1, 11).setNumberFormat('@');
  sheet.getRange(targetRowIdx, 12).setNumberFormat('0');
  sheet.getRange(targetRowIdx, 13).setNumberFormat('@');

  targetRange.setValues([[
    now,
    unitTitle,
    classSeat,
    studentName,
    '-',
    '-',
    '-',
    '-',
    '-',
    '-',
    '請假',
    0,
    '教師登記請假'
  ]]);
}

/**
 * 內部共用：取消指定工作表中的學生請假列（僅在該列確實為請假紀錄時刪除，避免誤刪正式分數）
 */
function deleteStudentLeaveRow_(sheet, unitTitle, classSeat) {
  if (!sheet || sheet.getLastRow() < 2) return false;
  const lastRow = sheet.getLastRow();
  const rows = sheet.getRange(2, 1, lastRow - 1, 11).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (
      String(rows[i][1]).trim() === unitTitle &&
      normalizeLoginCode(rows[i][2]).replace(/[-－]/g, '') === classSeat &&
      isLeaveScoreValue_(rows[i][4], rows[i][10])
    ) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

/**
 * 教師後台：替個別學生登記或取消「請假」（登記後試算表成績顯示為 "-"）
 */
function setStudentLeaveStatus(password, payload) {
  if (!payload || typeof payload !== 'object') {
    return { success: false, message: '請假資料格式不正確！' };
  }

  const ss = getOrCreateSpreadsheet();
  if (!verifyTeacherPasswordInternal_(ss, password)) {
    return { success: false, authFailed: true, message: '教師密碼或登入憑證已失效，請重新登入！' };
  }

  const unitTitle = String(payload.unitTitle || '').trim();
  const classSeat = normalizeLoginCode(payload.classSeat || '').replace(/[-－]/g, '');
  let studentName = String(payload.studentName || '').trim();
  const mode = String(payload.mode || 'mark').trim().toLowerCase(); // 'mark' | 'cancel'

  if (!unitTitle || unitTitle === 'ALL') {
    return { success: false, message: '⚠️ 請先選擇特定單元再登記或取消請假！' };
  }
  if (!classSeat) {
    return { success: false, message: '⚠️ 缺少班級座號，無法登記請假！' };
  }

  // 若前端未帶姓名，嘗試從名單快取補齊
  if (!studentName) {
    const loaded = loadRosterIndex(ss, false);
    if (loaded.ok && loaded.index && loaded.index[classSeat] && loaded.index[classSeat][0]) {
      studentName = String(loaded.index[classSeat][0][1] || '').trim();
    }
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    initSheetsIfNeeded();
    const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
    const unitScoreSheet = getOrCreateUnitScoreSheet(ss, unitTitle);
    const masterSheet = ss.getSheetByName(SHEET_SCORES);

    if (mode === 'cancel') {
      const removedUnit = deleteStudentLeaveRow_(unitScoreSheet, unitTitle, classSeat);
      const removedMaster = masterSheet ? deleteStudentLeaveRow_(masterSheet, unitTitle, classSeat) : false;
      if (!removedUnit && !removedMaster) {
        return { success: false, message: '找不到該學生的請假紀錄，或該生已有正式作答成績。' };
      }
      return {
        success: true,
        isOnLeave: false,
        unitTitle: unitTitle,
        classSeat: classSeat,
        message: '↩ 已取消 ' + classSeat + (studentName ? ' ' + studentName : '') + ' 在「' + unitTitle + '」的請假登記。'
      };
    }

    upsertStudentLeaveRow_(unitScoreSheet, unitTitle, classSeat, studentName, now);
    if (masterSheet) {
      upsertStudentLeaveRow_(masterSheet, unitTitle, classSeat, studentName, now);
    }

    return {
      success: true,
      isOnLeave: true,
      message: '📝 已登記 ' + classSeat + (studentName ? ' ' + studentName : '') + ' 請假，試算表成績已寫入「-」！',
      record: {
        lastUpdated: now,
        unitTitle: unitTitle,
        classSeat: classSeat,
        studentName: studentName,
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
      }
    };
  } catch (err) {
    return { success: false, message: '更新請假狀態時發生錯誤：' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 在指定的成績工作表中新增或更新學生最高分與歷次挑戰紀錄
 */
function upsertStudentScoreRow(sheet, result, now) {
  if (sheet.getLastRow() === 0) {
    ensureScoreSheetSchema(sheet);
  }

  const unitTitle = String(result.unitTitle || '').trim();
  const classSeat = normalizeLoginCode(
    result.classSeat ||
    ((result.className || '') + (result.seatNumber && result.seatNumber !== '-' ? result.seatNumber : ''))
  ).replace(/[-－]/g, '');
  const studentName = String(result.studentName || '').trim();

  const newTotal = Number(result.totalScore || 0);
  const newS1 = Number(result.stage1Score || 0);
  const newS2 = Number(result.stage2Score || 0);
  const newS3 = Number(result.stage3Score || 0);
  const newS4 = Number(result.stage4Score || 0);
  const newSec = Number(result.elapsedSeconds || 0);
  const newWeakness = String(result.weaknessDiagnosis || '四關概念通透');

  const lastRow = sheet.getLastRow();
  let existingRowIndex = -1;

  // 依據「單元名稱」與「班級座號」辨識學生既有成績列
  if (lastRow >= 2) {
    const existingData = sheet.getRange(2, 1, lastRow - 1, 13).getValues();
    for (let i = 0; i < existingData.length; i++) {
      const row = existingData[i];
      if (
        String(row[1]).trim() === unitTitle &&
        normalizeLoginCode(row[2]).replace(/[-－]/g, '') === classSeat
      ) {
        existingRowIndex = i + 2;
        break;
      }
    }
  }

  if (existingRowIndex === -1) {
    const newRowIdx = lastRow + 1;
    const newRowRange = sheet.getRange(newRowIdx, 1, 1, 13);
    sheet.getRange(newRowIdx, 1, 1, 4).setNumberFormat('@');
    sheet.getRange(newRowIdx, 11).setNumberFormat('@');
    sheet.getRange(newRowIdx, 13).setNumberFormat('@');

    newRowRange.setValues([[
      now,
      unitTitle,
      classSeat,
      studentName,
      newTotal,
      newS1,
      newS2,
      newS3,
      newS4,
      newSec,
      newWeakness,
      1,
      '尚無重試紀錄'
    ]]);

    return {
      isFirstAttempt: true,
      isNewRecord: true,
      attemptCount: 1,
      bestScore: newTotal
    };
  } else {
    const rowRange = sheet.getRange(existingRowIndex, 1, 1, 13);
    const rowVals = rowRange.getValues()[0];
    const wasOnLeave = isLeaveScoreValue_(rowVals[4], rowVals[10]);

    if (wasOnLeave) {
      // 原為請假（-）的學生日後回校補作完成，覆蓋為正式數值成績並視為第 1 次挑戰
      sheet.getRange(existingRowIndex, 1, 1, 4).setNumberFormat('@');
      sheet.getRange(existingRowIndex, 5, 1, 6).setNumberFormat('0.##');
      sheet.getRange(existingRowIndex, 11).setNumberFormat('@');
      sheet.getRange(existingRowIndex, 12).setNumberFormat('0');
      sheet.getRange(existingRowIndex, 13).setNumberFormat('@');

      rowRange.setValues([[
        now,
        unitTitle,
        classSeat,
        studentName || String(rowVals[3] || '').trim(),
        newTotal,
        newS1,
        newS2,
        newS3,
        newS4,
        newSec,
        newWeakness,
        1,
        '原登記請假，已補作完成'
      ]]);

      return {
        isFirstAttempt: true,
        isNewRecord: true,
        attemptCount: 1,
        bestScore: newTotal
      };
    }

    const prevBest = Number(rowVals[4] || 0);
    const prevCount = Number(rowVals[11] || 1);
    const prevHistory = String(rowVals[12] || '');
    const currentAttempt = prevCount + 1;

    const attemptEntry =
      '第' + currentAttempt + '次(' + now.slice(5, 16) + '): ' +
      newTotal + '分 [填' + newS1 + '/組' + newS2 + '/戰' + newS3 + '/迷' + newS4 + ', ' + newSec + '秒]';

    const updatedHistory = (prevHistory && prevHistory !== '尚無重試紀錄')
      ? prevHistory + ' ｜ ' + attemptEntry
      : attemptEntry;

    rowVals[0] = now;
    rowVals[2] = classSeat;
    if (studentName) {
      rowVals[3] = studentName;
    }
    rowVals[11] = currentAttempt;
    rowVals[12] = updatedHistory;

    let bestScore = prevBest;
    let isNewRecord = false;

    if (newTotal > prevBest) {
      bestScore = newTotal;
      isNewRecord = true;
      rowVals[4] = newTotal;
      rowVals[5] = newS1;
      rowVals[6] = newS2;
      rowVals[7] = newS3;
      rowVals[8] = newS4;
      rowVals[9] = newSec;
      rowVals[10] = newWeakness;
    }

    sheet.getRange(existingRowIndex, 1, 1, 4).setNumberFormat('@');
    sheet.getRange(existingRowIndex, 11).setNumberFormat('@');
    sheet.getRange(existingRowIndex, 13).setNumberFormat('@');
    rowRange.setValues([rowVals]);

    return {
      isFirstAttempt: false,
      isNewRecord: isNewRecord,
      attemptCount: currentAttempt,
      bestScore: bestScore
    };
  }
}

/**
 * 內部共用：後端分數合法性防呆校驗（拒絕異常範圍並由後端重算總分）
 */
function validateStudentScores_(result) {
  const s1 = Number(result.stage1Score);
  const s2 = Number(result.stage2Score);
  const s3 = Number(result.stage3Score);
  const s4 = Number(result.stage4Score);
  const sec = Number(result.elapsedSeconds);
  function inRange(v, min, max) {
    return typeof v === 'number' && !isNaN(v) && isFinite(v) && v >= min && v <= max;
  }
  if (!inRange(s1, 0, 20) || !inRange(s2, 0, 30) || !inRange(s3, 0, 30) || !inRange(s4, 0, 20)) {
    return { ok: false, message: '⚠️ 各關卡分數超出合法範圍（20/30/30/20），無法寫入成績！' };
  }
  if (!inRange(sec, 0, 86400)) {
    return { ok: false, message: '⚠️ 作答秒數異常，無法寫入成績！' };
  }
  const computedTotal = Math.round((s1 + s2 + s3 + s4) * 100) / 100;
  if (!inRange(computedTotal, 0, 100)) {
    return { ok: false, message: '⚠️ 總分超出 0～100 合法範圍，無法寫入成績！' };
  }
  return {
    ok: true,
    stage1Score: s1,
    stage2Score: s2,
    stage3Score: s3,
    stage4Score: s4,
    totalScore: computedTotal,
    elapsedSeconds: Math.round(sec)
  };
}

/**
 * 寫入學生四階段闖關成績至該單元的獨立成績工作表（成績_單元名稱），並同步更新總表
 * - 將名單驗證（優先讀快取）移至鎖定外，縮短全班同時交卷時的 ScriptLock 排隊時間
 * - 強制於後端校驗四關分數範圍並重算總分，防範前端篡改異常分數
 * - 支援 submissionId 冪等保護，避免網路抖動重按送出時重複累計挑戰次數
 */
function submitStudentResult(result) {
  if (!result || typeof result !== 'object') {
    return { success: false, message: '成績資料格式錯誤，無法寫入！' };
  }

  const scoreCheck = validateStudentScores_(result);
  if (!scoreCheck.ok) {
    return { success: false, message: scoreCheck.message };
  }
  result.stage1Score = scoreCheck.stage1Score;
  result.stage2Score = scoreCheck.stage2Score;
  result.stage3Score = scoreCheck.stage3Score;
  result.stage4Score = scoreCheck.stage4Score;
  result.totalScore = scoreCheck.totalScore;
  result.elapsedSeconds = scoreCheck.elapsedSeconds;
  result.weaknessDiagnosis = String(result.weaknessDiagnosis || '四關概念通透').trim().slice(0, 300);

  const ss = getOrCreateSpreadsheet();
  const rawClassSeat = result.classSeat ||
    ((result.className || '') + (result.seatNumber && result.seatNumber !== '-' ? result.seatNumber : ''));

  // 1. 先在鎖定外完成名單驗證（命中快取時免試算表讀取）
  const auth = verifyStudentRosterLogin(ss, rawClassSeat, result.studentId);
  if (!auth.success) {
    return {
      success: false,
      authFailed: true,
      errorCode: auth.code,
      message: '身分驗證未通過，無法寫入成績：' + auth.message
    };
  }

  // 2. 檢查冪等性（若同一次作答因網路逾時重送且前次已寫入成功，直接回傳原結果）
  const cache = CacheService.getScriptCache();
  const subId = String(result.submissionId || '').trim();
  const idempKey = subId ? ('PY_SUB_DONE_' + auth.classSeat + '_' + subId) : '';
  if (idempKey) {
    const cachedResp = cache.get(idempKey);
    if (cachedResp) {
      try {
        return JSON.parse(cachedResp);
      } catch (e) {}
    }
  }

  result.classSeat = auth.classSeat;
  if (auth.studentName) {
    result.studentName = auth.studentName;
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    // 進鎖後再檢查一次冪等性，避免併發雙重點擊
    if (idempKey) {
      const cachedRespAgain = cache.get(idempKey);
      if (cachedRespAgain) {
        try {
          return JSON.parse(cachedRespAgain);
        } catch (e) {}
      }
    }

    initSheetsIfNeeded();
    const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
    const unitTitle = String(result.unitTitle || '未命名單元').trim();
    const newTotal = Number(result.totalScore || 0);

    // 3. 寫入該單元專屬的成績工作表（成績_單元名稱）
    const unitScoreSheet = getOrCreateUnitScoreSheet(ss, unitTitle);
    const unitOutcome = upsertStudentScoreRow(unitScoreSheet, result, now);

    // 4. 同步寫入「學生成績」總表作為跨單元備份總覽
    const masterSheet = ss.getSheetByName(SHEET_SCORES);
    if (masterSheet) {
      upsertStudentScoreRow(masterSheet, result, now);
    }

    const sheetLabel = getUnitScoreSheetName(unitTitle);
    let statusMsg = '';
    if (unitOutcome.isFirstAttempt) {
      statusMsg = '✅ 首次挑戰成績已登錄至「' + sheetLabel + '」工作表！（你也可以點「再試一次」挑戰平行題型刷新最高分）';
    } else if (unitOutcome.isNewRecord) {
      statusMsg = '🎉 突破個人紀錄！第 ' + unitOutcome.attemptCount + ' 次挑戰拿到 ' + newTotal + ' 分，已更新「' + sheetLabel + '」最高分！';
    } else {
      statusMsg = '✅ 第 ' + unitOutcome.attemptCount + ' 次挑戰（' + newTotal + ' 分）已記入「' + sheetLabel + '」歷次紀錄，目前保留最高分 ' + unitOutcome.bestScore + ' 分！';
    }

    const responseObj = {
      success: true,
      attemptCount: unitOutcome.attemptCount,
      bestScore: unitOutcome.bestScore,
      message: statusMsg
    };
    if (idempKey) {
      safeCachePut(cache, idempKey, JSON.stringify(responseObj), 600);
    }
    return responseObj;
  } catch (err) {
    return { success: false, message: '系統忙碌中，請再點選一次送出：' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 內部共用：判斷班級座號是否為 3 年級（3 開頭班級，例如 30101）
 */
function isGrade3ClassSeat_(classSeat) {
  const digits = normalizeLoginCode(classSeat).replace(/\D/g, '');
  return digits.length >= 3 && digits.charAt(0) === '3';
}

/**
 * 內部共用：由快取名單取得去重後的學生清冊（僅含班級座號與姓名，不含學號）
 */
function getRosterStudentList_(ss, onlyGrade3) {
  const loaded = loadRosterIndex(ss, false);
  if (!loaded.ok || !loaded.index) return [];
  const seen = {};
  const list = [];
  Object.keys(loaded.index).forEach(function(candKey) {
    const entries = loaded.index[candKey] || [];
    entries.forEach(function(entry) {
      const canonicalSeat = String(entry[2] || '').trim();
      const name = String(entry[1] || '').trim();
      if (!canonicalSeat || seen[canonicalSeat]) return;
      if (onlyGrade3 && !isGrade3ClassSeat_(canonicalSeat)) return;
      seen[canonicalSeat] = true;
      list.push({ classSeat: canonicalSeat, studentName: name });
    });
  });
  list.sort(function(a, b) {
    return a.classSeat.localeCompare(b.classSeat, 'zh-TW', { numeric: true });
  });
  return list;
}

/**
 * 教師後台取得所有單元與 3 年級各班學生成績總覽（含 3 年級名單清冊以比對未作答學生）
 */
function getTeacherScoresReport(password) {
  try {
    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();

    if (!verifyTeacherPasswordInternal_(ss, password)) {
      return { success: false, message: '教師密碼驗證失效，無法讀取學生成績！' };
    }

    const allUnitsData = getAllUnitsData_(false);
    const activeUnitTitle = allUnitsData.activeUnitTitle || '';
    const unitTitleSet = new Set(Object.keys(allUnitsData.units || {}));

    const records = [];
    const seenKeySet = new Set();

    function appendRowsFromSheet(sheet, fallbackUnitTitle) {
      if (!sheet || sheet.getLastRow() < 2) return;
      const lastRow = sheet.getLastRow();
      const colCount = Math.min(13, sheet.getLastColumn());
      const rows = sheet.getRange(2, 1, lastRow - 1, colCount).getValues();

      rows.forEach(function(r) {
        const uTitle = String(r[1] || fallbackUnitTitle || '').trim();
        const classSeat = String(r[2] || '').trim();
        const studentName = String(r[3] || '').trim();
        if (!classSeat && !studentName) return;

        if (uTitle) unitTitleSet.add(uTitle);
        // 教師成績總覽僅保留 3 開頭（國三）班級，移除 2 年級紀錄
        if (!isGrade3ClassSeat_(classSeat)) return;
        const normSeat = normalizeLoginCode(classSeat).replace(/[-－]/g, '');
        const dedupKey = uTitle + '||' + (normSeat || studentName);
        if (seenKeySet.has(dedupKey)) return;
        seenKeySet.add(dedupKey);

        const isLeave = isLeaveScoreValue_(r[4], r[10]);
        records.push({
          lastUpdated: formatCellDateOrStr(r[0]),
          unitTitle: uTitle,
          classSeat: classSeat,
          studentName: studentName,
          isOnLeave: isLeave,
          bestScore: isLeave ? '-' : safeNum(r[4], 0),
          stage1Score: isLeave ? '-' : safeNum(r[5], 0),
          stage2Score: isLeave ? '-' : safeNum(r[6], 0),
          stage3Score: isLeave ? '-' : safeNum(r[7], 0),
          stage4Score: isLeave ? '-' : safeNum(r[8], 0),
          elapsedSeconds: isLeave ? '-' : safeNum(r[9], 0),
          weaknessDiagnosis: String(r[10] || '').trim(),
          attemptCount: isLeave ? 0 : safeNum(r[11], 1),
          retryHistory: String(r[12] || '尚無重試紀錄').trim()
        });
      });
    }

    // 1. 優先讀取各單元獨立成績工作表（成績_單元名稱）
    ss.getSheets().forEach(function(sh) {
      const sName = sh.getName();
      if (sName.indexOf('成績_') === 0) {
        const inferredTitle = sName.slice(3);
        appendRowsFromSheet(sh, inferredTitle);
      }
    });

    // 2. 補齊「學生成績」總表中的其餘紀錄
    const masterSheet = ss.getSheetByName(SHEET_SCORES);
    if (masterSheet) {
      appendRowsFromSheet(masterSheet, '');
    }

    const unitTitles = Array.from(unitTitleSet);
    unitTitles.sort(function(a, b) {
      if (a === activeUnitTitle) return -1;
      if (b === activeUnitTitle) return 1;
      return 0;
    });

    const rosterStudents = getRosterStudentList_(ss, true);

    return {
      success: true,
      activeUnitTitle: String(activeUnitTitle || ''),
      unitTitles: unitTitles.map(function(t) { return String(t || ''); }),
      records: records,
      rosterStudents: rosterStudents,
      spreadsheetUrl: String(ss.getUrl() || '')
    };
  } catch (err) {
    return { success: false, message: '讀取各班成績時發生錯誤：' + err.message };
  }
}

/* ================= 教師後台：伺服器端 Gemini API 代理與安全金鑰管理 ================= */

function maskApiKey_(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 10) return s.slice(0, 2) + '••••••';
  return s.slice(0, 6) + '••••••' + s.slice(-4);
}

/**
 * 查詢伺服器端 ScriptProperties 是否已設定 Gemini API Key（絕不回傳明碼金鑰）
 */
function getTeacherAiKeyStatus(password) {
  try {
    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();
    if (!verifyTeacherPasswordInternal_(ss, password)) {
      return { success: false, message: '教師密碼驗證失效！' };
    }
    const storedKey = String(PropertiesService.getScriptProperties().getProperty(PROP_GEMINI_API_KEY) || '').trim();
    return {
      success: true,
      hasServerKey: Boolean(storedKey),
      maskedKey: maskApiKey_(storedKey)
    };
  } catch (err) {
    return { success: false, message: '讀取 API Key 狀態失敗：' + err.message };
  }
}

/**
 * 將 Gemini API Key 安全儲存於 GAS 伺服器端 ScriptProperties（留白則清除）
 */
function saveTeacherGeminiApiKey(password, apiKey) {
  try {
    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();
    if (!verifyTeacherPasswordInternal_(ss, password)) {
      return { success: false, message: '教師密碼驗證失效，無法更新 API Key！' };
    }
    const props = PropertiesService.getScriptProperties();
    const cleanKey = String(apiKey == null ? '' : apiKey).trim();
    if (cleanKey) {
      props.setProperty(PROP_GEMINI_API_KEY, cleanKey);
      return {
        success: true,
        hasServerKey: true,
        maskedKey: maskApiKey_(cleanKey),
        message: '✅ 已將 Gemini API Key 安全儲存於伺服器端（瀏覽器端不會保留金鑰）。'
      };
    } else {
      props.deleteProperty(PROP_GEMINI_API_KEY);
      return {
        success: true,
        hasServerKey: false,
        maskedKey: '',
        message: '🗑️ 已清除伺服器端儲存的 Gemini API Key。'
      };
    }
  } catch (err) {
    return { success: false, message: '儲存 API Key 時發生錯誤：' + err.message };
  }
}

/**
 * 由 GAS 後端代為呼叫 Gemini API（金鑰僅存在於伺服器端並以 Header 傳送，支援指數退避重試）
 */
function runTeacherAiAdjustServer(password, payload) {
  try {
    initSheetsIfNeeded();
    const ss = getOrCreateSpreadsheet();
    if (!verifyTeacherPasswordInternal_(ss, password)) {
      return { success: false, message: '教師密碼驗證失效，無法使用 AI 調題助手！' };
    }
    if (!payload || typeof payload !== 'object') {
      return { success: false, message: 'AI 請求內容格式不正確！' };
    }

    const apiKey = String(PropertiesService.getScriptProperties().getProperty(PROP_GEMINI_API_KEY) || '').trim();
    if (!apiKey) {
      return {
        success: false,
        code: 'MISSING_API_KEY',
        message: '⚠️ 伺服器端尚未設定 Gemini API Key，請先點擊上方「🔑 API Key 設定」儲存金鑰後再試一次。'
      };
    }

    const options = {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': apiKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    let lastStatus = 0;
    let lastBody = '';
    const maxRetries = 2;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const res = UrlFetchApp.fetch(GEMINI_MODEL_ENDPOINT, options);
      const code = res.getResponseCode();
      const text = res.getContentText();

      if (code >= 200 && code < 300) {
        const parsed = JSON.parse(text);
        const parts = parsed && parsed.candidates && parsed.candidates[0] &&
          parsed.candidates[0].content && Array.isArray(parsed.candidates[0].content.parts)
          ? parsed.candidates[0].content.parts
          : [];
        const answerPart = parts.find(function(p) {
          return p && !p.thought && typeof p.text === 'string' && p.text.trim();
        }) || parts[0];
        const rawText = answerPart && answerPart.text;
        if (!rawText) {
          return { success: false, message: 'AI 未回傳有效的題目內容，請稍後再試一次。' };
        }
        return { success: true, rawText: rawText };
      }

      lastStatus = code;
      lastBody = String(text || '').slice(0, 180);
      if ((code === 429 || code >= 500) && attempt < maxRetries) {
        Utilities.sleep(1000 * Math.pow(2, attempt));
        continue;
      }
      break;
    }

    return {
      success: false,
      message: 'Gemini API 呼叫失敗（HTTP ' + lastStatus + (lastBody ? '：' + lastBody : '') + '）'
    };
  } catch (err) {
    return { success: false, message: '伺服器呼叫 Gemini AI 發生錯誤：' + err.message };
  }
}

/**
 * 專供部署者在 Apps Script 編輯器手動執行，用來觸發與驗證 UrlFetchApp 外部連線授權
 */
function authorizeExternalRequest() {
  const res = UrlFetchApp.fetch('https://www.google.com/generate_204', { muteHttpExceptions: true });
  const code = res.getResponseCode();
  Logger.log('UrlFetchApp 授權驗證成功，HTTP 狀態碼：' + code);
  return { ok: true, statusCode: code };
}
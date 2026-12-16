/* ================= GitHub Pages 前端 ⇄ GAS 後端 JSON API 通訊層 ================= */

const GAS_API_URL = 'https://script.google.com/macros/s/AKfycby44eXIApRZnApft5fxUTa7jtIeWvrtMAV26Y8we8riyAzLQijeKM33XF8gWONE22sCBw/exec';

function isLocalDemoMode() {
  try {
    if (typeof window === 'undefined' || !window.location) return true;
    const params = new URLSearchParams(window.location.search || '');
    if (params.get('local') === '1') return true;
    if (window.location.protocol === 'file:') return true;
  } catch (e) {}
  return false;
}

function isCloudBackendEnabled() {
  if (typeof google !== 'undefined' && google.script && google.script.run) {
    return true;
  }
  return Boolean(GAS_API_URL) && !isLocalDemoMode();
}

/**
 * 透過 CORS Simple Request（text/plain;charset=utf-8，避免觸發 OPTIONS 預檢）呼叫 GAS doPost JSON API
 */
function gasApiCall(action, args, onSuccess, onFailure, timeoutMs) {
  const safeArgs = Array.isArray(args) ? args : [];

  // 相容舊版 GAS HtmlService 直接內嵌環境
  if (typeof google !== 'undefined' && google.script && google.script.run) {
    try {
      const runner = google.script.run
        .withSuccessHandler(function(res) { if (onSuccess) onSuccess(res); })
        .withFailureHandler(function(err) { if (onFailure) onFailure(err || new Error('GAS 呼叫失敗')); });
      if (typeof runner[action] === 'function') {
        runner[action].apply(runner, safeArgs);
        return;
      }
    } catch (e) {
      if (onFailure) onFailure(e);
      return;
    }
  }

  const limitMs = Number(timeoutMs) > 0 ? Number(timeoutMs) : 30000;
  let controller = null;
  let timerId = null;
  if (typeof AbortController !== 'undefined') {
    controller = new AbortController();
    timerId = setTimeout(function() {
      try { controller.abort(); } catch (e) {}
    }, limitMs);
  }

  fetch(GAS_API_URL, {
    method: 'POST',
    mode: 'cors',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: action, args: safeArgs }),
    signal: controller ? controller.signal : undefined
  })
    .then(function(res) {
      if (!res.ok) {
        throw new Error('伺服器回應錯誤（HTTP ' + res.status + '）');
      }
      return res.text();
    })
    .then(function(rawText) {
      if (timerId) clearTimeout(timerId);
      let parsed = null;
      try {
        parsed = JSON.parse(rawText);
      } catch (e) {
        throw new Error('後端未回傳有效 JSON（請確認 GAS 部署權限為「所有人」並已更新至最新版）');
      }
      if (!parsed || parsed.ok !== true) {
        throw new Error((parsed && parsed.error) || '後端 API 執行失敗');
      }
      if (onSuccess) onSuccess(parsed.data);
    })
    .catch(function(err) {
      if (timerId) clearTimeout(timerId);
      const finalErr = (err && err.name === 'AbortError')
        ? new Error('連線逾時，請稍後再試一次')
        : (err instanceof Error ? err : new Error(String(err || '網路連線失敗')));
      if (onFailure) onFailure(finalErr);
    });
}

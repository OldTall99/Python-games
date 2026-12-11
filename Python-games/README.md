# Python 邏輯解碼任務｜第三、四關遊戲素材包

本素材包依照目前 Index.html 的既有玩法整理，圖片不承載任何遊戲邏輯。

## 內容
- `stage3/`：第三關勇者、Bug 魔王、血條、Combo、執行游標、變數面板、技能卡與對話素材。
- `stage4/`：第四關地磚、機器人方向／移動圖、運算子卡、試跑按鈕、特效與操作按鈕。
- `docs/integration.css`：套用於現有第三、四關的 CSS 視覺增強。
- `docs/integration-js-patch.txt`：素材網址設定及機器人圖片替換方式。
- `source-sprite-sheet.png`：原始圖集，方便日後重新切圖。
- `asset-manifest.json`：各裁切區域及尺寸紀錄。

## GAS 部署建議
將 `python-game-assets` 資料夾上傳到 GitHub Pages 專案根目錄；GAS HTML Service 的 Index.html 透過 HTTPS 載入 GitHub Pages 圖片與 CSS。Google 試算表仍只保存題庫、成績與設定，不儲存圖片二進位資料。

## 注意
原始圖集包含少量烘焙文字及裝飾標籤，因此目前已先裁切成用途明確的 PNG 區塊。按鈕、HP 數值、程式碼、回合文字與任務說明仍建議使用 HTML/CSS 動態呈現，以確保可讀性及可操作性。部分大區塊裁切圖保留作為素材備用，不代表應直接整張當成遊戲介面。

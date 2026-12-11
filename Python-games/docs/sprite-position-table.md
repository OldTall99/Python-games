# Sprite／素材定位表

以下座標以原始 `source-sprite-sheet.png` 左上角為 (0,0)，單位為 px，尺寸為裁切框寬×高。正式網站目前採「獨立 PNG」載入，避免不同尺寸螢幕下背景縮放造成定位偏移；這份表保留原始圖集座標供未來合併成單一 CSS Sprite atlas 使用。

| 區域 | 原始圖集裁切座標 (x, y, w, h) | 已輸出素材 |
|---|---:|---|
| 第三關勇者姿勢 | 0, 158, 520, 137 | `stage3/hero-poses.png` |
| 第三關勇者單人圖 | 12, 170, 113, 125 | `stage3/hero-idle.png` |
| 第三關魔王姿勢 | 0, 305, 520, 155 | `stage3/boss-poses.png` |
| 第三關魔王單人圖 | 12, 310, 118, 148 | `stage3/boss-idle.png` |
| 第三關血條 | 595, 42, 275, 138 | `stage3/hp-bars.png` |
| 第三關 Combo | 530, 180, 180, 120 | `stage3/combo-badge.png` |
| 第三關執行游標 | 705, 180, 165, 120 | `stage3/execution-cursor.png` |
| 第三關變數面板 | 575, 285, 280, 160 | `stage3/variable-panel.png` |
| 第三關技能卡 | 0, 455, 870, 205 | `stage3/skill-cards.png` |
| 第三關對話面板 | 0, 680, 575, 207 | `stage3/dialogue-panels.png` |
| 第四關地形圖塊 | 895, 158, 515, 167 | `stage4/terrain-tiles.png` |
| 第四關機器人方向 | 1420, 175, 354, 95 | `stage4/robot-directions.png` |
| 第四關機器人移動幀 | 1420, 300, 354, 120 | `stage4/robot-walk-frames.png` |
| 第四關運算子卡 | 895, 438, 590, 117 | `stage4/operator-cards.png` |
| 第四關試跑按鈕 | 1480, 438, 294, 117 | `stage4/play-button.png` |
| 第四關地圖特效 | 895, 575, 879, 145 | `stage4/maze-effects.png` |
| 第四關操作按鈕 | 895, 740, 879, 147 | `stage4/action-buttons.png` |

## 地磚與機器人 CSS 對應

| CSS 變數 | PNG |
|---|---|
| `--asset-grass` | `stage4/tiles/grass-tile.png` |
| `--asset-spike` | `stage4/tiles/spike-tile.png` |
| `--asset-gem` | `stage4/tiles/gem-tile.png` |
| `--asset-portal` | `stage4/tiles/portal-tile.png` |
| `--asset-robot-up` | `stage4/robot-up.png` |
| `--asset-robot-right` | `stage4/robot-right.png` |
| `--asset-robot-down` | `stage4/robot-down.png` |
| `--asset-robot-left` | `stage4/robot-left.png` |

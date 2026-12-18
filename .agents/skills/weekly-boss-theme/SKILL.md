---
name: weekly-boss-theme
description: >-
  Create weekly Python-topic-specific Boss themes for Stage 3 ("邏輯詠唱戰"),
  mapping concepts like if/elif, for loops, while loops, lists, or functions to
  a custom Boss identity, color palette, battle dialogue lines, and 5-round
  traceScenarios (Scenario A + parallel Scenario B). Use this skill when
  creating a new weekly unit or customizing Stage 3 boss flavor to match a
  specific Python lesson.
---

# Weekly Boss Theme Designer (Stage 3)

Workflow for turning any weekly 9th-grade Python lesson into a memorable themed Stage 3 Boss encounter while keeping dry-run trace math 100% accurate.

## Python Concept → Boss Archetype Mapping

Use the week's Python code to pick a memorable, student-friendly cyber-anime Boss persona:

| Python Topic | Boss Name Example | Accent Palette | Signature Flavour |
| :--- | :--- | :--- | :--- |
| `if / elif / else` | 分歧幻影魔王 (`Branch Phantom`) | Purple + Crimson | Traps heroes with boundary values (`<` vs `<=`) |
| `for ... in range()` | 迴圈機甲龍 (`Loop Mecha-Dragon`) | Indigo + Orange | Repeats strikes `N` times; tests stop-value off-by-one |
| `while` 迴圈 | 無窮時鐘魔 (`Infinite Chrono-Bug`) | Violet + Red | Threatens infinite loops until exit condition triggers |
| `list` / 索引 | 陣列蛛皇 (`Index Arachnid`) | Magenta + Cyan | Tests `0`-based indexing and `len()` boundaries |
| `def` 函式 | 遞迴鏡像王 (`Mirror Compiler`) | Teal + Crimson | Tests parameter passing and `return` vs `print` |

## Step-by-Step Procedure

1. **Analyze the Weekly Python Code**
   - Read the target unit's Python code (from `DEFAULT_CONFIG.code`, teacher input, or `gas/程式碼.js`).
   - Run or verify every variable calculation, boolean branch, loop iteration, and `print()` output using `docs/js/python-engine.js` (`safeEvalPythonExpr` / `simulatePythonTrace`) so all numeric and string answers are 100% exact.

2. **Author Boss Identity & Dialogue (Traditional Chinese, 台灣國中生語氣)**
   - **Boss Name & Title**: Concise and playful (e.g., `👾 迴圈機甲龍`).
   - **4 Short Dialogue Lines** (`<= 28` chars each so UI never wraps awkwardly):
     - Opening taunt (`start`)
     - Taking crit damage (`hit`)
     - Counterattacking (`counter`)
     - Defeated line (`defeat`)
   - **Optional Custom Visual**: If the user also wants a unique Boss sprite or arena background for this unit, invoke the `battle-asset-pipeline` skill to generate and cut out `docs/assets/stage3/boss-<slug>.png`.

3. **Craft 2 Parallel 5-Round Scenarios (`traceScenarios`)**
   - **Scenario A (測資 A)** & **Scenario B (測資 B 平行變化題)**:
     - Exactly **5 rounds** per scenario (`lineIndex`, `prompt`, `targetVar`, `answer`, `options`, `hint`).
     - Ensure `answer` appears verbatim inside `options` (4 unique options for calculation/output rounds; `['True', 'False']` for boolean condition rounds).
     - Write clear, step-by-step `hint` explanations that teach *why* without shaming the student.
     - Keep `teacher-admin.js` AI adjust schema (`buildAiAdjustmentSchema('s3')`) compatible if adding optional theme fields (`bossName`, `bossQuotes`, `bossSprite`).

4. **Verify & Sync**
   - Validate all math and JSON structure with a Node script before saving.
   - Check JS syntax (`node --check docs/js/student-game.js`, `docs/js/teacher-admin.js`, `gas/程式碼.js`).
   - Push to GitHub (`origin/main`) to update Vercel, and run `clasp push -f` + `clasp deploy` if `gas/程式碼.js` defaults changed.

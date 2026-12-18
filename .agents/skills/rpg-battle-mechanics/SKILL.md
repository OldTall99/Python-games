---
name: rpg-battle-mechanics
description: >-
  Design, balance, and implement Stage 3 ("邏輯詠唱戰") RPG combat mechanics such
  as combo gauges, ultimate bursts, Boss Phase 2 enrage states, shield/hint
  items, and interactive boss dialogue bubbles while preserving scoring and GAS
  backend compatibility. Use this skill when adding or tuning combat rules,
  HP/damage math, combo rewards, or boss phase behavior in Stage 3.
---

# RPG Battle Mechanics (Stage 3)

Workflow for designing and modifying Stage 3 ("邏輯詠唱戰 — Python 魔王討伐") combat rules without breaking student scoring, teacher preview, or Google Sheets submission.

## Non-Negotiable Codebase Invariants

1. **Scoring Bounds (GAS Backend Validated)**:
   - Stage 3 score `scores.s3` MUST stay in `[10, 30]` (initial `30`, floor `10`). Never exceed `30` because `gas/程式碼.js` clamps and validates each stage's score (`20 + 30 + 30 + 20 = 100`).
   - Any optional hint/shield mechanic MUST be fair, clearly explained to students before activation, and obey the `scores.s3 >= 10` floor.
2. **Clean State Reset**:
   - Every new battle state variable (e.g., `comboGauge`, `bossPhase`, `shieldCharges`, `hintUsed`) MUST be reset in BOTH `setupStage3()` and `switchPreviewScenario()` in `docs/js/student-game.js`, alongside `resetBattleSpriteStates()`.
3. **Zero Blocking or Soft-Lock**:
   - Even if `heroHp` drops to its floor (`10`), the student must always be able to finish all 5 rounds and proceed to Stage 4 after the 5-second thinking cooldown (`clearStage3Cooldown()`).
4. **Teacher Preview Compatibility**:
   - Switching between Scenario A and Scenario B (`switchPreviewScenario()`) or jumping stages via `#step-tab-3` must cleanly reset dialogue, boss phase, and visual classes.

## Recommended Mechanic Building Blocks

- **Combo Gauge & Ultimate Burst**: Track `battleCombo`; at `Combo >= 3`, show a golden energized glow on `#battle-hero-sprite` and display `⚡ 邏輯超載！` crit callout.
- **Boss Phase 2 Enrage (`demonHp <= 50 && demonHp > 0`)**: Toggle `.boss-enraged` on `#battle-arena-box` / `#battle-demon-sprite` with intensified crimson aura and an enraged taunt line.
- **Interactive Dialogue Bubble**: Render a compact speech bubble near `#battle-demon-sprite` (`#battle-boss-quote`) that reacts to battle start, crit hit, counterattack, Phase 2 transition, and defeat.
- **Logic Shield / Hint Item**: Allow 1 optional "🔍 護盾提示" per battle (e.g., reveals `currentStep.hint` before answering for `-2` pts instead of `-3` pts + 5s cooldown).

## Implementation & Verification Steps

1. Inspect Stage 3 state and handlers in `docs/js/student-game.js` (`setupStage3`, `switchPreviewScenario`, `renderStage3UI`, `submitTraceStepByIndex`, `triggerBattlePopup`), `docs/index.html` (`#stage-3`), and `docs/styles.css` (`.battle-arena`).
2. Keep all logic pure JavaScript (no `eval` or `new Function`).
3. Verify syntax with `node --check docs/js/student-game.js`.
4. Confirm score math across edge cases: 5/5 perfect (`30` pts), repeated wrong answers (floors at `10` pts, `heroHp` floors at `10`, `demonHp` reaches `0` on final round), and `switchPreviewScenario()` full reset.
5. Commit and push to GitHub (`origin/main`) to update Vercel (and deploy GAS via `clasp` if `gas/` was touched).

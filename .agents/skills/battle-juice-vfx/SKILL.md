---
name: battle-juice-vfx
description: >-
  Add and tune pure-frontend combat visual effects (screen shake, slash beams,
  Canvas spark particles, animated HP drain) and zero-asset Web Audio API
  synthesized sound effects (with classroom mute toggle) for Stage 3 RPG
  battles. Use this skill when the user wants stronger combat impact, particle
  VFX, or retro cyber sound effects without external audio files.
---

# Battle Juice, VFX & Procedural SFX (Stage 3)

Workflow for upgrading Stage 3 battle feel ("game juice") using lightweight CSS, Canvas particles, and procedural Web Audio API sound synthesis tailored for school classrooms.

## Classroom & Performance Guardrails

1. **Zero External Audio Assets**: Synthesize all SFX via Web Audio API (`AudioContext` / `webkitAudioContext`) so there are no broken MP3 links or extra bandwidth during full-class sessions.
2. **Classroom-Safe Mute Control**:
   - Always include an accessible sound toggle button (`🔊 音效開` / `🔇 靜音`) persisted in `localStorage` (e.g., `PY_GAME_SFX_MUTED`).
   - Initialize/resume `AudioContext` strictly inside a user click handler (`submitTraceStepByIndex` or toggle click) to comply with browser autoplay policies, wrapped in `try/catch` so unsupported browsers never throw.
   - Keep master gain gentle (`<= 0.16`) so classroom speakers or headphones are never startled.
3. **Accessibility (`prefers-reduced-motion`)**:
   - Wrap screen-shake and heavy flash keyframes with `@media (prefers-reduced-motion: reduce)` fallbacks so sensitive students can still play comfortably.
4. **Lightweight Particle Budget**:
   - Cap simultaneous Canvas particles (`<= 28` per hit) and stop `requestAnimationFrame` automatically once all particles fade (`alpha <= 0`), leaving zero idle CPU usage.

## Recommended VFX & SFX Palette

- **Crit Hit (答對暴擊)**:
  - **VFX**: Hero dash (`.sprite-attack-right`) + cyan-gold energy beam (`.beam-crit`) + burst of 18 cyan/gold sparks at boss position + brief arena impact shake (`.arena-impact-shake`) + floating damage popup.
  - **SFX**: Crisp rising arpeggio / cyber laser sweep whose base pitch climbs subtly with `battleCombo` (e.g., `+60 Hz` per combo).
- **Boss Counterattack (答錯反擊)**:
  - **VFX**: Boss lunge (`.sprite-attack-left`) + purple-crimson glitch beam (`.beam-hurt`) + crimson spark scatter at hero position + brief red vignette pulse.
  - **SFX**: Low sawtooth buzz / retro warning thud (`180 Hz -> 95 Hz`).
- **Boss Defeat (5 回合擊倒魔王)**:
  - **VFX**: Golden victory aura on hero (`.sprite-victory`), boss grayscale dissolve (`.sprite-defeated`), celebratory gold/cyan confetti burst.
  - **SFX**: Short 4-note major victory fanfare (`C5 -> E5 -> G5 -> C6`).

## Implementation & Verification Steps

1. Inspect `.battle-arena`, `.battle-fx-beam`, and `triggerBattlePopup()` in `docs/index.html`, `docs/styles.css`, and `docs/js/student-game.js`.
2. Add any Canvas overlay inside `#battle-arena-box` with `pointer-events: none` so it never intercepts clicks.
3. Clean up any timers or animation loops inside `resetBattleSpriteStates()` / `clearStage3Cooldown()`.
4. Run `node --check docs/js/student-game.js`, then commit and push to GitHub (`origin/main`) to publish via Vercel.

---
name: battle-asset-pipeline
description: >-
  Generate, chroma-key cut out, optimize, and integrate Japanese light-cyber anime
  chibi battle sprites (hero, demon boss, variant poses) and 16:9 battle arena
  backgrounds for Stage 3 ("邏輯詠唱戰"). Use this skill when the user asks to
  generate new battle characters, boss variants, victory/hit poses, or battle
  stage backgrounds for the Python Logic Challenge game.
---

# Battle Asset Pipeline (Stage 3)

Standard workflow for producing visually consistent **Japanese light-cyber anime chibi** sprites with clean transparent cutouts and lightweight arena backgrounds under `docs/assets/stage3/`.

## Art Direction & Style Invariants

- **Art style**: Crisp Japanese light-cyber anime chibi cel-shading, bold dark outlines, high-contrast neon rim lighting matching the app's `#0f172a` dark slate UI.
- **Color alignment**:
  - **Hero side**: Navy/white cyber-mage outfit with neon cyan (`#38bdf8`) and warm gold (`#fbbf24`) accents.
  - **Boss side**: Dark obsidian/charcoal armor or creature body with neon purple (`#a855f7`) and crimson (`#ef4444`) glitch aura.
  - **Forbidden on sprites**: Avoid pure lime-green (`#00FF00`) on character outfits/weapons so chroma-keying never eats foreground art.
- **Facing direction**:
  - Hero sprites MUST face **RIGHT** (3/4 view looking right).
  - Boss sprites MUST face **LEFT** (3/4 view looking left).
- **Chroma-key background (for sprites)**: Always instruct `image-generator` to place the full-body character centered with generous margin on a **completely flat, uniform solid `#00FF00` bright lime-green background** with **NO gradient, NO floor shadow, NO detached floating background particles, and NO text**.
- **Arena background (16:9)**: Symmetrical perspective with a clear flat cyber-grid standing platform across the lower third, cool cyan lighting on the left, purple-crimson lighting on the right, dark navy atmospheric center for HUD legibility, and **NO characters, UI, or text**.

## Step-by-Step Procedure

1. **Generate raw images with `image-generator` subagent**
   - Invoke `image-generator` (avoid firing more than 2–3 simultaneously if capacity errors occur; retry individually on transient HTTP 503).
   - Inspect every raw output with `read_file` before cutting out to confirm facing direction, style consistency, and clean green background.

2. **Cut out and optimize using the bundled PowerShell script**
   - Run [process-battle-asset.ps1](./scripts/process-battle-asset.ps1):
     - **Character sprite (chroma-key + cyan-safe green despill + auto-crop + PNG)**:
       ```powershell
       powershell -ExecutionPolicy Bypass -File .agents/skills/battle-asset-pipeline/scripts/process-battle-asset.ps1 -Mode sprite -InputPath "<raw.jpg>" -OutputPath "docs/assets/stage3/<name>.png" -MaxDim 440
       ```
     - **Arena background (floor-preserving crop + optimized JPEG)**:
       ```powershell
       powershell -ExecutionPolicy Bypass -File .agents/skills/battle-asset-pipeline/scripts/process-battle-asset.ps1 -Mode background -InputPath "<raw_bg.jpg>" -OutputPath "docs/assets/stage3/<bg>.jpg" -Width 1280 -Height 500 -Quality 84
       ```

3. **Visual QA & size budget check**
   - Open every processed PNG/JPG with `read_file` to verify:
     - Zero green halo around dark outlines or cyan/red glowing edges.
     - No clipped weapon tips, horns, wings, or boots.
     - Target file size: sprites `< 260 KB`, backgrounds `< 150 KB`.

4. **Wire into Stage 3 UI**
   - Sprites live in `docs/assets/stage3/` and are referenced with relative paths (`./assets/stage3/...`) in `docs/index.html` and `docs/styles.css`.
   - Always keep `onerror="this.style.display='none'"` on `<img>` sprites and CSS radial-gradient fallbacks on `.battle-arena`.

5. **Verify & Deploy**
   - Run `node --check docs/js/student-game.js` if JS changed.
   - Commit and push to GitHub (`origin/main`) to trigger Vercel deployment, then verify every new asset URL returns `HTTP 200` on `https://python-games-coral.vercel.app/assets/stage3/...`.

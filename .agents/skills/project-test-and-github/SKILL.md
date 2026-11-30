---
name: project-test-and-github
description: Understands NIGHTFALL: Subject 7 (React + TypeScript + Vite + Three.js) and verifies build, TypeScript types, runtime smoke tests, and GitHub/Bath Game Jam 2026 submission readiness.
---

# Project Test & GitHub Readiness Skill

Use this skill when testing the game, verifying changes, or preparing the repository for GitHub and Bath Game Jam 2026 submission.

## Project Architecture
- **Entry & UI:** `index.html`, `src/App.tsx`, `src/components/Hud.tsx`, `src/components/Screens.tsx`, `src/components/Gauges.tsx`
- **3D Engine & Gameplay:** `src/game/Engine.ts` (Three.js scene, `EffectComposer`, combat, AI, chapter state)
- **Definitions & Data:** `src/game/chapters.ts` (4 chapters + 4 weapons), `src/game/types.ts`
- **Assets & Audio:** `src/game/models.ts` (3D models), `src/game/world.ts` (terrain/zones), `src/game/audio.ts` (Web Audio)

## Verification Checklist
1. **Install & Typecheck:**
   - Ensure dependencies are installed (`npm install` if `node_modules` is missing).
   - Run `npx tsc --noEmit` to catch all TypeScript errors.
2. **Production Build:**
   - Run `npm run build` (`vite build`) and confirm zero errors and clean bundle output.
3. **Runtime Smoke Test:**
   - Start `npm run preview` or `npm run dev`, open in browser (or use Chrome DevTools), and verify:
     - Main menu renders with zero console/WebGL errors.
     - Starting Chapter 1 locks pointer, renders ship/generator/cells, and fires `VX-9 Pulse Pistol`.
     - HUD, radar, and chapter transitions (`1..4`) work without uncaught exceptions.
4. **GitHub & Bath Game Jam 2026 Readiness:**
   - Ensure `.gitignore` excludes `node_modules/`, `dist/`, `.env*`, and OS/editor junk.
   - Verify `README.md` documents controls (`WASD`, `Shift`, `F`, `E`, `1-4`, `M/Tab`), theme ("Out of this World"), and any CC0/CC-BY asset credits.
   - Confirm `git status` has no large unintended binaries or leaked secrets before pushing.

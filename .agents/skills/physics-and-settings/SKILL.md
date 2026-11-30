---
name: physics-and-settings
description: Physics collision, solid entity/prop boundaries, FPS cap, and Low/Medium/High/Ultra graphics scaling for NIGHTFALL: Subject 7.
---

# Physics & Graphics Settings Skill

## Solid Collision Rules
- **World Obstacles (`world.ts`):** Every tree trunk, rock, generator, alien crystal, ruin column, ruin wall, and crashed ship fuselage/wing segment must register a tight cylinder `{ x, z, r, h }` in `world.obstacles`.
- **2-Pass Resolution (`Engine.ts`):** `resolve(pos, rad)` runs 2 passes against `world.obstacles` AND alive ground enemies (`e.radius + rad`) so neither the player nor creatures can pass through each other or clip through solid props.

## Graphics & FPS Scaling
- **Presets (`QualityPreset`):**
  - `low`: `0.7` pixelRatio, `55m` view, no shadows, no spores (max FPS on low-end PCs).
  - `medium`: `0.95` pixelRatio, `85m` view, no shadows, spores enabled (balanced default).
  - `high`: `1.25` max pixelRatio, `115m` view, flashlight real-time shadows.
  - `ultra`: `1.5` max pixelRatio, `150m` view, flashlight + moon directional shadows.
- **FPS Limiter:** `loop(now)` skips frames faster than `1000 / fpsCap` when `fpsCap` is `30` or `60`.

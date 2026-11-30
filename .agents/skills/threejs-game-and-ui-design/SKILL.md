---
name: threejs-game-and-ui-design
description: Game building, 3D asset integration, visual atmosphere, combat juice, and sci-fi HUD/UI design guidelines for NIGHTFALL: Subject 7 (Three.js + Tailwind).
---

# Three.js Game Building & Design Skill

Use this skill when upgrading 3D visuals, predator mechanics, lighting, audio, or HUD/menu UI in **NIGHTFALL: Subject 7**.

## 3D Asset & Performance Rules
- **Model Format:** Prefer compressed `.glb` (Draco + KTX2/WebP textures) loaded via `GLTFLoader` + `DRACOLoader` from `three/addons/loaders/`.
- **Web FPS Budget:** Keep enemy/prop models lightweight (< 25k tris each), share geometries/materials where possible, and use `THREE.InstancedMesh` for repeated trees, rocks, and debris.
- **Memory Safety:** Always dispose temporary geometries, materials, and textures on chapter reset.

## Visual Atmosphere ("Out of this World" Theme)
- **Alien Sky & Lighting:** Pair exponential fog with an alien sky dome (nebula/ringed moon), cool-vs-warm rim lighting, and tuned `UnrealBloomPass` for laser bolts, glowing predator eyes, and Hive Nests.
- **PBR Surfaces:** Upgrade flat canvas textures in `src/game/world.ts` to tiled albedo + normal + roughness maps.

## Predator Mechanics & Combat Juice
- **Readability:** Give each predator clear visual & audio telegraphs (Stalker freeze-in-light emissive/glitch feedback, Brute charge roar + ground dust, Apex slam ring).
- **Feedback:** Pair hits and kills with directional spark/ichor particles, subtle camera recoil/shake, hitmarkers, and spatialized SFX.

## Sci-Fi HUD & UI Design
- **Palette & Typography:** Maintain the dark sci-fi horror aesthetic (`Orbitron` + `Rajdhani`, high-contrast cyan/magenta/crimson accents).
- **Zero-Clutter HUD:** Keep the center viewport clear for aiming; surface critical state (HP, Energy, Flashlight battery, Stamina, Boss bar, Compass/Radar) cleanly at screen edges.

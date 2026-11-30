# NIGHTFALL: Subject 7

![NIGHTFALL: Subject 7 Cover](docs/cover.jpg)

> **Play Now in Browser (Desktop, Tablet & Phone):** **[https://rshamith.itch.io/nightfall](https://rshamith.itch.io/nightfall)**

A **3D survival-horror laser shooter** built for **Bath Game Jam 2026** (*Theme: "Out of This World"*).

You wake inside a burning wreck on an uncharted moon. Something is circling you in the dark—and **it hunts by your heartbeat**. Light is your lifeline. Lasers are your answer.

---

## Features

- **4 Story Chapters:** *Blackout*, *The Whispering Woods*, *The Hive*, and *The Apex* — each with escalating objectives, boss encounters, and a narrative twist.
- **4 Unlockable Laser Weapons:** Progress through sectors to unlock and cycle between distinct laser firearms.
- **5 Alien Predator Types:** Stalking, lunging, and swarming creatures with heartbeat-reactive behavior.
- **Realistic 3D Atmosphere & Solid Physics:**
  - Three.js WebGL renderer with ACES Filmic tone mapping, `UnrealBloomPass` HDR bloom, dynamic shadows, and volumetric fog.
  - Instanced wind-animated alien grass, heightmap terrain, 3D GLB structures/props, and solid cylinder/box collision boundaries.
- **Synthesized Web Audio:** Procedural laser fire, footsteps, heartbeat tension cues, and horror ambience with zero external audio downloads.
- **Cross-Device Playability (Desktop, Tablet & Phone):**
  - **Desktop:** Pointer-lock FPS controls (`WASD` + Mouse).
  - **Phone & Tablet:** Virtual left-thumb movement joystick, right-half drag camera look, and touch action buttons (`FIRE`, `JUMP`, `🔦`, `↻GUN`, `USE`, `⏸ PAUSE`).
  - **In-Game Settings:** `LOW / MEDIUM / HIGH / ULTRA` graphics presets, `30 / 60 / UNLIMITED` FPS cap, `TOUCH: AUTO | ON | OFF` toggle, FPS counter, and sound toggle.

---

## Controls

### Desktop (Keyboard & Mouse)
| Input | Action |
| --- | --- |
| `W A S D` | Move |
| `Mouse` | Look / Aim |
| `Left Click` | Fire laser |
| `Shift` | Sprint |
| `Space` | Jump |
| `F` | Toggle Flashlight |
| `E` | Interact |
| `1–4` / `Scroll Wheel` | Switch weapons |
| `M` / `Tab` | Mission log |
| `ESC` | Pause & Settings |

### Phone & Tablet (Touch)
| Control | Action |
| --- | --- |
| **Left Virtual Joystick** | Move (push >85% forward to sprint) |
| **Right-Half Screen Drag** | Look / Aim |
| `FIRE` | Hold to fire laser |
| `JUMP` | Jump |
| `🔦` | Toggle Flashlight |
| `USE` | Interact |
| `↻GUN` | Cycle weapons |
| `⏸ PAUSE` | Pause & Settings |

---

## Tech Stack

- **3D Engine:** [Three.js](https://threejs.org/) (`WebGLRenderer`, `EffectComposer`, `UnrealBloomPass`, `GLTFLoader`)
- **UI & HUD:** [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/)
- **Audio:** Web Audio API (procedural synthesis)
- **Build & Packaging:** [Vite](https://vitejs.dev/) + `vite-plugin-singlefile`

---

## Run Locally

```bash
npm install
npm run dev
```

### Production Build & Typecheck

```bash
npm run typecheck
npm run build
```

---

## Links

- **Play Online:** [https://rshamith.itch.io/nightfall](https://rshamith.itch.io/nightfall)
- **Source Code:** [https://github.com/rshamith777-cpu/nightfall-subject-7](https://github.com/rshamith777-cpu/nightfall-subject-7)

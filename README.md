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
  - **In-Game Settings:** `LOW / MEDIUM / HIGH / ULTRA` graphics presets, `30 / 60 / Unlimited` FPS cap, `TOUCH: AUTO | ON | OFF` toggle, FPS counter, and sound toggle.

---

## Chapters & Gallery

### Chapter 1 — BLACKOUT (`Crash Site // Sector 7-K`)
![Chapter 1: Blackout](docs/gallery/01_ch1_blackout.jpg)
- **Threats:** Gloom Hound (fast pack leaper)
- **Objectives:** Recover **3 Power Cells** → Install cells in the **Generator** (`E` / `USE`) → **Survive 45s** reboot defense
- **Reward:** Unlocks **ARC-7 Laser Rifle**

### Chapter 2 — THE WHISPERING WOODS (`Hollow Forest // Western Treeline`)
![Chapter 2: The Whispering Woods](docs/gallery/02_ch2_whispering_woods.jpg)
- **Threats:** The Stalker (freezes in flashlight beam, sprints in the dark), Gloomwing, Gloom Hound
- **Objectives:** Collect **4 Signal Shards** → Freeze with light & destroy **2 Stalkers**
- **Reward:** Unlocks **SCORCH-12 Plasma Scatter**

### Chapter 3 — THE HIVE (`The Hive // Eastern Caverns`)
![Chapter 3: The Hive](docs/gallery/03_ch3_the_hive.jpg)
- **Threats:** Brute (armored charger), Hive Nest (spawns Hounds), Gloom Hound, Gloomwing
- **Objectives:** Destroy **3 Hive Nests** → Dodge & kill **2 Brute Guardians**
- **Reward:** Unlocks **RX-1 Rail Cannon**

### Chapter 4 — THE APEX (`Obelisk Arena // Northern Ruins`)
![Chapter 4: The Apex](docs/gallery/04_ch4_the_apex.jpg)
- **Threats:** The Apex (final boss: plasma orbs, ground slams, summons Hounds at 50% HP), Gloom Hound, Stalker
- **Objectives:** Destroy **The Apex** → Sprint to the **Green Extraction Beacon**

### Laser Arsenal · Alien Predators · Extraction
| 4 Unlockable Laser Weapons | 5 Alien Predator Types | Extraction Finale |
| :---: | :---: | :---: |
| ![Laser Arsenal](docs/gallery/05_laser_arsenal.jpg) | ![Alien Predators](docs/gallery/06_predators.jpg) | ![Extraction Finale](docs/gallery/07_extraction_finale.jpg) |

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

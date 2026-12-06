<div align="center">

# 🦖 Jurassic 3D: Jungle Adventure

### *Giurassico 3D: Avventura nella Giungla*

**An interactive 3D prehistoric action-runner built with React 19, TypeScript, and procedural Three.js — featuring 15 distinct biomes, 3 multi-phase boss duels, Endless Mode, customizable dinosaurs, and a zero-asset procedural Web Audio engine.**

🇬🇧 **English** · 🇮🇹 [**Italiano**](README.it.md)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_3D-000000?logo=three.js&logoColor=fff)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=fff)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-24_LTS-339933?logo=node.js&logoColor=fff)](https://nodejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=fff)](https://tailwindcss.com/)
[![Languages](https://img.shields.io/badge/i18n-IT%20%7C%20EN-f59e0b)](#bilingual-support-it--en)
[![Tests](https://img.shields.io/badge/Tests-56_Unit_+_E2E-16a34a)](#testing--quality-assurance)
[![License: MIT](https://img.shields.io/badge/License-MIT-eab308)](LICENSE)

</div>

---

## Table of Contents

- [About the Game](#about-the-game)
- [Key Features](#key-features)
- [Playable Dinosaurs & Abilities](#playable-dinosaurs--abilities)
- [Campaign Biomes & Boss Duels](#campaign-biomes--boss-duels)
- [Controls](#controls)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [Project Architecture](#project-architecture)
- [Contributors](#contributors)
- [Contributing & Community](#contributing--community)
- [License](#license)

---

## About the Game

**Jurassic 3D: Jungle Adventure** is a browser-native 3D prehistoric runner designed for smooth 60 FPS gameplay across both desktop and mobile devices. Every dinosaur, biome landmark, PBR surface texture, weather system, and ambient jungle soundscape is generated **100% procedurally in real time** via Three.js and the Web Audio API—requiring no external 3D model downloads, sprite sheets, or audio packs.

Sprint across expansive 5-lane prehistoric trails, leap onto elevated canopy shortcuts, chain close-call combos to trigger **Jurassic Fury**, outrun the **Alpha T-Rex**, and duel three colossal multi-phase bosses across 15 escalating zones—or push your reflexes to the limit in **Endless Mode**.

---

## Key Features

- **15 Prehistoric Biomes & 3-Act Campaign**: Progress from lush sunlit ferns and emerald waterfalls through volcanic calderas, glacial tundras, stormy coastlines, sunken ruins, and the final meteor crater.
- **3 Active Multi-Phase Boss Duels**: Face colossal bosses at **Zones 5, 10, and 15** with dedicated health bars, telegraphed attack waves, Amber Energy Orb counters, and exclusive boss-trophy rewards.
- **Dynamic World Events & Hazards**: Outrun the pursuing **Alpha T-Rex**, duck beneath swooping **Pterodactyls**, smash crystal barricades, dodge rolling boulders, snap-plants, geysers, and falling magma embers.
- **Deep Dinosaur Customization & Progression**: Collect Amber Gems and Golden Eggs (3 per zone) to unlock **5 playable species**, **11 color skins**, **3 camouflage patterns**, and upgrade **4 special abilities** from Lv. 1 to Lv. 3.
- **3-Star Zone Challenges & Endless Mode**: Earn up to **45 campaign stars** (Zone Cleared, 3/3 Golden Eggs, Flawless Run or 10+ Combo) and compete for distance & score records in infinite streaming sectors.
- **Procedural 3D PBR Visuals & Atmosphere**: Real-time procedural PBR textures, volumetric light shafts, biome-specific weather (spores, rain, ash, snow, meteors), atmospheric sky domes, ambient wildlife, and automatic hardware/software WebGL adaptation.
- **Procedural Web Audio Sound Engine**: Zero external audio files—synthesizes 15 biome ambient profiles (wind, rumble, distant pterosaurs & tropical birds) and 33 reactive gameplay sound effects with autoplay-safe activation.
- **Instant Bilingual Support (IT ↔ EN)**: Switch seamlessly between **Italian** and **English** at any moment—on the Title Screen, inside Modals, during Pause, or live in the HUD—with persistent `localStorage` saving.
- **100% Client-Side & Privacy-First**: Runs entirely in the browser with no backend required, no user tracking, and strict sanitization of locally saved progress.

---

## Playable Dinosaurs & Abilities

### 5 Playable Species
| Species | Style | Speed | Jump | Unlock Requirement |
| :--- | :--- | :---: | :---: | :--- |
| **Velociraptor** | Agile & Swift | `1.07×` | `1.05×` | Starter |
| **Triceratops** | Sturdy & Armored | `0.97×` | `0.98×` | Starter |
| **Stegosaurus** | Balanced & Spiked | `1.00×` | `1.02×` | 120 Amber |
| **Tyrannosaurus** | Powerful & Majestic | `1.03×` | `1.00×` | 240 Amber + 6 Golden Eggs |
| **Spinosaurus** | Legendary & Sovereign | `1.08×` | `1.06×` | Defeat Zone 15 Super Boss |

### 4 Upgradable Special Abilities (Lv. 1 → Lv. 3)
- **Feathered Leap** (*Double Jump + Glide*): Trigger a mid-air second jump and controlled glide across wide chasms and boss shockwaves.
- **Armored Charge** (*Dash & Smash*): Surge forward at high speed, shattering logs, boulders, and crystal barriers on contact.
- **Seismic Roar** (*Shockwave & Magnet*): Emit a radial blast that clears nearby hazards, calms active geysers, and pulls in surrounding Amber Gems.
- **Amber Shield** (*Protective Barrier*): Encases your dinosaur in a resilient amber aura that absorbs obstacle and boss impacts.

---

## Campaign Biomes & Boss Duels

| Act | Zones | Environments | Boss Encounter | Exclusive Reward |
| :---: | :---: | :--- | :--- | :--- |
| **Act I** | 1 – 5 | Fern Glade, Emerald Falls, Ancient Bamboo, Mist Marsh, Red Canyon | **Zone 5 — Stonebreaker Ankylosaurus** | Armored Bronze skin + Boss Emblem + Amber Bounty |
| **Act II** | 6 – 10 | Amber Lagoon, Crystal Caves, Amber Forest, Obsidian Ridge, Volcanic Caldera | **Zone 10 — Magma Fury Carnotaurus** | Primordial Magma skin + Boss Emblem + Amber Bounty |
| **Act III** | 11 – 15 | Glacial Pass, Storm Coast, Sunken Temple, Fossil Abyss, Meteor Crater | **Zone 15 — Meteor Sovereign Spinosaurus** | **Spinosaurus** species + Primordial Starlight skin + Boss Emblem |

---

## Controls

| Action | Desktop (Keyboard / Mouse) | Mobile / Touch |
| :--- | :--- | :--- |
| **Move Left / Right** | `←` / `→` or `A` / `D` | Smooth horizontal drag (`←` / `→`) |
| **Jump / Double Jump** | `Space`, `W`, or `↑` | Swipe Up (`↑`) |
| **Slide / Fast-Fall** | `S` or `↓` | Swipe Down (`↓`) |
| **Special Ability** | `E`, `Shift`, or Double-Click | Dedicated Thumb Button or Double-Tap |
| **Pause / Resume** | `Esc` or `P` | HUD Pause Button |
| **Quick Restart** | `R` | HUD Restart Button |
| **Language Toggle (IT/EN)** | Top-Right `IT / EN` Button | Top-Right `IT / EN` Button |

---

## Tech Stack

- **Frontend Framework**: [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) (strict mode)
- **3D Engine & Procedural Graphics**: [Three.js](https://threejs.org/) (`WebGLRenderer`, procedural PBR canvas textures, `EffectComposer` post-processing, custom atmosphere & skeletal rig builders)
- **Styling & Responsive UI**: [Tailwind CSS v4](https://tailwindcss.com/) + [Lucide React](https://lucide.dev/) + custom SVG Jurassic emblems
- **Build & Dev Tooling**: [Vite 8](https://vite.dev/) + `tsx`
- **Audio**: Native browser [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) (zero external sound assets)
- **Testing**: Node built-in test runner (`node:test` via `tsx`) + Playwright CLI headless Chromium E2E suite

---

## Getting Started

### Prerequisites

- **Node.js** `v24 LTS` or newer (required by GitHub Actions CI; see `.nvmrc`)
- **npm** `v11+` (bundled with Node.js 24 LTS)

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/jurassic-3d-jungle-adventure.git
cd jurassic-3d-jungle-adventure

# 2. Install dependencies
npm install

# 3. Start the development server (http://localhost:3000)
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite dev server on `http://localhost:3000` |
| `npm run build` | Builds the optimized production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Executes all **56 unit & integration tests** (`src/game/*.test.ts`) |
| `npm run test:e2e` | Runs the automated Desktop (1440×900) & Mobile (390×844) browser E2E suite (`scripts/e2e-verify.sh`) |

---

## Testing & Quality Assurance

The codebase maintains strict separation between pure simulation logic and WebGL rendering so core systems are deterministically verified:

- **56 Unit & Module Tests (`npm test`)** across 5 suites:
  - `src/game/rules.test.ts` — Physics, collision, combos, Jurassic Fury, Alpha T-Rex chase, 3-Star challenges, Boss Duel state machines, Shop/Unlock validation, Endless streaming, and save sanitization.
  - `src/game/world.test.ts` — All 15 Three.js biome worlds, Endless chunk offsets, 15 atmosphere profiles, 5 playable dinosaur rigs, Pterodactyl rigs, procedural PBR textures, and GPU `dispose()` checks.
  - `src/game/graphics.test.ts` — Post-processing, sky domes, horizon silhouettes, foliage, and terrain visuals.
  - `src/game/audio.test.ts` — Autoplay gating, headless fallback, all 15 biome ambient profiles, pause/mute/suspended gating, all 33 SFX triggers, and disposal.
  - `src/game/i18n.test.ts` — Complete IT ↔ EN dictionary parity, dynamic template functions, boss/power-up localization, and `localStorage` fallback safety.
- **Automated Browser E2E Suite (`npm run test:e2e`)**:
  - Verifies Desktop (`1440×900`) and Mobile (`390×844`) layouts, zero horizontal overflow, live IT ↔ EN toggling & reload persistence, 15-Zone Map, Customizer purchases & boss-lock enforcement, and Pause/Resume/Restart/Menu gameplay flows with zero console/page errors.

---

## Project Architecture

For a detailed technical breakdown of the engine modules, data flow, and rendering pipeline, see [**docs/ARCHITECTURE.md**](docs/ARCHITECTURE.md) (🇮🇹 [**Versione Italiana**](docs/ARCHITECTURE.it.md)).

```text
├── src/
│   ├── App.tsx                       # Root application shell, state & modals orchestration
│   ├── components/                   # Stateless React HUD, Modals & Language Switcher
│   └── game/
│       ├── engine.ts                 # Main Three.js game loop, camera & input controller
│       ├── rules.ts                  # Pure deterministic simulation, physics, boss duels & saves
│       ├── levels.ts                 # 15 biome definitions, boss templates & procedural layouts
│       ├── worldBuilder.ts           # 3D terrain, obstacles, landmarks & Endless chunk builders
│       ├── dinoBuilder.ts            # Procedural 3D articulated dinosaur rig builder
│       ├── bossBuilder.ts            # Procedural 3D boss rigs (Ankylosaurus, Carnotaurus, Spinosaurus)
│       ├── atmosphereBuilder.ts      # Dynamic biome weather & ambient 3D wildlife
│       ├── textures.ts               # Real-time procedural PBR CanvasTexture generators
│       ├── audio.ts                  # Procedural Web Audio API sound & biome ambience engine
│       ├── i18n.ts                   # Complete Italian & English localization dictionary
│       └── *.test.ts                 # 56 automated unit & integration tests
├── scripts/
│   └── e2e-verify.sh                 # Headless Chromium Desktop & Mobile E2E verification script
└── docs/                             # Bilingual technical documentation (EN / IT)
```

---

## Contributors

This project was designed, built, audited, and tested through close human-AI collaboration:

| Contributor | Role | Contributions |
| :--- | :--- | :--- |
| **Leonardo** (`@<your-github-username>`) | **Project Creator, Product Owner & Creative Director** | Game vision, feature design (15-zone campaign, 3-act boss duels, dinosaur progression, visual polish direction, bilingual UX, QA & acceptance testing) |
| **Gemini** *(AI Engineering Assistant)* | **Co-Architect & Software Engineering Contributor** | React + TypeScript architecture, procedural Three.js 3D engine & PBR visuals, boss duel state machines, procedural Web Audio engine, IT/EN localization, code audits, and automated unit + E2E test suites |

> 💡 Want to contribute? Check out [**CONTRIBUTING.md**](CONTRIBUTING.md) (🇮🇹 [**Guida ai Contributi**](docs/CONTRIBUTING.it.md)) to get started!

---

## Contributing & Community

- 📖 [**Architecture Guide (EN)**](docs/ARCHITECTURE.md) · [**Guida Architettura (IT)**](docs/ARCHITECTURE.it.md)
- 🤝 [**Contributing Guidelines (EN)**](CONTRIBUTING.md) · [**Linee Guida Contributi (IT)**](docs/CONTRIBUTING.it.md)
- 📝 [**Changelog (EN)**](CHANGELOG.md) · [**Registro Modifiche (IT)**](docs/CHANGELOG.it.md)
- 🛡️ [**Security Policy**](SECURITY.md)
- 📜 [**Code of Conduct**](CODE_OF_CONDUCT.md)

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for full details.

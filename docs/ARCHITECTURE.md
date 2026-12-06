# Architecture Guide

🇬🇧 **English** · 🇮🇹 [**Italiano**](ARCHITECTURE.it.md) · 🏠 [**Back to README**](../README.md)

## High-Level Overview

**Jurassic 3D: Jungle Adventure** is a **100% client-side React 19 + TypeScript Single-Page Web Application (SPA)** powered by a decoupled **Three.js** procedural 3D engine and a **Web Audio API** sound synthesizer.

The architecture follows a strict separation of concerns between three layers:

```text
┌──────────────────────────────────────────────────────────────────────┐
│  1. React Presentation Layer (src/App.tsx & src/components/*)        │
│     • Stateless HUD, Title Overlay, 15-Zone Map, Dino Customizer     │
│     • Status Modals (Pause / Victory / Defeat) & IT/EN Switcher      │
│     • Receives throttled immutable HudSnapshot objects from Engine   │
└───────────────────────────────────┬──────────────────────────────────┘
                                    │ callbacks & snapshots
┌───────────────────────────────────▼──────────────────────────────────┐
│  2. Imperative Three.js & Audio Runtime (src/game/engine.ts,         │
│     worldBuilder.ts, dinoBuilder.ts, bossBuilder.ts, audio.ts, ...)  │
│     • 60 FPS requestAnimationFrame loop with capped delta-time       │
│     • Procedural PBR CanvasTextures, lighting, sky domes & weather   │
│     • Explicit GPU geometry/material/texture disposal on zone swap   │
└───────────────────────────────────┬──────────────────────────────────┘
                                    │ pure function calls
┌───────────────────────────────────▼──────────────────────────────────┐
│  3. Pure Deterministic Simulation Core (src/game/rules.ts,           │
│     src/game/levels.ts, src/game/i18n.ts)                            │
│     • Zero DOM or Three.js runtime dependencies                      │
│     • Physics, collisions, combos, Fury, Alpha T-Rex & Boss Duels    │
│     • Deterministic seeded level & Endless chunk layout generators   │
│     • Strict input/storage sanitization for localStorage persistence │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Core Design Principles

1. **Deterministic Testable Simulation**: All physics (`stepPlayerPhysics`), hazard checks (`resolveObstacleCollision`), combo/fury math, Alpha T-Rex chase dynamics, 3-act Boss Duel state machines (`stepBossDuel`), and save-data sanitization (`sanitizeSaveProgress`) live in pure TypeScript modules tested directly under `node:test` without requiring a browser.
2. **Zero External Heavy Assets**: Dinosaurs, bosses, terrain, foliage, PBR normal/roughness/albedo maps (`src/game/textures.ts`), sky domes (`src/game/skyVisuals.ts`), and all 33 SFX + 15 ambient biome loops (`src/game/audio.ts`) are synthesized procedurally at runtime. This keeps initial load times fast and eliminates broken asset URLs.
3. **Unobstructed Sightlines & Adaptive Camera**: During Alpha T-Rex chases and Boss Duels, camera framing dynamically adjusts pitch, lateral offset, and predator staging so the player's dinosaur, upcoming obstacles, and collectable amber orbs remain clearly legible across all 5 lanes.
4. **Hardware & Software WebGL Resilience**: The renderer detects software WebGL environments (`SwiftShader`, `llvmpipe`, `Mesa`), adapts shadow map resolution, pixel ratio, weather particle budgets, and post-processing passes cleanly to prevent frame drops or black canvases.
5. **Defensive Persistence & Privacy**: Save state (`giurassico3d_save_v1`) and language preference (`giurassico3d_lang_v1`) are stored strictly locally in `localStorage`. Every read passes through strict validators that reject `NaN`, negative balances, prototype-pollution keys, and invalid species/boss IDs, and gracefully fall back if storage is blocked in private browsing.

---

## Module Reference

| Module | Responsibility |
| :--- | :--- |
| `src/App.tsx` | Lifecycle management of `JurassicGameEngine`, React state, modal routing, keyboard shortcuts, and `localStorage` syncing. |
| `src/components/GameHud.tsx` | Responsive desktop/mobile HUD (vitality hearts, zone progress, Fury gauge, combo multiplier, boss health bar, mobile thumb-zone ability dock). |
| `src/components/ZoneMapModal.tsx` | Interactive 15-Zone campaign selector, 45-star progress tracker, 3 Boss Emblems display, and Endless Mode launcher. |
| `src/components/DinoCustomizerModal.tsx` | Dinosaur shop & customization UI (5 species, 11 skins, 3 patterns, 4 Lv.1–3 abilities, boss-lock enforcement). |
| `src/components/StatusModal.tsx` | Pause, Victory, Boss Defeated, and Defeat dialogs with 3-Star Challenge breakdown and Boss Bounty badges. |
| `src/components/LanguageSwitchButton.tsx` | Reusable IT ↔ EN switcher accessible on Title, HUD, and Pause screens. |
| `src/game/rules.ts` | Pure game physics, combat/duel rules, scoring, 3-star evaluation, shop validation, and save migration/sanitization. |
| `src/game/levels.ts` | Definitions for all 15 prehistoric zones, 3 boss templates, species/ability metadata, and deterministic layout/Endless generators. |
| `src/game/engine.ts` | Main 3D simulation orchestrator connecting `rules.ts`, Three.js scene graph, dynamic camera, touch/keyboard input, and `audio.ts`. |
| `src/game/worldBuilder.ts` | Constructs 3D level corridors, landmarks, elevated bridges, obstacles, pickups, and streaming Endless chunks with full GPU cleanup. |
| `src/game/dinoBuilder.ts` | Articulated procedural 3D builders for Velociraptor, Triceratops, Stegosaurus, Tyrannosaurus, and Spinosaurus. |
| `src/game/bossBuilder.ts` | Procedural 3D boss rigs and animated attack visualizers for Zones 5, 10, and 15. |
| `src/game/atmosphereBuilder.ts` | Biome weather particles (rain, snow, ash, spores, meteors) and ambient 3D prehistoric wildlife. |
| `src/game/postFx.ts` | ACES Filmic tone mapping, bloom/post-processing pipeline, and performance-tier configuration. |
| `src/game/textures.ts` | Procedural PBR canvas texture generators (soil, rock, bark, crystal, lava, ice, dinosaur scales). |
| `src/game/audio.ts` | Zero-asset Web Audio API synthesizer with autoplay-policy gating, 15 biome ambient beds, wildlife chirps, and 33 SFX. |
| `src/game/i18n.ts` | Strongly typed Italian & English UI strings, localized metadata helpers, boss telegraph translators, and language storage utilities. |

---

## Testing Strategy

1. **Unit & Integration Suites (`npm test`)**: 56 deterministic tests spanning physics, boss state machines, 3D scene builders, graphics helpers, Web Audio mocking, and bilingual completeness.
2. **Browser E2E Verification (`npm run test:e2e`)**: Headless Chromium script (`scripts/e2e-verify.sh`) driving real Desktop (`1440×900`) and Mobile (`390×844`) viewports, validating DOM rendering, zero horizontal overflow, shop/upgrade persistence, boss-lock enforcement, live IT ↔ EN toggling, and zero runtime/console errors.

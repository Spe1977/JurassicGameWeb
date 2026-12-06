# Changelog

🇬🇧 **English** · 🇮🇹 [**Italiano**](docs/CHANGELOG.it.md) · 🏠 [**Back to README**](README.md)

All notable changes to **Jurassic 3D: Jungle Adventure** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [1.0.0] - 2026-12-06

### Added
- **15-Zone Prehistoric Campaign & 3-Act Structure**: Expanded from 10 to 15 unique biomes including *Glacial Pass*, *Storm Coast*, *Sunken Temple*, *Fossil Abyss*, and *Meteor Crater*, plus infinite streaming **Endless Mode**.
- **3 Active Multi-Phase Boss Duels**:
  - **Zone 5**: *Stonebreaker Ankylosaurus* (unlocks *Armored Bronze* skin & Boss Emblem).
  - **Zone 10**: *Magma Fury Carnotaurus* (unlocks *Primordial Magma* skin & Boss Emblem).
  - **Zone 15**: *Meteor Sovereign Spinosaurus* (unlocks legendary **Spinosaurus** species, *Primordial Starlight* skin & Boss Emblem).
- **Procedural 3D PBR Graphics Upgrade**: Real-time procedural PBR canvas textures, dynamic biome weather & wildlife, volumetric light shafts, enhanced horizon silhouettes, foliage variation, and ACES Filmic post-processing.
- **Full Bilingual Localization (IT ↔ EN)**: Instant language toggle on Title Screen, HUD, and Pause Modal with `localStorage` persistence and dynamic `document.title` / `<html lang>` updates.
- **Deep Progression & Customization**: 5 playable dinosaurs, 11 color skins, 3 camouflage patterns, 4 upgradable abilities (Lv. 1–3), 3-Star Zone Challenges (45 total stars), Jurassic Fury rampage, and rare power-ups.
- **Comprehensive Automated Test Coverage**:
  - 56 unit & integration tests across 5 suites (`rules`, `world`, `graphics`, `audio`, `i18n`).
  - Automated Playwright headless Chromium E2E suite verifying Desktop (`1440×900`) and Mobile (`390×844`) journeys.

### Fixed
- **Alpha T-Rex Chase Camera Sightline**: Adjusted predator chase framing and lateral offset so the player's dinosaur, upcoming obstacles, and amber gems remain clearly visible at all times.
- **Boss Duel High-Speed Collision & State Safety**: Hardened Boss shockwave anti-tunneling detection, airborne `sailSweep` checks, and active projectile cleanup on Boss KO.
- **Ability Level Validation**: Guarded `getEffectiveAbilityMeta` against `NaN` and non-finite inputs so invalid levels safely clamp to Lv. 1 instead of granting Lv. 3 stats.
- **Save Data Hardening**: Prevented `NaN`/negative wallet corruption and ensured defeated boss rewards synchronize deterministically on load.

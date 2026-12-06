# Guida all'Architettura

🇮🇹 **Italiano** · 🇬🇧 [**English**](ARCHITECTURE.md) · 🏠 [**Torna al README**](../README.it.md)

## Panoramica Generale

**Giurassico 3D: Avventura nella Giungla** è una **Single-Page Web Application (SPA) 100% client-side in React 19 e TypeScript**, alimentata da un motore 3D procedurale **Three.js** disaccoppiato e da un sintetizzatore audio nativo **Web Audio API**.

L'architettura adotta una separazione netta delle responsabilità su tre livelli:

```text
┌──────────────────────────────────────────────────────────────────────┐
│  1. Livello Presentazione React (src/App.tsx e src/components/*)     │
│     • HUD stateless, Schermata Titolo, Mappa 15 Zone, Personalizz.   │
│     • Modali di Stato (Pausa / Vittoria / Sconfitta) e Switch IT/EN  │
│     • Riceve snapshot immutabili HudSnapshot dal motore di gioco     │
└───────────────────────────────────┬──────────────────────────────────┘
                                    │ callback & snapshot
┌───────────────────────────────────▼──────────────────────────────────┐
│  2. Runtime Imperativo Three.js & Audio (src/game/engine.ts,         │
│     worldBuilder.ts, dinoBuilder.ts, bossBuilder.ts, audio.ts, ...)  │
│     • Loop requestAnimationFrame a 60 FPS con delta-time limitato    │
│     • CanvasTexture PBR procedurali, luci, cupole celesti e meteo    │
│     • Rilascio esplicito risorse GPU (dispose) al cambio zona        │
└───────────────────────────────────┬──────────────────────────────────┘
                                    │ chiamate a funzioni pure
┌───────────────────────────────────▼──────────────────────────────────┐
│  3. Core di Simulazione Deterministica (src/game/rules.ts,           │
│     src/game/levels.ts, src/game/i18n.ts)                            │
│     • Zero dipendenze da DOM o Three.js                              │
│     • Fisica, collisioni, combo, Furia, T-Rex Alfa e Duelli Boss     │
│     • Generatori deterministici per le 15 zone e i settori Endless   │
│     • Sanitizzazione rigorosa dei salvataggi in localStorage         │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Principi Architetturali Fondamentali

1. **Simulazione Deterministica e Testabile**: Tutta la fisica (`stepPlayerPhysics`), le collisioni (`resolveObstacleCollision`), la matematica di combo/furia, l'inseguimento del T-Rex Alfa, le macchine a stati dei 3 Boss (`stepBossDuel`) e la sanitizzazione dei salvataggi (`sanitizeSaveProgress`) risiedono in moduli TypeScript puri, testati direttamente tramite `node:test` senza dipendere dal browser.
2. **Zero Asset Pesanti Esterni**: Dinosauri, boss, terreni, vegetazione, mappe PBR procedurali (`src/game/textures.ts`), cieli (`src/game/skyVisuals.ts`) e tutti i 33 SFX + 15 ambienti sonori (`src/game/audio.ts`) sono generati proceduralmente in tempo reale, garantendo avvio immediato e zero link rotti.
3. **Visuale Libera e Camera Dinamica**: Durante gli inseguimenti del T-Rex Alfa e i Duelli Boss, l'inquadratura regola dinamicamente inclinazione, offset laterale e posizionamento del predatore per mantenere sempre leggibili il dinosauro del giocatore, gli ostacoli e le sfere d'ambra su tutte e 5 le corsie.
4. **Resilienza WebGL Hardware & Software**: Il renderer rileva automaticamente contesti WebGL software (`SwiftShader`, `llvmpipe`, `Mesa`), adattando risoluzione ombre, pixel ratio, budget particellare e post-processing per mantenere fluidità costante senza artefatti.
5. **Persistenza Difensiva e Privacy**: I progressi (`giurassico3d_save_v1`) e la lingua (`giurassico3d_lang_v1`) risiedono esclusivamente in locale tramite `localStorage`. Ogni caricamento passa attraverso validatori rigorosi che scartano `NaN`, valori negativi, chiavi pericolose o ID non validi, gestendo con sicurezza anche la navigazione in incognito.

---

## Mappa dei Moduli

| Modulo | Responsabilità |
| :--- | :--- |
| `src/App.tsx` | Gestione del ciclo di vita di `JurassicGameEngine`, stato React, orchestrazione modali, scorciatoie da tastiera e sincronizzazione `localStorage`. |
| `src/components/GameHud.tsx` | HUD reattiva desktop/mobile (cuori vita, progresso zona, barra Furia, combo, barra vita Boss, dock abilità a portata di pollice). |
| `src/components/ZoneMapModal.tsx` | Selettore interattivo delle 15 Zone, contatore 45 stelle, bacheca dei 3 Stemmi Boss e avvio Modalità Infinita. |
| `src/components/DinoCustomizerModal.tsx` | Negozio e personalizzazione del dinosauro (5 specie, 11 livree, 3 motivi, potenziamenti Lv.1–3, blocco trofei Boss). |
| `src/components/StatusModal.tsx` | Modali di Pausa, Vittoria, Boss Sconfitto e Sconfitta con riepilogo delle Sfide a 3 Stelle e taglie Boss. |
| `src/components/LanguageSwitchButton.tsx` | Selettore riutilizzabile IT ↔ EN accessibile su Titolo, HUD e Pausa. |
| `src/game/rules.ts` | Fisica pura, regole dei duelli boss, punteggio, valutazione 3 stelle, validazione negozio e migrazione/sanitizzazione salvataggi. |
| `src/game/levels.ts` | Definizioni delle 15 zone, 3 template boss, metadati specie/abilità e generatori deterministici di livelli e chunk Endless. |
| `src/game/engine.ts` | Orchestratore 3D principale che collega `rules.ts`, grafo di scena Three.js, camera dinamica, input touch/tastiera e `audio.ts`. |
| `src/game/worldBuilder.ts` | Costruisce corridoi 3D, landmark, ponti sopraelevati, ostacoli, oggetti raccoglibili e settori Endless con pulizia GPU completa. |
| `src/game/dinoBuilder.ts` | Builder 3D articolati procedurali per Velociraptor, Triceratopo, Stegosauro, Tirannosauro e Spinosauro. |
| `src/game/bossBuilder.ts` | Rig 3D procedurali e visualizzatori animati degli attacchi per i 3 Boss (Zone 5, 10 e 15). |
| `src/game/atmosphereBuilder.ts` | Particelle meteo specifiche per bioma (pioggia, neve, cenere, spore, meteore) e fauna 3D ambientale. |
| `src/game/postFx.ts` | Tone mapping ACES Filmic, pipeline di post-processing e configurazione dei tier prestazionali. |
| `src/game/textures.ts` | Generatori procedurali di texture PBR su canvas (terreno, roccia, corteccia, cristalli, lava, ghiaccio, squame). |
| `src/game/audio.ts` | Sintetizzatore Web Audio API senza file esterni con rispetto policy autoplay, 15 profili ambientali, richiami fauna e 33 SFX. |
| `src/game/i18n.ts` | Dizionario fortemente tipizzato Italiano/Inglese, helper di localizzazione, traduzione telegrafi boss e persistenza lingua. |

---

## Strategia di Testing

1. **Suite Unit & Integration (`npm test`)**: 56 test deterministici su fisica, macchine a stati dei boss, builder 3D, grafica, motore audio Web Audio e parità bilingue.
2. **Verifica Browser E2E (`npm run test:e2e`)**: Script Chromium headless (`scripts/e2e-verify.sh`) che verifica i viewport Desktop (`1440×900`) e Mobile (`390×844`), controllando zero overflow orizzontali, persistenza acquisti e lingua, blocchi Boss, flussi di gioco e assenza di errori console.

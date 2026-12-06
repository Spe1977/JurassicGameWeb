<div align="center">

# 🦖 Giurassico 3D: Avventura nella Giungla

### *Jurassic 3D: Jungle Adventure*

**Un action-runner 3D preistorico interattivo sviluppato in React 19, TypeScript e Three.js procedurale — con 15 biomi unici, 3 duelli Boss multifase, Modalità Infinita, dinosauri personalizzabili e un motore audio Web Audio completamente procedurale.**

🇮🇹 **Italiano** · 🇬🇧 [**English**](README.md)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_3D-000000?logo=three.js&logoColor=fff)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=fff)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-24_LTS-339933?logo=node.js&logoColor=fff)](https://nodejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=fff)](https://tailwindcss.com/)
[![Lingue](https://img.shields.io/badge/i18n-IT%20%7C%20EN-f59e0b)](#supporto-bilingue-istantaneo-it--en)
[![Test](https://img.shields.io/badge/Test-56_Unit_+_E2E-16a34a)](#test-e-garanzia-di-qualità)
[![Licenza: MIT](https://img.shields.io/badge/Licenza-MIT-eab308)](LICENSE)

</div>

---

## Indice

- [Descrizione del Gioco](#descrizione-del-gioco)
- [Caratteristiche Principali](#caratteristiche-principali)
- [Dinosauri Giocabili e Abilità](#dinosauri-giocabili-e-abilità)
- [Campagna, Biomi e Scontri Boss](#campagna-biomi-e-scontri-boss)
- [Comandi](#comandi)
- [Stack Tecnologico](#stack-tecnologico)
- [Installazione e Avvio Locale](#installazione-e-avvio-locale)
- [Test e Garanzia di Qualità](#test-e-garanzia-di-qualità)
- [Architettura del Progetto](#architettura-del-progetto)
- [Contributori](#contributori)
- [Documentazione e Community](#documentazione-e-community)
- [Licenza](#licenza)

---

## Descrizione del Gioco

**Giurassico 3D: Avventura nella Giungla** è una web app interattiva 3D nativa per browser, progettata per offrire un'esperienza fluida a 60 FPS sia su desktop che su dispositivi mobili. Ogni dinosauro, elemento architettonico del bioma, texture PBR, effetto meteo e paesaggio sonoro giurassico è generato **al 100% proceduralmente in tempo reale** tramite Three.js e Web Audio API, senza richiedere asset 3D pesanti o pacchetti audio esterni.

Corri lungo ampi sentieri preistorici a 5 corsie, sfrutta scorciatoie sopraelevate tra le chiome, concatena schivate ravvicinate (*Close Call*) per scatenare la **Furia Giurassica**, sfuggi all'inseguimento del **T-Rex Alfa** e affronta tre colossali boss multifase attraverso 15 zone progressive — oppure metti alla prova i tuoi riflessi nella **Modalità Infinita**.

---

## Caratteristiche Principali

- **15 Biomi Preistorici e Campagna in 3 Atti**: Dalla radura delle felci e le cascate smeraldo fino a caldere vulcaniche, passi glaciali, coste tempestose, templi sommersi e il cratere della meteora.
- **3 Duelli Boss Attivi Multifase**: Affronta boss unici alle **Zone 5, 10 e 15** con barra vita segmentata, attacchi telegrafati, sfere d'ambra energetiche per contrattaccare e trofei esclusivi.
- **Eventi Dinamici e Pericoli Ambientali**: Sfuggi al **T-Rex Alfa** con visuale sempre libera sugli ostacoli, schiva gli **Pterodattili** in picchiata, supera massi rotolanti, piante carnivore, geyser e piogge di brace.
- **Personalizzazione e Progressione Profonda**: Raccogli Gemme d'Ambra e Uova Dorate (3 per zona) per sbloccare **5 specie giocabili**, **11 livree cromatiche**, **3 motivi mimetici** e potenziare **4 abilità speciali** dal Livello 1 al Livello 3.
- **Sfide a 3 Stelle e Modalità Infinita**: Conquista fino a **45 stelle campagna** (Zona Completata, 3/3 Uova Dorate, Senza Danni o Combo 10+) e scala i record di distanza e punteggio nei settori infiniti.
- **Grafica 3D PBR Procedurale e Atmosfera Dinamica**: Texture PBR procedurali in tempo reale, fasci di luce volumetrici, meteo dedicato per ciascun bioma (spore, pioggia, cenere, neve, meteore), fauna ambientale e adattamento automatico per WebGL hardware/software.
- **Motore Audio Web Audio Procedurale**: Zero file audio esterni — sintetizza in tempo reale 15 profili ambientali (vento, rombi vulcanici, richiami di pterosauri e uccelli tropicali) e 33 effetti sonori reattivi nel pieno rispetto delle policy autoplay dei browser.
- **Supporto Bilingue Istantaneo (IT ↔ EN)**: Passa istantaneamente da **Italiano** a **Inglese** in qualsiasi momento (schermata iniziale, mappa zone, personalizzazione, pausa o HUD in corsa) con salvataggio persistente in `localStorage`.
- **100% Client-Side e Privacy-First**: Nessun server richiesto, nessun tracciamento nascosto e validazione rigorosa dei dati salvati localmente.

---

## Dinosauri Giocabili e Abilità

### 5 Specie Giocabili
| Specie | Stile | Velocità | Salto | Requisito di Sblocco |
| :--- | :--- | :---: | :---: | :--- |
| **Velociraptor** | Agile e Scattante | `1.07×` | `1.05×` | Iniziale |
| **Triceratopo** | Robusto e Corazzato | `0.97×` | `0.98×` | Iniziale |
| **Stegosauro** | Equilibrato e Spinoso | `1.00×` | `1.02×` | 120 Ambra |
| **Tirannosauro** | Potente e Maestoso | `1.03×` | `1.00×` | 240 Ambra + 6 Uova Dorate |
| **Spinosauro** | Leggendario e Sovrano | `1.08×` | `1.06×` | Sconfiggi il Super Boss della Zona 15 |

### 4 Abilità Speciali Potenziabili (Lv. 1 → Lv. 3)
- **Salto Piumato** (*Doppio Salto + Planata*): Esegui un secondo salto in volo con planata controllata per superare baratri e onde d'urto dei boss.
- **Carica Corazzata** (*Scatto e Sfondamento*): Scatta in avanti frantumando tronchi, massi e barriere di cristallo.
- **Ruggito Sismico** (*Onda d'Urto e Calamita*): Sprigiona un'onda radiale che distrugge gli ostacoli vicini, placa i geyser e attira le gemme d'ambra.
- **Scudo d'Ambra** (*Barriera Protettiva*): Avvolge il dinosauro in una corazza energetica che assorbe gli impatti contro ostacoli e colpi dei boss.

---

## Campagna, Biomi e Scontri Boss

| Atto | Zone | Ambientazioni | Scontro Boss | Ricompensa Esclusiva |
| :---: | :---: | :--- | :--- | :--- |
| **Atto I** | 1 – 5 | Radura delle Felci, Cascate Smeraldo, Bambù Antico, Palude di Nebbia, Canyon Rosso | **Zona 5 — Anchilosauro Spaccapietra** | Livrea *Bronzo Corazzato* + Stemma Boss + Taglia Ambra |
| **Atto II** | 6 – 10 | Laguna d'Ambra, Grotte di Cristallo, Foresta d'Ambra, Cresta d'Ossidiana, Caldera Vulcanica | **Zona 10 — Carnotauro Furia Magmatica** | Livrea *Magma Primordiale* + Stemma Boss + Taglia Ambra |
| **Atto III** | 11 – 15 | Passo Glaciale, Costa Tempestosa, Tempio Sommerso, Abisso Fossile, Cratere Meteora | **Zona 15 — Spinosauro Sovrano Meteora** | Nuova Specie **Spinosauro** + Livrea *Stella Primordiale* + Stemma |

---

## Comandi

| Azione | Desktop (Tastiera / Mouse) | Mobile / Touch |
| :--- | :--- | :--- |
| **Sposta Sinistra / Destra** | `←` / `→` oppure `A` / `D` | Trascinamento orizzontale fluido (`←` / `→`) |
| **Salto / Doppio Salto** | `Spazio`, `W` oppure `↑` | Swipe verso l'alto (`↑`) |
| **Scivolata / Discesa Rapida** | `S` oppure `↓` | Swipe verso il basso (`↓`) |
| **Abilità Speciale** | `E`, `Shift` oppure Doppio Clic | Pulsante dedicato a portata di pollice o Doppio Tocco |
| **Pausa / Riprendi** | `Esc` oppure `P` | Pulsante Pausa nell'HUD |
| **Riavvio Rapido** | `R` | Pulsante Riavvia nell'HUD |
| **Cambio Lingua (IT/EN)** | Pulsante `IT / EN` in alto a destra | Pulsante `IT / EN` in alto a destra |

---

## Stack Tecnologico

- **Framework Frontend**: [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) (strict mode)
- **Motore 3D e Grafica Procedurale**: [Three.js](https://threejs.org/) (`WebGLRenderer`, texture PBR procedurali su canvas, post-processing `EffectComposer`, builder procedurali per dinosauri, boss, biomi e atmosfera)
- **Stile e UI Responsiva**: [Tailwind CSS v4](https://tailwindcss.com/) + [Lucide React](https://lucide.dev/) + icone SVG dedicate
- **Build & Tooling**: [Vite 8](https://vite.dev/) + `tsx`
- **Audio**: [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) nativa del browser (zero file audio esterni)
- **Testing**: Test runner nativo di Node (`node:test` via `tsx`) + suite E2E Playwright CLI su Chromium headless

---

## Installazione e Avvio Locale

### Prerequisiti

- **Node.js** `v24 LTS` o superiore (richiesto da GitHub Actions CI; vedi `.nvmrc`)
- **npm** `v11+` (incluso con Node.js 24 LTS)

### Installazione ed Esecuzione

```bash
# 1. Clona il repository
git clone https://github.com/<tuo-username>/jurassic-3d-jungle-adventure.git
cd jurassic-3d-jungle-adventure

# 2. Installa le dipendenze
npm install

# 3. Avvia il server di sviluppo (http://localhost:3000)
npm run dev
```

### Script Disponibili

| Comando | Descrizione |
| :--- | :--- |
| `npm run dev` | Avvia il server di sviluppo Vite su `http://localhost:3000` |
| `npm run build` | Compila il bundle ottimizzato di produzione in `dist/` |
| `npm run preview` | Avvia l'anteprima locale della build di produzione |
| `npm run lint` | Esegue il controllo statico rigoroso dei tipi TypeScript (`tsc --noEmit`) |
| `npm test` | Esegue tutti i **56 test unitari e di integrazione** (`src/game/*.test.ts`) |
| `npm run test:e2e` | Esegue la suite E2E automatizzata su browser Desktop (1440×900) e Mobile (390×844) |

---

## Test e Garanzia di Qualità

La codebase separa nettamente la logica di simulazione pura dal rendering WebGL, consentendo una copertura di test deterministica e completa:

- **56 Test Unitari e di Modulo (`npm test`)** distribuiti su 5 suite:
  - `src/game/rules.test.ts` — Fisica, collisioni, combo, Furia Giurassica, inseguimento T-Rex Alfa, sfide a 3 stelle, macchine a stati dei 3 Boss, validazione negozio/sblocchi, Modalità Infinita e sanitizzazione dei salvataggi.
  - `src/game/world.test.ts` — Tutti i 15 mondi Three.js, chunk Endless, 15 profili atmosferici, 5 specie giocabili, rig degli Pterodattili, texture PBR procedurali e rilascio risorse GPU (`dispose()`).
  - `src/game/graphics.test.ts` — Post-processing, cupole celesti, profili d'orizzonte, vegetazione e resa del terreno.
  - `src/game/audio.test.ts` — Policy autoplay, fallback headless, tutti i 15 profili ambientali, gating mute/pausa/sospensione, tutti i 33 SFX e rilascio risorse.
  - `src/game/i18n.test.ts` — Parità completa dei dizionari IT ↔ EN, funzioni di formattazione dinamica, localizzazione boss/power-up e persistenza `localStorage` sicura.
- **Suite Browser E2E Automatizzata (`npm run test:e2e`)**:
  - Verifica i flussi completi su Desktop (`1440×900`) e Mobile (`390×844`): zero overflow orizzontale, cambio lingua IT ↔ EN con persistenza al ricaricamento, Mappa 15 Zone, acquisti nel Personalizzatore, blocco trofei Boss e ciclo Pausa/Riprendi/Riavvia/Menu senza errori in console.

---

## Architettura del Progetto

Per un approfondimento tecnico completo sui moduli del motore 3D, sul flusso dei dati e sulla pipeline di rendering, consulta [**docs/ARCHITECTURE.it.md**](docs/ARCHITECTURE.it.md) (🇬🇧 [**English Version**](docs/ARCHITECTURE.md)).

```text
├── src/
│   ├── App.tsx                       # Shell applicativa principale, stato UI e gestione modali
│   ├── components/                   # Componenti React stateless (HUD, Modali, Switch Lingua)
│   └── game/
│       ├── engine.ts                 # Game loop Three.js, camera dinamica e controller input
│       ├── rules.ts                  # Simulazione deterministica pura, fisica, boss e salvataggi
│       ├── levels.ts                 # Definizioni dei 15 biomi, template boss e layout procedurali
│       ├── worldBuilder.ts           # Generatore 3D di terreni, ostacoli, landmark e chunk Endless
│       ├── dinoBuilder.ts            # Generatore procedurale 3D dei 5 dinosauri articolati
│       ├── bossBuilder.ts            # Generatore procedurale 3D dei 3 Boss
│       ├── atmosphereBuilder.ts      # Meteo dinamico per bioma e fauna 3D ambientale
│       ├── textures.ts               # Generatori procedurali di CanvasTexture PBR in tempo reale
│       ├── audio.ts                  # Motore audio procedurale Web Audio API
│       ├── i18n.ts                   # Dizionario completo bilingue Italiano e Inglese
│       └── *.test.ts                 # 56 test automatizzati unitari e di integrazione
├── scripts/
│   └── e2e-verify.sh                 # Script E2E Chromium headless per Desktop e Mobile
└── docs/                             # Documentazione tecnica bilingue (IT / EN)
```

---

## Contributori

Questo progetto è stato ideato, progettato, verificato e rifinito attraverso una stretta collaborazione uomo-IA:

| Contributore | Ruolo | Contributi Principali |
| :--- | :--- | :--- |
| **Leonardo** (`@<tuo-username>`) | **Ideatore del Progetto, Product Owner & Direttore Creativo** | Visione di gioco, game design (campagna a 15 zone, duelli boss in 3 atti, progressione dinosauri, direzione artistica, UX bilingue, QA e validazione) |
| **Gemini** *(AI Engineering Assistant)* | **Co-Architetto & Contributore Software Engineering** | Architettura React + TypeScript, motore 3D procedurale Three.js e resa PBR, macchine a stati dei boss, motore audio Web Audio procedurale, localizzazione IT/EN, audit del codice e suite di test unitari + E2E |

> 💡 Vuoi contribuire al progetto? Leggi le [**Linee Guida per i Contributori**](docs/CONTRIBUTING.it.md) (🇬🇧 [**Contributing Guidelines**](CONTRIBUTING.md))!

---

## Documentazione e Community

- 📖 [**Guida Architettura (IT)**](docs/ARCHITECTURE.it.md) · [**Architecture Guide (EN)**](docs/ARCHITECTURE.md)
- 🤝 [**Linee Guida Contributi (IT)**](docs/CONTRIBUTING.it.md) · [**Contributing Guidelines (EN)**](CONTRIBUTING.md)
- 📝 [**Registro Modifiche (IT)**](docs/CHANGELOG.it.md) · [**Changelog (EN)**](CHANGELOG.md)
- 🛡️ [**Politica di Sicurezza**](SECURITY.md)
- 📜 [**Codice di Condotta**](CODE_OF_CONDUCT.md)

---

## Licenza

Questo progetto è distribuito con **Licenza MIT** — consulta il file [LICENSE](LICENSE) per i dettagli completi.

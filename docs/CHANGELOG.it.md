# Registro delle Modifiche (Changelog)

🇮🇹 **Italiano** · 🇬🇧 [**English**](../CHANGELOG.md) · 🏠 [**Torna al README**](../README.it.md)

Tutte le modifiche rilevanti di **Giurassico 3D: Avventura nella Giungla** sono documentate in questo file secondo lo standard [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [1.0.0] - 2026-12-06

### Aggiunto
- **Campagna Preistorica a 15 Zone in 3 Atti**: Espansione da 10 a 15 biomi unici con l'introduzione di *Passo Glaciale*, *Costa Tempestosa*, *Tempio Sommerso*, *Abisso Fossile* e *Cratere Meteora*, oltre alla **Modalità Infinita** a settori continui.
- **3 Duelli Boss Attivi Multifase**:
  - **Zona 5**: *Anchilosauro Spaccapietra* (sblocca livrea *Bronzo Corazzato* e Stemma Boss).
  - **Zona 10**: *Carnotauro Furia Magmatica* (sblocca livrea *Magma Primordiale* e Stemma Boss).
  - **Zona 15**: *Spinosauro Sovrano Meteora* (sblocca la nuova specie leggendaria **Spinosauro**, la livrea *Stella Primordiale* e lo Stemma finale).
- **Miglioramento Grafico 3D PBR Procedurale**: Texture PBR generate su canvas in tempo reale, meteo e fauna dinamici per bioma, fasci di luce volumetrici, profili d'orizzonte, vegetazione stratificata e post-processing ACES Filmic.
- **Localizzazione Bilingue Completa (IT ↔ EN)**: Pulsante rapido di cambio lingua su schermata iniziale, HUD e modale di pausa con persistenza in `localStorage` e aggiornamento di `document.title` e `<html lang>`.
- **Progressione e Personalizzazione Completa**: 5 specie giocabili, 11 livree, 3 motivi mimetici, 4 abilità potenziabili (Lv. 1–3), Sfide a 3 Stelle (45 stelle totali), Furia Giurassica e power-up rari.
- **Copertura di Test Automatizzata Completa**:
  - 56 test unitari e di integrazione distribuiti su 5 suite (`rules`, `world`, `graphics`, `audio`, `i18n`).
  - Suite browser E2E automatizzata con Playwright per Desktop (`1440×900`) e Mobile (`390×844`).

### Corretto
- **Visuale durante l'Inseguimento del T-Rex Alfa**: Ottimizzato il posizionamento del predatore e della camera affinché il dinosauro del giocatore, gli ostacoli e le gemme d'ambra restino sempre visibili.
- **Robustezza Duelli Boss ad Alta Velocità**: Rafforzata la rilevazione anti-tunneling delle onde d'urto, la gestione in volo di `sailSweep` e la pulizia dei proiettili attivi al KO del Boss.
- **Validazione Livelli Abilità**: Protetto `getEffectiveAbilityMeta` da valori `NaN` o non finiti per impedire il fallback errato alle statistiche di Livello 3.
- **Integrità dei Salvataggi**: Bloccati valori `NaN`/negativi nel portafoglio ambra e garantita la sincronizzazione automatica delle ricompense boss al caricamento.

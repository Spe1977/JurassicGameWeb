# Contribuire a Giurassico 3D: Avventura nella Giungla

🇮🇹 **Italiano** · 🇬🇧 [**English**](../CONTRIBUTING.md) · 🏠 [**Torna al README**](../README.it.md)

Grazie per il tuo interesse nel contribuire a **Giurassico 3D: Avventura nella Giungla**! Che si tratti di correggere un bug, perfezionare un bioma 3D, aggiungere nuove meccaniche o migliorare la documentazione, ogni contributo è benvenuto.

---

## Configurazione Ambiente di Sviluppo

```bash
git clone https://github.com/<tuo-username>/jurassic-3d-jungle-adventure.git
cd jurassic-3d-jungle-adventure
npm install
npm run dev
```

L'applicazione sarà disponibile localmente su `http://localhost:3000`.

---

## Linee Guida Tecniche

1. **Mantieni la Simulazione Pura**: Fisica, regole di gioco, macchine a stati dei boss e validazione salvataggi devono risiedere in `src/game/rules.ts` o `src/game/levels.ts`, senza dipendenze da DOM o Three.js, così da rimanere deterministici e testabili.
2. **Garantisci la Parità Bilingue (IT & EN)**: Ogni nuova stringa visibile all'utente (etichette UI, `aria-label`, modali, banner in corsa) DEVE essere aggiunta sia in italiano che in inglese in `src/game/i18n.ts`. Evita stringhe hardcoded in JSX o `engine.ts`.
3. **Rilascia le Risorse GPU**: Ogni nuova geometria, materiale o `CanvasTexture` procedurale di Three.js deve essere liberata correttamente al cambio zona o alla chiusura del motore.
4. **Zero Segreti e Privacy-First**: Non inserire mai chiavi API, token o tracker. Tutti i dati salvati in `localStorage` devono passare attraverso `sanitizeSaveProgress`.
5. **UX Responsiva Desktop e Mobile**: Verifica sempre le modifiche sia su Desktop (`1440×900`) che su Mobile (`390×844`) senza overflow orizzontale.

---

## Verifiche Obbligatorie Prima di una Pull Request

Esegui tutti i controlli di qualità in locale e assicurati che siano completamente verdi:

```bash
# 1. Controllo statico rigoroso dei tipi TypeScript
npm run lint

# 2. Suite completa di test unitari e di integrazione (56+ test)
npm test

# 3. Build del bundle di produzione
npm run build

# 4. Suite browser E2E (con dev server attivo sulla porta 3000)
npm run test:e2e
```

---

## Flusso per una Pull Request

1. Esegui il fork del repository e crea un branch dedicato (`git checkout -b feat/nuovo-effetto-meteo` oppure `fix/collisione-boss`).
2. Aggiungi o aggiorna i test unitari in `src/game/*.test.ts` a copertura delle tue modifiche.
3. Usa messaggi di commit chiari in stile Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`).
4. Apri una Pull Request compilando il template previsto e descrivendo i test eseguiti.

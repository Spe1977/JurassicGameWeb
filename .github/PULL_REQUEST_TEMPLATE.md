## Summary / Riepilogo
Briefly describe the changes introduced by this Pull Request.
*(Descrivi brevemente le modifiche introdotte da questa Pull Request.)*

## Related Issue / Issue Collegata
Closes #(issue)

## Type of Change / Tipo di Modifica
- [ ] Bug fix / Correzione bug (`fix`)
- [ ] New feature / Nuova funzionalità (`feat`)
- [ ] Performance or 3D visual polish / Ottimizzazione o grafica 3D (`perf` / `refactor`)
- [ ] Tests or QA / Test o QA (`test`)
- [ ] Documentation / Documentazione (`docs`)

## Verification Checklist / Checklist di Verifica
- [ ] `npm run lint` passes with zero TypeScript errors
- [ ] `npm test` passes (all unit & integration suites green)
- [ ] `npm run build` succeeds cleanly
- [ ] `npm run test:e2e` verified on Desktop (`1440×900`) & Mobile (`390×844`) (if UI/gameplay changed)
- [ ] Bilingual parity verified in `src/game/i18n.ts` for both **IT** and **EN** (if user-facing strings changed)
- [ ] GPU geometries/materials/textures properly disposed (if Three.js code changed)

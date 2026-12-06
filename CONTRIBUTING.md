# Contributing to Jurassic 3D: Jungle Adventure

🇬🇧 **English** · 🇮🇹 [**Italiano**](docs/CONTRIBUTING.it.md) · 🏠 [**Back to README**](README.md)

Thank you for your interest in contributing to **Jurassic 3D: Jungle Adventure**! Whether you are fixing a bug, tuning biome visuals, adding a new gameplay mechanic, or improving documentation, your contributions are welcome.

---

## Development Setup

```bash
git clone https://github.com/<your-username>/jurassic-3d-jungle-adventure.git
cd jurassic-3d-jungle-adventure
npm install
npm run dev
```

The app runs locally at `http://localhost:3000`.

---

## Engineering Guidelines

1. **Keep Simulation Pure**: Gameplay rules, physics, boss state machines, and save validators belong in `src/game/rules.ts` or `src/game/levels.ts` without DOM or Three.js dependencies so they remain fast and deterministic to test.
2. **Maintain Bilingual Parity (IT & EN)**: Every new UI label, aria-label, modal heading, or engine banner MUST be added to both `it` and `en` dictionaries in `src/game/i18n.ts`. Never hardcode user-facing copy inside JSX or `engine.ts`.
3. **Dispose GPU Resources**: Any new Three.js geometries, materials, or procedural `CanvasTexture` instances must be properly cleaned up when switching zones or unmounting the engine.
4. **Zero Secrets & Privacy-First**: Never commit API keys, secrets, or tracking snippets. Keep local persistence strictly sanitized via `sanitizeSaveProgress`.
5. **Responsive Desktop & Mobile UX**: Verify changes at both desktop (`1440×900`) and mobile (`390×844`) viewports with zero horizontal overflow.

---

## Mandatory Checks Before Opening a Pull Request

Run all quality gates locally and confirm they pass with zero errors:

```bash
# 1. Strict TypeScript check
npm run lint

# 2. Full unit & integration test suite (56+ tests)
npm test

# 3. Production bundle build
npm run build

# 4. Browser E2E checks (requires dev server running on port 3000)
npm run test:e2e
```

---

## Pull Request Workflow

1. Fork the repository and create a descriptive feature branch (`git checkout -b feat/new-biome-weather` or `fix/boss-collision-edge`).
2. Add or update unit tests in `src/game/*.test.ts` covering your changes.
3. Follow clear, conventional commit messages (e.g., `feat:`, `fix:`, `test:`, `docs:`, `refactor:`).
4. Open a Pull Request using the repository PR template and describe how you verified your changes.

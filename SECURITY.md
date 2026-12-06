# Security Policy / Politica di Sicurezza

🏠 [**README (EN)**](README.md) · [**README (IT)**](README.it.md)

---

## 🇬🇧 English

### Supported Versions

| Version | Supported |
| :--- | :---: |
| `1.x` | ✅ Yes |

### Security Model

**Jurassic 3D: Jungle Adventure** is a **100% client-side static web application**:
- No backend server, user database, or remote telemetry is required or embedded.
- No API keys or credentials are stored in client bundles.
- All local save data (`localStorage`) is strictly sanitized against malformed structures, `NaN`/negative numbers, and unsafe keys before use.

### Reporting a Vulnerability

If you discover a security vulnerability (for example, in dependencies, build scripts, or client-side input/storage handling):
1. **Do not** open a public GitHub Issue for sensitive security flaws.
2. Use **GitHub Private Vulnerability Reporting** (*Security → Advisories → Report a vulnerability*) on this repository, or contact the repository maintainer directly.
3. Include clear reproduction steps, affected version/browser, and potential impact. We aim to acknowledge reports within **72 hours**.

---

## 🇮🇹 Italiano

### Versioni Supportate

| Versione | Supportata |
| :--- | :---: |
| `1.x` | ✅ Sì |

### Modello di Sicurezza

**Giurassico 3D: Avventura nella Giungla** è una **web app statica al 100% client-side**:
- Non utilizza server backend, database remoti o sistemi di tracciamento/telemetria.
- Nessuna chiave API o credenziale è presente nel bundle client.
- Tutti i salvataggi locali (`localStorage`) vengono sanitizzati rigorosamente contro strutture corrotte, valori `NaN`/negativi e chiavi non sicure prima dell'uso.

### Segnalare una Vulnerabilità

Se individui una vulnerabilità di sicurezza (ad esempio in una dipendenza, negli script di build o nella gestione degli input):
1. **Non** aprire una Issue pubblica su GitHub per vulnerabilità sensibili.
2. Utilizza **GitHub Private Vulnerability Reporting** (*Security → Advisories → Report a vulnerability*) sul repository oppure contatta direttamente il maintainer.
3. Allega i passaggi per riprodurre il problema, browser/versione coinvolti e l'impatto stimato. L'obiettivo è confermare la presa in carico entro **72 ore**.

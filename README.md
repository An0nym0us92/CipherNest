<div align="center">

<img src="frontend/public/logo.png" width="110" alt="CipherNest logo" />

# CipherNest

### A private vault for passwords, keys and secrets. Everything is encrypted in your browser first.

CipherNest keeps logins, API keys, database URLs, notes and files behind AES-256-GCM
encryption with Argon2id key derivation. The server stores ciphertext and nothing else.

[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React%2019-Vite-61DAFB?logo=react&logoColor=white)](frontend)
[![Prisma](https://img.shields.io/badge/Prisma%207-PostgreSQL-2D3748?logo=prisma&logoColor=white)](backend)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](backend/tsconfig.json)
[![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white)](docker-compose.yml)
[![Live app](https://img.shields.io/badge/Live%20app-ciphernest--vault.vercel.app-6d7cff?logo=vercel&logoColor=white)](https://ciphernest-vault.vercel.app)
[![Latest release](https://img.shields.io/github/v/release/An0nym0us92/CipherNest)](https://github.com/An0nym0us92/CipherNest/releases/latest)

**[Live app](https://ciphernest-vault.vercel.app) · [Screenshots](#screenshots) · [What it does](#what-it-does) · [Browser extension](#browser-extension) · [Encryption model](#encryption-model) · [Run locally](#run-locally) · [Docker](#docker-self-hosted) · [Vercel + Neon](#vercel--neon) · [Testing](#testing-and-walkthrough) · [Docs](#documentation)**

</div>

---

**Try it now:** <https://ciphernest-vault.vercel.app> — create a free account and open your vault.
API health: <https://ciphernest-vault-api.vercel.app/api/health> ·
Releases: [An0nym0us92/CipherNest/releases](https://github.com/An0nym0us92/CipherNest/releases)

---

## Screenshots

|                           Landing page                           |                         Create your vault                          |
| :--------------------------------------------------------------: | :----------------------------------------------------------------: |
|         ![Landing page](docs/screenshots/01-landing.png)         |          ![Sign up page](docs/screenshots/02-signup.png)           |
|                      **Email verification**                      |                      **6-digit code dialog**                       |
| ![Email verification wall](docs/screenshots/03-verify-email.png) |         ![OTP dialog](docs/screenshots/04-otp-dialog.png)          |
|                          **Dashboard**                           |                             **Vault**                              |
|         ![Dashboard](docs/screenshots/05-dashboard.png)          |              ![Vault](docs/screenshots/06-vault.png)               |
|                        **Secret detail**                         |                       **Security dashboard**                       |
|     ![Secret detail](docs/screenshots/07-secret-detail.png)      |      ![Security dashboard](docs/screenshots/08-security.png)       |
|                       **Command palette**                        |             **Browser extension: popup and autofill**              |
|   ![Command palette](docs/screenshots/09-command-palette.png)    | ![Extension popup and autofill](docs/screenshots/10-extension.png) |

All screenshots were taken on the live deployment.

Walkthrough videos play directly in [Testing and walkthrough](#testing-and-walkthrough).

---

## Encryption model

```mermaid
flowchart LR
    PW["Password"] --> KDF["Argon2id"]
    KDF --> AV["authVerifier → server"]
    KDF --> WK["wrappingKey (stays on device)"]
    WK --> VK["vaultKey (random 256-bit)"]
    VK --> SEC["AES-256-GCM secret payloads"]
    VK --> ATT["AES-256-GCM attachments"]
    SEC --> DB[("PostgreSQL: ciphertext")]
    ATT --> DB
```

- One password derivation produces two separate values: a verifier sent to the API
  (stored there as a scrypt hash) and a wrapping key that never leaves the browser.
- The wrapping key unlocks a random vault key. That vault key encrypts each secret payload
  and each attached file with AES-256-GCM before anything is uploaded.
- A reset-recovery escrow exists on the server, protected by `VAULT_WRAP_SECRET`, so a
  forgotten password can restore the vault instead of losing it. This trade-off is
  explained in [docs/security.md](docs/security.md).

---

## What it does

| Area        | Highlights                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Vault**   | 18 item categories, nested folders, tags, favourites, list and grid views, 30-day trash with restore, version history, encrypted file attachments                  |
| **Access**  | Email verification with link or code, account TOTP two-factor, passkey unlock (WebAuthn PRF), session list with revoke, auto-lock timer                            |
| **Sharing** | End-to-end encrypted sharing between accounts (ECDH P-256), one-time encrypted share links, emergency access with a wait period                                    |
| **Tools**   | Command palette (`Ctrl+K`), security dashboard, password health audit, breach check with k-anonymity, Wi-Fi QR codes, CSV and `.env` import, encrypted JSON backup |
| **Clients** | Installable PWA, Manifest V3 browser extension with autofill and password-free pairing, light and dark themes, responsive layout                                   |

---

## Browser extension

`extension/` is a Manifest V3 browser extension that unlocks your CipherNest vault from the toolbar and fills logins on the sites you visit. Secrets are fetched as ciphertext and decrypted inside the extension with the same AES-256-GCM format as the web app.

| Topic                  | Details                                                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Supported browsers** | Google Chrome, Microsoft Edge and other Chromium-based browsers with Manifest V3. Built and tested on Chrome. Firefox and Safari are not supported.                                                           |
| **Permissions**        | `storage`, `tabs`, `clipboardWrite` and host access (`<all_urls>`) so the content script can fill forms and detect submitted logins.                                                                          |
| **Sign-in**            | Email and password inside the popup, plus the 6-digit authenticator code when TOTP is enabled. Argon2id derivation runs in the popup - your password never leaves the extension.                              |
| **Unlock and lock**    | The unwrapped vault key lives only in `chrome.storage.session` (RAM, cleared on browser close). **Lock** wipes it; sign-out also revokes the server session.                                                  |
| **Autofill**           | Items whose website matches the current tab are listed first under **On this site**. **Fill** writes the username and password into the last normal tab using real input events (works with React/Vue forms). |
| **Auto-save**          | On by default: a submitted login form is encrypted and saved directly while you are signed in and unlocked. Off: the popup shows **Save this login?** instead. The checkbox is in the vault footer.           |
| **Search and refresh** | Search filters the loaded items; the popup re-fetches on open, every minute while open, and on refocus. The header button toggles light and dark themes.                                                      |

### Install the extension (unpacked)

1. Download or clone this repository.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) and turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder. Pin CipherNest to the toolbar.
4. Click the CipherNest icon, then **Get started**.
5. Open **Server settings** and point the extension at your instance:
   - **API server**: `https://ciphernest-vault-api.vercel.app` for the hosted app, or `http://localhost:4000` for local dev.
   - **Web app**: `https://ciphernest-vault.vercel.app` for the hosted app, or `http://localhost:5173` for local dev.
6. Sign in with your CipherNest email and password (and TOTP code if enabled). Open a login page, pick an item under **On this site** and press **Fill**.

Notes:

- Changing your password, resetting it or rotating the vault key requires signing in again.
- Every paired or signed-in extension appears in **Security -> Sessions** and can be revoked there.
- The web app also ships `/link-extension` and the API has `/auth/extension-link` and `/auth/extension-session` for a password-free pairing build (`chrome.identity.launchWebAuthFlow`). This unpacked extension build does not request the `identity` permission and uses password sign-in only.
- Full details, architecture and limitations: [extension/README.md](extension/README.md).

---

## One-time share links

Any item can become a link that opens exactly once. CipherNest encrypts the item in the
browser with a random 256-bit key and puts that key in the URL fragment (`#k=…`). Browsers
never send fragments to a server, so the API stores ciphertext only. On the first open, the
API returns the ciphertext once and deletes the row; the recipient's browser decrypts it
locally. Links expire after 1 hour, 24 hours or 7 days, and the owner can revoke them from
the Sharing page.

---

## Tech stack

| Layer        | Tools                                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Frontend** | React 19, Vite, Material Design 3 token theme (cyberpunk light/dark) on Tailwind CSS v4, TanStack Query, Radix UI, React Hook Form, `uqr` for QR codes |
| **Backend**  | Express 5, TypeScript (strict), Zod, Prisma 7, Pino, Helmet                                                                                            |
| **Crypto**   | Argon2id via `@noble/hashes`, Web Crypto AES-256-GCM, ECDH P-256, WebAuthn PRF                                                                         |
| **Data**     | PostgreSQL, Prisma migrations, IndexedDB key store                                                                                                     |
| **Deploy**   | Docker Compose self-host, Vercel serverless + Neon Postgres                                                                                            |

---

## Run locally

You need Node.js 20 or newer, npm, and a PostgreSQL database.

```bash
# API
cd backend
cp .env.example .env            # set DATABASE_URL, DIRECT_URL, SESSION_SECRET, VAULT_WRAP_SECRET
npm ci
npx prisma migrate deploy
npm run dev                     # http://localhost:4000

# Web app, in a second terminal
cd frontend
npm ci
npm run dev                     # http://localhost:5173, /api proxied to port 4000
```

Open `http://localhost:5173/signup` and create an account.

---

## Docker self-hosted

The compose file starts PostgreSQL 17, applies migrations, runs the API and serves the SPA
through nginx with `/api` proxied on the same origin.

```bash
docker compose build            # builds ciphernest-backend and ciphernest-frontend
docker compose up -d            # open http://localhost:5173
```

- Every value in `docker-compose.yml` has a default for private installs. Before a public
  deployment, replace `SESSION_SECRET`, `VAULT_WRAP_SECRET` and `POSTGRES_PASSWORD`
  (for example with `openssl rand -base64 48`).
- Data stays in the `pgdata` volume. `docker compose down` keeps it; `down -v` removes it.
- To send real mail, set `EMAIL_TRANSPORT=smtp` with the `SMTP_*` variables and keep
  `REQUIRE_EMAIL_VERIFICATION=true`. The console transport prints links to the API log only.

---

## Vercel + Neon

Deploy the backend and frontend as two Vercel projects, with Neon as the database.
The full walkthrough is in [docs/deployment.md](docs/deployment.md).

1. **API project**: root directory `backend/`. `api/index.ts` handles serverless requests and
   `vercel.json` routes traffic to it. Set the environment variables from the deployment doc.
2. **Web project**: root directory `frontend/`. Set `VITE_API_BASE_URL` to the API project URL
   plus `/api`. `vercel.json` rewrites app routes to `index.html`.
3. Set `CROSS_SITE_COOKIES=true` and `CORS_ORIGINS` on the API so session cookies work across
   the two Vercel domains.

The deployed web app URL used in the metadata files is `https://ciphernest-vault.vercel.app`.

---

## Repository layout

```
backend/            Express 5 + Prisma 7 API, migrations, tests, Vercel entrypoint
backend/api/        serverless handler for Vercel
frontend/           React 19 + Vite + Tailwind v4 app, PWA config, e2e tests
extension/          Manifest V3 browser extension
docs/               security.md, deployment.md
docker-compose.yml  self-hosted stack: db, api, web (nginx)
```

---

## Environment variables

<details>
<summary><strong>backend/.env</strong></summary>

| Variable                                                          | Required       | Purpose                                                     |
| ----------------------------------------------------------------- | -------------- | ----------------------------------------------------------- |
| `DATABASE_URL`                                                    | yes            | Pooled Postgres connection string (Neon pooler host)        |
| `DIRECT_URL`                                                      | for migrations | Direct, non-pooled connection for `prisma migrate`          |
| `SESSION_SECRET`                                                  | yes            | 32+ characters; HMAC key for session and reset tokens       |
| `VAULT_WRAP_SECRET`                                               | yes            | 32+ characters; escrow key pair for password-reset recovery |
| `SESSION_TTL_DAYS`                                                | no             | Session lifetime in days (default 7)                        |
| `AUTO_LOCK_MINUTES`                                               | no             | Inactivity auto-lock default for new accounts (0-480)       |
| `APP_URL`                                                         | no             | Public frontend URL used in email links                     |
| `CORS_ORIGINS`                                                    | no             | Comma-separated list of allowed browser origins             |
| `CROSS_SITE_COOKIES`                                              | no             | `true` when web and API live on different sites             |
| `TRUST_PROXY`                                                     | no             | Set `true` behind a reverse proxy                           |
| `REQUIRE_EMAIL_VERIFICATION`                                      | no             | Block vault routes until email is verified                  |
| `EMAIL_TRANSPORT`                                                 | no             | `console`, `resend` or `smtp`                               |
| `EMAIL_FROM`                                                      | no             | Sender address, e.g. `CipherNest <no-reply@your-domain>`    |
| `RESEND_API_KEY`                                                  | with resend    | Resend delivery                                             |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | with smtp      | Relay settings                                              |

</details>

<details>
<summary><strong>frontend/.env</strong></summary>

| Variable            | Required | Purpose                                                         |
| ------------------- | -------- | --------------------------------------------------------------- |
| `VITE_API_BASE_URL` | no       | Defaults to `/api`. Set only when the API is on another origin. |

</details>

---

## Testing and walkthrough

### Web app walkthrough (56 s)

[![Web app walkthrough](docs/walkthrough.gif)](docs/walkthrough.webm)

Sign in, browse the vault, reveal and copy a password, create a new encrypted secret, search, create and open a one-time share link (then show it is consumed), lock the vault and unlock it again.

Full-quality video: [docs/walkthrough.webm](docs/walkthrough.webm)

### Browser extension walkthrough (9 s)

[![Browser extension walkthrough](docs/walkthrough-extension.gif)](docs/walkthrough-extension.webm)

Load the unpacked extension, point it at the live API and web app, sign in inside the popup and search the vault.

Full-quality video: [docs/walkthrough-extension.webm](docs/walkthrough-extension.webm)

### Extension autofill (14 s)

[![Extension autofill](docs/walkthrough-autofill.gif)](docs/walkthrough-autofill.webm)

Click **Fill** in the popup and watch the username and password land in a demo login form.

Full-quality video: [docs/walkthrough-autofill.webm](docs/walkthrough-autofill.webm)

The GIF previews play directly in this README. The full-quality WebM videos are linked above and attached to the [latest release](https://github.com/An0nym0us92/CipherNest/releases/latest). Sign up and email verification with the 6-digit code were done on the live site; the screenshots above show each step.

- **Manual checklist:** sign up at `/signup` -> verify with the emailed code -> create a secret -> reload (vault stays unlocked) -> **Lock vault** -> unlock with the password -> share a one-time link -> open it once -> sign in on the extension -> autofill a login form.
- **Automated:** backend and frontend unit suites, Playwright end-to-end journeys (`frontend/e2e/vault.spec.ts`), and the GitHub Actions CI workflow (`.github/workflows/ci.yml`) running lint, backend and frontend checks on every push.

---

## Scripts and checks

| Location  | Command                                | Effect                                           |
| --------- | -------------------------------------- | ------------------------------------------------ |
| repo root | `npm run lint` / `npm run format`      | Biome check / format for the whole repo          |
| backend   | `npm run dev` / `npm start`            | development watch server / compiled server       |
| backend   | `npm test`                             | Vitest + Supertest API and crypto suites         |
| backend   | `npm run typecheck` / `lint` / `build` | TypeScript check / Biome lint / tsc build        |
| frontend  | `npm test`                             | Vitest crypto, importer and audit suites         |
| frontend  | `npm run e2e`                          | Playwright journeys                              |
| frontend  | `npm run typecheck` / `lint` / `build` | TypeScript check / Biome lint / production build |

---

## Documentation

| File                                                                                                                                                                           | Content                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| [docs/security.md](docs/security.md)                                                                                                                                           | encryption architecture, session security, abuse limits, known trade-offs |
| [docs/deployment.md](docs/deployment.md)                                                                                                                                       | Docker self-host and Vercel + Neon walkthrough                            |
| [docs/walkthrough.webm](docs/walkthrough.webm)                                                                                                                                 | screen recording of the web app walkthrough                               |
| [docs/walkthrough-extension.webm](docs/walkthrough-extension.webm)                                                                                                             | extension popup sign-in and vault recording                               |
| [docs/walkthrough-autofill.webm](docs/walkthrough-autofill.webm)                                                                                                               | extension autofill recording                                              |
| [docs/walkthrough.gif](docs/walkthrough.gif), [docs/walkthrough-extension.gif](docs/walkthrough-extension.gif), [docs/walkthrough-autofill.gif](docs/walkthrough-autofill.gif) | inline GIF previews shown in Testing and walkthrough                      |
| [docs/screenshots](docs/screenshots)                                                                                                                                           | screenshots of the live app and the extension                             |
| [extension/README.md](extension/README.md)                                                                                                                                     | extension install, browser support and usage                              |
| [CONTRIBUTING.md](CONTRIBUTING.md)                                                                                                                                             | development rules and pull-request checklist                              |

---

## License

MIT. See [LICENSE](LICENSE).

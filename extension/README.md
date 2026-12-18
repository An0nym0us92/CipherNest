# CipherNest browser extension (MV3)

A Manifest V3 extension that signs in to your CipherNest account and autofills
logins on the sites you visit. Secrets decrypt locally, inside the extension.

## Supported browsers

| Browser                                               | Status                          |
| ----------------------------------------------------- | ------------------------------- |
| Google Chrome                                         | Supported (tested)              |
| Microsoft Edge                                        | Supported (Chromium, MV3)       |
| Other Chromium-based browsers (Brave, Opera, Vivaldi) | Expected to work; not tested    |
| Firefox                                               | Not supported (MV3 differences) |
| Safari                                                | Not supported                   |

## How it works

- **Sign-in** happens inside the popup: it calls `/auth/prelogin` for the
  account's stored KDF params, derives the auth verifier with Argon2id (the
  password never leaves the extension) and exchanges it for a session token
  used as `Authorization: Bearer`. Accounts with TOTP get an inline code
  field - the same single-use `mfaToken` flow as the web app.
- **Unlock** unwraps the vault key in memory and reuses the wrapping key it
  already derived at sign-in, so Argon2id runs once per password entry. The
  raw key is held only in `chrome.storage.session` (RAM-backed, wiped when
  the browser closes); Lock wipes it and sign-out also revokes the server
  session.
- **Screens**: a landing screen leads to sign-in, then the vault. Light
  theme is the default; the header sun/moon button toggles dark mode and
  the choice is remembered.
- **Secrets** are fetched as ciphertext (following `nextCursor` past the
  API's 50-row pages) and decrypted locally with the same AES-256-GCM/AAD
  format as the app. Undecryptable rows are skipped.
- **On this site** ranks items whose `url`/`website` field matches the
  current tab's domain first. **Fill** targets the last normal tab via the
  service worker and fills with real input events (React/Vue friendly).
- **Auto-save**: when you log into a site, the content script hands the
  credentials to the service worker (only while signed in). With **Auto-save**
  ON (the default), the login is encrypted and saved straight to the vault;
  with it OFF, the capture waits in session storage and the popup shows
  **Save this login?**. The toggle is in the vault footer.
- **Live data**: the popup fetches fresh on open, every minute while open,
  and whenever you refocus it.

## Install (unpacked)

1. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge), enable
   **Developer mode**, click **Load unpacked**, and pick this `extension/` folder.
   Pin CipherNest to the toolbar.
2. Click the toolbar icon - the popup opens on the landing screen ->
   **Get started**.
3. Open **Server settings** and point the extension at your instance:
   - API server: `https://ciphernest-vault-api.vercel.app` for the hosted app,
     or `http://localhost:4000` for local dev.
   - Web app: `https://ciphernest-vault.vercel.app` for the hosted app,
     or `http://localhost:5173` for local dev.
     The values are saved and remembered. For local dev they are prefilled.
4. Sign in with your CipherNest email and password (plus the TOTP code if
   2FA is on). On a fresh account, verify your email in the web app first.
5. Visit any login page -> click the icon -> pick an item under **On this
   site** -> **Fill**.

## Permissions

| Permission                                | Why it is needed                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------------------- |
| `storage`                                 | Save server URLs, session token, theme and the in-memory vault key (`storage.session`) |
| `tabs`                                    | Find the last normal tab to fill, and read its domain for **On this site**             |
| `clipboardWrite`                          | Copy a password from the vault popup                                                   |
| `<all_urls>` host access + content script | Fill username/password fields and detect submitted login forms on any site             |

## Notes & limitations

- Works with TOTP accounts (inline 2FA at sign-in).
- Vault key rotation, a password reset or a password change requires signing
  in again.
- The extension can only fill forms that use standard visible username and
  password inputs; cross-origin iframes and shadow-DOM forms may not fill.
- Auto-save only runs while you are signed in and unlocked in the extension.
- `vendor/noble/` is `@noble/hashes` vendored for the Argon2id KDF - keep it
  in sync with the frontend version.
- Every signed-in extension shows up in the web app under
  **Security -> Sessions** and can be revoked there.
- An optional password-free pairing flow exists on the server and web app: the
  web app's `/link-extension` page can hand a session + ECDH-wrapped vault key
  to a companion extension build (`/auth/extension-link` +
  `/auth/extension-session`, using `chrome.identity.launchWebAuthFlow`). This
  unpacked build does not request the `identity` permission and uses password
  sign-in only.

import { base64ToBytes, bytesToBase64, bytesToBase64Url, randomBytes, wipe } from "./encoding";
import { DecryptionError, type EncryptedPayload } from "./vault";

/**
 * One-time encrypted share links.
 *
 * The payload is encrypted with a fresh random 256-bit key. That key travels
 * only in the URL fragment (`#k=...`), which browsers never send to the
 * server, so the API sees ciphertext and the recipient's browser unwraps it.
 */

const AAD_SHARE_LINK = new TextEncoder().encode(
  "ciphernest|share-link|v1",
) as Uint8Array<ArrayBuffer>;
const NONCE_BYTES = 12;
const KEY_BYTES = 32;

export interface ShareLinkEnvelope extends EncryptedPayload {
  /** base64url random key - goes into the URL fragment, never to the API. */
  key: string;
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return base64ToBytes(padded) as Uint8Array<ArrayBuffer>;
}

/** Fresh 256-bit key, base64url encoded (43 characters). */
export function createShareLinkKey(): string {
  return bytesToBase64Url(randomBytes(KEY_BYTES));
}

/** Encrypts a secret payload for a single-use link. */
export async function encryptForShareLink(
  payload: unknown,
  key = createShareLinkKey(),
): Promise<ShareLinkEnvelope> {
  const keyBytes = base64UrlToBytes(key);
  let nonce: Uint8Array | null = null;
  let plaintext: Uint8Array | null = null;
  try {
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes as BufferSource,
      { name: "AES-GCM" },
      false,
      ["encrypt"],
    );
    nonce = randomBytes(NONCE_BYTES);
    plaintext = new TextEncoder().encode(JSON.stringify(payload)) as Uint8Array<ArrayBuffer>;
    const ciphertext = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: nonce as BufferSource,
        additionalData: AAD_SHARE_LINK as BufferSource,
      },
      cryptoKey,
      plaintext as BufferSource,
    );
    return {
      encVersion: 1,
      nonce: bytesToBase64(nonce),
      ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
      key,
    };
  } finally {
    wipe(keyBytes);
    if (nonce) wipe(nonce);
    if (plaintext) wipe(plaintext);
  }
}

/** Decrypts a claimed link in the recipient's browser. */
export async function decryptShareLink<T>(
  link: Pick<EncryptedPayload, "encVersion" | "nonce" | "ciphertext">,
  key: string,
): Promise<T> {
  if (link.encVersion !== 1) {
    throw new DecryptionError("Unsupported share link version.");
  }

  let keyBytes: Uint8Array<ArrayBuffer>;
  try {
    keyBytes = base64UrlToBytes(key);
  } catch {
    throw new DecryptionError("This link is missing a valid decryption key.");
  }

  let plaintext: Uint8Array | null = null;
  try {
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes as BufferSource,
      "AES-GCM",
      false,
      ["decrypt"],
    );
    const decrypted = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: base64ToBytes(link.nonce) as BufferSource,
        additionalData: AAD_SHARE_LINK as BufferSource,
      },
      cryptoKey,
      base64ToBytes(link.ciphertext) as BufferSource,
    );
    plaintext = new Uint8Array(decrypted);
    return JSON.parse(new TextDecoder().decode(plaintext)) as T;
  } catch (error) {
    if (error instanceof DecryptionError) throw error;
    throw new DecryptionError("This link could not be decrypted. It may be damaged or incomplete.");
  } finally {
    wipe(keyBytes);
    if (plaintext) wipe(plaintext);
  }
}

/** Builds the full share URL. The key stays in the fragment. */
export function buildShareLinkUrl(
  linkId: string,
  key: string,
  origin = window.location.origin,
): string {
  return `${origin}/share/${linkId}#${new URLSearchParams({ k: key }).toString()}`;
}

/** Reads the decryption key from a URL fragment, or null when absent/invalid. */
export function readShareLinkKey(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  const key = new URLSearchParams(raw).get("k");
  return key && /^[A-Za-z0-9_-]{43}$/.test(key) ? key : null;
}

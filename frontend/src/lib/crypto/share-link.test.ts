import { describe, expect, it } from "vitest";
import {
  buildShareLinkUrl,
  createShareLinkKey,
  decryptShareLink,
  encryptForShareLink,
  readShareLinkKey,
} from "./share-link";
import { DecryptionError } from "./vault";

const PAYLOAD = {
  v: 1 as const,
  fields: { username: "dana", password: "p@ssw0rd", url: "https://example.com" },
  notes: "one-time note",
};

describe("one-time share link crypto", () => {
  it("creates a 43-character base64url key", () => {
    const key = createShareLinkKey();
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(createShareLinkKey()).not.toBe(key);
  });

  it("round-trips a secret payload", async () => {
    const envelope = await encryptForShareLink(PAYLOAD);
    const { key, ...encrypted } = envelope;
    await expect(decryptShareLink(PAYLOAD && encrypted, key)).resolves.toEqual(PAYLOAD);
  });

  it("keeps plaintext and the key out of the ciphertext", async () => {
    const envelope = await encryptForShareLink(PAYLOAD);
    expect(envelope.ciphertext).not.toContain("p@ssw0rd");
    expect(envelope.ciphertext).not.toContain(envelope.key);
  });

  it("fails with the wrong key", async () => {
    const { key: _key, ...encrypted } = await encryptForShareLink(PAYLOAD);
    await expect(decryptShareLink(encrypted, createShareLinkKey())).rejects.toThrow(
      DecryptionError,
    );
  });

  it("rejects tampered ciphertext", async () => {
    const { key, ...encrypted } = await encryptForShareLink(PAYLOAD);
    const bytes = Uint8Array.from(atob(encrypted.ciphertext), (c) => c.charCodeAt(0));
    bytes[0] = (bytes[0] ?? 0) ^ 0xff;
    const tampered = { ...encrypted, ciphertext: btoa(String.fromCharCode(...bytes)) };
    await expect(decryptShareLink(tampered, key)).rejects.toThrow(DecryptionError);
  });

  it("refuses unsupported envelope versions", async () => {
    const { key, ...encrypted } = await encryptForShareLink(PAYLOAD);
    await expect(
      decryptShareLink({ ...encrypted, encVersion: 2 as unknown as 1 }, key),
    ).rejects.toThrow(/Unsupported share link version/);
  });
});

describe("share link URLs", () => {
  it("puts the key in the fragment and reads it back", () => {
    const key = createShareLinkKey();
    const url = buildShareLinkUrl("link-id", key, "https://ciphernest-vault.vercel.app");
    expect(url).toBe(`https://ciphernest-vault.vercel.app/share/link-id#k=${key}`);
    expect(readShareLinkKey(new URL(url).hash)).toBe(key);
    expect(readShareLinkKey("")).toBeNull();
    expect(readShareLinkKey("#k=short")).toBeNull();
  });
});

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/prisma.js";
import {
  app,
  cleanupUsers,
  fakeCiphertextPayload,
  type SeededUser,
  seedUser,
  uniqueEmail,
} from "./helpers.js";

const createdEmails: string[] = [];

beforeAll(async () => {
  // The claim endpoint is rate-limited per client IP; start each run clean.
  await prisma.rateLimitCounter.deleteMany({ where: { key: { startsWith: "share-link-claim:" } } });
});

afterAll(async () => {
  await cleanupUsers(createdEmails);
  await prisma.$disconnect();
});

function authed(user: SeededUser) {
  const agent = request.agent(app);
  agent.set("Cookie", user.cookie).set("X-CSRF-Token", user.csrfToken);
  return agent;
}

async function makeUser(tag: string): Promise<SeededUser> {
  const user = await seedUser(uniqueEmail(tag));
  createdEmails.push(user.email);
  return user;
}

function linkBody(overrides: Record<string, unknown> = {}) {
  return {
    title: "Production database",
    category: "DATABASE",
    expiresInHours: 2,
    ...fakeCiphertextPayload(1),
    ...overrides,
  };
}

describe("one-time share links", () => {
  it("requires authentication to create or list links", async () => {
    const create = await request(app).post("/api/share-links").send(linkBody());
    expect(create.status).toBe(401);
    const list = await request(app).get("/api/share-links");
    expect(list.status).toBe(401);
  });

  it("creates a link, lists it without ciphertext, and claims it exactly once", async () => {
    const user = await makeUser("sharelink");
    const payload = fakeCiphertextPayload(1);

    const created = await authed(user)
      .post("/api/share-links")
      .send(linkBody({ ...payload }));
    expect(created.status).toBe(201);
    expect(created.body.shareLink.title).toBe("Production database");
    expect(created.body.shareLink.ciphertext).toBeUndefined();

    const list = await authed(user).get("/api/share-links");
    expect(list.status).toBe(200);
    expect(list.body.items.map((item: { id: string }) => item.id)).toContain(
      created.body.shareLink.id,
    );
    expect(list.body.items[0].ciphertext).toBeUndefined();

    const id = created.body.shareLink.id as string;
    const claimed = await request(app).get(`/api/share-links/${id}`);
    expect(claimed.status).toBe(200);
    expect(claimed.body.link.title).toBe("Production database");
    expect(claimed.body.link.category).toBe("DATABASE");
    expect(claimed.body.link.ciphertext).toBe(payload.ciphertext);
    expect(claimed.body.link.nonce).toBe(payload.nonce);
    expect(claimed.body.link.encVersion).toBe(1);

    const replay = await request(app).get(`/api/share-links/${id}`);
    expect(replay.status).toBe(404);

    const row = await prisma.shareLink.findUnique({ where: { id } });
    expect(row).toBeNull();
  });

  it("rejects expired links and removes the row", async () => {
    const user = await makeUser("sharelink-expired");
    const created = await authed(user).post("/api/share-links").send(linkBody());
    expect(created.status).toBe(201);
    const id = created.body.shareLink.id as string;

    await prisma.shareLink.update({
      where: { id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const claim = await request(app).get(`/api/share-links/${id}`);
    expect(claim.status).toBe(404);

    const row = await prisma.shareLink.findUnique({ where: { id } });
    expect(row).toBeNull();
  });

  it("lets only the owner revoke a link", async () => {
    const owner = await makeUser("sharelink-owner");
    const other = await makeUser("sharelink-other");
    const created = await authed(owner).post("/api/share-links").send(linkBody());
    const id = created.body.shareLink.id as string;

    const foreign = await authed(other).delete(`/api/share-links/${id}`);
    expect(foreign.status).toBe(404);

    const revoke = await authed(owner).delete(`/api/share-links/${id}`);
    expect(revoke.status).toBe(200);
    expect(revoke.body.deleted).toBe(true);

    const claim = await request(app).get(`/api/share-links/${id}`);
    expect(claim.status).toBe(404);
  });

  it("validates the encrypted payload fields", async () => {
    const user = await makeUser("sharelink-validation");

    const badNonce = await authed(user)
      .post("/api/share-links")
      .send(linkBody({ nonce: "short" }));
    expect(badNonce.status).toBe(400);

    const badCiphertext = await authed(user)
      .post("/api/share-links")
      .send(linkBody({ ciphertext: "not base64!" }));
    expect(badCiphertext.status).toBe(400);

    const badTitle = await authed(user)
      .post("/api/share-links")
      .send(linkBody({ title: "   " }));
    expect(badTitle.status).toBe(400);

    const badExpiry = await authed(user)
      .post("/api/share-links")
      .send(linkBody({ expiresInHours: 999 }));
    expect(badExpiry.status).toBe(400);
  });

  it("rejects unknown and already-consumed links with 404", async () => {
    const unknown = await request(app).get("/api/share-links/00000000-0000-4000-8000-000000000000");
    expect(unknown.status).toBe(404);
    const malformed = await request(app).get("/api/share-links/not-a-uuid");
    expect(malformed.status).toBe(404);
  });
});

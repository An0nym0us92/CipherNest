import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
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

afterAll(async () => {
  await cleanupUsers(createdEmails);
  await prisma.$disconnect();
});

function authed(user: SeededUser) {
  const agent = request.agent(app);
  agent.set("Cookie", user.cookie).set("X-CSRF-Token", user.csrfToken);
  return agent;
}

describe("favorites listing", () => {
  it("pages through every favorite with the cursor and excludes non-favorites", async () => {
    const user = await seedUser(uniqueEmail("favorites"));
    createdEmails.push(user.email);

    const total = 7;
    for (let i = 0; i < total; i += 1) {
      await prisma.secret.create({
        data: {
          userId: user.id,
          workspaceId: user.workspaceId,
          title: `Favorite ${i}`,
          category: "LOGIN",
          tags: [],
          isFavorite: true,
          ...fakeCiphertextPayload(1),
        },
      });
    }
    await prisma.secret.create({
      data: {
        userId: user.id,
        workspaceId: user.workspaceId,
        title: "Not a favorite",
        category: "LOGIN",
        tags: [],
        isFavorite: false,
        ...fakeCiphertextPayload(1),
      },
    });

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;

    do {
      const query = new URLSearchParams({ limit: "3" });
      if (cursor) query.set("cursor", cursor);
      const response = await authed(user).get(`/api/favorites?${query.toString()}`);

      expect(response.status).toBe(200);
      expect(response.body.items.length).toBeLessThanOrEqual(3);
      expect(response.body.items.every((item: { isFavorite: boolean }) => item.isFavorite)).toBe(
        true,
      );
      seen.push(...response.body.items.map((item: { id: string }) => item.id));
      cursor = response.body.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);

    // 7 favorites at 3 per page = 3 + 3 + 1.
    expect(pages).toBe(3);
    expect(seen).toHaveLength(total);
    expect(new Set(seen).size).toBe(total);
  });

  it("returns nextCursor null on a single page of favorites", async () => {
    const user = await seedUser(uniqueEmail("favorites-single"));
    createdEmails.push(user.email);

    await prisma.secret.create({
      data: {
        userId: user.id,
        workspaceId: user.workspaceId,
        title: "Only favorite",
        category: "LOGIN",
        tags: [],
        isFavorite: true,
        ...fakeCiphertextPayload(1),
      },
    });

    const response = await authed(user).get("/api/favorites?limit=50");
    expect(response.status).toBe(200);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.nextCursor).toBeNull();
  });
});

import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db/prisma.js";
import { csrfGuard, getAuth, requireAuth, requireVerifiedEmail } from "../../middleware/auth.js";
import { dbRateLimit, ipIdentifier } from "../../middleware/rateLimit.js";
import { getWorkspaceId, workspaceScope } from "../../middleware/workspace.js";
import { recordActivity } from "../../services/activity.js";
import { ApiError } from "../../utils/http.js";
import { parseBody } from "../../utils/request.js";
import { categorySchema, ciphertextSchema, idSchema, nonceSchema } from "../../utils/validation.js";

/**
 * One-time encrypted share links.
 *
 * The browser encrypts the payload with a random 256-bit key and keeps that
 * key in the URL fragment, which is never sent to the server. The server holds
 * ciphertext only and deletes the row on the first claim, so each link opens
 * exactly once and expires on a short timer.
 */

const MAX_ACTIVE_LINKS = 50;

const createShareLinkSchema = z.object({
  title: z.string().trim().min(1).max(120),
  category: categorySchema,
  encVersion: z.literal(1).default(1),
  keyVersion: z.number().int().min(1).max(1_000_000).default(1),
  nonce: nonceSchema,
  ciphertext: ciphertextSchema,
  expiresInHours: z.number().int().min(1).max(168).default(24),
});

const summarySelect = {
  id: true,
  title: true,
  category: true,
  expiresAt: true,
  consumedAt: true,
  createdAt: true,
} as const;

function toSummary(link: {
  id: string;
  title: string;
  category: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: link.id,
    title: link.title,
    category: link.category,
    expiresAt: link.expiresAt.toISOString(),
    consumedAt: link.consumedAt ? link.consumedAt.toISOString() : null,
    createdAt: link.createdAt.toISOString(),
  };
}

/** Public claim endpoint: mounted without auth, rate-limited per client IP. */
export const shareLinksPublicRouter = Router();

shareLinksPublicRouter.get(
  "/:id",
  dbRateLimit({
    scope: "share-link-claim",
    limit: 30,
    windowMs: 15 * 60 * 1000,
    identifier: ipIdentifier,
  }),
  async (req, res) => {
    const parsed = idSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new ApiError(404, "not_found", "This link is no longer available.");
    }

    const link = await prisma.shareLink.findUnique({ where: { id: parsed.data } });
    if (!link || link.consumedAt || link.expiresAt <= new Date()) {
      if (link) await prisma.shareLink.deleteMany({ where: { id: link.id } });
      throw new ApiError(404, "not_found", "This link is no longer available.");
    }

    // Conditional delete makes the claim atomic: only one request wins.
    const claimed = await prisma.shareLink.deleteMany({
      where: { id: link.id, consumedAt: null },
    });
    if (claimed.count !== 1) {
      throw new ApiError(404, "not_found", "This link is no longer available.");
    }

    res.json({
      link: {
        id: link.id,
        title: link.title,
        category: link.category,
        encVersion: link.encVersion,
        keyVersion: link.keyVersion,
        nonce: link.nonce,
        ciphertext: link.ciphertext,
        expiresAt: link.expiresAt.toISOString(),
      },
    });
  },
);

/** Authenticated management routes for the link owner. */
export const shareLinksRouter = Router();
shareLinksRouter.use(requireAuth, requireVerifiedEmail, csrfGuard, workspaceScope);

shareLinksRouter.get("/", async (req, res) => {
  const { user } = getAuth(req);
  const workspaceId = getWorkspaceId(req);

  await prisma.shareLink.deleteMany({
    where: { userId: user.id, expiresAt: { lt: new Date() } },
  });

  const items = await prisma.shareLink.findMany({
    where: { userId: user.id, workspaceId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: summarySelect,
  });

  res.json({ items: items.map(toSummary) });
});

shareLinksRouter.post("/", async (req, res) => {
  const { user } = getAuth(req);
  const workspaceId = getWorkspaceId(req);
  const body = parseBody(createShareLinkSchema, req);

  const active = await prisma.shareLink.count({
    where: { userId: user.id, consumedAt: null, expiresAt: { gt: new Date() } },
  });
  if (active >= MAX_ACTIVE_LINKS) {
    throw new ApiError(429, "too_many", "Too many active share links - revoke some first.");
  }

  const link = await prisma.shareLink.create({
    data: {
      userId: user.id,
      workspaceId,
      title: body.title,
      category: body.category,
      encVersion: body.encVersion,
      keyVersion: body.keyVersion,
      nonce: body.nonce,
      ciphertext: body.ciphertext,
      expiresAt: new Date(Date.now() + body.expiresInHours * 60 * 60 * 1000),
    },
    select: summarySelect,
  });

  await recordActivity({
    userId: user.id,
    type: "SHARE_SENT",
    targetType: "share-link",
    targetId: link.id,
    targetLabel: link.title,
    req,
  });

  res.status(201).json({ shareLink: toSummary(link) });
});

shareLinksRouter.delete("/:id", async (req, res) => {
  const { user } = getAuth(req);
  const parsed = idSchema.safeParse(req.params.id);
  if (!parsed.success) throw ApiError.notFound("That share link does not exist.");

  const link = await prisma.shareLink.findFirst({
    where: { id: parsed.data, userId: user.id },
  });
  if (!link) throw ApiError.notFound("That share link does not exist.");

  await prisma.shareLink.delete({ where: { id: link.id } });
  await recordActivity({
    userId: user.id,
    type: "SHARE_REVOKED",
    targetType: "share-link",
    targetId: link.id,
    targetLabel: link.title,
    req,
  });

  res.json({ deleted: true });
});

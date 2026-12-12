import { Router } from "express";
import { z } from "zod";
import type { AuthStore } from "./auth.ts";
import { getAuthenticatedUser, requireSameOrigin } from "./authRoutes.ts";
import type { BookStore } from "./books.ts";
import type { ReadingStatusStore } from "./readingStatuses.ts";
import { readingStatusSchema } from "./readingStatuses.ts";

const updateStatusSchema = z.object({ status: readingStatusSchema });

export function createReadingStatusRouter(
  bookStore: BookStore,
  statusStore: ReadingStatusStore,
  authStore: AuthStore,
  appOrigin: string,
): Router {
  const router = Router();
  const sameOrigin = requireSameOrigin(appOrigin);

  router.use((_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });

  router.get("/", async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      response.json(await statusStore.listForUser(user.id));
    } catch (error) {
      next(error);
    }
  });

  router.put("/:bookId", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { bookId } = request.params;
      if (typeof bookId !== "string") {
        response.status(400).json({ error: "Invalid book ID" });
        return;
      }

      const { status } = updateStatusSchema.parse(request.body);
      const book = await bookStore.get(bookId);
      if (!book) {
        response.status(404).json({ error: "Book not found" });
        return;
      }

      response.json(await statusStore.setForUser(user.id, book.id, status));
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:bookId", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { bookId } = request.params;
      if (typeof bookId !== "string") {
        response.status(400).json({ error: "Invalid book ID" });
        return;
      }

      if (!(await statusStore.removeForUser(user.id, bookId))) {
        response.status(404).json({ error: "Reading status not found" });
        return;
      }
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}

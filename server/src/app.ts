import express, { type NextFunction, type Request, type Response } from "express";
import { fileURLToPath } from "node:url";
import { ZodError } from "zod";
import type { AuthStore } from "./auth.ts";
import {
  createAuthRouter,
  getAuthenticatedUser,
  requireSameOrigin as createSameOriginGuard,
} from "./authRoutes.ts";
import { bookInputSchema, bookUpdateSchema, type BookStore } from "./books.ts";
import type { DiscussionStore } from "./discussion.ts";
import { createDiscussionRouter } from "./discussionRoutes.ts";
import type { ReadingStatusStore } from "./readingStatuses.ts";
import { createReadingStatusRouter } from "./readingStatusRoutes.ts";

export function createApp(
  store: BookStore,
  authStore: AuthStore,
  discussionStore: DiscussionStore,
  statusStore: ReadingStatusStore,
  authOptions: { appOrigin: string; secureCookies: boolean },
) {
  const app = express();
  const requireSameOrigin = createSameOriginGuard(authOptions.appOrigin);
  const requireAuthenticated = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      if (!(await getAuthenticatedUser(authStore, request))) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };

  app.use(express.json({ limit: "32kb" }));
  app.use("/api/auth", createAuthRouter(authStore, authOptions));
  app.use(
    "/api/reading-statuses",
    createReadingStatusRouter(store, statusStore, authStore, authOptions.appOrigin),
  );
  app.use(
    "/api",
    createDiscussionRouter(
      store,
      discussionStore,
      authStore,
      statusStore,
      authOptions.appOrigin,
    ),
  );

  app.get("/api/health", (_request, response) => {
    response.json({
      status: "ok",
      database: process.env.DATABASE_URL?.trim() ? "configured" : "demo-memory",
    });
  });

  app.get("/api/books", async (_request, response, next) => {
    try {
      response.json(await store.list());
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/books/:id", async (request, response, next) => {
    try {
      const book = await store.get(request.params.id);
      if (!book) {
        response.status(404).json({ error: "Book not found" });
        return;
      }
      response.json(book);
    } catch (error) {
      next(error);
    }
  });

  app.post(
    "/api/books",
    requireSameOrigin,
    requireAuthenticated,
    async (request, response, next) => {
      try {
        const input = bookInputSchema.parse(request.body);
        response.status(201).json(await store.create(input));
      } catch (error) {
        next(error);
      }
    },
  );

  app.patch<{ id: string }>(
    "/api/books/:id",
    requireSameOrigin,
    requireAuthenticated,
    async (request, response, next) => {
      try {
        const input = bookUpdateSchema.parse(request.body);
        if (Object.keys(input).length === 0) {
          response.status(400).json({ error: "At least one field must be provided" });
          return;
        }
        const book = await store.update(request.params.id, input);
        if (!book) {
          response.status(404).json({ error: "Book not found" });
          return;
        }
        response.json(book);
      } catch (error) {
        next(error);
      }
    },
  );

  app.delete<{ id: string }>(
    "/api/books/:id",
    requireSameOrigin,
    requireAuthenticated,
    async (request, response, next) => {
      try {
        if (!(await store.delete(request.params.id))) {
          response.status(404).json({ error: "Book not found" });
          return;
        }
        response.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  );

  if (process.env.NODE_ENV === "production") {
    const clientBuildPath = fileURLToPath(new URL("../../client/dist/", import.meta.url));
    app.use(express.static(clientBuildPath));
  }

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof ZodError) {
      response.status(400).json({
        error: "Validation failed",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    console.error(error);
    response.status(500).json({ error: "Internal server error" });
  });

  return app;
}

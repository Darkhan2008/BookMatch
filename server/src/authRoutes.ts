import { createHash, randomBytes } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import {
  EmailAlreadyRegisteredError,
  hashPassword,
  type AuthStore,
  type AuthUser,
  verifyPassword,
} from "./auth.ts";

const sessionCookieName = "bookmatch_session";
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;
const dummyPasswordHash = `scrypt$16384$8$1$${"0".repeat(32)}$${"0".repeat(128)}`;

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});

function publicUser(user: AuthUser) {
  return { id: user.id, name: user.name, email: user.email };
}

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readSessionToken(request: Request): string | null {
  const cookieHeader = request.get("cookie");
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const [name, ...valueParts] = part.trim().split("=");
    if (name === sessionCookieName) {
      return valueParts.join("=") || null;
    }
  }
  return null;
}

function setSessionCookie(response: Response, token: string, secure: boolean): void {
  response.cookie(sessionCookieName, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: sessionDurationMs,
  });
}

export async function getAuthenticatedUser(
  authStore: AuthStore,
  request: Request,
): Promise<ReturnType<typeof publicUser> | null> {
  const token = readSessionToken(request);
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const session = await authStore.getSession(tokenHash);
  if (!session || session.expiresAt <= new Date()) {
    await authStore.deleteSession(tokenHash);
    return null;
  }
  return publicUser(session.user);
}

export function requireSameOrigin(expectedOrigin: string) {
  return (request: Request, response: Response, next: (error?: unknown) => void) => {
    if (request.get("origin") !== expectedOrigin) {
      response.status(403).json({ error: "Request origin is not allowed" });
      return;
    }
    next();
  };
}

export function createAuthRouter(
  authStore: AuthStore,
  options: { appOrigin: string; secureCookies: boolean },
): Router {
  const router = Router();
  const sameOrigin = requireSameOrigin(options.appOrigin);

  router.use((_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });

  async function issueSession(
    user: AuthUser,
    request: Request,
    response: Response,
  ): Promise<void> {
    const previousToken = readSessionToken(request);
    if (previousToken) {
      await authStore.deleteSession(hashSessionToken(previousToken));
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + sessionDurationMs);
    await authStore.createSession(hashSessionToken(token), user.id, expiresAt);
    setSessionCookie(response, token, options.secureCookies);
  }

  router.get("/me", async (request, response, next) => {
    try {
      const token = readSessionToken(request);
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        if (token) {
          response.clearCookie(sessionCookieName, {
            httpOnly: true,
            secure: options.secureCookies,
            sameSite: "lax",
            path: "/",
          });
        }
        response.json({ user: null });
      } else {
        response.json({ user });
      }
    } catch (error) {
      next(error);
    }
  });

  router.post("/register", sameOrigin, async (request, response, next) => {
    try {
      const input = registrationSchema.parse(request.body);
      const user = await authStore.createUser({
        name: input.name,
        email: input.email,
        passwordHash: await hashPassword(input.password),
      });
      await issueSession(user, request, response);
      response.status(201).json({ user: publicUser(user) });
    } catch (error) {
      if (error instanceof EmailAlreadyRegisteredError) {
        response.status(409).json({ error: "An account with this email already exists" });
        return;
      }
      next(error);
    }
  });

  router.post("/login", sameOrigin, async (request, response, next) => {
    try {
      const input = loginSchema.parse(request.body);
      const user = await authStore.getUserByEmail(input.email);
      const validPassword = await verifyPassword(
        input.password,
        user?.passwordHash ?? dummyPasswordHash,
      );
      if (!user || !validPassword) {
        response.status(401).json({ error: "Email or password is incorrect" });
        return;
      }

      await issueSession(user, request, response);
      response.json({ user: publicUser(user) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/logout", sameOrigin, async (request, response, next) => {
    try {
      const token = readSessionToken(request);
      if (token) await authStore.deleteSession(hashSessionToken(token));
      response.clearCookie(sessionCookieName, {
        httpOnly: true,
        secure: options.secureCookies,
        sameSite: "lax",
        path: "/",
      });
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}

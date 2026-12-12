import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import os from "node:os";
import path from "node:path";
import { MemoryAuthStore } from "./memoryAuthStore.ts";
import { MemoryDiscussionStore } from "./memoryDiscussionStore.ts";
import { createApp } from "./app.ts";
import { MemoryBookStore } from "./memoryBookStore.ts";
import { PrismaAuthStore } from "./prismaAuthStore.ts";
import { PrismaDiscussionStore } from "./prismaDiscussionStore.ts";
import { PrismaBookStore } from "./prismaBookStore.ts";
import { MemoryReadingStatusStore } from "./memoryReadingStatusStore.ts";
import { PrismaReadingStatusStore } from "./prismaReadingStatusStore.ts";

const localAppData =
  process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
dotenv.config({ path: path.join(localAppData, "BookMatch", "server.env"), quiet: true });

const configuredPort = process.env.PORT;
const port = configuredPort === undefined ? 3001 : Number(configuredPort);
const host =
  process.env.HOST ??
  (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const configuredAppOrigin =
  process.env.APP_ORIGIN ??
  process.env.RENDER_EXTERNAL_URL ??
  "http://127.0.0.1:5173";
const appOriginUrl = new URL(configuredAppOrigin);
if (appOriginUrl.origin !== configuredAppOrigin) {
  throw new Error("APP_ORIGIN must be an origin without a path or trailing slash");
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl && process.env.NODE_ENV === "production") {
  throw new Error("DATABASE_URL is required in production");
}
const prisma = databaseUrl ? new PrismaClient() : null;
const store = prisma ? new PrismaBookStore(prisma) : new MemoryBookStore();
const authStore = prisma ? new PrismaAuthStore(prisma) : new MemoryAuthStore();
const discussionStore = prisma
  ? new PrismaDiscussionStore(prisma)
  : new MemoryDiscussionStore(authStore);
const statusStore = prisma
  ? new PrismaReadingStatusStore(prisma)
  : new MemoryReadingStatusStore();

const app = createApp(store, authStore, discussionStore, statusStore, {
  appOrigin: configuredAppOrigin,
  secureCookies: process.env.NODE_ENV === "production",
});

app.listen(port, host, () => {
  console.log(
    databaseUrl
      ? `BookMatch API listening on http://${host}:${port} with PostgreSQL`
      : `BookMatch API listening on http://${host}:${port} with demo memory store`,
  );
});

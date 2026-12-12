import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import os from "node:os";
import path from "node:path";
import { createApp } from "./app.ts";
import { MemoryBookStore } from "./memoryBookStore.ts";
import { PrismaBookStore } from "./prismaBookStore.ts";

const localAppData =
  process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
dotenv.config({ path: path.join(localAppData, "BookMatch", "server.env"), quiet: true });

const configuredPort = process.env.PORT;
const port = configuredPort === undefined ? 3001 : Number(configuredPort);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const databaseUrl = process.env.DATABASE_URL?.trim();
const store = databaseUrl
  ? new PrismaBookStore(new PrismaClient())
  : new MemoryBookStore();

const app = createApp(store);

app.listen(port, () => {
  console.log(
    databaseUrl
      ? `BookMatch API listening on http://localhost:${port} with PostgreSQL`
      : `BookMatch API listening on http://localhost:${port} with demo memory store`,
  );
});

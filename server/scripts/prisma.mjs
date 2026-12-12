import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import dotenv from "dotenv";

const localAppData =
  process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
const configPath = path.join(localAppData, "BookMatch", "server.env");
dotenv.config({ path: configPath, quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error(`DATABASE_URL is missing from the local BookMatch settings: ${configPath}`);
}

const prismaCli = path.resolve("node_modules", "prisma", "build", "index.js");
const result = spawnSync(process.execPath, [prismaCli, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
});

if (result.error) {
  throw result.error;
}

process.exitCode = result.status ?? 1;

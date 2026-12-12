import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const passwordKeyLength = 64;

function derivePasswordKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      passwordKeyLength,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(key);
      },
    );
  });
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
}

export interface SessionWithUser {
  tokenHash: string;
  expiresAt: Date;
  user: AuthUser;
}

export interface AuthStore {
  createUser(input: Omit<AuthUser, "id">): Promise<AuthUser>;
  getUserByEmail(email: string): Promise<AuthUser | null>;
  getUserById(id: string): Promise<AuthUser | null>;
  createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void>;
  getSession(tokenHash: string): Promise<SessionWithUser | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export class EmailAlreadyRegisteredError extends Error {
  constructor() {
    super("Email is already registered");
    this.name = "EmailAlreadyRegisteredError";
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derivePasswordKey(password, salt);

  return `scrypt$16384$8$1$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const parts = encodedHash.split("$");
  if (
    parts.length !== 6 ||
    parts[0] !== "scrypt" ||
    parts[1] !== "16384" ||
    parts[2] !== "8" ||
    parts[3] !== "1" ||
    !/^[0-9a-f]{32}$/i.test(parts[4] ?? "") ||
    !/^[0-9a-f]{128}$/i.test(parts[5] ?? "")
  ) {
    return false;
  }

  const salt = Buffer.from(parts[4]!, "hex");
  const expectedKey = Buffer.from(parts[5]!, "hex");
  const actualKey = await derivePasswordKey(password, salt);

  return timingSafeEqual(actualKey, expectedKey);
}

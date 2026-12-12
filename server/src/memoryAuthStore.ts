import { randomUUID } from "node:crypto";
import {
  EmailAlreadyRegisteredError,
  type AuthStore,
  type AuthUser,
  type SessionWithUser,
} from "./auth.ts";

export class MemoryAuthStore implements AuthStore {
  private readonly usersByEmail = new Map<string, AuthUser>();
  private readonly sessionsByHash = new Map<string, SessionWithUser>();

  async createUser(input: Omit<AuthUser, "id">): Promise<AuthUser> {
    if (this.usersByEmail.has(input.email)) {
      throw new EmailAlreadyRegisteredError();
    }

    const user = { id: randomUUID(), ...input };
    this.usersByEmail.set(user.email, user);
    return user;
  }

  async getUserByEmail(email: string): Promise<AuthUser | null> {
    return this.usersByEmail.get(email) ?? null;
  }

  async getUserById(id: string): Promise<AuthUser | null> {
    return [...this.usersByEmail.values()].find((user) => user.id === id) ?? null;
  }

  async createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
    const user = [...this.usersByEmail.values()].find((candidate) => candidate.id === userId);
    if (!user) throw new Error("Cannot create a session for an unknown user");
    this.sessionsByHash.set(tokenHash, { tokenHash, expiresAt, user });
  }

  async getSession(tokenHash: string): Promise<SessionWithUser | null> {
    return this.sessionsByHash.get(tokenHash) ?? null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessionsByHash.delete(tokenHash);
  }
}

import { PrismaClient } from "@prisma/client";
import {
  EmailAlreadyRegisteredError,
  type AuthStore,
  type AuthUser,
  type SessionWithUser,
} from "./auth.ts";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export class PrismaAuthStore implements AuthStore {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async createUser(input: Omit<AuthUser, "id">): Promise<AuthUser> {
    try {
      return await this.prisma.user.create({ data: input });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  getUserByEmail(email: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  getUserById(id: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
    await this.prisma.authSession.create({
      data: { tokenHash, userId, expiresAt },
    });
  }

  async getSession(tokenHash: string): Promise<SessionWithUser | null> {
    const session = await this.prisma.authSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!session) return null;

    return {
      tokenHash: session.tokenHash,
      expiresAt: session.expiresAt,
      user: session.user,
    };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.prisma.authSession.deleteMany({ where: { tokenHash } });
  }
}

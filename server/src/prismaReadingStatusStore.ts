import { PrismaClient } from "@prisma/client";
import type {
  ReadingStatus,
  ReadingStatusStore,
  UserReadingStatus,
} from "./readingStatuses.ts";

export class PrismaReadingStatusStore implements ReadingStatusStore {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  listForUser(userId: string): Promise<UserReadingStatus[]> {
    return this.prisma.userBookStatus.findMany({
      where: { userId },
      select: { bookId: true, status: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });
  }

  async getForUser(userId: string, bookId: string): Promise<ReadingStatus | null> {
    const record = await this.prisma.userBookStatus.findUnique({
      where: { userId_bookId: { userId, bookId } },
      select: { status: true },
    });
    return record?.status ?? null;
  }

  setForUser(
    userId: string,
    bookId: string,
    status: ReadingStatus,
  ): Promise<UserReadingStatus> {
    return this.prisma.userBookStatus.upsert({
      where: { userId_bookId: { userId, bookId } },
      create: { userId, bookId, status },
      update: { status },
      select: { bookId: true, status: true, updatedAt: true },
    });
  }

  async removeForUser(userId: string, bookId: string): Promise<boolean> {
    const result = await this.prisma.userBookStatus.deleteMany({
      where: { userId, bookId },
    });
    return result.count > 0;
  }
}

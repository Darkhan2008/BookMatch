import type {
  ReadingStatus,
  ReadingStatusStore,
  UserReadingStatus,
} from "./readingStatuses.ts";

export class MemoryReadingStatusStore implements ReadingStatusStore {
  private readonly statuses = new Map<string, UserReadingStatus>();

  async getForUser(userId: string, bookId: string): Promise<ReadingStatus | null> {
    return this.statuses.get(`${userId}:${bookId}`)?.status ?? null;
  }

  async listForUser(userId: string): Promise<UserReadingStatus[]> {
    return [...this.statuses.entries()]
      .filter(([key]) => key.startsWith(`${userId}:`))
      .map(([, status]) => status);
  }

  async setForUser(
    userId: string,
    bookId: string,
    status: ReadingStatus,
  ): Promise<UserReadingStatus> {
    const record = { bookId, status, updatedAt: new Date() };
    this.statuses.set(`${userId}:${bookId}`, record);
    return record;
  }

  async removeForUser(userId: string, bookId: string): Promise<boolean> {
    return this.statuses.delete(`${userId}:${bookId}`);
  }
}

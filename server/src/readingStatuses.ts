import { z } from "zod";

export const readingStatusSchema = z.enum([
  "WANT_TO_READ",
  "THINKING",
  "NOT_INTERESTED",
  "READ",
]);

export type ReadingStatus = z.infer<typeof readingStatusSchema>;

export interface UserReadingStatus {
  bookId: string;
  status: ReadingStatus;
  updatedAt: Date;
}

export interface ReadingStatusStore {
  listForUser(userId: string): Promise<UserReadingStatus[]>;
  getForUser(userId: string, bookId: string): Promise<ReadingStatus | null>;
  setForUser(userId: string, bookId: string, status: ReadingStatus): Promise<UserReadingStatus>;
  removeForUser(userId: string, bookId: string): Promise<boolean>;
}

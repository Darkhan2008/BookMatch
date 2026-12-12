import { PrismaClient } from "@prisma/client";
import type { BookInput, BookRecord, BookStore, BookUpdate } from "./books.ts";

export class PrismaBookStore implements BookStore {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  list(): Promise<BookRecord[]> {
    return this.prisma.book.findMany({ orderBy: { createdAt: "desc" } });
  }

  get(id: string): Promise<BookRecord | null> {
    return this.prisma.book.findUnique({ where: { id } });
  }

  create(input: BookInput): Promise<BookRecord> {
    return this.prisma.book.create({
      data: {
        title: input.title,
        author: input.author,
        isbn: input.isbn || null,
        externalUrl: input.externalUrl || null,
        genre: input.genre || null,
        ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  }

  update(id: string, input: BookUpdate): Promise<BookRecord | null> {
    return this.prisma.book.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.author !== undefined ? { author: input.author } : {}),
        ...(input.isbn !== undefined ? { isbn: input.isbn || null } : {}),
        ...(input.externalUrl !== undefined ? { externalUrl: input.externalUrl || null } : {}),
        ...(input.genre !== undefined ? { genre: input.genre || null } : {}),
        ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    }).catch((error: unknown) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2025"
      ) {
        return null;
      }
      throw error;
    });
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.book.delete({ where: { id } });
      return true;
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2025"
      ) {
        return false;
      }
      throw error;
    }
  }
}

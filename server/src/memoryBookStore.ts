import { randomUUID } from "node:crypto";
import type { BookInput, BookRecord, BookStore, BookUpdate } from "./books.ts";

function optionalString(value: string | undefined): string | null {
  return value?.trim() || null;
}

export class MemoryBookStore implements BookStore {
  private readonly books = new Map<string, BookRecord>();

  async list(): Promise<BookRecord[]> {
    return [...this.books.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async get(id: string): Promise<BookRecord | null> {
    return this.books.get(id) ?? null;
  }

  async create(input: BookInput): Promise<BookRecord> {
    const now = new Date();
    const record: BookRecord = {
      id: randomUUID(),
      title: input.title,
      author: input.author,
      isbn: optionalString(input.isbn),
      externalUrl: optionalString(input.externalUrl),
      genre: optionalString(input.genre),
      publishedAt: input.publishedAt ?? null,
      description: optionalString(input.description),
      createdAt: now,
      updatedAt: now,
    };
    this.books.set(record.id, record);
    return record;
  }

  async update(id: string, input: BookUpdate): Promise<BookRecord | null> {
    const existing = this.books.get(id);
    if (!existing) return null;

    const updated: BookRecord = {
      ...existing,
      title: input.title ?? existing.title,
      author: input.author ?? existing.author,
      isbn: input.isbn === undefined ? existing.isbn : optionalString(input.isbn),
      externalUrl:
        input.externalUrl === undefined ? existing.externalUrl : optionalString(input.externalUrl),
      genre: input.genre === undefined ? existing.genre : optionalString(input.genre),
      publishedAt: input.publishedAt ?? existing.publishedAt,
      description:
        input.description === undefined ? existing.description : optionalString(input.description),
      updatedAt: new Date(),
    };
    this.books.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    return this.books.delete(id);
  }
}

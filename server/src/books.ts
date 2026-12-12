import { z } from "zod";

const externalUrlSchema = z
  .string()
  .trim()
  .url("Invalid external URL")
  .refine((value) => /^https?:\/\//i.test(value), "External URL must use HTTP or HTTPS");

export const bookInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  author: z.string().trim().min(2).max(120),
  isbn: z
    .string()
    .trim()
    .regex(/^(97[89]\d{10}|[\dXx-]{10,17})$/, "Invalid ISBN")
    .optional()
    .or(z.literal("")),
  externalUrl: externalUrlSchema.optional().or(z.literal("")),
  genre: z.string().trim().max(40).optional().or(z.literal("")),
  publishedAt: z.number().int().min(1000).max(2100).optional(),
  description: z.string().trim().max(2000).optional(),
});

export const bookUpdateSchema = bookInputSchema.partial();

export type BookInput = z.infer<typeof bookInputSchema>;
export type BookUpdate = z.infer<typeof bookUpdateSchema>;

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  isbn: string | null;
  externalUrl: string | null;
  genre: string | null;
  publishedAt: number | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookStore {
  list(): Promise<BookRecord[]>;
  get(id: string): Promise<BookRecord | null>;
  create(input: BookInput): Promise<BookRecord>;
  update(id: string, input: BookUpdate): Promise<BookRecord | null>;
  delete(id: string): Promise<boolean>;
}

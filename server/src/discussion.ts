import { z } from "zod";

const reviewRatingSchema = z.number().int().min(1).max(5);
const reviewTextSchema = z.string().trim().min(2).max(3000);
const commentTextSchema = z.string().trim().min(2).max(2000);

export const reviewInputSchema = z.object({
  rating: reviewRatingSchema,
  text: reviewTextSchema,
  hasSpoiler: z.boolean().default(false),
});

export const reviewUpdateSchema = z.object({
  rating: reviewRatingSchema.optional(),
  text: reviewTextSchema.optional(),
  hasSpoiler: z.boolean().optional(),
});

export const commentInputSchema = z.object({
  text: commentTextSchema,
  hasSpoiler: z.boolean().default(false),
});

export const commentUpdateSchema = z.object({
  text: commentTextSchema.optional(),
  hasSpoiler: z.boolean().optional(),
});

export interface ReviewInput {
  rating: number;
  text: string;
  hasSpoiler: boolean;
}

export type ReviewUpdate = {
  [Key in keyof ReviewInput]?: ReviewInput[Key] | undefined;
};

export interface CommentInput {
  text: string;
  hasSpoiler: boolean;
}

export type CommentUpdate = {
  [Key in keyof CommentInput]?: CommentInput[Key] | undefined;
};

export interface ReviewRecord {
  id: string;
  userId: string;
  bookId: string;
  authorName: string;
  rating: number;
  text: string;
  hasSpoiler: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommentRecord {
  id: string;
  userId: string;
  bookId: string;
  authorName: string;
  text: string;
  hasSpoiler: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class ReviewAlreadyExistsError extends Error {
  constructor() {
    super("A review already exists for this book");
    this.name = "ReviewAlreadyExistsError";
  }
}

export interface DiscussionStore {
  listReviews(bookId: string): Promise<ReviewRecord[]>;
  createReview(userId: string, bookId: string, input: ReviewInput): Promise<ReviewRecord>;
  updateReview(
    reviewId: string,
    userId: string,
    input: ReviewUpdate,
  ): Promise<ReviewRecord | null>;
  deleteReview(reviewId: string, userId: string): Promise<boolean>;
  listComments(bookId: string): Promise<CommentRecord[]>;
  createComment(userId: string, bookId: string, input: CommentInput): Promise<CommentRecord>;
  updateComment(
    commentId: string,
    userId: string,
    input: CommentUpdate,
  ): Promise<CommentRecord | null>;
  deleteComment(commentId: string, userId: string): Promise<boolean>;
}

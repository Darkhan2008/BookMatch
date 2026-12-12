import { randomUUID } from "node:crypto";
import {
  ReviewAlreadyExistsError,
  type CommentInput,
  type CommentRecord,
  type CommentUpdate,
  type DiscussionStore,
  type ReviewInput,
  type ReviewRecord,
  type ReviewUpdate,
} from "./discussion.ts";
import type { AuthStore } from "./auth.ts";

export class MemoryDiscussionStore implements DiscussionStore {
  private readonly reviews = new Map<string, ReviewRecord>();
  private readonly comments = new Map<string, CommentRecord>();
  private readonly authStore: AuthStore;

  constructor(authStore: AuthStore) {
    this.authStore = authStore;
  }

  async listReviews(bookId: string): Promise<ReviewRecord[]> {
    return [...this.reviews.values()]
      .filter((review) => review.bookId === bookId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createReview(
    userId: string,
    bookId: string,
    input: ReviewInput,
  ): Promise<ReviewRecord> {
    if ([...this.reviews.values()].some((review) => review.userId === userId && review.bookId === bookId)) {
      throw new ReviewAlreadyExistsError();
    }

    const user = await this.authStore.getUserById(userId);
    if (!user) throw new Error("Cannot create a review for an unknown user");
    const now = new Date();
    const review: ReviewRecord = {
      id: randomUUID(),
      userId,
      bookId,
      authorName: user.name,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.reviews.set(review.id, review);
    return review;
  }

  async updateReview(
    reviewId: string,
    userId: string,
    input: ReviewUpdate,
  ): Promise<ReviewRecord | null> {
    const review = this.reviews.get(reviewId);
    if (!review || review.userId !== userId) return null;

    const updated = { ...review, updatedAt: new Date() };
    if (input.rating !== undefined) updated.rating = input.rating;
    if (input.text !== undefined) updated.text = input.text;
    if (input.hasSpoiler !== undefined) updated.hasSpoiler = input.hasSpoiler;
    this.reviews.set(reviewId, updated);
    return updated;
  }

  async deleteReview(reviewId: string, userId: string): Promise<boolean> {
    const review = this.reviews.get(reviewId);
    if (!review || review.userId !== userId) return false;
    return this.reviews.delete(reviewId);
  }

  async listComments(bookId: string): Promise<CommentRecord[]> {
    return [...this.comments.values()]
      .filter((comment) => comment.bookId === bookId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createComment(
    userId: string,
    bookId: string,
    input: CommentInput,
  ): Promise<CommentRecord> {
    const user = await this.authStore.getUserById(userId);
    if (!user) throw new Error("Cannot create a comment for an unknown user");
    const now = new Date();
    const comment: CommentRecord = {
      id: randomUUID(),
      userId,
      bookId,
      authorName: user.name,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.comments.set(comment.id, comment);
    return comment;
  }

  async updateComment(
    commentId: string,
    userId: string,
    input: CommentUpdate,
  ): Promise<CommentRecord | null> {
    const comment = this.comments.get(commentId);
    if (!comment || comment.userId !== userId) return null;

    const updated = { ...comment, updatedAt: new Date() };
    if (input.text !== undefined) updated.text = input.text;
    if (input.hasSpoiler !== undefined) updated.hasSpoiler = input.hasSpoiler;
    this.comments.set(commentId, updated);
    return updated;
  }

  async deleteComment(commentId: string, userId: string): Promise<boolean> {
    const comment = this.comments.get(commentId);
    if (!comment || comment.userId !== userId) return false;
    return this.comments.delete(commentId);
  }
}

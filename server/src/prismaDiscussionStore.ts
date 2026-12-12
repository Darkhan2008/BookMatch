import { Prisma, PrismaClient } from "@prisma/client";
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

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export class PrismaDiscussionStore implements DiscussionStore {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async listReviews(bookId: string): Promise<ReviewRecord[]> {
    const records = await this.prisma.review.findMany({
      where: { bookId },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });
    return records.map(({ user, ...review }) => ({ ...review, authorName: user.name }));
  }

  async createReview(
    userId: string,
    bookId: string,
    input: ReviewInput,
  ): Promise<ReviewRecord> {
    try {
      const { user, ...review } = await this.prisma.review.create({
        data: { userId, bookId, ...input },
        include: { user: { select: { name: true } } },
      });
      return { ...review, authorName: user.name };
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new ReviewAlreadyExistsError();
      throw error;
    }
  }

  async updateReview(
    reviewId: string,
    userId: string,
    input: ReviewUpdate,
  ): Promise<ReviewRecord | null> {
    const ownedReview = await this.prisma.review.findFirst({
      where: { id: reviewId, userId },
      select: { id: true },
    });
    if (!ownedReview) return null;

    const data: Prisma.ReviewUpdateInput = {};
    if (input.rating !== undefined) data.rating = input.rating;
    if (input.text !== undefined) data.text = input.text;
    if (input.hasSpoiler !== undefined) data.hasSpoiler = input.hasSpoiler;

    const { user, ...review } = await this.prisma.review.update({
      where: { id: reviewId },
      data,
      include: { user: { select: { name: true } } },
    });
    return { ...review, authorName: user.name };
  }

  async deleteReview(reviewId: string, userId: string): Promise<boolean> {
    const result = await this.prisma.review.deleteMany({ where: { id: reviewId, userId } });
    return result.count > 0;
  }

  async listComments(bookId: string): Promise<CommentRecord[]> {
    const records = await this.prisma.comment.findMany({
      where: { bookId },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });
    return records.map(({ user, ...comment }) => ({ ...comment, authorName: user.name }));
  }

  async createComment(
    userId: string,
    bookId: string,
    input: CommentInput,
  ): Promise<CommentRecord> {
    const { user, ...comment } = await this.prisma.comment.create({
      data: { userId, bookId, ...input },
      include: { user: { select: { name: true } } },
    });
    return { ...comment, authorName: user.name };
  }

  async updateComment(
    commentId: string,
    userId: string,
    input: CommentUpdate,
  ): Promise<CommentRecord | null> {
    const ownedComment = await this.prisma.comment.findFirst({
      where: { id: commentId, userId },
      select: { id: true },
    });
    if (!ownedComment) return null;

    const data: Prisma.CommentUpdateInput = {};
    if (input.text !== undefined) data.text = input.text;
    if (input.hasSpoiler !== undefined) data.hasSpoiler = input.hasSpoiler;

    const { user, ...comment } = await this.prisma.comment.update({
      where: { id: commentId },
      data,
      include: { user: { select: { name: true } } },
    });
    return { ...comment, authorName: user.name };
  }

  async deleteComment(commentId: string, userId: string): Promise<boolean> {
    const result = await this.prisma.comment.deleteMany({
      where: { id: commentId, userId },
    });
    return result.count > 0;
  }
}

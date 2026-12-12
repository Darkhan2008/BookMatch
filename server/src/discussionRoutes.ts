import { Router } from "express";
import type { AuthStore } from "./auth.ts";
import { getAuthenticatedUser, requireSameOrigin } from "./authRoutes.ts";
import type { BookStore } from "./books.ts";
import {
  commentInputSchema,
  commentUpdateSchema,
  ReviewAlreadyExistsError,
  reviewInputSchema,
  reviewUpdateSchema,
  type CommentRecord,
  type DiscussionStore,
  type ReviewRecord,
} from "./discussion.ts";
import type { ReadingStatusStore } from "./readingStatuses.ts";

function reviewView(review: ReviewRecord, canEdit: boolean, hasRead: boolean) {
  const spoilerHidden = review.hasSpoiler && !hasRead;
  return {
    id: review.id,
    authorName: review.authorName,
    rating: review.rating,
    hasSpoiler: review.hasSpoiler,
    spoilerHidden,
    canEdit,
    ...(spoilerHidden ? {} : { text: review.text }),
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

function commentView(comment: CommentRecord, canEdit: boolean, hasRead: boolean) {
  const spoilerHidden = comment.hasSpoiler && !hasRead;
  return {
    id: comment.id,
    authorName: comment.authorName,
    hasSpoiler: comment.hasSpoiler,
    spoilerHidden,
    canEdit,
    ...(spoilerHidden ? {} : { text: comment.text }),
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

export function createDiscussionRouter(
  bookStore: BookStore,
  discussionStore: DiscussionStore,
  authStore: AuthStore,
  statusStore: ReadingStatusStore,
  appOrigin: string,
): Router {
  const router = Router();
  const sameOrigin = requireSameOrigin(appOrigin);

  router.use((_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });

  router.get("/books/:bookId/discussion", async (request, response, next) => {
    try {
      const { bookId } = request.params;
      if (typeof bookId !== "string") {
        response.status(400).json({ error: "Invalid book ID" });
        return;
      }

      const book = await bookStore.get(bookId);
      if (!book) {
        response.status(404).json({ error: "Book not found" });
        return;
      }

      const user = await getAuthenticatedUser(authStore, request);
      const hasRead =
        user !== null &&
        (await statusStore.getForUser(user.id, bookId)) === "READ";
      const [reviews, comments] = await Promise.all([
        discussionStore.listReviews(bookId),
        discussionStore.listComments(bookId),
      ]);

      response.json({
        reviews: reviews.map((review) =>
          reviewView(review, user?.id === review.userId, hasRead),
        ),
        comments: comments.map((comment) =>
          commentView(comment, user?.id === comment.userId, hasRead),
        ),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/books/:bookId/reviews", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { bookId } = request.params;
      if (typeof bookId !== "string") {
        response.status(400).json({ error: "Invalid book ID" });
        return;
      }
      if (!(await bookStore.get(bookId))) {
        response.status(404).json({ error: "Book not found" });
        return;
      }

      const input = reviewInputSchema.parse(request.body);
      const review = await discussionStore.createReview(user.id, bookId, input);
      const hasRead = (await statusStore.getForUser(user.id, bookId)) === "READ";
      response.status(201).json(reviewView(review, true, hasRead));
    } catch (error) {
      if (error instanceof ReviewAlreadyExistsError) {
        response.status(409).json({ error: "You already reviewed this book" });
        return;
      }
      next(error);
    }
  });

  router.patch("/reviews/:reviewId", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { reviewId } = request.params;
      if (typeof reviewId !== "string") {
        response.status(400).json({ error: "Invalid review ID" });
        return;
      }

      const input = reviewUpdateSchema.parse(request.body);
      if (Object.keys(input).length === 0) {
        response.status(400).json({ error: "At least one field must be provided" });
        return;
      }
      const review = await discussionStore.updateReview(reviewId, user.id, input);
      if (!review) {
        response.status(404).json({ error: "Review not found" });
        return;
      }

      const hasRead = (await statusStore.getForUser(user.id, review.bookId)) === "READ";
      response.json(reviewView(review, true, hasRead));
    } catch (error) {
      next(error);
    }
  });

  router.delete("/reviews/:reviewId", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { reviewId } = request.params;
      if (typeof reviewId !== "string") {
        response.status(400).json({ error: "Invalid review ID" });
        return;
      }
      if (!(await discussionStore.deleteReview(reviewId, user.id))) {
        response.status(404).json({ error: "Review not found" });
        return;
      }
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.post("/books/:bookId/comments", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { bookId } = request.params;
      if (typeof bookId !== "string") {
        response.status(400).json({ error: "Invalid book ID" });
        return;
      }
      if (!(await bookStore.get(bookId))) {
        response.status(404).json({ error: "Book not found" });
        return;
      }

      const input = commentInputSchema.parse(request.body);
      const comment = await discussionStore.createComment(user.id, bookId, input);
      const hasRead = (await statusStore.getForUser(user.id, bookId)) === "READ";
      response.status(201).json(commentView(comment, true, hasRead));
    } catch (error) {
      next(error);
    }
  });

  router.patch("/comments/:commentId", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { commentId } = request.params;
      if (typeof commentId !== "string") {
        response.status(400).json({ error: "Invalid comment ID" });
        return;
      }

      const input = commentUpdateSchema.parse(request.body);
      if (Object.keys(input).length === 0) {
        response.status(400).json({ error: "At least one field must be provided" });
        return;
      }
      const comment = await discussionStore.updateComment(commentId, user.id, input);
      if (!comment) {
        response.status(404).json({ error: "Comment not found" });
        return;
      }

      const hasRead = (await statusStore.getForUser(user.id, comment.bookId)) === "READ";
      response.json(commentView(comment, true, hasRead));
    } catch (error) {
      next(error);
    }
  });

  router.delete("/comments/:commentId", sameOrigin, async (request, response, next) => {
    try {
      const user = await getAuthenticatedUser(authStore, request);
      if (!user) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      const { commentId } = request.params;
      if (typeof commentId !== "string") {
        response.status(400).json({ error: "Invalid comment ID" });
        return;
      }
      if (!(await discussionStore.deleteComment(commentId, user.id))) {
        response.status(404).json({ error: "Comment not found" });
        return;
      }
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}

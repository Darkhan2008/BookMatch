import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.ts";
import { MemoryAuthStore } from "./memoryAuthStore.ts";
import { MemoryBookStore } from "./memoryBookStore.ts";
import { MemoryDiscussionStore } from "./memoryDiscussionStore.ts";
import { MemoryReadingStatusStore } from "./memoryReadingStatusStore.ts";

const appOrigin = "http://127.0.0.1:5173";

function createTestContext() {
  const authStore = new MemoryAuthStore();
  const bookStore = new MemoryBookStore();
  const statusStore = new MemoryReadingStatusStore();
  const app = createApp(
    bookStore,
    authStore,
    new MemoryDiscussionStore(authStore),
    statusStore,
    { appOrigin, secureCookies: false },
  );
  return { app, bookStore };
}

async function registerReader(
  agent: ReturnType<typeof request.agent>,
  email: string,
): Promise<void> {
  const response = await agent
    .post("/api/auth/register")
    .set("Origin", appOrigin)
    .send({ name: "Book Reader", email, password: "correct-horse-42" });
  expect(response.status).toBe(201);
}

describe("book discussion API", () => {
  it("only sends spoiler text to readers who marked that book as read", async () => {
    const { app, bookStore } = createTestContext();
    const readerA = request.agent(app);
    const readerB = request.agent(app);
    await registerReader(readerA, "reader-a@example.test");
    await registerReader(readerB, "reader-b@example.test");
    const book = await bookStore.create({ title: "Test book", author: "Test author" });

    const review = await readerA
      .post(`/api/books/${book.id}/reviews`)
      .set("Origin", appOrigin)
      .send({ rating: 5, text: "The ending reveals the mystery", hasSpoiler: true });
    expect(review.status).toBe(201);

    const comment = await readerA
      .post(`/api/books/${book.id}/comments`)
      .set("Origin", appOrigin)
      .send({ text: "The final chapter changes everything", hasSpoiler: true });
    expect(comment.status).toBe(201);

    const hiddenForA = await readerA.get(`/api/books/${book.id}/discussion`);
    const hiddenForB = await readerB.get(`/api/books/${book.id}/discussion`);
    expect(hiddenForA.body.reviews[0]).not.toHaveProperty("text");
    expect(hiddenForB.body.reviews[0]).not.toHaveProperty("text");
    expect(hiddenForB.body.reviews[0].spoilerHidden).toBe(true);
    expect(hiddenForB.body.comments[0]).not.toHaveProperty("text");

    const markedRead = await readerB
      .put(`/api/reading-statuses/${book.id}`)
      .set("Origin", appOrigin)
      .send({ status: "READ" });
    expect(markedRead.status).toBe(200);

    const visibleForB = await readerB.get(`/api/books/${book.id}/discussion`);
    expect(visibleForB.body.reviews[0].text).toBe("The ending reveals the mystery");
    expect(visibleForB.body.comments[0].text).toBe("The final chapter changes everything");

    const remainsHiddenForA = await readerA.get(`/api/books/${book.id}/discussion`);
    expect(remainsHiddenForA.body.reviews[0]).not.toHaveProperty("text");
  });

  it("requires sign-in, validates input, and limits editing to the author", async () => {
    const { app, bookStore } = createTestContext();
    const readerA = request.agent(app);
    const readerB = request.agent(app);
    await registerReader(readerA, "author@example.test");
    await registerReader(readerB, "other@example.test");
    const book = await bookStore.create({ title: "Test book", author: "Test author" });

    const anonymousPost = await request(app)
      .post(`/api/books/${book.id}/comments`)
      .set("Origin", appOrigin)
      .send({ text: "A valid comment", hasSpoiler: false });
    expect(anonymousPost.status).toBe(401);

    const invalidReview = await readerA
      .post(`/api/books/${book.id}/reviews`)
      .set("Origin", appOrigin)
      .send({ rating: 6, text: "Too many stars", hasSpoiler: false });
    expect(invalidReview.status).toBe(400);

    const created = await readerA
      .post(`/api/books/${book.id}/reviews`)
      .set("Origin", appOrigin)
      .send({ rating: 4, text: "A solid read", hasSpoiler: true });
    expect(created.status).toBe(201);

    const duplicate = await readerA
      .post(`/api/books/${book.id}/reviews`)
      .set("Origin", appOrigin)
      .send({ rating: 3, text: "A second review", hasSpoiler: false });
    expect(duplicate.status).toBe(409);

    await readerA
      .put(`/api/reading-statuses/${book.id}`)
      .set("Origin", appOrigin)
      .send({ status: "READ" });

    const foreignEdit = await readerB
      .patch(`/api/reviews/${created.body.id}`)
      .set("Origin", appOrigin)
      .send({ text: "Changed by another user" });
    expect(foreignEdit.status).toBe(404);

    const ownerEdit = await readerA
      .patch(`/api/reviews/${created.body.id}`)
      .set("Origin", appOrigin)
      .send({ text: "Updated by the author" });
    expect(ownerEdit.status).toBe(200);
    expect(ownerEdit.body.text).toBe("Updated by the author");
    expect(ownerEdit.body.hasSpoiler).toBe(true);

    const comment = await readerA
      .post(`/api/books/${book.id}/comments`)
      .set("Origin", appOrigin)
      .send({ text: "A revealing comment", hasSpoiler: true });
    expect(comment.status).toBe(201);

    const editedComment = await readerA
      .patch(`/api/comments/${comment.body.id}`)
      .set("Origin", appOrigin)
      .send({ text: "An updated revealing comment" });
    expect(editedComment.status).toBe(200);
    expect(editedComment.body.text).toBe("An updated revealing comment");
    expect(editedComment.body.hasSpoiler).toBe(true);

    const wrongOrigin = await readerA
      .delete(`/api/reviews/${created.body.id}`)
      .set("Origin", "https://untrusted.example");
    expect(wrongOrigin.status).toBe(403);
  });
});

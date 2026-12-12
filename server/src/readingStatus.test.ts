import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.ts";
import { MemoryAuthStore } from "./memoryAuthStore.ts";
import { MemoryBookStore } from "./memoryBookStore.ts";
import { MemoryDiscussionStore } from "./memoryDiscussionStore.ts";
import { MemoryReadingStatusStore } from "./memoryReadingStatusStore.ts";

const appOrigin = "http://127.0.0.1:5173";

function createTestApp() {
  const authStore = new MemoryAuthStore();
  return createApp(
    new MemoryBookStore(),
    authStore,
    new MemoryDiscussionStore(authStore),
    new MemoryReadingStatusStore(),
    { appOrigin, secureCookies: false },
  );
}

async function registerReader(
  agent: ReturnType<typeof request.agent>,
  email: string,
): Promise<void> {
  const response = await agent
    .post("/api/auth/register")
    .set("Origin", appOrigin)
    .send({
      name: "Book Reader",
      email,
      password: "correct-horse-42",
    });
  expect(response.status).toBe(201);
}

describe("reading status API", () => {
  it("requires a signed-in reader", async () => {
    const app = createTestApp();
    const response = await request(app).get("/api/reading-statuses");
    expect(response.status).toBe(401);
  });

  it("keeps each reader's status private and supports all status changes", async () => {
    const app = createTestApp();
    const readerA = request.agent(app);
    const readerB = request.agent(app);
    await registerReader(readerA, "reader-a@example.test");
    await registerReader(readerB, "reader-b@example.test");

    const createdBook = await readerA
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({
        title: "Status test book",
        author: "Test author",
      });
    expect(createdBook.status).toBe(201);
    const bookId = createdBook.body.id as string;
    const statusValues = ["WANT_TO_READ", "THINKING", "NOT_INTERESTED", "READ"];

    for (const status of statusValues) {
      const saved = await readerA
        .put(`/api/reading-statuses/${bookId}`)
        .set("Origin", appOrigin)
        .send({ status });
      expect(saved.status).toBe(200);
      expect(saved.body).toMatchObject({ bookId, status });
    }

    const readerAStatuses = await readerA.get("/api/reading-statuses");
    const readerBStatuses = await readerB.get("/api/reading-statuses");
    expect(readerAStatuses.body).toHaveLength(1);
    expect(readerAStatuses.body[0].status).toBe("READ");
    expect(readerBStatuses.body).toEqual([]);

    const removed = await readerA
      .delete(`/api/reading-statuses/${bookId}`)
      .set("Origin", appOrigin);
    expect(removed.status).toBe(204);
    expect((await readerA.get("/api/reading-statuses")).body).toEqual([]);
  });

  it("rejects invalid statuses, unknown books, and cross-origin updates", async () => {
    const app = createTestApp();
    const reader = request.agent(app);
    await registerReader(reader, "reader@example.test");

    const invalidStatus = await reader
      .put("/api/reading-statuses/missing-book")
      .set("Origin", appOrigin)
      .send({ status: "IN_PROGRESS" });
    expect(invalidStatus.status).toBe(400);

    const unknownBook = await reader
      .put("/api/reading-statuses/missing-book")
      .set("Origin", appOrigin)
      .send({ status: "READ" });
    expect(unknownBook.status).toBe(404);

    const wrongOrigin = await reader
      .put("/api/reading-statuses/missing-book")
      .set("Origin", "https://untrusted.example")
      .send({ status: "READ" });
    expect(wrongOrigin.status).toBe(403);
  });
});

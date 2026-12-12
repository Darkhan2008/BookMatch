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

async function createSignedInAgent(app: ReturnType<typeof createTestApp>) {
  const agent = request.agent(app);
  const registered = await agent
    .post("/api/auth/register")
    .set("Origin", appOrigin)
    .send({
      name: "Test Reader",
      email: "reader@example.test",
      password: "correct-horse-42",
    });

  expect(registered.status).toBe(201);
  return agent;
}

describe("BookMatch API", () => {
  it("creates and lists a book", async () => {
    const app = createTestApp();
    const agent = await createSignedInAgent(app);

    const created = await agent
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({
        title: "The Secret Garden",
        author: "Frances Hodgson Burnett",
        isbn: "978-0-00-000000-1",
        externalUrl: "https://example.test/books/secret-garden",
        genre: "Classic",
        publishedAt: 1911,
      });

    expect(created.status).toBe(201);
    expect(created.body.title).toBe("The Secret Garden");
    expect(created.body.externalUrl).toBe("https://example.test/books/secret-garden");
    expect(created.body.id).toBeTruthy();

    const listed = await agent.get("/api/books");
    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(1);
  });

  it("updates a book", async () => {
    const app = createTestApp();
    const agent = await createSignedInAgent(app);
    const created = await agent
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({
        title: "Old title",
        author: "Old author",
      });

    const updated = await agent
      .patch(`/api/books/${created.body.id}`)
      .set("Origin", appOrigin)
      .send({ title: "New title" });

    expect(updated.status).toBe(200);
    expect(updated.body.title).toBe("New title");
  });

  it("rejects invalid title and year", async () => {
    const app = createTestApp();
    const agent = await createSignedInAgent(app);
    const response = await agent
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({
        title: " ",
        author: "A",
        publishedAt: 30,
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Validation failed");
  });

  it("rejects external book links that are not HTTP or HTTPS", async () => {
    const app = createTestApp();
    const agent = await createSignedInAgent(app);
    const response = await agent
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({
        title: "Unsafe link",
        author: "Test author",
        externalUrl: "javascript:alert(1)",
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Validation failed");
  });

  it("returns 404 for unknown book", async () => {
    const app = createTestApp();
    const response = await request(app).get("/api/books/not-found");
    expect(response.status).toBe(404);
  });

  it("deletes a book", async () => {
    const app = createTestApp();
    const agent = await createSignedInAgent(app);
    const created = await agent
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({
        title: "Delete me",
        author: "Test author",
      });

    const deleted = await agent
      .delete(`/api/books/${created.body.id}`)
      .set("Origin", appOrigin);
    expect(deleted.status).toBe(204);

    const listed = await agent.get("/api/books");
    expect(listed.body).toHaveLength(0);
  });

  it("allows public reading but requires a same-origin session for book mutations", async () => {
    const app = createTestApp();
    const authenticated = await createSignedInAgent(app);
    const created = await authenticated
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({ title: "Public book", author: "Test author" });
    const anonymous = request(app);

    const anonymousCreate = await anonymous
      .post("/api/books")
      .set("Origin", appOrigin)
      .send({ title: "Anonymous book", author: "Test author" });
    const anonymousUpdate = await anonymous
      .patch(`/api/books/${created.body.id}`)
      .set("Origin", appOrigin)
      .send({ title: "Changed title" });
    const anonymousDelete = await anonymous
      .delete(`/api/books/${created.body.id}`)
      .set("Origin", appOrigin);
    const crossOriginUpdate = await authenticated
      .patch(`/api/books/${created.body.id}`)
      .set("Origin", "https://untrusted.example")
      .send({ title: "Changed title" });
    const publicList = await anonymous.get("/api/books");

    expect(anonymousCreate.status).toBe(401);
    expect(anonymousUpdate.status).toBe(401);
    expect(anonymousDelete.status).toBe(401);
    expect(crossOriginUpdate.status).toBe(403);
    expect(publicList.status).toBe(200);
    expect(publicList.body).toHaveLength(1);
  });
});

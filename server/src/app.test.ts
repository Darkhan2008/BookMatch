import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.ts";
import { MemoryBookStore } from "./memoryBookStore.ts";

describe("BookMatch API", () => {
  it("creates and lists a book", async () => {
    const app = createApp(new MemoryBookStore());

    const created = await request(app).post("/api/books").send({
      title: "The Secret Garden",
      author: "Frances Hodgson Burnett",
      isbn: "978-0-00-000000-1",
      genre: "Classic",
      publishedAt: 1911,
    });

    expect(created.status).toBe(201);
    expect(created.body.title).toBe("The Secret Garden");
    expect(created.body.id).toBeTruthy();

    const listed = await request(app).get("/api/books");
    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(1);
  });

  it("updates a book", async () => {
    const app = createApp(new MemoryBookStore());
    const created = await request(app).post("/api/books").send({
      title: "Old title",
      author: "Old author",
    });

    const updated = await request(app)
      .patch(`/api/books/${created.body.id}`)
      .send({ title: "New title" });

    expect(updated.status).toBe(200);
    expect(updated.body.title).toBe("New title");
  });

  it("rejects invalid title and year", async () => {
    const app = createApp(new MemoryBookStore());
    const response = await request(app).post("/api/books").send({
      title: " ",
      author: "A",
      publishedAt: 30,
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Validation failed");
  });

  it("returns 404 for unknown book", async () => {
    const app = createApp(new MemoryBookStore());
    const response = await request(app).get("/api/books/not-found");
    expect(response.status).toBe(404);
  });

  it("deletes a book", async () => {
    const app = createApp(new MemoryBookStore());
    const created = await request(app).post("/api/books").send({
      title: "Delete me",
      author: "Test author",
    });

    const deleted = await request(app).delete(`/api/books/${created.body.id}`);
    expect(deleted.status).toBe(204);

    const listed = await request(app).get("/api/books");
    expect(listed.body).toHaveLength(0);
  });
});

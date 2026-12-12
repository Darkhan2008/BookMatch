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

describe("authentication API", () => {
  it("registers a user without returning the password hash and keeps the session", async () => {
    const app = createTestApp();
    const agent = request.agent(app);

    const registered = await agent
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({
        name: "Reader One",
        email: "Reader@Example.test",
        password: "correct-horse-42",
      });

    expect(registered.status).toBe(201);
    expect(registered.body.user).toMatchObject({
      name: "Reader One",
      email: "reader@example.test",
    });
    expect(registered.body.user.passwordHash).toBeUndefined();
    expect(registered.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(registered.headers["set-cookie"][0]).toContain("SameSite=Lax");

    const currentUser = await agent.get("/api/auth/me");
    expect(currentUser.body.user).toMatchObject({
      email: "reader@example.test",
    });
  });

  it("rejects duplicate email addresses regardless of letter case", async () => {
    const app = createTestApp();
    const agent = request.agent(app);
    const registration = {
      name: "Reader One",
      password: "correct-horse-42",
    };

    await agent
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({ ...registration, email: "reader@example.test" });

    const duplicate = await agent
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({ ...registration, email: "READER@example.test" });

    expect(duplicate.status).toBe(409);
  });

  it("logs out and invalidates the session", async () => {
    const app = createTestApp();
    const agent = request.agent(app);

    await agent
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({
        name: "Reader One",
        email: "reader@example.test",
        password: "correct-horse-42",
      });

    const loggedOut = await agent.post("/api/auth/logout").set("Origin", appOrigin);
    expect(loggedOut.status).toBe(204);

    const currentUser = await agent.get("/api/auth/me");
    expect(currentUser.body.user).toBeNull();
  });

  it("rejects weak passwords and cross-origin registration", async () => {
    const app = createTestApp();

    const weakPassword = await request(app)
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({
        name: "Reader One",
        email: "reader@example.test",
        password: "short",
      });
    expect(weakPassword.status).toBe(400);

    const wrongOrigin = await request(app)
      .post("/api/auth/register")
      .set("Origin", "https://untrusted.example")
      .send({
        name: "Reader One",
        email: "reader@example.test",
        password: "correct-horse-42",
      });
    expect(wrongOrigin.status).toBe(403);
  });

  it("allows login with the correct password and rejects incorrect credentials", async () => {
    const app = createTestApp();
    const agent = request.agent(app);
    const account = {
      name: "Reader One",
      email: "reader@example.test",
      password: "correct-horse-42",
    };

    await agent.post("/api/auth/register").set("Origin", appOrigin).send(account);
    await agent.post("/api/auth/logout").set("Origin", appOrigin);

    const incorrect = await agent
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email: account.email, password: "wrong-password" });
    expect(incorrect.status).toBe(401);

    const correct = await agent
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email: account.email, password: account.password });
    expect(correct.status).toBe(200);
    expect(correct.body.user.email).toBe(account.email);
  });
});

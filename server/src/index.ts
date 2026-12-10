import express from "express";

const app = express();
const configuredPort = process.env.PORT;
const port = configuredPort === undefined ? 3001 : Number(configuredPort);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.listen(port, () => {
  console.log(`BookMatch API listening on http://localhost:${port}`);
});

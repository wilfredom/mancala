import express from "express";
import cors from "cors";
import { appendFileSync, existsSync, readFileSync } from "fs";

const app = express();
app.use(cors());
app.use(express.json());

app.post("/api/log", (req, res) => {
  appendFileSync("./gamelog.ndjson", JSON.stringify(req.body) + "\n");
  res.sendStatus(204);
});

app.get("/api/log", (req, res) => {
  const n = Math.min(100, Math.max(1, parseInt(String(req.query.n ?? "10")) || 10));
  if (!existsSync("./gamelog.ndjson")) { res.json([]); return; }
  const lines = readFileSync("./gamelog.ndjson", "utf8")
    .split("\n")
    .filter(Boolean);
  const games = lines.slice(-n).map(l => JSON.parse(l));
  res.json(games);
});

app.listen(3001);

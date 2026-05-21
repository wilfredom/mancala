import express from "express";
import cors from "cors";
import { appendFileSync } from "fs";

const app = express();
app.use(cors());
app.use(express.json());

app.post("/api/log", (req, res) => {
  appendFileSync("./gamelog.ndjson", JSON.stringify(req.body) + "\n");
  res.sendStatus(204);
});

app.listen(3001);

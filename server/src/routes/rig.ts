/**
 * Pose rig data — keyframes (one per pose, joint angles) and flows (keyframe
 * sequences with transition settings). Plain JSON files in svg-pipeline/rig/.
 *
 *   GET /api/rig/:name   → the JSON (name: keyframes | flows)
 *   GET /api/rig/frame/:file → a video still or its outline (svg-pipeline/rig/frames/)
 *   PUT /api/rig/:name   → replace it with the request body (JSON)
 *
 * Internal lab tooling: no auth, local only.
 */
import { Router, Request, Response } from "express";
import fs from "fs";
import path from "path";

const router = Router();

const RIG_DIR = path.resolve(__dirname, "../../../../svg-pipeline/rig");
const NAMES = ["keyframes", "flows"];

function fileFor(req: Request): string | null {
  const name = String(req.params.name);
  return NAMES.includes(name) ? path.join(RIG_DIR, `${name}.json`) : null;
}

router.get("/rig/frame/:file", (req: Request, res: Response) => {
  const name = String(req.params.file);
  const file = path.join(RIG_DIR, "frames", name);
  if (!/^[a-z0-9-]+\.(jpg|png)$/.test(name) || !fs.existsSync(file)) return res.status(404).json({ error: "no such frame" });
  res.sendFile(file);
});

router.get("/rig/:name", (req: Request, res: Response) => {
  const file = fileFor(req);
  if (!file) return res.status(400).json({ error: `name must be one of: ${NAMES.join(", ")}` });
  if (!fs.existsSync(file)) return res.json({});
  res.type("application/json").send(fs.readFileSync(file, "utf8"));
});

router.put("/rig/:name", (req: Request, res: Response) => {
  const file = fileFor(req);
  if (!file) return res.status(400).json({ error: `name must be one of: ${NAMES.join(", ")}` });
  if (!req.body || typeof req.body !== "object") return res.status(400).json({ error: "JSON body required" });
  fs.mkdirSync(RIG_DIR, { recursive: true });
  // keep one backup of the previous version
  if (fs.existsSync(file)) fs.copyFileSync(file, file.replace(/\.json$/, ".prev.json"));
  fs.writeFileSync(file, JSON.stringify(req.body, null, 1) + "\n");
  res.json({ success: true });
});

export default router;

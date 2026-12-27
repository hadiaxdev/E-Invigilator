// The list of entry records. They are made in examDay.js.
import { Router } from "express";
import { rowFilter } from "../lib/access.js";
import { entryView, rowNames } from "../lib/views.js";
import { Entry } from "../models/index.js";

const router = Router();

router.get("/", async (req, res) => {
  const entries = await Entry.find(await rowFilter(req.user, req.query)).sort("-time").populate(rowNames);
  res.json(entries.map(entryView));
});

export default router;

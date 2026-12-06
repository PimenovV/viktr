import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isPreviewBuild } from "../lib/preview-flag.js";

const dir = path.dirname(fileURLToPath(import.meta.url));

function loadJson(name) {
  return JSON.parse(readFileSync(path.join(dir, name), "utf8"));
}

const live = loadJson("specializations.live.json");
const preview = loadJson("specializations.preview.json");

export default isPreviewBuild() ? preview : live;

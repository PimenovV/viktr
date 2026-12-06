import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));

export default JSON.parse(readFileSync(path.join(dir, "portfolio.preview.json"), "utf8"));

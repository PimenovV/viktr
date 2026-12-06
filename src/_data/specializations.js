import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));

export default JSON.parse(readFileSync(path.join(dir, "specializations.preview.json"), "utf8"));

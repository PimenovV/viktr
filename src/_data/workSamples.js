import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const synthesia = JSON.parse(
  readFileSync(path.join(dir, "samples", "synthesia.json"), "utf8"),
);

const LANGS = ["en", "cs", "ru"];

const pages = [];
for (const sample of synthesia) {
  for (const lang of LANGS) {
    pages.push({
      ...sample,
      lang,
      permalink: `/${lang}/samples/${sample.slug}/`,
      langSwitch: {
        en: `/en/samples/${sample.slug}/`,
        cs: `/cs/samples/${sample.slug}/`,
        ru: `/ru/samples/${sample.slug}/`,
      },
    });
  }
}

export default {
  synthesia,
  pages,
};

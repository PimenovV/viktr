export function isPreviewBuild() {
  return ["1", "true", "yes"].includes(String(process.env.PREVIEW || "").toLowerCase());
}

export function deepMerge(base, over) {
  if (over === undefined || over === null) {
    return base;
  }
  if (Array.isArray(over) || typeof over !== "object") {
    return over;
  }
  const source = base && typeof base === "object" && !Array.isArray(base) ? base : {};
  const out = { ...source };
  for (const [key, value] of Object.entries(over)) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      source[key] &&
      typeof source[key] === "object" &&
      !Array.isArray(source[key])
    ) {
      out[key] = deepMerge(source[key], value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

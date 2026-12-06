const usage = new Map();
let tipCount = 0;

export function resetTermUsage() {
  usage.clear();
  tipCount = 0;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isWordChar(ch) {
  return Boolean(ch) && /[\p{L}\p{N}_]/u.test(ch);
}

function isInsideHtml(text, index) {
  const open = text.lastIndexOf("<", index);
  const close = text.lastIndexOf(">", index);
  return open > close;
}

function findAlias(search, alias, from) {
  const needle = alias.toLowerCase();
  let start = from;
  while (start < search.length) {
    const index = search.indexOf(needle, start);
    if (index === -1) {
      return -1;
    }
    const before = index === 0 ? "" : search[index - 1];
    const afterIndex = index + alias.length;
    const after = afterIndex >= search.length ? "" : search[afterIndex];
    if (!isWordChar(before) && !isWordChar(after) && !isInsideHtml(search, index)) {
      return index;
    }
    start = index + 1;
  }
  return -1;
}

function usageKey(pageUrl, section, lang) {
  return `${pageUrl}::${section}::${lang}`;
}

function popoverBody(entry, lang, label) {
  const name = String(label || "").trim();
  const definition = String(entry.definition?.[lang] || entry.definition?.en || "").trim();
  const lead = String(entry.leads?.[lang]?.[name] || entry.leads?.en?.[name] || "").trim();
  if (lead) {
    const leadText = /[.!?…]$/.test(lead) ? lead : `${lead}.`;
    return name ? `${name}: ${leadText} ${definition}` : `${leadText} ${definition}`;
  }
  if (!name) {
    return definition;
  }
  if (!definition) {
    return name;
  }
  if (definition.toLowerCase().startsWith(name.toLowerCase())) {
    return definition;
  }
  return `${name}: ${definition}`;
}

export function renderTerm(terms, id, lang, display) {
  const entry = terms[id];
  if (!entry) {
    return escapeHtml(display || id);
  }
  tipCount += 1;
  const tipId = `term-tip-${id}-${tipCount}`;
  const label = display || entry.title[lang] || id;
  const body = popoverBody(entry, lang, label);
  return (
    `<span class="term">` +
    `<button type="button" class="term-trigger" aria-expanded="false" aria-describedby="${tipId}" data-term-trigger data-term="${escapeHtml(id)}">` +
    `<span class="term-text">${escapeHtml(label)}</span>` +
    `<span class="term-dot" aria-hidden="true"></span>` +
    `</button>` +
    `<span class="term-popover" id="${tipId}" popover="manual" role="tooltip">` +
    `<span class="term-popover-body">${escapeHtml(body)}</span>` +
    `</span>` +
    `</span>`
  );
}

export function termifyAll(terms, text, lang) {
  const source = String(text ?? "");
  if (!source) {
    return "";
  }
  const search = source.replace(/\u00a0/g, " ").toLowerCase();
  const matches = [];
  const used = new Set();

  for (const [id, entry] of Object.entries(terms)) {
    if (entry.auto === false || used.has(id)) {
      continue;
    }
    const aliases = [...(entry.aliases?.[lang] || entry.aliases?.en || [])].sort(
      (a, b) => b.length - a.length,
    );
    for (const alias of aliases) {
      const index = findAlias(search, alias, 0);
      if (index >= 0) {
        matches.push({ id, start: index, end: index + alias.length });
        used.add(id);
        break;
      }
    }
  }

  matches.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const chosen = [];
  for (const match of matches) {
    const overlaps = chosen.some((item) => !(match.end <= item.start || match.start >= item.end));
    if (overlaps) {
      continue;
    }
    chosen.push(match);
  }

  let out = "";
  let cursor = 0;
  for (const match of chosen) {
    out += escapeHtml(source.slice(cursor, match.start));
    out += renderTerm(terms, match.id, lang, source.slice(match.start, match.end));
    cursor = match.end;
  }
  out += escapeHtml(source.slice(cursor));
  return out;
}

export function termifyText(terms, text, section, lang, pageUrl, skipIds = []) {
  const source = String(text ?? "");
  if (!source) {
    return "";
  }
  const key = usageKey(pageUrl, section || "page", lang || "en");
  if (!usage.has(key)) {
    usage.set(key, new Set());
  }
  const seen = usage.get(key);
  const skip = new Set(skipIds || []);
  skip.forEach((id) => seen.add(id));
  const search = source.replace(/\u00a0/g, " ").toLowerCase();
  const matches = [];

  for (const [id, entry] of Object.entries(terms)) {
    if (entry.auto === false || seen.has(id) || skip.has(id)) {
      continue;
    }
    const aliases = [...(entry.aliases?.[lang] || entry.aliases?.en || [])].sort(
      (a, b) => b.length - a.length,
    );
    for (const alias of aliases) {
      const index = findAlias(search, alias, 0);
      if (index >= 0) {
        matches.push({ id, start: index, end: index + alias.length });
        break;
      }
    }
  }

  matches.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const chosen = [];
  for (const match of matches) {
    const overlaps = chosen.some((item) => !(match.end <= item.start || match.start >= item.end));
    if (overlaps) {
      continue;
    }
    chosen.push(match);
    seen.add(match.id);
  }
  chosen.sort((a, b) => a.start - b.start);

  let out = "";
  let cursor = 0;
  for (const match of chosen) {
    out += escapeHtml(source.slice(cursor, match.start));
    out += renderTerm(terms, match.id, lang, source.slice(match.start, match.end));
    cursor = match.end;
  }
  out += escapeHtml(source.slice(cursor));
  return out;
}

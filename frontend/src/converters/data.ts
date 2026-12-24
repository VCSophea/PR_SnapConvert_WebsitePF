import type { Format } from "@/config/formats";
import { ConvertError } from "./types";

type Row = Record<string, unknown>;
const isObject = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);

async function parse(text: string, source: Format): Promise<unknown> {
  switch (source) {
    case "json":
      return JSON.parse(text);
    case "yaml": {
      const { parseAllDocuments } = await import("yaml");
      const docs = parseAllDocuments(text);
      if (!Array.isArray(docs)) return null;
      const broken = docs.find((doc) => doc.errors.length);
      if (broken) throw broken.errors[0];
      const values = docs.map((doc) => doc.toJS({ maxAliasCount: 100 }));
      return values.length === 1 ? values[0] : values;
    }
    case "xml": {
      const { XMLParser, XMLValidator } = await import("fast-xml-parser");
      if (XMLValidator.validate(text) !== true) throw new Error("xml");
      return new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, ignoreDeclaration: true, ignorePiTags: true }).parse(text);
    }
    default: {
      const { default: Papa } = await import("papaparse");
      const { data, errors, meta } = Papa.parse<Row>(text, { header: true, skipEmptyLines: "greedy", delimiter: source === "tsv" ? "\t" : "" });
      if (!meta.fields?.length || errors.some((e) => e.type === "Quotes")) throw new Error("csv");
      return data;
    }
  }
}

/** The list inside the data: itself, or the longest one it holds, e.g. {"orders": [...]}. */
function findRows(value: unknown, depth = 0): unknown[] {
  if (Array.isArray(value)) return value;
  if (!isObject(value) || depth > 4) return [value];
  const lists = Object.values(value).map((v) => (Array.isArray(v) ? v : isObject(v) ? findRows(v, depth + 1) : [])).filter((l) => l.length > 1);
  return lists.sort((a, b) => b.length - a.length)[0] ?? [value];
}

function flatten(row: unknown, prefix = "", out: Row = {}): Row {
  if (!isObject(row)) return { [prefix || "value"]: Array.isArray(row) ? JSON.stringify(row) : row };
  for (const [key, value] of Object.entries(row)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (isObject(value)) flatten(value, name, out);
    else out[name] = Array.isArray(value) ? JSON.stringify(value) : value;
  }
  return out;
}

/** XML names can't start with a digit or contain spaces. */
const xmlNames = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(xmlNames)
  : isObject(value) ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k.startsWith("@") || k === "#text" ? k : k.trim().replace(/[^\p{L}\p{M}\p{N}_.-]/gu, "_").replace(/^(?![\p{L}_])/u, "_"), xmlNames(v)]))
  : value;

async function write(value: unknown, target: Format): Promise<string> {
  switch (target) {
    case "json":
      return `${JSON.stringify(value, null, 2)}\n`;
    case "yaml":
      return (await import("yaml")).stringify(value);
    case "xml": {
      const { XMLBuilder } = await import("fast-xml-parser");
      const named = xmlNames(value);
      const single = isObject(named) && Object.keys(named).length === 1 && !Array.isArray(Object.values(named)[0]);
      const root = single ? named : { root: Array.isArray(named) ? { item: named } : named };
      return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: "@", format: true, suppressEmptyNode: true }).build(root)}`;
    }
    default: {
      const { default: Papa } = await import("papaparse");
      const rows = findRows(value).map((row) => flatten(row));
      const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
      const csv = Papa.unparse({ fields: columns, data: rows.map((row) => columns.map((c) => row[c] ?? "")) }, { delimiter: target === "tsv" ? "\t" : "," });
      return `\ufeff${csv}\r\n`; // the first character makes Excel show every language correctly
    }
  }
}

const types: Partial<Record<Format, string>> = { json: "application/json", yaml: "application/yaml", xml: "application/xml", csv: "text/csv", tsv: "text/tab-separated-values", html: "text/html" };

export async function convertData(file: File, source: Format, target: Format): Promise<Blob> {
  const text = (await file.text()).replace(/^\ufeff/, "");
  try {
    if (source === "md") {
      const { marked } = await import("marked");
      const title = /^#\s+(.+)$/m.exec(text)?.[1] ?? file.name;
      const safe = title.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
      const html = `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n<title>${safe}</title>\n</head>\n<body>\n${await marked.parse(text)}</body>\n</html>\n`;
      return new Blob([html], { type: types.html });
    }
    return new Blob([await write(await parse(text, source), target)], { type: types[target] });
  } catch {
    throw new ConvertError("damaged");
  }
}

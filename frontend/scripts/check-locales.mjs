// Compares every locale file with en.json: same keys, same list lengths, same {placeholders}.
import { readdirSync, readFileSync } from "node:fs";

const dir = new URL("../src/locales/", import.meta.url);
const read = (file) => JSON.parse(readFileSync(new URL(file, dir), "utf8"));
const flatten = (value, path = "") =>
  typeof value === "string"
    ? [[path, value]]
    : Object.entries(value).flatMap(([key, child]) => flatten(child, path ? `${path}.${key}` : key));
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();

const english = new Map(flatten(read("en.json")));
let problems = 0;
const report = (file, message) => (problems++, console.error(`${file}: ${message}`));

for (const file of readdirSync(dir).filter((name) => name !== "en.json")) {
  const other = new Map(flatten(read(file)));
  for (const [key, text] of english) {
    if (!other.get(key)) report(file, `missing ${key}`);
    else if (placeholders(text) !== placeholders(other.get(key))) report(file, `different placeholders in ${key}`);
  }
  for (const key of other.keys()) if (!english.has(key)) report(file, `unknown ${key}`);
}
if (problems) process.exit(1);
console.log("All locale files match en.json.");

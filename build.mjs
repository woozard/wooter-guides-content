// Builds guides.json, the file wooter.com/guides reads its content from.
// Run: node build.mjs   Then commit and push. wooter.com picks it up within about ten minutes.
// Run: node build.mjs --check   Writes nothing. Fails when the guides.json on disk is not exactly what the sources build,
//                               or when wooter.com would refuse it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { feedProblems, isPath } from "./check.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const order = JSON.parse(fs.readFileSync(path.join(here, "order.json"), "utf8"));
const extras = JSON.parse(fs.readFileSync(path.join(here, "extras.json"), "utf8"));
const problems = [];
const internal = isPath;

const guides = order.map((slug) => {
  const guide = JSON.parse(fs.readFileSync(path.join(here, "src", `${slug}.json`), "utf8"));
  if (guide.slug !== slug) problems.push(`${slug}: slug in file is ${guide.slug}`);
  if (/[–—]/.test(JSON.stringify(guide))) problems.push(`${slug}: has a long dash`);
  for (const link of [guide.cta, ...(guide.links ?? [])]) {
    if (!internal(link?.href)) problems.push(`${slug}: link "${link?.label}" must be a path on wooter.com`);
  }
  if (guide.price && !internal(guide.price.path)) problems.push(`${slug}: price path must be a path on wooter.com`);
  // Links out to the guide sites are never published to wooter.com.
  return { ...guide, related: [] };
});

const files = fs.readdirSync(path.join(here, "src")).map((name) => name.replace(/\.json$/, ""));
for (const slug of files) if (!order.includes(slug)) problems.push(`${slug}: in src but not in order.json`);
if (new Set(order).size !== order.length) problems.push("order.json lists a slug twice");

const out = path.join(here, "guides.json");
const checkOnly = process.argv.includes("--check");
const rawOnDisk = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : null;
let onDisk = null;
try { onDisk = rawOnDisk === null ? null : JSON.parse(rawOnDisk); } catch { problems.push("guides.json: the file on disk is not JSON"); }
const feed = { version: 1, updated: new Date().toISOString().slice(0, 10), guides, ...extras };
const text = JSON.stringify(feed);
// wooter.com refuses the whole file when one check fails, so nothing that fails is written.
problems.push(...feedProblems(feed, Buffer.byteLength(text)));

// The file on disk must be, byte for byte, what the sources build. Only the date at the top may differ:
// it is the day of the build, so the comparison keeps the date the file on disk carries.
const same = onDisk !== null && typeof onDisk === "object" && rawOnDisk === JSON.stringify({ ...feed, updated: onDisk.updated });
if (checkOnly && !same) problems.push("guides.json is out of date: run node build.mjs and commit the result");
// The file on disk is also checked as it is, with its own date and its real size.
if (checkOnly && onDisk !== null) problems.push(...feedProblems(onDisk, Buffer.byteLength(rawOnDisk)).map((text) => `guides.json on disk: ${text}`));

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}

if (!checkOnly) fs.writeFileSync(out, text);
console.log(`guides.json: ${guides.length} guides, ${Math.round(Buffer.byteLength(text) / 1024)} KB${checkOnly ? ", up to date and passes every check" : ""}`);

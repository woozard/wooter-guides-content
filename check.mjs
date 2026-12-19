// The same checks wooter.com runs on guides.json before it serves it (guideFeed.ts in the store).
// wooter.com refuses the whole file when one check fails, so the file is checked here before it is published.
// Run: node check.mjs   Checks the guides.json on disk and lists every problem.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_BYTES = 2 * 1024 * 1024;
const MIN_GUIDES = 40;
const DAY_MS = 24 * 60 * 60 * 1000;
const PHOTO_HOMES = [
  "https://apparel-media.s3-accelerate.amazonaws.com/",
  "https://wooter-organizations.s3-accelerate.amazonaws.com/",
  "https://s3-us-west-2.amazonaws.com/wooter-organizations/",
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isPlain = (v) => !/[<>]/.test(v);
const isText = (max) => (v) => typeof v === "string" && v.length > 0 && v.length <= max && isPlain(v);
const isCell = (v) => typeof v === "string" && v.length <= 400 && isPlain(v);
const isList = (v, each, max) => Array.isArray(v) && v.length <= max && v.every(each);
export const isSlug = (v) => typeof v === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v);
export const isPath = (v) =>
  typeof v === "string" && v.length <= 200 && /^\/(?:[a-z0-9_-][a-z0-9_.-]*(?:\/[a-z0-9_-][a-z0-9_.-]*)*\/?)?$/.test(v);
const isPhotoKey = (key) =>
  /^[A-Za-z0-9_%+-][A-Za-z0-9_.%+-]*(?:\/[A-Za-z0-9_%+-][A-Za-z0-9_.%+-]*)*$/.test(key) && !/%(?:2e|2f|5c)/i.test(key);
export const isPhoto = (v) =>
  typeof v === "string" && v.length <= 400 && PHOTO_HOMES.some((home) => v.startsWith(home) && isPhotoKey(v.slice(home.length)));
const isAmount = (v) => typeof v === "string" && /^\d{1,5}(\.\d{1,2})?$/.test(v);
export const isDay = (v) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const time = Date.parse(`${v}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === v && time >= Date.UTC(2020, 0, 1) && time <= Date.now() + DAY_MS;
};
const isLongDay = (v) => {
  const found = typeof v === "string" ? /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(v) : null;
  const month = found ? MONTHS.indexOf(found[1]) + 1 : 0;
  return month > 0 && isDay(`${found[3]}-${String(month).padStart(2, "0")}-${found[2].padStart(2, "0")}`);
};

const short = isText(200);
const line = isText(700);
const passage = isText(3000);
const isLink = (v) => isRecord(v) && short(v.label) && isPath(v.href);
const COMPANY_FIELDS = ["name", "bestFor", "price", "minimum", "leadTime", "offer", "limits"];
const isTable = (v) =>
  isRecord(v) && isList(v.head, isCell, 8) && v.head.length > 0 && isList(v.rows, (row) => isList(row, isCell, 8), 60) &&
  v.rows.every((row) => row.length === v.head.length) && (v.note === undefined || line(v.note));

/** Every check a guide fails, as "field: what is wrong". Empty when the guide is fine. */
const guideProblems = (g) => {
  if (!isRecord(g)) return ["is not an object"];
  const out = [];
  const need = (ok, text) => { if (!ok) out.push(text); };
  need(isSlug(g.slug), "slug: lowercase words joined by single dashes");
  need(short(g.title), "title: 1 to 200 characters, no < or >");
  need(short(g.metaTitle), "metaTitle: 1 to 200 characters, no < or >");
  need(line(g.metaDescription), "metaDescription: 1 to 700 characters, no < or >");
  need(line(g.keywords), "keywords: 1 to 700 characters, no < or >");
  need(isDay(g.updated), "updated: a real day written YYYY-MM-DD, not in the future");
  need(line(g.summary), "summary: 1 to 700 characters, no < or >");
  need(isList(g.answer, passage, 6) && g.answer.length > 0, "answer: 1 to 6 passages of up to 3,000 characters, no < or >");
  need(isLink(g.cta), "cta: a label and a path on wooter.com (one leading slash, no //, no . or .. step)");
  need(Array.isArray(g.companies) && g.companies.length <= 12, "companies: at most 12");
  (Array.isArray(g.companies) ? g.companies : []).forEach((c, i) =>
    need(isRecord(c) && COMPANY_FIELDS.every((k) => line(c[k])), `companies[${i}]: each of ${COMPANY_FIELDS.join(", ")} must be 1 to 700 characters, no < or >`));
  need(Array.isArray(g.sections) && g.sections.length <= 20, "sections: at most 20");
  (Array.isArray(g.sections) ? g.sections : []).forEach((s, i) => {
    if (!isRecord(s)) return need(false, `sections[${i}]: is not an object`);
    need(short(s.heading), `sections[${i}].heading: 1 to 200 characters, no < or >`);
    need(isList(s.paragraphs, passage, 12), `sections[${i}].paragraphs: at most 12 passages of up to 3,000 characters, no < or >`);
    need(s.items === undefined || isList(s.items, line, 120), `sections[${i}].items: at most 120 lines of up to 700 characters, no < or >`);
    need(s.table === undefined || isTable(s.table), `sections[${i}].table: up to 8 columns and 60 rows, every row as wide as the head, cells up to 400 characters, no < or >`);
  });
  need(Array.isArray(g.faq) && g.faq.length <= 20, "faq: at most 20");
  (Array.isArray(g.faq) ? g.faq : []).forEach((q, i) =>
    need(isRecord(q) && line(q.question) && passage(q.answer), `faq[${i}]: question up to 700 characters, answer up to 3,000, no < or >`));
  need(Array.isArray(g.links) && g.links.length <= 20, "links: at most 20");
  (Array.isArray(g.links) ? g.links : []).forEach((l, i) =>
    need(isLink(l), `links[${i}]: a label and a path on wooter.com (one leading slash, no //, no . or .. step)`));
  need(line(g.sources), "sources: 1 to 700 characters, no < or >");
  if (g.price !== undefined) {
    const p = g.price;
    need(isRecord(p) && short(p.label), "price.label: 1 to 200 characters, no < or >");
    need(isRecord(p) && isPath(p.path), "price.path: a path on wooter.com (one leading slash, no //, no . or .. step)");
    need(isRecord(p) && isAmount(p.t1) && isAmount(p.t10) && isAmount(p.t51), "price.t1, t10, t51: amounts as text, like 49.99");
    need(isRecord(p) && isLongDay(p.checked), 'price.checked: a real day written like "December 3, 2026", not in the future');
  }
  if (g.generator !== undefined) {
    const n = g.generator;
    need(isRecord(n) && short(n.label) && short(n.button) && isList(n.first, short, 200) && isList(n.second, short, 200) && n.first.length > 0 && n.second.length > 0,
      "generator: a label, a button and two lists of 1 to 200 words");
  }
  return out;
};

/** Every reason wooter.com would refuse this file. Empty when it would be served. */
export const feedProblems = (feed, bytes) => {
  const out = [];
  if (bytes > MAX_BYTES) out.push(`file: ${bytes} bytes is over the ${MAX_BYTES} byte limit`);
  if (!isRecord(feed)) return [...out, "file: is not an object"];
  if (feed.version !== 1) out.push("version: must be 1");
  if (feed.updated !== undefined && !isDay(feed.updated)) out.push("updated: a real day written YYYY-MM-DD, not in the future");
  if (!Array.isArray(feed.guides) || feed.guides.length > 500) return [...out, "guides: a list of at most 500 guides"];
  feed.guides.forEach((g, i) => guideProblems(g).forEach((text) => out.push(`${isRecord(g) && g.slug ? g.slug : `guides[${i}]`}: ${text}`)));
  const slugs = feed.guides.map((g) => (isRecord(g) ? g.slug : undefined));
  [...new Set(slugs.filter((slug, i) => slugs.indexOf(slug) !== i))].forEach((slug) => out.push(`${slug}: the slug is used more than once`));
  const removed = feed.removed ?? [];
  if (!isList(removed, isSlug, 500)) out.push("removed: a list of at most 500 slugs");
  const categoryGuides = feed.categoryGuides ?? {};
  if (!isRecord(categoryGuides)) out.push("categoryGuides: is not an object");
  else if (Object.keys(categoryGuides).length > 200) out.push("categoryGuides: at most 200 categories");
  else for (const [slug, list] of Object.entries(categoryGuides)) {
    if (!isSlug(slug) || !isList(list, isSlug, 12)) out.push(`categoryGuides.${slug}: a category slug with at most 12 guide slugs`);
  }
  const photos = feed.photos ?? {};
  if (!isRecord(photos)) out.push("photos: is not an object");
  else if (Object.keys(photos).length > 500) out.push("photos: at most 500 photos");
  else for (const [key, photo] of Object.entries(photos)) {
    if (!isPath(key)) out.push(`photos: "${key}" is not a path on wooter.com`);
    if (!isPhoto(photo)) out.push(`photos: the photo for "${key}" is not in Wooter's photo storage`);
  }
  if (Array.isArray(removed) && feed.guides.length - removed.length < MIN_GUIDES) out.push(`guides: fewer than ${MIN_GUIDES} would be left, which wooter.com reads as a broken file`);
  return out;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "guides.json");
  const raw = fs.readFileSync(file);
  let feed = null;
  let problems;
  try { feed = JSON.parse(raw.toString("utf8")); problems = feedProblems(feed, raw.length); } catch { problems = ["file: is not JSON"]; }
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
  console.log(`${path.basename(file)}: ${feed.guides.length} guides, ${Math.round(raw.length / 1024)} KB, passes every check wooter.com runs`);
}

// Fails when a page shows a visitor an em-dash, typed or as an entity.
//
// The em-dash is the most recognisable sign of machine-written copy. Rewrite
// the sentence with a comma, a colon, parentheses or two short sentences.
// Adapted from juto-website's scripts/check-copy.mjs.
//
// Attribute values (alt text, the meta description, Open Graph tags) are
// checked too, because visitors and link previews read them.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = "public";
const DASH = /\u2014|&mdash;|&#8212;|&#x2014;/gi;

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith(".html") ? [path] : [];
  });
}

const problems = [];
for (const file of htmlFiles(ROOT)) {
  // Scripts, styles and HTML comments are never read by a visitor.
  const text = readFileSync(file, "utf8")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  text.split("\n").forEach((line, index) => {
    for (const match of line.matchAll(DASH)) {
      const at = match.index;
      problems.push(`${file}:${index + 1}: ...${line.slice(Math.max(0, at - 60), at + 40).trim()}...`);
    }
  });
}

if (problems.length > 0) {
  console.error("check-copy: em-dashes in visitor-facing copy. Rewrite these sentences:");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log("check-copy: no em-dashes in visitor-facing copy.");

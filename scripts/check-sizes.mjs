// Fails when public/ holds something Cloudflare Pages would reject or should
// never serve.
//
// Pages refuses a deploy with any file over 25 MiB or more than 20,000 files.
// The old PHP site kept 50 MB Photoshop files next to the pages, so design
// sources, masters and server-side code are refused outright: audio belongs
// in the R2 bucket (see README), sources in Google Drive.
import { readdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const ROOT = "public";
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_FILES = 20_000;
const FORBIDDEN = new Set([".psd", ".ai", ".wav", ".aif", ".aiff", ".flac", ".mp3", ".m4a", ".php", ".zip", ".map"]);

function allFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? allFiles(path) : [path];
  });
}

const files = allFiles(ROOT);
const problems = [];

if (files.length > MAX_FILES) {
  problems.push(`${files.length} files in ${ROOT}/; Cloudflare Pages allows ${MAX_FILES}.`);
}
for (const file of files) {
  const { size } = statSync(file);
  if (size > MAX_FILE_BYTES) {
    problems.push(`${file} is ${(size / 1024 / 1024).toFixed(1)} MiB; Cloudflare Pages rejects files over 25 MiB.`);
  }
  if (FORBIDDEN.has(extname(file).toLowerCase())) {
    problems.push(`${file} should not be deployed. Put audio in the R2 bucket and design sources in Google Drive.`);
  }
}

if (problems.length > 0) {
  console.error("check-sizes:");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
const total = files.reduce((sum, file) => sum + statSync(file).size, 0);
console.log(`check-sizes: ${files.length} files, ${(total / 1024).toFixed(0)} KiB in ${ROOT}/, all within limits.`);

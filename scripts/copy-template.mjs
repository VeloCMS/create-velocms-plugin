#!/usr/bin/env node
/**
 * Copies the plugin scaffold template (src/template/**) into dist/template/
 * after `tsc` compiles src/cli.ts -> dist/cli.js.
 *
 * `tsc` only emits compiled .ts -> .js output; it never copies the template
 * tree (which is data, not TypeScript source — package.json/.eslintrc.json/
 * .gitignore/.npmignore/*.template files). cli.js resolves the template
 * directory relative to its own location at runtime
 * (join(__dirname, "template")), so the copied tree must land inside dist/
 * — the only directory the published `files` whitelist ("dist", "README.md")
 * actually ships.
 *
 * Plain ESM + built-in `fs`/`path` only — no build-tool dependency needed
 * for a package this small. Mirrors packages/n8n-nodes-velocms/scripts/copy-assets.js.
 */
import { existsSync, mkdirSync, readdirSync, copyFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, "..");
const SRC_TEMPLATE_DIR = join(ROOT_DIR, "src", "template");
const DEST_TEMPLATE_DIR = join(ROOT_DIR, "dist", "template");

/** @param {string} src @param {string} dest */
function copyDir(src, dest) {
  mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    if (entry.isDirectory()) {
      count += copyDir(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
      count += 1;
    }
  }
  return count;
}

if (!existsSync(SRC_TEMPLATE_DIR)) {
  console.error(`copy-template: source template dir not found at ${SRC_TEMPLATE_DIR}`);
  process.exit(1);
}

// Clean first — a plain copy would leave stale files behind across rebuilds
// (e.g. a template file renamed/removed in src/ would otherwise linger
// forever in dist/template/, since copyFileSync only ever adds/overwrites).
rmSync(DEST_TEMPLATE_DIR, { recursive: true, force: true });

const copied = copyDir(SRC_TEMPLATE_DIR, DEST_TEMPLATE_DIR);

if (copied === 0) {
  console.error("copy-template: zero files copied — template dir is empty?");
  process.exit(1);
}

console.log(`copy-template: copied ${copied} files to dist/template/`);

#!/usr/bin/env node
/**
 * Fails when server-only secret names or secret-looking values appear in the
 * client bundle (.next/static). Run after `next build`.
 *
 * To test with real-looking values, build with canary secrets, e.g.:
 *   ANTHROPIC_API_KEY=sk-ant-canary SUPABASE_SECRET_KEY=sb_secret_canary npm run build
 *   npm run check:secrets
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), ".next", "static");
const patterns = [/ANTHROPIC_API_KEY/, /SUPABASE_SECRET_KEY/, /sk-ant-[A-Za-z0-9_-]+/, /sb_secret_[A-Za-z0-9_-]+/];

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

let files = 0;
const findings = [];
try {
  for (const file of walk(root)) {
    if (!/\.(js|css|html|json|txt)$/.test(file)) continue;
    files += 1;
    const content = readFileSync(file, "utf8");
    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match) findings.push(`${file}: ${match[0]}`);
    }
  }
} catch (error) {
  console.error(`Could not read ${root}. Run "npm run build" first.`, error.message);
  process.exit(2);
}

if (findings.length) {
  console.error("Possible secrets in client bundle:\n" + findings.join("\n"));
  process.exit(1);
}
console.log(`No server secrets found in ${files} client bundle files.`);

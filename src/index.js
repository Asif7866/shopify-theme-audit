import { readdir, readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { clean, lineAt } from './parse.js';
import { fileRules, themeRules } from './rules.js';

const DIRS = ['layout', 'templates', 'sections', 'snippets', 'blocks', 'assets'];
const ORDER = { error: 0, warning: 1, info: 2 };

async function load(root) {
  const files = [];
  for (const dir of DIRS) {
    if (!existsSync(join(root, dir))) continue;
    for (const e of await readdir(join(root, dir), { withFileTypes: true, recursive: true })) {
      if (!e.isFile()) continue;
      const full = join(e.parentPath ?? e.path, e.name);
      const path = full.slice(join(root, '/').length).replaceAll('\\', '/');
      const file = { path, size: (await stat(full)).size };
      if (path.endsWith('.liquid')) file.liquid = clean(await readFile(full, 'utf8'));
      files.push(file);
    }
  }
  return files;
}

export async function audit(root, { ignore = [] } = {}) {
  if (!existsSync(join(root, 'layout', 'theme.liquid'))) {
    throw new Error(`Not a Shopify theme (layout/theme.liquid not found): ${root}`);
  }
  const files = await load(root);
  const issues = [];
  for (const rule of fileRules) {
    if (ignore.includes(rule.id)) continue;
    for (const f of files) {
      if (!f.liquid) continue;
      for (const hit of rule.check(f.liquid, f)) {
        issues.push({ rule: rule.id, category: rule.category, severity: rule.severity, file: f.path, line: lineAt(f.liquid, hit.index), message: rule.message });
      }
    }
  }
  for (const rule of themeRules) {
    if (ignore.includes(rule.id)) continue;
    for (const hit of rule.check(files)) {
      issues.push({ rule: rule.id, category: rule.category, severity: rule.severity, file: hit.file, line: null, message: hit.message });
    }
  }
  issues.sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
  const counts = { error: 0, warning: 0, info: 0 };
  for (const i of issues) counts[i.severity]++;
  return { filesScanned: files.length, counts, issues };
}

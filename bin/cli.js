#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { audit } from '../src/index.js';

const HELP = `Usage: shopify-theme-audit [path] [options]

  --json              Print JSON
  --ignore <rule>     Skip a rule (repeatable)
  --fail-on <level>   Exit 1 on: error (default), warning, never
  -h, --help          Show help`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean' },
      ignore: { type: 'string', multiple: true },
      'fail-on': { type: 'string', default: 'error' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(HELP);
  } else {
    const failOn = values['fail-on'];
    if (!['error', 'warning', 'never'].includes(failOn)) throw new Error(`Unknown --fail-on level: ${failOn}`);
    const result = await audit(resolve(positionals[0] ?? '.'), { ignore: values.ignore });
    const { counts, issues, filesScanned } = result;
    if (values.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      for (const i of issues) {
        console.log(`${i.severity.padEnd(8)}${i.file}${i.line ? `:${i.line}` : ''}  ${i.message}  [${i.rule}]`);
      }
      console.log(`${issues.length ? '\n' : ''}${filesScanned} files scanned: ${counts.error} errors, ${counts.warning} warnings, ${counts.info} info`);
    }
    if ((failOn !== 'never' && counts.error) || (failOn === 'warning' && counts.warning)) process.exitCode = 1;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
}

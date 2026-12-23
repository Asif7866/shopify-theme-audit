import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { audit } from '../src/index.js';

const HEAD = `<title>{{ page_title }}</title><meta name="description" content="x"><link rel="canonical" href="{{ canonical_url }}">
<meta name="viewport" content="width=device-width"><meta property="og:title" content="x">{{ product | structured_data }}`;

async function run(files, opts) {
  const root = await mkdtemp(join(tmpdir(), 'audit-'));
  for (const [p, body] of Object.entries({ 'layout/theme.liquid': HEAD, ...files })) {
    await mkdir(dirname(join(root, p)), { recursive: true });
    await writeFile(join(root, p), body);
  }
  return audit(root, opts);
}
const ids = (r) => r.issues.map((i) => i.rule);

test('clean theme has no issues', async () => assert.deepEqual(ids(await run({})), []));

test('empty layout reports every missing SEO tag', async () => {
  assert.equal(ids(await run({ 'layout/theme.liquid': '<html></html>' })).filter((i) => i.startsWith('missing-')).length, 6);
});

test('image rules report the right line', async () => {
  const r = await run({ 'sections/a.liquid': '\n\n<img src="x">' });
  assert.deepEqual(ids(r).sort(), ['img-alt', 'img-dimensions']);
  assert.equal(r.issues[0].line, 3);
});

test('">" inside Liquid does not end a tag', async () => {
  const r = await run({ 'sections/a.liquid': `<img {% if a > 1 %}class="b"{% endif %} src="x" alt="{{ a | default: '>' }}" width="1" height="1">` });
  assert.deepEqual(ids(r), []);
});

test('comments, schema and raw are ignored', async () => {
  const r = await run({ 'sections/a.liquid': '{% comment %}<img>{% endcomment %}<!-- <img> -->{% schema %}{"a":"<img>"}{% endschema %}{%- raw -%}<img>{%- endraw -%}' });
  assert.deepEqual(ids(r), []);
});

test('scripts: blocking, deferred, module, third party', async () => {
  const s = (a) => `<script src="{{ 'a.js' | asset_url }}" ${a}></script>`;
  assert.deepEqual(ids(await run({ 'sections/a.liquid': s('') })), ['blocking-script']);
  assert.deepEqual(ids(await run({ 'sections/a.liquid': s('defer') + s('async') + s('type="module"') })), []);
  assert.deepEqual(ids(await run({ 'sections/a.liquid': '<script async src="https://x.com/a.js"></script>' })), ['third-party-script']);
  assert.deepEqual(ids(await run({ 'sections/a.liquid': "{{ 'a.js' | asset_url | script_tag }}" })), ['script-tag-filter']);
});

test('Liquid rules', async () => {
  const r = await run({ 'snippets/a.liquid': "{% include 'x' %}{{ i | img_url: '1x' }}{% for p in collections.all.products %}{% for a in b %}{% for c in d %}{% endfor %}{% endfor %}{% endfor %}" });
  assert.deepEqual(ids(r).sort(), ['all-products-loop', 'deprecated-img-url', 'deprecated-include', 'nested-loop']);
});

test('large assets and --ignore', async () => {
  const files = { 'assets/big.js': 'x'.repeat(200 * 1024) };
  assert.deepEqual(ids(await run(files)), ['large-asset']);
  assert.deepEqual(ids(await run(files, { ignore: ['large-asset'] })), []);
});

test('rejects a folder that is not a theme', async () => {
  await assert.rejects(audit(tmpdir()), /Not a Shopify theme/);
});

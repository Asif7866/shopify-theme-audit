import { attr, findTags, hasAttr } from './parse.js';

const matches = (src, re) => [...src.matchAll(re)].map((m) => ({ index: m.index }));

// Per-file rules: check(src, file) returns [{ index, message? }]
export const fileRules = [
  {
    id: 'img-alt', category: 'seo', severity: 'error',
    message: '<img> has no alt attribute. Use alt="" if it is decorative.',
    check: (s) => findTags(s, 'img').filter((t) => !hasAttr(t.text, 'alt')),
  },
  {
    id: 'img-dimensions', category: 'speed', severity: 'warning',
    message: '<img> has no width/height, which can cause layout shift (CLS).',
    check: (s) => findTags(s, 'img').filter((t) => !hasAttr(t.text, 'width') || !hasAttr(t.text, 'height')),
  },
  {
    id: 'blocking-script', category: 'speed', severity: 'error',
    message: 'Render-blocking <script src>. Add defer or async.',
    check: (s) => findTags(s, 'script').filter((t) =>
      hasAttr(t.text, 'src') && !hasAttr(t.text, 'defer') && !hasAttr(t.text, 'async') &&
      attr(t.text, 'type') !== 'module'),
  },
  {
    id: 'script-tag-filter', category: 'speed', severity: 'error',
    message: 'The script_tag filter outputs a render-blocking script. Use <script src defer>.',
    check: (s) => matches(s, /\|\s*script_tag\b/g),
  },
  {
    id: 'third-party-script', category: 'speed', severity: 'info',
    message: 'Hardcoded third-party script. Check that it is still needed.',
    check: (s) => findTags(s, 'script').filter((t) => {
      const src = attr(t.text, 'src');
      return src && /^(https?:)?\/\//.test(src) && !/^(https?:)?\/\/cdn\.shopify\.com\//.test(src);
    }),
  },
  {
    id: 'deprecated-include', category: 'speed', severity: 'warning',
    message: '{% include %} is deprecated. Use {% render %}.',
    check: (s) => matches(s, /\{%-?\s*include\s/g),
  },
  {
    id: 'deprecated-img-url', category: 'speed', severity: 'warning',
    message: 'img_url is deprecated. Use image_url with a width.',
    check: (s) => matches(s, /\|\s*img_url\b/g),
  },
  {
    id: 'all-products-loop', category: 'speed', severity: 'warning',
    message: "Looping over collections.all is slow on large catalogs.",
    check: (s) => matches(s, /\bfor\s+\w+\s+in\s+collections(\.all|\[['"]all['"]\])\.products/g),
  },
  {
    id: 'nested-loop', category: 'speed', severity: 'warning',
    message: 'Loops nested 3 or more levels deep. Liquid render time multiplies.',
    check: (s) => {
      let depth = 0;
      const hits = [];
      for (const m of s.matchAll(/\{%-?\s*(for|endfor)\b/g)) {
        if (m[1] === 'endfor') depth = Math.max(0, depth - 1);
        else if (++depth === 3) hits.push({ index: m.index });
      }
      return hits;
    },
  },
];

const KB = 1024;
const LIMITS = { '.js': 100 * KB, '.css': 100 * KB };

// Theme-wide rules: check(files) returns [{ file, message }]
export const themeRules = [
  {
    id: 'large-asset', category: 'speed', severity: 'warning',
    check: (files) => files.flatMap((f) => {
      const ext = f.path.match(/^assets\/.*?(\.js|\.css)$/)?.[1];
      return ext && f.size > LIMITS[ext]
        ? [{ file: f.path, message: `${Math.round(f.size / KB)} KB uncompressed (limit ${LIMITS[ext] / KB} KB).` }]
        : [];
    }),
  },
  ...[
    ['missing-title', 'error', /<title[\s>]/i, 'No <title> tag found in the theme.'],
    ['missing-meta-description', 'error', /<meta[^>]*name=["']description["']/i, 'No meta description found in the theme.'],
    ['missing-canonical', 'error', /rel=["']canonical["']/i, 'No canonical link found in the theme.'],
    ['missing-viewport', 'error', /name=["']viewport["']/i, 'No viewport meta tag found in the theme.'],
    ['missing-open-graph', 'warning', /property=["']og:/i, 'No Open Graph tags found in the theme.'],
    ['missing-product-schema', 'warning', /\|\s*structured_data\b|["']@type["']\s*:\s*["']Product(Group)?["']/i, 'No Product structured data found in the theme.'],
  ].map(([id, severity, re, message]) => ({
    id, severity, category: 'seo',
    check: (files) => files.some((f) => f.liquid && re.test(f.liquid))
      ? [] : [{ file: 'layout/theme.liquid', message }],
  })),
];

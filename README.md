# shopify-theme-audit

A zero-dependency CLI that scans a Shopify theme for speed, SEO and accessibility problems, with file and line numbers.

## Usage

Requires Node 20+.

```sh
git clone https://github.com/Asif7866/shopify-theme-audit
node shopify-theme-audit/bin/cli.js path/to/theme
```

| Option | Effect |
|---|---|
| `--json` | Print JSON |
| `--ignore <rule>` | Skip a rule (repeatable) |
| `--fail-on <level>` | Exit 1 on `error` (default), `warning` or `never` |

Exit code 2 means the scan itself failed.

## Rules

| Rule | Severity | Finds |
|---|---|---|
| `img-alt` | error | `<img>` without `alt` |
| `blocking-script` | error | `<script src>` without `defer`, `async` or `type="module"` |
| `script-tag-filter` | error | `script_tag` filter |
| `missing-title`, `missing-meta-description`, `missing-canonical`, `missing-viewport` | error | Missing head tags |
| `img-dimensions` | warning | `<img>` without `width` and `height` |
| `deprecated-include` | warning | `{% include %}` |
| `deprecated-img-url` | warning | `img_url` filter |
| `all-products-loop` | warning | Loops over `collections.all` |
| `nested-loop` | warning | Loops nested 3+ levels |
| `large-asset` | warning | JS or CSS over 100 KB uncompressed |
| `missing-open-graph`, `missing-product-schema` | warning | Missing sharing tags or Product schema |
| `third-party-script` | info | Hardcoded external scripts |

## Limits

This is static analysis: it does not load the store or measure Core Web Vitals. Tags inside `{% liquid %}` blocks and scripts injected by apps are not checked. For full Liquid linting, use Shopify's [Theme Check](https://shopify.dev/docs/storefronts/themes/tools/theme-check) alongside it.

## Contributing

Rules live in `src/rules.js`. Add a rule, add a test, run `npm test`, open a pull request.

## License

MIT

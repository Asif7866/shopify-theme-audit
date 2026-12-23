const blank = (s) => s.replace(/[^\n]/g, ' ');

// Blank out non-rendered regions but keep offsets, so line numbers stay correct.
export function clean(src) {
  for (const tag of ['comment', 'doc', 'schema', 'raw']) {
    src = src.replace(
      new RegExp(`\\{%-?\\s*${tag}\\s*-?%\\}[\\s\\S]*?\\{%-?\\s*end${tag}\\s*-?%\\}`, 'g'),
      blank
    );
  }
  return src.replace(/\{%-?\s*#[\s\S]*?%\}/g, blank).replace(/<!--(?!\[if)[\s\S]*?-->/g, blank);
}

// Find <name ...> tags. A ">" inside Liquid or a quoted value does not end the tag.
export function findTags(src, name) {
  const out = [];
  const open = new RegExp(`<${name}(?=[\\s>/])`, 'gi');
  let m;
  while ((m = open.exec(src))) {
    let i = open.lastIndex;
    let quote = '';
    while (i < src.length) {
      const two = src.slice(i, i + 2);
      if (two === '{{' || two === '{%') {
        const end = src.indexOf(two === '{{' ? '}}' : '%}', i + 2);
        if (end === -1) break;
        i = end + 2;
        continue;
      }
      const c = src[i];
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
      i++;
    }
    out.push({ index: m.index, text: src.slice(m.index, i + 1) });
    open.lastIndex = i;
  }
  return out;
}

export const hasAttr = (tag, name) => new RegExp(`[\\s"'}]${name}(?=[\\s=>/]|$)`, 'i').test(tag);

export const attr = (tag, name) => {
  const m = tag.match(new RegExp(`[\\s"'}]${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[1] ?? m[2]) : null;
};

export function lineAt(src, index) {
  let n = 1;
  for (let i = src.indexOf('\n'); i !== -1 && i < index; i = src.indexOf('\n', i + 1)) n++;
  return n;
}

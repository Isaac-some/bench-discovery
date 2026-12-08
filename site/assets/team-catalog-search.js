export const norm = (s) =>
  String(s || '')
    .normalize('NFKC')
    .toLowerCase();
export const canonicalPublisher = (value) => ({ anthropic: 'anthropics' })[norm(value)] || norm(value);
function namesEntity(row, words, paths) {
  // Match complete, literal names. Removing "-mcp" identifies related wrappers for normal browsing
  // but must not turn such a wrapper into an exact match for an underlying tool.
  const names = [row.displayName, row.literalName];
  const phrase = ' ' + words.join(' ') + ' ';
  if (names.some((name) => /[a-z]/.test(name) && phrase.includes(' ' + name + ' '))) return true;
  return paths.some((path) => row.projectPaths.includes(path) && names.includes(path.split('/').at(-1)));
}
export function pageValues(query) {
  const read = (key, fallback, max) => {
    const s = query.get(key);
    if (!s) return fallback;
    if (!/^\d+$/.test(s) || !Number.isSafeInteger(Number(s)) || Number(s) < 1)
      throw Object.assign(new Error('页码或条数无效'), { status: 400 });
    return Math.min(Number(s), max);
  };
  return { page: read('page', 1, Number.MAX_SAFE_INTEGER), limit: read('limit', 24, 100) };
}
export function slicePage(rows, { page, limit }) {
  return rows.slice((page - 1) * limit, page * limit);
}

export function queryResources(data, query, page = pageValues(query)) {
  const q = norm(query.get('q')).trim();
  if (q.length > 300) throw Object.assign(new Error('搜索词最长 300 字'), { status: 400 });
  const kind = query.get('kind'),
    source = query.get('source');
  // Keep literal package IDs and repository paths whole; Chinese descriptions may directly follow a name.
  const terms = q.match(/\p{Script=Han}+|[^\s\p{Script=Han}]+/gu) || [];
  const paths = terms.filter((term) => /^@?[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)+$/u.test(term));
  const words = terms.filter((term) => !paths.includes(term));
  const author = words.length > 1 && !paths.length ? canonicalPublisher(words[0]) : '';
  const nameTerms = words.slice(1);
  const authorQuery =
    !!author &&
    data.items.some(
      (row) =>
        row.publisher === author &&
        (!kind || row.item.kind === kind) &&
        nameTerms.every((term) => row.title.includes(term) || row.product.includes(term)),
    );
  const facets = ['capability', 'scenario', 'access', 'evidence']
    .map((key) => [key, query.get(key)])
    .filter(([, value]) => value);
  const matches = [],
    named = [];
  const mixed = /\p{Script=Han}/u.test(q) && /[a-z]/.test(q);
  for (const row of data.items) {
    if (
      (kind && kind !== row.item.kind) ||
      (source && !row.sourceIds.has(source)) ||
      !facets.every(([key, value]) => row.item.facets[key].includes(value)) ||
      !paths.every((path) => row.projectPaths.some((p) => p === path || p.startsWith(path + '/')))
    )
      continue;
    const matchesAuthor = authorQuery && row.publisher === author;
    if (
      authorQuery &&
      !matchesAuthor &&
      !words.every((t) => row.title.includes(t) || row.product.includes(t))
    )
      continue;
    const productTerms = matchesAuthor ? nameTerms : words;
    const productQuery = productTerms.join(' ');
    const unmatched = productTerms.filter((t) => !row.text.includes(t) && !row.product.includes(t) && !row.translated.includes(t));
    const score = q
      ? Number(matchesAuthor) * 5 +
        Number(row.title === productQuery || row.product === productQuery) * 30 +
        Number(row.official && (row.title.includes(productQuery) || row.product === productQuery)) * 20 +
        Number(row.title.startsWith(productQuery) || row.product.startsWith(productQuery)) * 4 +
        productTerms.filter((t) => row.title.includes(t)).length
      : 0;
    if (!unmatched.length) {
      matches.push({ item: row.item, score });
    } else if (
      mixed &&
      unmatched.every((t) => /^\p{Script=Han}+$/u.test(t)) &&
      namesEntity(row, productTerms, paths)
    ) {
      // A name identifies a resource even when its catalog describes the requested use in another language.
      // Do not infer the requested capability, or substitute a similarly named wrapper.
      named.push({ item: { ...row.item, matchBasis: 'identity' }, score });
    }
  }
  if (!matches.length) matches.push(...named);
  if (q) matches.sort((a, b) => b.score - a.score);
  return {
    ...data.metadata,
    ...page,
    total: matches.length,
    items: slicePage(matches, page).map((row) => row.item),
  };
}

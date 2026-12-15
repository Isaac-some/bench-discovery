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

// Keep explicitly named entities and literal queries precise. For a Chinese request,
// allow the same actions and objects to occur in separate sentences of a verified guide.
function requestTerms(q) {
  if (q.length<4 || !/^\p{Script=Han}+$/u.test(q) || /不|禁|避免|排除|无需|不能|拒绝|不要/u.test(q)) return [];
  // ICU splits 标注 and 文档 into individual characters in short queries.
  // Keep them intact so the action cannot disappear from a fallback match.
  const segmenter = new Intl.Segmenter('zh',{granularity:'word'});
  const segments = q.split(/(标注|打标|标框|抽帧|文档|质检)/u)
    .flatMap((part,i)=>i%2 ? [part] : Array.from(segmenter.segment(part),s=>s.segment));
  const terms = [...new Set(segments.filter(s=>
    s.length>1 && !/^(?:请问|需要|帮我|怎么|如何|可以|能否|希望|一个|转成|转换成|转换为|提取成|进行|通过|适配到|用于|一下|做成)$/u.test(s)))];
  return terms.length>=2 ? terms : [];
}

export function queryResources(data, query, page = pageValues(query), trialPreview) {
  const q = norm(query.get('q')).trim();
  if (q.length > 300) throw Object.assign(new Error('搜索词最长 300 字'), { status: 400 });
  const id = query.get('id');
  const status = query.get('status');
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
  const harness = item => item.id.startsWith('harness:') || item.aliases?.some(id=>id.startsWith('harness:'));
  const matches = [],
    named = [];
  const concepts = requestTerms(q);
  // For a whole-scene lookup use the same label displayed on a reviewed card.
  // Extra constraints, exclusions and named packages still require a text match.
  const scene = /^(?:视频(?:内容|片段)?(?:标注|打标)|标注视频)$/.test(q) ? '视频标注' :
    /^(?:(?:图片|图像|照片)(?:标注|打标)|标注(?:图片|图像|照片))$/.test(q) ? '图像标注' : '';
  const mixed = /\p{Script=Han}/u.test(q) && /[a-z]/.test(q);
  for (const row of data.items) {
    if (
      (id && row.item.id !== id && !row.item.aliases?.includes(id)) ||
      (kind && (kind === 'harness' ? !harness(row.item) : kind !== row.item.kind)) ||
      (status === 'pending' && row.item.reviewState === 'reviewed') ||
      (status === 'ready' && row.item.reviewState !== 'reviewed') ||
      (['tested','blocked','failed'].includes(status) && row.item.trial?.status !== status) ||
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
    } else if (scene && row.item.reviewState==='reviewed' && row.item.order?.scene===scene) {
      matches.push({item:row.item,score:-1});
    } else if (!scene && concepts.length && row.item.profile?.status==='accepted' &&
      concepts.every(t=>row.text.includes(t))) {
      matches.push({item:row.item,score:-1});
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
  const trial = query.get('sort') === 'trial' && trialPreview?.(matches,!!q);
  return {
    ...data.metadata,
    ...page,
    ...(trial ? {preview:trial.preview} : {}),
    total: matches.length,
    items: slicePage(trial ? trial.matches : matches, page).map(({item},i) => ({...item, position:(page.page-1)*page.limit+i+1})),
  };
}

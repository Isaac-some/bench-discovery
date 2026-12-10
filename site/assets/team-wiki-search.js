const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
const stop = new Set(
  '需要 希望 一个 能够 可以 帮我 完成 进行 通过 得到 结果 是否 以及 方案 使用 怎么 我们 哪些 查询 试试 优先 寻找 适合 进行 给我 相关 要求 能力 验证 输入 输出 给出 来做 材料 工作 查找 处理 支持 我想 如何 的是 和 给'.split(
    ' ',
  ),
);
for (const term of 'find only the its and with for from does mention into exact phrase source cite documentation please could should this that you your when using are help can'.split(
  ' ',
))
  stop.add(term);
const synonymGroups = [
  ['OCR', '文字识别', '文字转录', '扫描件', 'optical character recognition'],
  ['PDF', '文档解析', 'document parsing', '文档文本提取'],
  ['小模型', '轻量模型', '轻量级模型'],
  ['架构', 'architecture', '架构设计'],
  ['循环', 'loop', '迭代'],
  ['知识蒸馏', 'knowledge distillation'],
  ['检索', 'retrieval', 'rag'],
  ['结果重排', '重排', 'reranking', 'reranker'],
  ['转写', 'transcription', 'ASR'],
];
export const textOf = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase();
export function termsFor(query) {
  const normalized = textOf(query);
  const words = [...segmenter.segment(normalized)]
    .filter((s) => s.isWordLike && s.segment.length > 1 && !stop.has(s.segment))
    .map((s) => s.segment);
  for (const group of synonymGroups)
    if (group.some((t) => normalized.includes(textOf(t)))) words.push(...group.map(textOf));
  return [...new Set(words)].slice(0, 40);
}
export function rankWiki(searchable, requestedQuery, terms, stages, citationFilter, librarySearch = false) {
  const typeTests = Object.entries({
    model: /模型|\bmodels?\b/i,
    mcp: /\bmcp\b/i,
    skill: /技能|\bskills?\b/i,
    api: /\bapi\b/i,
    paper: /论文|学术文献/,
    architecture: /架构/,
    rule: /规则|校验机制/,
    loop: /循环/,
    tool: /工具|发行包|软件包|\bpypi\b|\btools?\b/i,
  });
  const typeHint = requestedQuery.replace(/(?:不需要|不要|无需|排除)[^，,。；;\n]*/gu, '');
  const requestedKinds = typeTests
    .filter(([, pattern]) => pattern.test(typeHint))
    .map(([kind]) => kind);
  // Preserve an explicitly named package/model/version rather than matching just “agent” or “PDF”.
  const identifiers = Array.from(typeHint.matchAll(/\b[A-Za-z][\w]*[-_][\w.-]*\d[\w.-]*\b/g), (m) =>
    textOf(m[0]),
  );
  const specifiedPublisher =
    typeHint.match(/([A-Za-z][A-Za-z0-9_.-]{2,})\s*(?:的)?官方\s*MCP/i)?.[1] ||
    typeHint.match(/([A-Za-z][A-Za-z0-9_.-]{2,})\s*(?:发布|维护|开发)的[^，。；;\n]{0,55}\bMCP\b/i)?.[1];
  const onlyPyPI = /\bpypi\b/i.test(typeHint);
  const namespace = textOf(typeHint).match(/(?:^|\s)([a-z0-9_.-]+\/[a-z0-9_.-]+)(?:\s|$)/)?.[1];
  const qualifiedId = (id) => textOf(id).split(':').at(-1).replace(/^io\.github\./, '');
  const matchesPath = (id, path) => id === path || id.startsWith(path + '/');
  let fullPath = null;
  if (namespace && (typeHint.includes(namespace) || searchable.some(({ p }) => matchesPath(qualifiedId(p.id), namespace)))) {
    fullPath = namespace;
    const leaf = textOf(typeHint).replace(namespace, '').trim();
    const qualifiedLeaf = namespace + '/' + leaf;
    if (leaf && searchable.some(({ p }) => qualifiedId(p.id) === qualifiedLeaf)) fullPath = qualifiedLeaf;
  }
  const tokens = new Set(termsFor(typeHint));
  const properNames = new Set(
    searchable
      .filter(
        (r) =>
          /^[a-z][a-z0-9.-]{3,}$/.test(r.title) &&
          tokens.has(r.title) &&
          (/[a-z][A-Z]|[a-zA-Z]\d/.test(r.p.name) || (onlyPyPI && r.p.id.startsWith('pypi:'))),
      )
      .map((r) => r.title),
  );
  const strictMeasurement =
    /(?:只(?:接受|考虑|认可|要)|仅(?:接受|考虑|限|认可))[^。！\n]{0,80}(?:团队|本地|内部)[^。！\n]{0,35}(?:实测|评测)|同(?:一)?版本团队实测/u.test(
      requestedQuery,
    );
  const smallOnly = typeHint.includes('小模型') || typeHint.includes('轻量模型');
  const count = new Map(terms.map((t) => [t, 0]));
  // Match English words at word boundaries. “strict” inside “districts” has no bearing on validation.
  const asciiWords = new Map(
    terms.filter((t) => /^[a-z][a-z0-9]*$/.test(t)).map((t) =>
      [t, new RegExp('(?:^|[^a-z0-9])' + t + '(?:s|es)?(?=$|[^a-z0-9])')]),
  );
  const pool = [];
  for (const row of searchable) {
    if (citationFilter && !row.p.citations.some(citationFilter)) continue;
    if (fullPath && !matchesPath(qualifiedId(row.p.id), fullPath)) continue;
    if (
      row.p.kind === 'source' &&
      !/信源|来源检测|抓取|采集/u.test(requestedQuery) &&
      row.title !== textOf(requestedQuery)
    )
      continue;
    if (identifiers.length && !identifiers.some((id) => row.text.includes(id))) continue;
    if (
      properNames.size &&
      ![...properNames].some((name) => row.title.includes(name) || textOf(row.p.id).includes(name))
    )
      continue;
    if (onlyPyPI && row.p.kind === 'tool' && !row.p.id.startsWith('pypi:')) continue;
    if (
      specifiedPublisher &&
      row.p.kind === 'mcp' &&
      qualifiedId(row.p.id).split('/')[0] !== textOf(specifiedPublisher)
    )
      continue;
    const namedMeasurement = librarySearch && row.p.kind === 'measurement' && requestedQuery.trim().length >= 4 &&
      row.title.includes(textOf(requestedQuery.trim()));
    if (requestedKinds.length && !requestedKinds.includes(row.p.kind) && !namedMeasurement) continue;
    if (smallOnly && row.p.kind === 'model' && !row.p.tags?.includes('小模型')) continue;
    const matched = terms.filter((t) => asciiWords.has(t) ? asciiWords.get(t).test(row.text) : row.text.includes(t));
    if (matched.length) {
      for (const t of matched) count.set(t, count.get(t) + 1);
      pool.push({ row, matched, score: 0 });
    }
  }
  const exact = pool.filter((entry) => entry.row.title === textOf(requestedQuery));
  if (exact.length) {
    pool.splice(0, pool.length, ...exact);
    stages.push({
      name: '名称核对',
      detail: '完整名称命中 ' + exact.length + ' 页，仅在精确同名的不同来源或版本之间选择。',
    });
  } else {
    // A maintainer followed by a documented method name identifies that specific manual entry.
    const namedMethod = pool.filter(({row}) => {
      if (!['architecture', 'rule', 'loop'].includes(row.p.kind)) return false;
      const method = row.title.split(' · ')[0];
      const query = textOf(typeHint).trim();
      const prefix = textOf(row.p.citations[0].source) + ' ' + method;
      return query === prefix || query.startsWith(prefix + ' ');
    });
    if (namedMethod.length) {
      pool.splice(0, pool.length, ...namedMethod);
      stages.push({ name: '文档归属核对', detail: '查询同时给出了维护方和文档中的方法名。' });
    }
  }
  for (const entry of pool) {
    for (const token of entry.matched)
      entry.score +=
        Math.log(1 + searchable.length / count.get(token)) * (entry.row.title.includes(token) ? 5 : 1);
    if (entry.row.title === textOf(requestedQuery)) entry.score += 50;
  }
  pool.sort((a, b) => b.score - a.score || a.row.p.id.localeCompare(b.row.p.id));
  return { pool, requestedKinds, identifiers, properNames, strictMeasurement };
}

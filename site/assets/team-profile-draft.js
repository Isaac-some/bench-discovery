// Extract only explicit project values. Each proposal links back to the submitted sentence.
const percent = '(100(?:\\.0+)?|\\d{1,2}(?:\\.\\d+)?)\\s*[%％]';
const target = new RegExp(
  '(?:目标(?:正确率|准确率|通过率|水平)?|期望(?:正确率|准确率|通过率)?)(?:是|为|达到|达|约|[:：])?\\s*' +
    percent,
);
const minimum = [
  new RegExp(
    '(?:最低(?:正确率|准确率|通过率)?|不得低于|不能低于|不少于|不低于|合格线)(?:是|为|[:：])?\\s*' +
      percent,
  ),
  new RegExp('低于\\s*' + percent + '\\s*(?:不接受|不合格|淘汰|不通过)'),
];
const weight = new RegExp('权重(?:是|为|占|[:：])?\\s*' + percent);
function matches(clauses, patterns) {
  const values = clauses.flatMap((clause) =>
    patterns.flatMap((pattern) => {
      const match = clause.match(pattern);
      return match ? [Number(match[1])] : [];
    }),
  );
  return [...new Set(values)];
}
export function extractProjectDraft(materials, capabilities) {
  const items = new Map(),
    hardConditions = [];
  for (const { fileName, text } of materials) {
    for (const raw of text.split(/[。！？!?；;\n]+/u)) {
      const quote = raw.trim();
      if (!quote) continue;
      const sentences = quote.split(/[,，]/u);
      const incompatible = /延迟|耗时|误差|召回率|精确率|F1\b|准确率提升|增长|目标降低|百分点/i.test(
        quote,
      );
      let active = null;
      for (const sentence of sentences) {
        const clause = sentence.trim();
        if (!clause) continue;
        if (/不要求|不需要|并非必须|无需|备选示例|例如|去年|上次|原方案|当前实测/.test(clause)) {
          active = null;
          continue;
        }
        const ids = capabilities.filter((c) =>
          [c.id, c.name, ...(c.aliases || [])].some((term) =>
            clause.toLowerCase().includes(term.toLowerCase()),
          ),
        );
        if (ids.length) {
          active = ids.length === 1 ? ids[0].id : null;
          for (const c of ids) {
            if (!items.has(c.id))
              items.set(c.id, { capabilityId: c.id, label: c.name, sources: [], clauses: [] });
            const item = items.get(c.id);
            if (!item.sources.some((s) => s.fileName === fileName && s.quote === quote))
              item.sources.push({ fileName, quote });
          }
        }
        if (
          !ids.length &&
          /必须|不得|禁止|只允许|只能/.test(clause) &&
          !/低于|高于|[%％]|权重/.test(clause) &&
          /离线|联网|本地运行|外网|外部服务|外发|数据出境|私有化/.test(clause)
        ) {
          hardConditions.push({ condition: clause, fileName, quote });
          active = null;
        }
        if (active && !incompatible) items.get(active).clauses.push(clause);
      }
    }
  }
  const axes = [...items.values()].map(({ clauses, ...axis }) => {
    // A latency target, F1 or recall cannot become a pass-rate threshold.
    const proposed = {
      targetPercent: matches(clauses, [target]),
      minPercent: matches(clauses, minimum),
      weight: matches(clauses, [weight]),
    };
    const conflicts = Object.keys(proposed).filter((key) => proposed[key].length > 1);
    return {
      ...axis,
      ...Object.fromEntries(
        Object.entries(proposed).map(([key, list]) => [key, list.length === 1 ? list[0] : null]),
      ),
      conflicts,
    };
  });
  return { axes, hardConditions };
}

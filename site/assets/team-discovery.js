import { lowCostEntry, lowCostPanel, readLowCostEvidence } from './team-low-cost.js';
import { readSportsEvidence, sportsPanel } from './team-flash-sports.js';
import { readHarnessResults } from './team-harness-results.js';
import { harnesses, harnessPanel, matchesHarness } from './team-harnesses.js';
import { wikiRoute } from './team-wiki-page.js';
const kinds = {
  model: '模型',
  mcp: 'MCP',
  skill: 'Skill',
  tool: '工具',
  api: 'API',
  paper: '论文',
  architecture: '架构',
  rule: '规则',
  loop: '循环',
};
const statuses = {
  parsed: '已解析',
  failed: '检测失败',
  unconfigured: '缺少配置',
  partial: '部分可读',
  document: '文档可读',
  archived: '历史快照',
  unavailable: '暂不可用',
};
const signs = {
  model: '◈',
  mcp: '⌘',
  skill: '✳',
  tool: '⌬',
  api: '⇄',
  paper: '▤',
  architecture: '▦',
  rule: '≡',
  loop: '⟳',
};
const fmt = new Intl.NumberFormat('zh-CN');
const num = (v) => fmt.format(Number(v) || 0);
const dateLabel = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' });
const day = (v) =>
  !v || !Number.isFinite(Date.parse(v))
    ? '日期未记录'
    : String(v).length === 10
      ? v
      : dateLabel.format(new Date(v));
const endpoint = '/api/team/discovery';
function route(options = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options)) {
    if (value && !(key === 'page' && value === 1)) params.set(key, value);
  }
  return '#/discover' + (params.size ? '?' + params : '');
}
function link(url) {
  try {
    const u = new URL(url);
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : '';
  } catch {
    return '';
  }
}
function origin(item) {
  return item.origin === 'archived' ? '历史收录' : '本次采集';
}
function emblem(kind) {
  return (
    '<span aria-hidden="true" class="ds-emblem ds-emblem-' +
    (Object.hasOwn(kinds, kind) ? kind : 'tool') +
    '">' +
    (signs[kind] || '◇') +
    '</span>'
  );
}
function pager(result, options, esc) {
  const pages = Math.ceil(result.total / result.limit);
  if (pages < 2) return '';
  const page = result.page;
  return (
    '<nav class="ds-pages" aria-label="分页">' +
    (page > 1 ? '<a href="' + esc(route({ ...options, page: page - 1 })) + '">← 上一页</a>' : '') +
    '<span>第 ' +
    num(page) +
    ' / ' +
    num(pages) +
    ' 页</span>' +
    (page < pages ? '<a href="' + esc(route({ ...options, page: page + 1 })) + '">下一页 →</a>' : '') +
    '</nav>'
  );
}
function summary(item, lang) {
  if (lang === 'original') return item.description || '来源未提供简介。';
  return item.descriptionZh || item.description || '来源未提供简介。';
}

function evidenceRows(item, esc) {
  const seen = new Set();
  const rows = (item.observations || []).flatMap(observation => {
    const url = link(observation.url);
    const resourceUrl = link(observation.resourceUrl);
    const key = JSON.stringify([observation.source, observation.version, url, resourceUrl]);
    if (seen.has(key) || !url) return [];
    seen.add(key);
    const evidence = resourceUrl && resourceUrl !== url
      ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">查看证据 ↗</a>'
      : '';
    return ['<li><a target="_blank" rel="noopener noreferrer" href="' + esc(resourceUrl || url) + '">' +
      esc(observation.source || item.source) + ' ↗</a><span>' +
      esc([observation.version, observation.observedAt && day(observation.observedAt)].filter(Boolean).join(' · ')) +
      '</span>' + evidence + '</li>'];
  });
  return rows.length ? '<details class="ds-detail-drawer"><summary>出处与版本 <small>' +
    num(rows.length) + '</small></summary><ul>' + rows.join('') + '</ul></details>' : '';
}
function itemInfo(item, esc) {
  const src = link(item.url);
  const harness = harnesses.find(h => item.observations?.some(o => o.id === 'harness:' + h.id));
  return (
    '<div class="ds-detail">' +
    emblem(item.kind) +
    '<strong>' +
    esc(kinds[item.kind]) +
    '</strong>' +
    '<div class="ds-detail-summary"><span>' +
    esc(({translated: '中文译文', source: '来源简介', name: '名称释义', metadata: '目录信息'})[item.descriptionZhKind] || '资源说明') +
    '</span><p>' + esc(summary(item)) + '</p></div>' +
    (item.description && item.description !== summary(item)
      ? '<details class="ds-detail-drawer"><summary>查看来源原文</summary><p dir="auto">' + esc(item.description) + '</p></details>'
      : '') +
    evidenceRows(item, esc) +
    '<dl>' +
    [
      ['信源', item.source],
      ['服务标识', item.catalogQualifier],
      ['匹配依据', item.matchBasis === 'identity' ? '名称命中，查询中的用途待核对' : ''],
      ['推荐依据', item.featuredReason],
      ['收录判断', item.contentReview?.reason || item.contentReview?.fact],
      ['规范内操作数', item.contentReview?.operationCount],
      [
        '已核对的操作示例',
        item.contentReview?.example &&
          item.contentReview.example.method.toUpperCase() + ' ' + item.contentReview.example.path,
      ],
      ['版本', item.version],
      ['收录复评', { reviewed: '已通过', archived: '历史线索', pending: '待复核' }[item.reviewState]],
      [origin(item), day(item.observedAt)],
      item.metric ? [item.metric.label, item.metric.value] : [],
      ['标签', item.tags?.join(' · ')],
    ]
      .filter(([label, v]) => label && v != null && v !== '')
      .map(([label, v]) => '<dt>' + esc(label) + '</dt><dd>' + esc(v) + '</dd>')
      .join('') +
    '</dl>' +
    '<div class="ds-tags">' +
    Object.entries(item.facets || {})
      .flatMap(([facet, tags]) =>
        tags.map((t) => '<a href="' + esc(route({ [facet]: t })) + '">' + esc(t) + '</a>'),
      )
      .join('') +
    '</div>' +
    (harness ? '<a class="secondary" href="' + esc(route({view:'harnesses',q:harness.id})) + '">查看框架评测条件</a> ' : '') +
    (item.reviewState === 'reviewed' || !item.reviewState
      ? '<a class="secondary" href="' + esc(wikiRoute(item.id)) + '">查看 Wiki 依据</a> '
      : '') +
    (src
      ? '<a class="primary" href="' +
        esc(src) +
        '" target="_blank" rel="noopener noreferrer">打开原始出处 ↗</a>'
      : '') +
    '</div>'
  );
}
const hotState = (source, item) => source.status === 'retained' ? '沿用上期' :
  ({new:'新上榜', continuing:'持续上榜', baseline:'首次观测'})[item.change];
function hotMetric(source, item) {
  // Older snapshots carry only the upstream ISO timestamp.
  const day = item.eventDay?.slice(5) || (item.eventAt.slice(5,10) + ' UTC');
  if (source.id === 'github') return num(item.stars) + ' 星 · ' + day + ' 创建';
  return '版本 ' + item.version + ' · ' + day + ' 发布';
}
function hotHeader(edition, esc) {
  return '<header class="ds-hot-head"><div><h2>每日热点</h2><time datetime="' + esc(edition.date) + '">' +
    '观测日期 · ' + esc(edition.date) + '</time></div>' +
    '<a href="#/discover?view=daily">查看热点与往期 ↗</a></header>';
}
export function dailyHighlights(sources) {
  const picked = sources.map(s => s.items[0]);
  if (sources.some((s,i) => s.status === 'ok' && picked[i]?.change === 'new')) return picked;
  // Keep a continuing leader while surfacing the highest-ranked newcomer in one stream.
  for (const i of [1,0]) {
    const source = sources[i];
    const fresh = source?.status === 'ok' && source.items.find(item => item.change === 'new');
    if (fresh) { picked[i] = fresh; break; }
  }
  return picked;
}
function hotCard(source, item, i, esc) {
  return '<a class="ds-pick ds-pick-' + i + ' ds-hot-card" href="' + esc(link(item.url)) +
    '" target="_blank" rel="noopener noreferrer"><span class="ds-pick-label">' + esc(source.label) +
    ' · ' + esc(hotState(source,item)) + '</span><strong>' + esc(item.title) +
    '</strong><span class="ds-pick-desc">' + esc(hotMetric(source,item)) +
    '</span></a>';
}
function dailyPanel(days, selected, esc) {
  const edition = days.find(d => d.date === selected) || days[0];
  if (!edition) return '<section class="ds-panel pad"><h2>每日热点</h2><p>暂未读到公开热点快照。</p></section>';
  return '<section aria-label="每日热点"><header class="ds-hot-head"><div><h2>每日热点</h2>' +
    '<time>' + esc(edition.date) + ' · 北京时间</time></div><label>查看日期 <select data-hot-date aria-label="查看热点日期">' +
    days.map(d=>'<option' + (d.date === edition.date ? ' selected' : '') + '>' + esc(d.date) + '</option>').join('') +
    '</select></label></header><div class="ds-hot-streams">' + edition.sources.map(source=>{
      const github = source.id === 'github';
      return '<section class="ds-panel"><header class="ds-hot-source"><span>' + esc(source.name) + '</span><h3>' +
        esc(source.label) + '</h3><p>' + (github ? '采样近七天新建、已识别出代码语言的 ai-agent 仓库，按观测时的累计星数排序。' :
        '采样近 24 小时的活跃 MCP 版本，按登记的发布时间排序。') + '</p>' +
        '<small>' + (source.status === 'retained' ? '本期未取得有效记录，沿用 ' + esc(source.observedOn) + ' 的观测。' :
          source.status === 'unavailable' ? '本期暂无有效观测。' :
          '已查 ' + num(source.scanned) + ' 条' + (source.capped ? ' · 本轮达到采样上限' : '') +
          (source.comparedOn ? ' · 对照 ' + esc(source.comparedOn) : ' · 首次建立基线')) +
        '</small></header><ol class="ds-hot-list">' + source.items.map(item => {
          const delta = item.starChange;
          return '<li><div><a href="' + esc(link(item.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(item.title) +
            ' ↗</a><small>' + esc(item.publisher) + '</small></div><p>' + esc(hotMetric(source,item)) +
            ' · <b>' + esc(hotState(source,item)) + '</b>' + (Number.isFinite(delta) ? ' · 较上期 ' +
              (delta > 0 ? '+' : '') + num(delta) + ' 星' : '') + '</p>' +
            (item.description ? '<details><summary>来源说明</summary><p>' + esc(item.description) + '</p></details>' : '') +
            (item.catalogId ? '<a class="ds-hot-catalog" href="' + esc(route({q:github ? item.publisher + '/' + item.title : item.publisher})) +
              '">在目录中查找 →</a>' : '') + '</li>';
        }).join('') + '</ol>' + (source.queryUrl ? '<a class="ds-hot-query" href="' + esc(link(source.queryUrl)) +
          '" target="_blank" rel="noopener noreferrer">查看来源查询 ↗</a>' : '') + '</section>';
    }).join('') + '</div></section>';
}
function featured(items, esc, edition) {
  if (!items.length) return '';
  const highlights = dailyHighlights(edition?.sources || []);
  return (
    (edition ? hotHeader(edition, esc) : '') + '<section class="ds-picks" aria-label="重点推荐">' +
    items
      .slice(0, 3)
      .map((item, i) => {
        if (i && highlights[i - 1])
          return hotCard(edition.sources[i - 1], highlights[i - 1], i, esc);
        const miner = /^(?:opendatalab\/)?mineru$/i.test(item.name);
        const reranker = item.id === 'modelscope:Qwen/Qwen3-Reranker-0.6B';
        const playwright = [
          'mcp-registry:io.github.microsoft/playwright-mcp',
          'playwright-mcp-official',
        ].includes(item.id);
        const title = miner
          ? 'MinerU'
          : reranker
            ? 'Qwen3 Reranker'
            : playwright
              ? 'Playwright MCP'
              : item.name;
        const desc = miner
          ? '把 PDF 中的正文、表格和公式提取为可编辑的结构化内容。'
          : reranker
            ? '为候选文档重排相关性。'
            : playwright
              ? '让 Agent 读取网页，操作浏览器。'
              : item.featuredReason || item.description;
        const label =
          i === 0
            ? '编辑推荐'
            : reranker
              ? '轻量模型 · 0.6B'
              : playwright
                ? '浏览器自动化 · MCP'
                : (kinds[item.kind] || '') + '推荐';
        return (
          '<button type="button" data-item="' +
          esc(item.id) +
          '" class="ds-pick ds-pick-' +
          i +
          '">' +
          '<span class="ds-pick-label">' +
          (i ? '' : '<i></i>') +
          esc(label) +
          '</span>' +
          '<strong>' +
          esc(title) +
          '</strong><span class="ds-pick-desc">' +
          esc(desc || item.source) +
          '</span>' +
          (i === 0 ? '<span class="ds-feature-action">查看收录详情 <b>↗</b></span>' : '') +
          '</button>'
        );
      })
      .join('') +
    '</section>'
  );
}
function publisher(item) {
  const url = link(item.url);
  const parsed = url && new URL(url);
  if (parsed && ['github.com', 'skills.sh', 'huggingface.co', 'modelscope.cn'].includes(parsed.hostname)) {
    const parts = parsed.pathname.split('/').filter(Boolean);
    return parts[0] === 'models' ? parts[1] : parts[0];
  }
  if (item.kind === 'api' && item.id.startsWith('apis-guru:')) return item.id.slice(10);
  return '';
}
function catalog(result, options, ui) {
  const { esc } = ui;
  const filters = Object.entries(kinds).filter(([key]) => result.counts[key] || options.kind === key);
  return (
    '<section class="ds-panel"><header class="ds-section-head"><h2>' +
    (options.q ? '搜索结果' : '资源目录') +
    ' <small>' +
    num(result.total) +
    '</small></h2>' +
    '<div class="ds-catalog-controls"><nav class="ds-language" aria-label="资源说明语言">' +
    [['', '中文'], ['original', '原文']].map(([lang, label]) =>
      '<a href="' + esc(route({...options, lang})) + '"' +
      ((options.lang || '') === lang ? ' aria-current="true"' : '') + '>' + label + '</a>').join('') +
    '</nav><select data-sources aria-label="筛选信源"><option value="">全部信源</option>' +
    result.sources
      .filter((s) => s.count > 0 || s.id === options.source)
      .map(
        (s) =>
          '<option value="' +
          esc(s.id) +
          '" ' +
          (s.id === options.source ? 'selected' : '') +
          '>' +
          esc(s.name) +
          '</option>',
      )
      .join('') +
    '</select></div></header>' +
    Object.entries(options)
      .filter(([k]) => ['capability', 'scenario', 'access', 'evidence'].includes(k))
      .map(
        ([k, v]) =>
          '<a class="ds-active-filter" href="' +
          esc(route({ ...options, [k]: '', page: 1 })) +
          '">' +
          esc(v) +
          ' ×</a>',
      )
      .join('') +
    '<nav class="ds-kinds" aria-label="资源类型">' +
    [['', '全部'], ...filters]
      .map(
        ([k, label]) =>
          '<a href="' +
          esc(route({ ...options, kind: k, page: 1 })) +
          '"' +
          ((!options.kind && !k) || options.kind === k ? ' aria-current="true"' : '') +
          '>' +
          esc(label) +
          '</a>',
      )
      .join('') +
    '</nav>' +
    (result.items.length
      ? '<ul class="ds-rows">' +
        result.items
          .map(
            (item) =>
              '<li><button data-item="' +
              esc(item.id) +
              '">' +
              emblem(item.kind) +
              '<span class="ds-row-copy"><strong>' +
              esc(item.name.trim()) +
              (item.catalogQualifier ? ' <small class="ds-qualifier">' + esc(item.catalogQualifier) + '</small>' : '') +
              '</strong><span>' +
              esc(summary(item, options.lang)) +
              '</span></span><span class="ds-row-meta">' +
              esc(kinds[item.kind] || item.kind) +
              '<small title="' +
              esc(item.source) +
              '">' +
              esc(item.catalogQualifier ? item.source : publisher(item) || item.source) +
              '</small></span><b aria-hidden="true">↗</b></button></li>',
          )
          .join('') +
        '</ul>'
      : '<div class="ds-empty"><h3>没有匹配的资源</h3><p>试试更短的关键词，或移除信源和类型限制。</p><a href="#/discover">查看全部资源 →</a></div>') +
    pager(result, options, esc) +
    '</section>'
  );
}
function boardRows(result, esc) {
  return (
    '<ol class="ds-board-rows">' +
    result.items
      .map((row) => {
        const url = link(row.url);
        return (
          '<li><span class="ds-position">' +
          esc(row.rank ?? '—') +
          '</span><span>' +
          (url
            ? '<a href="' +
              esc(url) +
              '" target="_blank" rel="noopener noreferrer">' +
              esc(row.name) +
              '</a>'
            : esc(row.name)) +
          '</span><b>' +
          esc(row.value ?? '—') +
          '</b></li>'
        );
      })
      .join('') +
    '</ol>'
  );
}
function boardPanel(result, detail, options, esc, full) {
  if (!detail)
    return '<section class="ds-panel"><header class="ds-section-head"><h2>排行榜</h2></header><p class="ds-empty">尚无可展示的榜单快照。</p></section>';
  const board = detail.board;
  return (
    '<section class="ds-panel ds-leader"><header class="ds-section-head"><h2>' +
    (full ? '排行榜' : '榜单速览') +
    '</h2>' +
    (full ? '' : '<a href="' + esc(route({ view: 'boards', board: board.id })) + '">全部榜单 ↗</a>') +
    '</header>' +
    (full
      ? '<label class="ds-board-choose">选择榜单<select data-board>' +
        result.boards
          .map(
            (b) =>
              '<option value="' +
              esc(b.id) +
              '" ' +
              (b.id === board.id ? 'selected' : '') +
              '>' +
              esc([...new Set([b.name, b.cohort, b.version, b.metric].filter(Boolean))].join(' · ')) +
              '</option>',
          )
          .join('') +
        '</select></label>'
      : '') +
    '<div class="ds-board-title"><strong>' +
    esc(board.name) +
    '</strong><span>' +
    esc([board.metric, board.unit].filter(Boolean).join(' · ')) +
    (full ? ' · ' + esc([board.cohort, board.version].filter(Boolean).join(' · ')) : '') +
    '</span></div>' +
    boardRows(detail, esc) +
    '<div class="ds-board-foot"><span>' +
    esc(board.rankBasis || '按同一榜单的公开指标排列') +
    '</span><span>' +
    esc(day(board.observedAt)) +
    '</span></div>' +
    (full
      ? '<div class="ds-board-foot"><span>收录 ' +
        num(detail.total) +
        ' 条 · ' +
        esc(board.source || '') +
        '</span>' +
        (link(board.url)
          ? '<a href="' +
            esc(link(board.url)) +
            '" target="_blank" rel="noopener noreferrer">原始出处 ↗</a>'
          : '') +
        '</div>' +
        pager(detail, { ...options, board: board.id }, esc)
      : '') +
    '</section>'
  );
}
// Icons come from the source page, its navigation mark, or the project's official organization profile.
// The RRC results site uses its text wordmark in its own compact navigation.
const siteIcons = new Set([
  '99franklin.github.io', 'arena.ai', 'artificialanalysis.ai', 'cocodataset.org', 'crfm.stanford.edu',
  'epoch.ai', 'github.com', 'gorilla.cs.berkeley.edu', 'huggingface.co', 'inspect.aisi.org.uk', 'jykoh.com', 'mathvista.github.io',
  'mmmu-benchmark.github.io', 'osworld-v2.xlang.ai', 'rank.opencompass.org.cn', 't3bench.com', 'video-mme.github.io',
]);
function siteList(sites, esc) {
  return '<ul class="ds-site-list">' + sites.map(site => {
    const url = link(site.url);
    if (!url) return '';
    const host = new URL(url).hostname;
    const initials = host === 'rrc.cvc.uab.es' ? 'R.R.C.' : site.name.trim().split(/\s+/).slice(0,2).map(w => w[0]).join('');
    const icon = siteIcons.has(host)
      ? '<img src="' + esc(new URL('./team-site-icons/' + host + '.png', import.meta.url).href) + '" width="24" height="24" loading="lazy" alt="">'
      : '<span>' + esc(initials) + '</span>';
    return '<li><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
      '<span class="ds-site-icon" data-host="' + esc(host) + '" aria-hidden="true">' + icon + '</span><span class="ds-site-copy">' +
      '<strong>' + esc(site.name) + '</strong><small>' + esc(host) + '</small></span>' +
      '<span class="ds-site-open" aria-hidden="true">↗</span></a></li>';
  }).join('') + '</ul>';
}
function sitePanel(result, esc, full) {
  const sites = result.benchmarkSites || [];
  if (!sites.length) return '';
  if (!full) return '<section class="ds-panel ds-site-panel"><header class="ds-section-head"><h2>评测原站</h2>' +
    '<a href="' + route({view:'sites'}) + '">全部 ' + num(sites.length) + ' →</a></header>' +
    siteList(sites.slice(0,6), esc) + '</section>';
  const groups = [['已收录榜单的信源', sites.filter(site => site.boards)], ['其他评测信源', sites.filter(site => !site.boards)]];
  return groups.filter(([,group])=>group.length).map(([title,group]) =>
    '<section class="ds-panel ds-site-panel ds-site-full"><header class="ds-section-head"><h2>' + title +
    ' <small>' + num(group.length) + '</small></h2></header>' + siteList(group, esc) + '</section>').join('');
}
function caseTitle(sample) {
  const query = sample.query || {};
  return (
    [kinds[query.kind], query.q, query.capability, query.evidence].filter(Boolean).join(' · ') || sample.id
  );
}

function roundSummary(round) {
  const review = round.qualityReview;
  if (!review?.samples) return round.review || round.strategy || '';
  const recovered = review.samples.flatMap((sample) => {
    const prior = review.beforeSamples?.find((entry) => entry.id === sample.id);
    return (sample.actual || [])
      .filter((hit) => prior?.missed?.includes(hit.id))
      .map((hit) => (kinds[sample.query?.kind] || '资源') + '「' + (hit.name || sample.query.q) + '」');
  });
  const summary = recovered.length
    ? '本轮补回了' + [...new Set(recovered)].join('、') + '。'
    : '本轮通过 ' + num(review.after?.passedCases) + ' 个固定用例。';
  // Actions tied to a query are evidenced by the samples. Preserve other work, such as tag corrections.
  const labels = new Set(review.samples.map((sample) => sample.id));
  const changes = (review.actions || [])
    .filter((action) => !labels.has(action.split(' · ')[0]))
    .map((action) => action.split('；抽样 ')[0]);
  return [summary, ...changes].join(' ');
}

function roundReview(round, esc, sourceNames) {
  const review = round.qualityReview;
  if (!review) return '';
  const before = review.before || {},
    after = review.after || {};
  const pct = (value) =>
    Number.isFinite(value) ? (value * 100).toFixed(1).replace(/\.0$/, '') + '%' : '—';
  const rows = [
    [
      '通过用例',
      num(before.passedCases) + '/' + num(before.caseCount),
      num(after.passedCases) + '/' + num(after.caseCount),
    ],
    ['精确率', pct(before.precision), pct(after.precision)],
    ['召回率', pct(before.recall), pct(after.recall)],
    ['错收', num(before.noise), num(after.noise)],
    ['漏收', num(before.missed), num(after.missed)],
  ];
  const ids = (values) => values?.map((id) => '<code>' + esc(id) + '</code>').join('') || '无';
  const observed = (sample) => {
    const actual = (sample.actual || [])
      .map((hit) => {
        const url = link(hit.url);
        return (
          '<div>' +
          (url
            ? '<a href="' +
              esc(url) +
              '" target="_blank" rel="noopener noreferrer">' +
              esc(hit.name || hit.id) +
              ' ↗</a>'
            : esc(hit.name || hit.id)) +
          '<code>' +
          esc(hit.id) +
          '</code></div>'
        );
      })
      .join('');
    const misses = sample.missed || [];
    const noise = sample.noise || [];
    return (
      '<dl><dt>实际命中</dt><dd>' +
      (actual || '无匹配') +
      '</dd><dt>错收 ' +
      num(noise.length) +
      '</dt><dd>' +
      ids(noise) +
      '</dd><dt>漏收 ' +
      num(misses.length) +
      '</dt><dd>' +
      ids(misses) +
      '</dd></dl>'
    );
  };
  const cases = (review.samples || [])
    .map((sample) => {
      const prior = review.beforeSamples?.find((c) => c.id === sample.id);
      const outcome = !sample.passed ? '未通过' : prior?.passed ? '保持通过' : '本轮通过';
      const { source, limit } = sample.query || {};
      return (
        '<details class="ds-review-case"><summary><strong>' +
        esc(caseTitle(sample)) +
        '</strong> · ' +
        outcome +
        '</summary><p>' +
        esc(
          [sourceNames.get(source) || source, limit && '核对前 ' + limit + ' 条']
            .filter(Boolean)
            .join(' · '),
        ) +
        '</p><dl><dt>预期 ID</dt><dd>' +
        (sample.expected?.length ? ids(sample.expected) : '预期无匹配') +
        '</dd></dl>' +
        observed(sample) +
        (prior && prior.passed !== sample.passed
          ? '<details><summary>对照调整前结果</summary>' + observed(prior) + '</details>'
          : '') +
        '</details>'
      );
    })
    .join('');
  const examples = (review.actions || []).flatMap((action) => {
    const [, examples] = action.split('；抽样 ');
    return examples ? examples.split('、') : [];
  });
  return (
    '<details class="ds-round-review"><summary>' +
    esc(review.mode === 'archive-replay' ? '存档重放复评' : '本轮在线复评') +
    ' · ' +
    num(after.passedCases) +
    '/' +
    num(after.caseCount) +
    ' 例通过</summary>' +
    '<table><thead><tr><th>固定样本</th><th>调整前</th><th>调整后</th></tr></thead><tbody>' +
    rows.map((r) => '<tr>' + r.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>' +
    (examples.length ? '<p>标签复查样本 · ' + esc(examples.join('、')) + '</p>' : '') +
    (cases
      ? '<details><summary>查看固定用例</summary><div class="ds-review-cases">' + cases + '</div></details>'
      : '') +
    '</details>'
  );
}
function audit(result, esc) {
  const sourceNames = new Map(result.sources.map((source) => [source.id, source.name]));
  return (
    '<section class="ds-panel"><header class="ds-section-head"><h2>召回轮次</h2></header>' +
    (result.rounds.length
      ? '<div class="ds-rounds">' +
        result.rounds
          .map(
            (r) =>
              '<article><h3>第 ' +
              esc(r.round) +
              ' 轮</h3><p>' +
              esc(roundSummary(r)) +
              '</p><small>' +
              esc(day(r.finishedAt)) +
              ' · 新增 ' +
              num(r.added) +
              ' 条</small><p>' +
              esc(
                Object.entries(r.counts || {})
                  .map(([k, v]) => (kinds[k] || k) + ' ' + num(v))
                  .join(' · '),
              ) +
              '</p>' +
              roundReview(r, esc, sourceNames) +
              '</article>',
          )
          .join('') +
        '</div>'
      : '<p class="ds-empty">尚无轮次记录。</p>') +
    '</section><section class="ds-panel"><header class="ds-section-head"><h2>信源检测 <small>' +
    num(result.sources.length) +
    '</small></h2><select data-source-status aria-label="按检测状态筛选"><option value="">全部状态</option>' +
    [...new Set(result.sources.map((s) => s.status || 'pending'))]
      .map((st) => '<option value="' + esc(st) + '">' + esc(statuses[st] || st) + '</option>')
      .join('') +
    '</select></header><ul class="ds-source-list">' +
    result.sources
      .map(
        (s) =>
          '<li data-status="' +
          esc(s.status || 'pending') +
          '"><div><strong>' +
          esc(s.name) +
          '</strong><small>' +
          esc(
            [s.level, statuses[s.status] || s.status || '待检查', s.checkedAt && day(s.checkedAt)]
              .filter(Boolean)
              .join(' · '),
          ) +
          '</small><p>' +
          esc(s.detail || s.note || '') +
          '</p></div><span>' +
          esc(
            [
              s.count ? num(s.count) + ' 条资源' : '',
              s.recordCount != null ? num(s.recordCount) + ' 条检测记录' : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ) +
          '</span>' +
          (link(s.url)
            ? '<a href="' +
              esc(link(s.url)) +
              '" target="_blank" rel="noopener noreferrer" aria-label="' +
              esc('打开 ' + s.name) +
              '">↗</a>'
            : '') +
          '</li>',
      )
      .join('') +
    '</ul></section>'
  );
}
export async function mountDiscovery(root, { ui, params }) {
  const { api, esc, modal } = ui;
  const view = params.get('view') || 'catalog';
  const options = {
    view: view === 'catalog' ? '' : view,
    q: params.get('q') || '',
    kind: params.get('kind') || '',
    source: params.get('source') || '',
    lang: params.get('lang') === 'original' ? 'original' : '',
    board: params.get('board') || '',
    page: Math.max(1, Number(params.get('page')) || 1),
  };
  for (const facet of ['capability', 'scenario', 'access', 'evidence'])
    if (params.get(facet)) options[facet] = params.get(facet);
  const facetValues = Object.fromEntries(
    Object.entries(options).filter(([k]) => ['capability', 'scenario', 'access', 'evidence'].includes(k)),
  );
  const query = new URLSearchParams({
    ...facetValues,
    q: view === 'harnesses' ? '' : options.q,
    kind: options.kind,
    source: options.source,
    page: view === 'catalog' ? options.page : 1,
    limit: 16,
  });
  const sportsId = view === 'harnesses' ? params.get('sports') : null;
  const studyId = view === 'harnesses' ? params.get('study') : null;
  const [result, evaluation, sports, study] = await Promise.all([
    api(endpoint + '?' + query),
    view === 'harnesses' && !sportsId && !studyId ? readHarnessResults().catch(() => null) : null,
    sportsId ? readSportsEvidence().catch(() => null) : null,
    studyId ? readLowCostEvidence().catch(() => null) : null,
  ]);
  const home =
    !Object.keys(facetValues).length &&
    view === 'catalog' &&
    !options.q &&
    !options.kind &&
    !options.source &&
    options.page === 1;
  let editions = [];
  if (home || view === 'daily') {
    try { editions = (await api(endpoint + '/daily')).days; }
    catch { /* Keep the searchable catalog usable if the daily snapshot is temporarily unavailable. */ }
  }
  const board = result.boards.find((b) => b.id === options.board) || result.boards[0];
  const detail =
    board && (view === 'boards' || home)
      ? await api(
          endpoint +
            '/boards?' +
            new URLSearchParams({
              id: board.id,
              limit: view === 'boards' ? 30 : 4,
              page: view === 'boards' ? options.page : 1,
            }),
        )
      : null;
  const total = Object.values(result.counts).reduce((a, b) => a + b, 0);
  root.className = 'discovery';
  root.innerHTML =
    '<div class="ds-mast"><div><h1>发现与推荐</h1><p>检索 ' +
    num(total) +
    ' 条资源，查阅来源与公开排名。</p></div>' +
    '<form class="ds-search" role="search"><span aria-hidden="true">⚲</span><input type="search" aria-label="搜索资源" name="q" value="' +
    esc(options.q) +
    '" placeholder="' + (view === 'harnesses' ? '搜索框架、配置或工具特性…' : '搜索模型、MCP、Skill、工具…') + '" maxlength="300"><button>搜索</button></form></div>' +
    (home ? featured(result.featured, esc, editions[0]) : '') +
    '<nav class="ds-views" aria-label="发现分区">' +
    [
      ['catalog', '资源目录'],
      ['harnesses', 'Agent 运行框架'],
      ['daily', '每日热点'],
      ['boards', '排行榜'],
      ['sites', '评测原站'],
      ['audit', '检索记录'],
    ]
      .map(
        ([v, n]) =>
          '<a href="' +
          esc(route({ view: v === 'catalog' ? '' : v })) +
          '" ' +
          (view === v ? 'aria-current="page"' : '') +
          '>' +
          n +
          '</a>',
      )
      .join('') +
    '</nav>' +
    (view === 'harnesses' ? (studyId ? lowCostPanel(studyId, study, esc) : lowCostEntry(options.q) + sportsPanel(sportsId, sports, esc, options.q) + (sportsId ? '' : harnessPanel(options.q, esc, evaluation))) : view === 'daily' ? dailyPanel(editions, params.get('date'), esc) : view === 'boards'
      ? boardPanel(result, detail, options, esc, true)
      : view === 'sites' ? sitePanel(result, esc, true)
      : view === 'audit'
        ? audit(result, esc)
        : '<div class="' +
          (home ? 'ds-columns' : '') +
          '">' +
          (options.q && harnesses.some(h => matchesHarness(h, options.q))
            ? '<a class="ds-audit-link" href="' + esc(route({view:'harnesses', q:options.q})) + '">查看匹配框架的同题实测与配置 →</a>' : '') +
          catalog(result, options, ui) +
          (home
            ? '<aside>' +
              boardPanel(result, detail, options, esc, false) +
              sitePanel(result, esc, false) +
              '<a class="ds-audit-link" href="#/discover?view=audit"><span><strong>检索记录</strong><small>查看每轮新增与逐项信源检测</small></span> ↗</a></aside>'
            : '') +
          '</div>');
  root.querySelector('form').onsubmit = (event) => {
    event.preventDefault();
    const q = event.currentTarget.elements.q.value.trim();
    location.hash = route({ view: view === 'harnesses' ? view : '', ...facetValues, q, kind: options.kind, source: options.source, lang:options.lang });
  };
  const dates = root.querySelector('[data-hot-date]');
  if (dates) dates.onchange = () => { location.hash = route({view:'daily', date:dates.value}); };
  const sources = root.querySelector('[data-sources]');
  if (sources)
    sources.onchange = () => {
      location.hash = route({ ...options, source: sources.value, page: 1 });
    };
  const statusSelect = root.querySelector('[data-source-status]');
  if (statusSelect)
    statusSelect.onchange = () => {
      for (const row of root.querySelectorAll('.ds-source-list li'))
        row.hidden = !!statusSelect.value && row.dataset.status !== statusSelect.value;
    };
  const boards = root.querySelector('[data-board]');
  if (boards)
    boards.onchange = () => {
      location.hash = route({ view: 'boards', board: boards.value });
    };
  const items = new Map([...result.featured, ...result.items].map((i) => [i.id, i]));
  root.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-item]');
    const item = button && items.get(button.dataset.item);
    if (item) modal(item.name, itemInfo(item, esc));
  });
}

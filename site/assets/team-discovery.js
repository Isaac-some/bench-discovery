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
function pager(result, options, esc, top=false) {
  const pages = Math.max(1,Math.ceil(result.total / result.limit));
  if (pages < 2 && result.page===1) return '';
  const page = result.page;
  const to = n => esc(route({...options,page:n}));
  return (
    '<nav class="ds-pages" aria-label="'+(top?'列表上方分页':'分页')+'">' +
    (page > 2 ? '<a href="'+to(1)+'">首页</a>' : '') +
    (page > 1 ? '<a href="' + esc(route({ ...options, page: page - 1 })) + '">← 上一页</a>' : '') +
    '<span>第 ' +
    num(page) +
    ' / ' +
    num(pages) +
    ' 页</span>' +
    (page < pages ? '<a href="' + esc(route({ ...options, page: page + 1 })) + '">下一页 →</a>' : '') +
    (page < pages-1 ? '<a href="'+to(pages)+'">末页</a>' : '') +
    '<form data-page-jump><input aria-label="跳转页码" type="number" name="page" required min="1" max="'+pages+'" inputmode="numeric" placeholder="页码"><button type="submit">跳转</button></form>' +
    '</nav>'
  );
}
function summary(item, lang) {
  if (lang === 'original') return item.profile?.quote || item.description || '来源未提供简介。';
  if (item.reviewState!=='reviewed' && item.kind==='skill' && /^技能仓库\s*[·：:]/.test(item.profile?.summary||''))
    return '目前仅确认技能仓库，还需核对具体用途和操作步骤。';
  if (item.readingNote?.summary) return item.readingNote.summary;
  if (item.profile?.summary) return item.profile.summary;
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
const trialLabels = {tested:'团队已实测', failed:'实测未通过', blocked:'实测受阻'};
const trialLabel = item => trialLabels[item?.trial?.status] || '团队未实测';
function trialInfo(item,esc) {
  const trial = item.trial;
  const url = link(trial?.url);
  return '<section class="ds-proof"><strong>'+trialLabel(item)+'</strong>'+
    (trial?.description ? '<p>'+esc(trial.description)+'</p>' : '')+
    (trial?.runId ? '<p><a href="#/tasks/tool-check?run='+encodeURIComponent(trial.runId)+'">查看单测结果与原工单 →</a></p>':'')+
    (url ? '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">查看项目资料 ↗</a>' : '')+
    '</section>';
}
function previewReason(item,esc) {
  const trial = item.trialOrder;
  if (!trial) return '';
  const rank = item.position ? '原第 '+num(trial.originalPosition)+' 位 · ' : '';
  const score = trial.status==='scored' ? '相关性 '+num(trial.score)+'/100 · ' : '保留原位 · ';
  return rank+score+esc(trial.reason);
}
function previewDetails(trial) {
  if (trial.status !== 'scored') return '';
  const [action,output,evidence,conditions] = trial.parts;
  const checks = [[4,'交付物可直接使用'],[2,'无需额外转换环节'],[1,'可复核到样本']];
  const basis = checks.filter(([flag])=>trial.tie & flag)
    .map(([flag,label])=>label+'（'+flag+'）').join('、');
  return '<p>类别基分 '+num(trial.base)+' 分 · 动作匹配 '+num(action)+'/3 · 交付物 '+num(output)+
    '/3 · 可核验证据 '+num(evidence)+'/2 · 运行或验收条件 '+num(conditions)+'/2</p>'+
    (trial.tiesPaused ? '<p>初评完成，同分复排已暂停。同分同档保留原顺序。</p>' : '<p>同分依据 '+num(trial.tie)+'/7 · '+(basis || '暂无可区分的依据')+
    '。只在同组总分相同时比较，不计入总分。仍相同则保留原顺序。</p>');
}
function previewPanel(result,options,esc) {
  if (options.sort!=='trial') return '';
  const trial = result.preview;
  const stats = !trial?.available ? '暂无可用的试评分，当前沿用目录原顺序。' :
    '本次筛选中有 '+num(trial.scored)+' 条评分有效，'+num(trial.changed)+' 条位置变化。'+
    (trial.stale ? num(trial.stale)+' 条资料或评分需重新核对。' : '');
  return '<section class="ds-why" aria-label="试排预览">'+
    '<div class="row between wrap"><strong>试排预览 · 只读</strong>'+
    '<a class="secondary" href="'+esc(route({...options,sort:'',page:1}))+'">退出试排</a></div>'+
    (trial?.tiesPaused ? '<p><strong>初评完成，同分复排已暂停</strong>。同分先看类别基分，同档保留原顺序。</p>' : '')+
    '<p>'+stats+'原名次按当前筛选范围计算。试排只改变这里的显示顺序，不影响默认推荐和问询结果。</p>'+
    (options.q ? '<p>搜索结果保持原有相关性顺序。<a class="text-link" href="'+
      esc(route({...options,q:'',page:1}))+'">清空搜索，查看试排 →</a></p>' : '')+
    '<p>'+(trial?.scored ? (trial.tiesPaused ? '点击已评分条目查看四项评分。' : '点击已评分条目查看四项评分和同分依据。') : '')+'<a class="text-link" href="#/discover?view=trials">查看实测记录</a> · '+
    '<a class="text-link" href="#/inquiry">前往问询台 →</a></p></section>';
}
function profileInfo(item,esc,lang) {
  const profile = item.profile;
  const original = profile?.quote || item.description;
  const pending=item.reviewState!=='reviewed';
  const facts = profile ? [
    [pending?'现有线索':item.readingNote && item.kind==='api'?'同版操作示例':'能做什么',item.readingNote?.summary || profile.summary],
    ['渠道登记格式',item.readingNote?.formats],
    [pending?'需要补充':'怎么用',pending ? profile.usage : item.readingNote?.usage || profile.usage],
    [pending?'待核实的内容':'推荐理由与限制',[profile.reason,profile.limits].filter(Boolean).join(' ')],
  ] : [['资源说明',summary(item)]];
  const basis = profile?.sourceUrl && link(profile.sourceUrl);
  return '<div class="ds-detail-summary">'+
    facts.filter(([,v])=>v).map(([k,v])=>'<span>'+k+'</span><p>'+esc(v)+'</p>').join('')+
    (basis?'<a target="_blank" rel="noopener noreferrer" href="'+esc(basis)+'">核对引用原文 ↗</a>':'')+
    '</div>'+(original && original !== summary(item)
      ? '<details class="ds-detail-drawer"'+(lang==='original'?' open':'')+'><summary>来源原文</summary><p dir="auto">'+esc(original)+'</p></details>' : '');
}
function benchmarkInfo(item,esc) {
  const board = item.benchmark;
  if (!board) return '';
  const target = route({view:'boards',board:board.id,page:Math.ceil(board.position/30),model:board.configuration,row:board.position});
  return '<section class="ds-proof"><strong>'+esc(board.name)+' · 同组第 '+num(board.rank)+' / '+num(board.count)+'</strong><p>'+
    esc([board.configuration,board.cohort,board.metric+' '+board.value+' '+(board.unit || ''),board.rankBasis,board.source,day(board.date)].filter(Boolean).join(' · '))+
    '</p><a href="'+esc(target)+'">查看同组榜单 →</a> <a href="'+esc(link(board.url))+'" target="_blank" rel="noopener noreferrer">核对原站 ↗</a></section>';
}
function itemInfo(item, esc, lang, local=false) {
  const src = link(item.url);
  const harness = harnesses.find(h => item.observations?.some(o => o.id === 'harness:' + h.id));
  return (
    '<div class="ds-detail">' +
    emblem(item.kind) +
    '<strong>' +
    esc(kinds[item.kind]) +
    '</strong>' +
    (item.reviewState!=='reviewed' ? '<small class="ds-pending">待补证，仅供查阅</small>':'')+
    (item.order ? '<p class="ds-detail-reason">'+(item.position?'当前列表第 '+num(item.position)+' 条。':'')+esc(item.order.reason)+'</p>':'')+
    (item.trialOrder ? '<section class="ds-proof"><strong>试排依据</strong><p>'+previewReason(item,esc)+
      '</p>'+previewDetails(item.trialOrder)+'<p>相关性只说明与数据生产需求的匹配程度，不能证明工具已经通过实测。</p>'+
      (item.readingNote && item.trialOrder.status==='scored'
        ? '<p>试排依据保留本轮核对的原始资料。'+(item.readingNote.formats
          ? '渠道登记格式仅用于说明接入方式。':item.kind==='mcp'
            ? '中文说明根据同版注册原文整理，用法建议未参与评分。':'中文操作示例来自同版接口定义。')+'</p>' : '')+
      '<a href="#/discover?view=trials">查看实测记录</a><a href="#/inquiry">前往问询台 →</a></section>' : '')+
    profileInfo(item,esc,lang) +
    (local && item.kind==='paper' ? '<a class="secondary" href="'+
      esc(route({kind:'paper',q:item.name}))+'">在论文目录中查找 →</a>' : '')+
    (local && !item.trialOrder && item.reviewState!=='reviewed' && item.kind!=='paper' ? '<button type="button" class="primary" data-supplement>补充材料并重试</button>' : '') +
    benchmarkInfo(item,esc) +
    (item.trial ? trialInfo(item,esc) : '<p class="ds-untested">团队尚未实测此项。</p>') +
    (local && item.trial ? '<a class="text-link" href="#/discover?view=trials">查看实测记录与版本说明 →</a>' : '') +
    evidenceRows(item, esc) +
    '<dl>' +
    [
      ['发布方', item.publisher],
      [item.kind==='model' ? '收录渠道' : '信源',item.source],
      ['服务标识', item.catalogQualifier],
      ['匹配依据', item.matchBasis === 'identity' ? '名称命中，查询中的用途待核对' : ''],
      ['用途关键词',item.profile?.keywords?.join('、')],
      [item.profile?.status==='accepted' ? '初次收录记录' : '收录判断', item.contentReview?.reason || item.contentReview?.fact],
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
    (harness ? '<a class="secondary" href="' + esc(route({view:'harnesses',report:'original',q:harness.id})) + '">查看框架评测条件</a> ' : '') +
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
          return '<li>'+ (github ? '<img class="ds-hot-icon" alt="" loading="lazy" src="./assets/team-site-icons/github.com.png">' :
              '<svg class="ds-hot-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="m6 15 8-8a4 4 0 0 1 6 6L10 23m3-4 8-8a4 4 0 0 1 6 6l-8 8" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>')+'<div><a href="' + esc(link(item.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(item.title) +
            ' ↗</a><small>' + esc(item.publisher) + '</small></div><p>' + esc(hotMetric(source,item)) +
            ' · <b>' + esc(hotState(source,item)) + '</b>' + (Number.isFinite(delta) ? ' · 较上期 ' +
              (delta > 0 ? '+' : '') + num(delta) + ' 星' : '') + '</p>' +
            (item.description ? '<p class="bench-hot-description">' + esc(item.description) + '</p>' : '') +
            (item.catalogId ? '<a class="ds-hot-catalog" href="' + esc(route({q:github ? item.publisher + '/' + item.title : item.publisher})) +
              '">在目录中查找 →</a>' : '') + '</li>';
        }).join('') + '</ol>' + (source.queryUrl ? '<a class="ds-hot-query" href="' + esc(link(source.queryUrl)) +
          '" target="_blank" rel="noopener noreferrer">查看来源查询 ↗</a>' : '') + '</section>';
    }).join('') + '</div></section>';
}
const recentReleases = [
  {date:'2026-12-13',name:'LiteParse 2.23.4',area:'文档解析',summary:'修正表格框回投影和异常字体的行框计算。',
    url:'https://github.com/run-llama/liteparse/releases/tag/wasm-v2.23.4'},
  {date:'2026-12-11',name:'Hindsight 1.3.2',area:'Agent 记忆',summary:'加速大记忆库的图检索，支持按关键词和语义找既有的归纳结论。',
    url:'https://hindsight.ai/oss/blog/2026/12/10/version-1-3-2'},
  {date:'2026-12-11',name:'Docling 2.158.0',area:'文档解析',summary:'修复 LaTeX 跨行跨列表格解析，支持读取 Numbers 的文本框与批注。',
    url:'https://github.com/docling-project/docling/releases/tag/v2.158.0'},
  {date:'2026-12-10',name:'Graphiti 1.0 RC1',area:'时序知识图谱',summary:'1.0 首个预览版本。写入和检索都要求提供分组 ID，已有项目需要迁移。',
    url:'https://github.com/getzep/graphiti/releases/tag/v1.0.0rc1'},
];
const officialLink = (url, label, esc) =>
  `<a href="${esc(link(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`;

function highlights(result,esc) {
  const picks = result.featured || [];
  const cards = picks.map(item=>'<button class="ds-pick" data-pick="'+esc(item.id)+'"><span class="ds-pick-label">'+
    esc(item.order.scene)+'　'+esc(item.order.evidence)+'</span><strong>'+esc(item.kind==='skill' && item.name.length<=6 ? [item.name.trim(),publisher(item)].filter(Boolean).join(' / '):item.name.trim())+' ↗</strong><span class="ds-pick-desc">'+
    esc(summary(item))+'</span></button>').join('');
  return (cards ? '<section class="ds-highlights" aria-label="数据生产资源"><h2>数据生产常用场景</h2><div class="ds-picks">'+cards+'</div></section>' : '')+
    '<details class="ds-briefing"><summary>编辑选读与近期上新</summary>'+featured(esc,result.editorial)+'</details>';
}
function featured(esc,editorial=[]) {
  function badge(name,url,version) {
    const entry = editorial.find(row=>row.url===url || row.repositoryUrl===url) ||
      editorial.find(row=>row.name.toLowerCase()===name.toLowerCase());
    const label = version && entry?.trial?.version && version !== entry.trial.version
      ? '另版实测 '+entry.trial.version : trialLabel(entry);
    return entry ? '<button type="button" class="ds-editorial-status" data-resource-detail="'+esc(entry.id)+'">'+esc(label)+' ↗</button>'
      : '<span class="ds-editorial-status">团队未实测</span>';
  }
  return `<section class="ds-editorial" aria-label="重点推荐">
    <article class="ds-memory">
      <div class="ds-memory-content">
        <p class="ds-memory-kicker">编辑推荐 <span aria-hidden="true">/</span> 开源 Agent 记忆</p>
        <h2>Hindsight</h2>
        <p class="ds-memory-lead">给 Agent 接上长期记忆</p>
        <p class="ds-memory-summary">从对话和工具结果中提取事实、经历与关系。需要时按语义、关键词、关系和时间找回，再结合已有记忆回答。</p>
        <dl class="ds-memory-metrics">
          <div><dt>项目方 LongMemEval-S</dt><dd>94.6%</dd></div>
          <div><dt>项目方 BEAM · 10M tokens</dt><dd>64.1%</dd></div>
        </dl>
        <div class="ds-memory-links">
          ${badge('Hindsight','https://github.com/hindsightai/hindsight')}
          ${officialLink('https://github.com/hindsightai/hindsight','开源项目',esc)}
          ${officialLink('https://benchmarks.hindsight.ai/benchmarks','项目方评测',esc)}
          ${officialLink('https://mp.weixin.qq.com/s/HQsvEgealwk13AJLsDh8fg','公众号原文',esc)}
        </div>
      </div>
    </article>
    <div class="ds-editorial-services">
      <article class="ds-service ds-service-docs">
        <p class="ds-service-type">文档解析 API <time datetime="2026-12-10">12.10</time></p>
        <h3>OpenViking Understanding</h3>
        <p>将 PDF 与图片转为 Markdown，重点保留公式符号、空单元格和复杂表格的行列关系。</p>
        <p class="ds-service-evidence">项目方复测 · OmniDocBench v1.6 Full <strong>98.58</strong></p>
        <div class="ds-editorial-links">
          ${badge('OpenViking Understanding','https://www.volcengine.com/product/openviking-service')}
          ${officialLink('https://www.volcengine.com/product/openviking-service','服务入口',esc)}
          ${officialLink('https://github.com/volcengine/OpenViking/blob/main/benchmark/document_understanding/README.md','开源评测脚本',esc)}
          ${officialLink('https://mp.weixin.qq.com/s/FLX0FDJLS2om_dRB_dTGMA','原文',esc)}
        </div>
      </article>
      <article class="ds-service ds-service-video">
        <p class="ds-service-type">知识视频 API <time datetime="2026-12-10">12.10</time></p>
        <h3>火山知识视频 Agent</h3>
        <p>把讲义、技术手册等资料做成带动画、配音和字幕的短片。可通过 API 提交制作任务并获取成片链接。</p>
        <p class="ds-service-evidence">火山方舟 · Managed Agents</p>
        <div class="ds-editorial-links">
          ${badge('火山知识视频 Agent','https://docs.volcengine.com/docs/ark/knowledge-video-api-guide?lang=zh')}
          ${officialLink('https://docs.volcengine.com/docs/ark/knowledge-video-api-guide?lang=zh','接入文档',esc)}
          ${officialLink('https://mp.weixin.qq.com/s/GODk0YfIBt_s7bx6LJDEhg','原文',esc)}
        </div>
      </article>
    </div>
  </section>
  <section class="ds-fresh" aria-labelledby="ds-fresh-title">
    <header><h2 id="ds-fresh-title">近期上新</h2><time datetime="2026-12-14">12.14 检索</time></header>
    <ul>${recentReleases.map(({date,name,area,summary,url})=>`<li>
      <p><time datetime="${date}">${date.slice(5).replace('-','.')}</time> · ${esc(area)}</p>
      <h3>${officialLink(url,name,esc)}</h3>
      <p>${esc(summary)}</p>${badge(name.replace(/\s+\d.*$/,''),name.startsWith('Hindsight')?'https://github.com/hindsightai/hindsight':url,name.split(' ').slice(1).join(' '))}
    </li>`).join('')}</ul>
  </section>
`;
}

function publisher(item) {
  if (item.publisher) return item.publisher;
  const url = link(item.url);
  const parsed = url && new URL(url);
  if (parsed && ['github.com', 'skills.sh', 'huggingface.co', 'modelscope.cn'].includes(parsed.hostname)) {
    const parts = parsed.pathname.split('/').filter(Boolean);
    return parts[0] === 'models' ? parts[1] : parts[0];
  }
  if (item.kind === 'api' && item.id.startsWith('apis-guru:')) return item.id.slice(10);
  return '';
}
function resourceKinds(result, options, ui) {
  const { esc } = ui;
  const filters = Object.entries(kinds).filter(([key]) => result.counts[key] || options.kind === key);
  if (ui.platform) filters.splice(filters.findIndex(([kind]) => kind === 'mcp') + 1, 0, ['harness','Harness']);
  return '<nav class="ds-kinds" aria-label="资源类型">' +
    [['', '全部'], ...filters]
      .map(
        ([k, label]) =>
          '<a href="' +
          esc(k === 'harness' && !options.sort ? route({view:'harnesses', q:options.q,lang:options.lang}) : route({ ...options, view:'', archive:'', paperEvidence:'',kind:k, page:1 })) +
          '"' +
          ((options.view === 'harnesses' ? k === 'harness' : options.kind === k) ? ' aria-current="true"' : '') +
          '>' +
          esc(label) +
          '</a>',
      )
      .join('') +
    '</nav>';
}

function catalog(result, options, ui) {
  const {esc} = ui;
  const isHarness = options.view === 'harnesses';
  const controls = ui.platform ? '<select data-resource-status aria-label="筛选验证状态">'+
    Object.entries({'':'全部状态',ready:'已核实来源',pending:'待补证',...trialLabels}).map(([value,label])=>
      '<option value="'+value+'"'+(options.status===value?' selected':'')+'>'+label+'</option>').join('')+'</select>' : '';
  return (
    '<section class="ds-panel"><header class="ds-section-head"><h2>' +
    (isHarness?'Harness':options.archive && options.kind==='paper' ? '往期论文目录' : options.q ? '搜索结果' : '资源目录') +
    ' <small>' +
    num(result.total) +
    '</small></h2><span data-resource-entry></span>' +
    (isHarness ? '<a class="text-link" href="#/discover?view=harnesses&amp;report=original">历史实测 →</a>':'') +
    (options.archive && options.kind==='paper' ? '<a class="text-link" href="'+esc(route({kind:'paper',q:options.q}))+'">返回论文与研究 →</a>':'') +
    '<div class="ds-catalog-controls">'+controls+'<nav class="ds-language" aria-label="资源说明语言">' +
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
    previewPanel(result,options,esc) +
    (options.q ? '<a class="ds-active-filter" aria-label="清除搜索" href="'+esc(route({...options,q:'',page:1}))+'">'+esc(options.q)+' ×</a>' : '') +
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
    resourceKinds(result, options, ui) +
    '<div class="ds-list-guide"><details class="ds-why"><summary>排序依据</summary><p>'+
    (options.q ? '先看名称与用途是否匹配。' : '')+
    '优先展示视频与图像标注、数据生产所需的能力。同类优先看团队实测和当前版本，公开名次仅在同榜同组内比较。'+
    (options.sort==='trial' && !options.q ? '以上条件相同的条目按百分制试评分排序。'+
      (result.preview?.tiesPaused ? '同分先看类别基分，同档保留原顺序。' : '同分时比较交付物能否直接使用、是否需额外转换、能否复核到样本，仍相同则保留原顺序。')+
      '待补证、退役、实测受阻或失败、缺少有效评分的条目不移动。' :
      '条件相同再看版本日期、收录时间和名称。待补证资料只供查阅。')+'</p></details>'+
    pager(result, options, esc, true)+'</div>'+
    (result.items.length
      ? '<ul class="ds-rows">' +
        result.items
          .map(
            (item) =>
              '<li'+(item.reviewState && item.reviewState!=='reviewed'?' class="ds-pending-row"':'')+'><button data-item="' +
              esc(item.id) +
              '">' +
              '<span class="ds-position">'+num(item.position)+'</span>'+
              '<span class="ds-row-copy"><strong>' +
              esc(item.name.trim()) +
              (item.catalogQualifier ? ' <small class="ds-qualifier">' + esc(item.catalogQualifier) + '</small>' : '') +
              '</strong><span>' +
              esc(summary(item, options.lang)) +
              '</span>'+(item.order?'<small class="ds-ranking-reason">'+esc(item.order.reason)+'</small>':'')+
              (item.trialOrder?'<small class="ds-ranking-reason"><strong>'+previewReason(item,esc)+'</strong></small>':'')+
              '</span><span class="ds-row-meta">' +
              esc(isHarness?'Harness':kinds[item.kind] || item.kind) +
              '<small title="' +
              esc([publisher(item),item.source].filter(Boolean).join(' · ')) +
              '">' +
              esc(item.catalogQualifier ? item.source : publisher(item) || item.source) +
              '</small></span><b aria-hidden="true">↗</b></button></li>',
          )
          .join('') +
        '</ul>'
      : '<div class="ds-empty"><h3>没有匹配的资源</h3><p>试试更短的关键词，或移除信源和类型限制。</p><a href="'+esc(route({sort:options.sort}))+'">查看全部资源 →</a></div>') +
    pager(result, options, esc) +
    '</section>'
  );
}
function boardRows(result, esc, options) {
  return (
    '<ol class="ds-board-rows">' +
    result.items
      .map((row,index) => {
        const url = link(row.url);
        const focused = options?.model && options.model===(row.model||row.name) &&
          options.row===(result.page-1)*result.limit+index+1;
        return (
          '<li'+(focused?' aria-current="true"':'')+'><span class="ds-position">' +
          esc(row.rank ?? '—') +
          (Number.isInteger(row.rankChange) && row.rankChange !== 0
            ? '<small class="bench-rank-change">' + (row.rankChange > 0 ? '升 ' : '降 ') + Math.abs(row.rankChange) + '</small>' : '') +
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
function boardInfo(board, full = true) {
  const cohort = full ? (board.cohort || '').split('|') : [];
  const labels = [board.metric,board.unit,...cohort,full && board.version];
  return [...new Set(labels.filter(label=>label && label!==board.name))].join(' · ');
}
function quickBoards(boards,current,esc){
  const entries=[[/Coding Agent Index/i,'Coding Agent Index'],[/^Artificial Analysis$/i,'Intelligence Index'],
    [/Terminal.?Bench/i,'Terminal Bench'],[/Arena Vision/i,'Arena Vision'],[/^MMMU$/i,'MMMU'],[/^Video.?MME$/i,'Video-MME']];
  return '<div class="ds-favorites">'+entries.map(([re,name])=>{
    const b=boards.find(item=>item.id===current.id && re.test(item.name)) || boards.find(item=>re.test(item.name));
    if(!b)return '';
    return `<a href="${esc(route({view:'boards',board:b.id}))}" title="${esc(b.name+' · '+boardInfo(b))}" ${b.id===current.id?'aria-current="page"':''}>${esc(name)}</a>`;
  }).join('')+'</div><div class="ds-board-search"><input type="search" data-find-board aria-label="搜索榜单" placeholder="搜索榜单、指标或版本"><span role="status"></span></div>';
}
function boardPanel(result, detail, options, esc, full) {
  if (!detail)
    return '<section class="ds-panel"><header class="ds-section-head"><h2>排行榜</h2></header><p class="ds-empty">尚无可展示的榜单快照。</p></section>';
  const board = detail.board;
  return (
    '<section class="ds-panel ds-leader"><header class="ds-section-head"><h2>' +
    (full ? '排行榜 <small>'+num(result.boards.length)+'</small>' : '榜单速览') +
    '</h2>' +
    (full ? '<small class="ds-board-caution">只比较同一榜单、同一配置下的成绩。'+(link(board.url)?' <a href="'+esc(link(board.url))+'" target="_blank" rel="noopener noreferrer">原始出处 ↗</a>':'')+'</small>' : '<a href="' + esc(route({ view: 'boards', board: board.id })) + '">全部榜单 ↗</a>') +
    '</header>' +
    (full
      ? quickBoards(result.boards,board,esc) + '<label class="ds-board-choose">选择榜单<select data-board>' +
        result.boards
          .map(
            (b) =>
              '<option value="' +
              esc(b.id) +
              '" ' +
              (b.id === board.id ? 'selected' : '') +
              '>' +
              esc([b.name,boardInfo(b)].filter(Boolean).join(' · ')) +
              '</option>',
          )
          .join('') +
        '</select></label>'
      : '') +
    '<div data-board-results><div class="ds-board-title"><strong>' +
    esc(board.name) +
    '</strong><span>' +
    esc(boardInfo(board,full)) +
    '</span></div>' +
    boardRows(detail, esc, full ? options : null) +
    '<div class="ds-board-foot"><span>' +
    esc(board.rankBasis || '按同一榜单的公开指标排列') +
    '</span><span>' +
    esc(day(board.observedAt)) +
    (full ? (detail.previousAt ? ' · 对照 ' + esc(day(detail.previousAt)) : ' · 当前观测基线') : '') +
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
    '</div></section>'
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
    '<div class="ds-audit-body"><div><table><thead><tr><th>固定样本</th><th>调整前</th><th>调整后</th></tr></thead><tbody>' +
    rows.map((r) => '<tr>' + r.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>' +
    (examples.length ? '<p>标签复查样本 · ' + esc(examples.join('、')) + '</p>' : '') +
    '</div>' +
    (cases
      ? '<details><summary>查看固定用例</summary><div class="ds-review-cases">' + cases + '</div></details>'
      : '') +
    '</div></details>'
  );
}
function audit(result, esc) {
  const sourceNames = new Map(result.sources.map((source) => [source.id, source.name]));
  return (
    '<details class="ds-panel ds-round-audit"><summary>查看召回审计报告 · ' + result.rounds.length + ' 轮</summary>' +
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
    '</details><section class="ds-panel"><header class="ds-section-head ds-source-tools"><h2>信源检测 <small role="status" data-source-count>' +
    num(result.sources.length) +
    '</small></h2><input type="search" data-source-query aria-label="搜索信源" placeholder="查找信源名称或域名" maxlength="160"><select data-source-status aria-label="按检测状态筛选"><option value="">全部状态</option>' +
    [...new Set(result.sources.map((s) => s.status || 'pending'))]
      .map((st) => '<option value="' + esc(st) + '">' + esc(statuses[st] || st) + '</option>')
      .join('') +
    '</select></header><p class="ds-empty" data-source-empty hidden>没有符合条件的信源，请更换关键词或选择全部状态。</p><ul class="ds-source-list">' +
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
          (s.count ? '<a class="ds-source-catalog" href="'+esc(route({source:s.id}))+'">查看资源 →</a>' : '') +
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
export async function mountDiscovery(root, { ui, params, isCurrent=()=>true }) {
  // The shell survives category changes. While the next view is fetching,
  // the previous handler still has the previous category in its closure.
  const form=root.querySelector('.ds-search');
  if(form?.elements){
    form.elements.q.disabled=true;
    form.querySelector('button').disabled=true;
    root.setAttribute('aria-busy','true');
  }
  try {
    await renderDiscovery(root,{ui,params,isCurrent});
  } finally {
    if(isCurrent() && form?.elements){
      form.elements.q.disabled=false;
      form.querySelector('button').disabled=false;
      root.removeAttribute('aria-busy');
    }
  }
}
async function renderDiscovery(root, { ui, params, isCurrent }) {
  const { api, esc, modal } = ui;
  const view = params.get('view') || 'catalog';
  const options = {
    view: view === 'catalog' ? '' : view,
    ...(ui.platform && params.has('archive') ? {archive:1} : {}),
    q: params.get('q') || '',
    kind: params.get('kind') || '',
    sort: ui.platform && view==='catalog' && !params.has('archive') && params.get('sort')==='trial' ? 'trial' : '',
    source: params.get('source') || '',
    status: ui.platform ? params.get('status') || '' : '',
    lang: params.get('lang') === 'original' ? 'original' : '',
    board: params.get('board') || '',
    ...(view==='boards' && params.has('model') ? {model:params.get('model'),row:Number(params.get('row'))} : {}),
    page: Math.max(1, Number.parseInt(params.get('page'),10) || 1),
  };
  for (const facet of ['capability', 'scenario', 'access', 'evidence'])
    if (params.get(facet)) options[facet] = params.get(facet);
  const facetValues = Object.fromEntries(
    Object.entries(options).filter(([k]) => ['capability', 'scenario', 'access', 'evidence'].includes(k)),
  );
  const query = new URLSearchParams({
    ...facetValues,
    q: view === 'harnesses' && (!ui.platform || params.has('report')) ? '' : options.q,
    kind: view==='harnesses' && ui.platform ? 'harness':options.kind,
    source: options.source, status:options.status,
    ...(options.sort ? {sort:options.sort} : {}),
    page: view === 'catalog' || view === 'harnesses' ? options.page : 1,
    limit: 16,
  });
  const sportsId = view === 'harnesses' ? params.get('sports') : null;
  const studyId = view === 'harnesses' ? params.get('study') : null;
  const originalReport = view === 'harnesses' && params.get('report') === 'original';
  const [result, evaluation, sports, study, trials] = await Promise.all([
    api(endpoint + '?' + query),
    originalReport ? readHarnessResults().catch(() => null) : null,
    sportsId ? readSportsEvidence().catch(() => null) : null,
    studyId ? readLowCostEvidence().catch(() => null) : null,
    view==='trials' ? api(endpoint+'/trials').then(data=>testRecords(data,esc)) : null,
  ]);
  const home =
    !Object.keys(facetValues).length &&
    view === 'catalog' &&
    !options.q &&
    !options.kind &&
    !options.source && !options.status && !options.sort &&
    options.page === 1;
  let editions = [];
  if (view === 'daily') {
    const snapshot=await api(endpoint + '/daily').catch(() => null);
    editions=snapshot?.days || [];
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
  if(!isCurrent())return;
  if (view==='catalog' || view==='boards' && detail) {
    const paged = view==='catalog' ? result : detail;
    const last = Math.max(1,Math.ceil(paged.total/paged.limit));
    if (options.page>last) {
      location.replace(route({...options,page:last}));
      return;
    }
  }
  const shell = !root.querySelector('.ds-views');
  root.className = 'discovery';
  if(shell) root.innerHTML =
    '<div class="ds-mast"><div><h1>发现与推荐</h1><p></p></div>' +
    '<form class="ds-search" role="search"><span aria-hidden="true">⚲</span><input type="search" aria-label="搜索资源" name="q" value="' +
    esc(options.q) +
    '" placeholder="' + (view === 'harnesses' ? '搜索框架、配置或工具特性…' : '搜索模型、MCP、Skill、工具…') + '" maxlength="300"><button>搜索</button></form></div>' +
    '<div data-editorial></div>' +
    '<nav class="ds-views" aria-label="发现分区">' +
    [
      ['catalog', '资源目录'],
      ...(ui.platform ? [] : [['harnesses', 'Agent 运行框架']]),
      ['daily', '每日热点'],
      ['boards', '排行榜'],
      ['sites', '评测原站'],
      ...(ui.platform ? [['trials','实测记录']] : []),
      ['audit', '检索记录'],
    ]
      .map(
        ([v, n]) =>
          '<a href="' +
          esc(route({ view: v === 'catalog' ? '' : v })) +
          '" ' +
          ((view === v || ui.platform && v === 'catalog' && view === 'harnesses') ? 'aria-current="page"' : '') +
          '>' +
          n +
          '</a>',
      )
      .join('') +
    '<span role="status" class="ds-loading-status">正在更新…</span></nav><div data-discovery-body></div>';
  const editorial = root.querySelector('[data-editorial]');
  if (editorial) {
    editorial.hidden=!home;
    editorial.innerHTML=home ? (ui.platform ? highlights(result,esc) : featured(esc,result.editorial)) : '';
  }
  const local=ui.platform;
  const scope=
    view==='boards' ? '选择评测项目，核对同一口径的公开成绩。' :
    view==='daily' ? '按日期查看新项目和 MCP 版本变动。' :
    view==='audit' ? '查阅每轮信源采集情况，按名称或状态定位异常。' :
    '按用途检索 '+num(total)+' 条目录资源，核对来源与实测记录。';
  root.querySelector('.ds-mast p').innerHTML=scope+(local?' <a href="#/wiki">团队 Wiki →</a>':'');
  const currentView=ui.platform&&view==='harnesses'?'catalog':view;
  for(const a of root.querySelectorAll('.ds-views a')){
    const isActive=(new URLSearchParams(a.hash.split('?')[1]).get('view')||'catalog')===currentView;
    if(isActive)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  const field=root.querySelector('.ds-search input');
  field.value=options.q;
  field.placeholder=view==='harnesses'?'搜索框架、配置或工具特性…':
    view!=='catalog'?'在资源目录中搜索…':options.kind?'在'+(kinds[options.kind] || '所选分类')+'中搜索名称或用途…':'描述业务需求，或输入资源名称…';
  root.querySelector('[data-discovery-body]').innerHTML =
    (trials || (view === 'harnesses' ? (studyId ? lowCostPanel(studyId, study, esc) : sportsId ? sportsPanel(sportsId, sports, esc, options.q) :
        originalReport ? '<p><a href="#/discover?view=harnesses">← Harness 目录</a></p>' + lowCostEntry(options.q) +
          sportsPanel(null, null, esc, options.q) + harnessPanel(options.q, esc, evaluation) :
          catalog(result, options, ui)) : view === 'daily' ? dailyPanel(editions, params.get('date'), esc) : view === 'boards'
      ? boardPanel(result, detail, options, esc, true)
      : view === 'sites' ? sitePanel(result, esc, true)
      : view === 'audit'
        ? audit(result, esc)
        : '<div class="' +
          (home ? 'ds-columns' : '') +
          '">' +
          (options.q && harnesses.some(h => matchesHarness(h, options.q))
            ? '<a class="ds-audit-link" href="' + esc(route({view:'harnesses', q:options.q})) + '">查看匹配的框架文档 →</a>' : '') +
          catalog(result, options, ui) +
          (home
            ? '<aside>' +
              boardPanel(result, detail, options, esc, false) +
              sitePanel(result, esc, false) +
              '<a class="ds-audit-link" href="#/discover?view=audit"><span><strong>检索记录</strong><small>查看每轮新增与逐项信源检测</small></span> ↗</a></aside>'
            : '') +
          '</div>'));
  const entry=root.querySelector('[data-resource-entry]');
  if (entry && !options.sort) {
    entry.innerHTML='<button type="button" class="entry-trigger primary">＋ 新增能力</button>';
    entry.querySelector('button').onclick=()=>showIntake(ui, options);
  }
  const revealResults=()=>root.querySelector('.ds-views').scrollIntoView({block:'start'});
  if(root.dataset.reveal===location.hash)revealResults();
  delete root.dataset.reveal;
  root.querySelector('.ds-search').onsubmit = (event) => {
    event.preventDefault();
    const q = event.currentTarget.elements.q.value.trim();
    const hash = route({ view: view === 'harnesses' ? view : '', ...facetValues, q, kind: options.kind, source: options.source, status:options.status, lang:options.lang, archive:options.archive, sort:options.sort, paperEvidence:options.paperEvidence });
    if(location.hash===hash)return revealResults();
    root.dataset.reveal=hash;
    location.hash=hash;
  };
  const dates = root.querySelector('[data-hot-date]');
  if (dates) dates.onchange = () => { location.hash = route({view:'daily', date:dates.value}); };
  const sources = root.querySelector('[data-sources]');
  if (sources)
    sources.onchange = () => {
      location.hash = route({ ...options, source: sources.value, page: 1 });
    };
  const resourceStatus = root.querySelector('[data-resource-status]');
  if (resourceStatus) resourceStatus.onchange = () => {
    location.hash = route({...options,status:resourceStatus.value,page:1});
  };
  for (const jump of root.querySelectorAll('[data-page-jump]')) jump.onsubmit = event => {
    event.preventDefault();
    const page = jump.elements.page.valueAsNumber;
    const next = route({...options,...(view==='boards' ? {board:board.id} : {}),page});
    if (location.hash===next) return revealResults();
    root.dataset.reveal=next;
    location.hash=next;
  };
  const statusSelect = root.querySelector('[data-source-status]');
  if (statusSelect) {
    const query=root.querySelector('[data-source-query]');
    const rows=Array.from(root.querySelectorAll('.ds-source-list li'),(row,i)=>({
      row, terms:[result.sources[i].name,result.sources[i].url].join(' ').normalize('NFKC').toLowerCase()
    }));
    query.oninput=statusSelect.onchange=()=>{
      const q=query.value.trim().normalize('NFKC').toLowerCase();
      let n=0;
      for(const {row,terms} of rows){
        row.hidden=!!statusSelect.value && row.dataset.status!==statusSelect.value || !terms.includes(q);
        if(!row.hidden)n++;
      }
      root.querySelector('[data-source-count]').textContent=n===rows.length ? num(n) : num(n)+' / '+num(rows.length);
      root.querySelector('[data-source-empty]').hidden=!!n;
    };
  }
  const boards = root.querySelector('[data-board]');
  if (boards) {
    const focused=root.querySelector('.ds-board-rows li[aria-current]');
    if (focused) focused.scrollIntoView({block:'center'});
    const list=Array.from(boards.options);
    const find=root.querySelector('[data-find-board]');
    const current=boards.value;
    const openBoard=id=>{if(id)location.hash=route({view:'boards',board:id})};
    find.oninput=()=>{
      const q=find.value.trim().toLowerCase();
      const matches=list.filter(o=>o.text.toLowerCase().includes(q));
      const count=matches.length;
      const prompt=new Option(count?'请选择匹配榜单':'没有匹配的榜单','');
      prompt.disabled=true;
      const active=matches.some(o=>o.value===current);
      boards.replaceChildren(...(active ? matches : [prompt,...matches]));
      boards.value=active ? current : '';
      boards.disabled=!count;
      root.querySelector('[data-board-results]').hidden=!active;
      find.nextElementSibling.textContent=q ? (count ? count+' 个匹配，按回车打开首项' : '未找到榜单，请更换关键词') : '';
    };
    find.onkeydown=e=>{
      if(e.isComposing || boards.disabled)return;
      if(e.key==='Enter')openBoard(boards.querySelector('option:not(:disabled)')?.value);
      if(e.key==='ArrowDown'){e.preventDefault();boards.focus()}
    };
    boards.onchange=()=>openBoard(boards.value);
  }
  const items = new Map(result.items.map((i) => [i.id, i]));
  const showDetail = item => {
    const dialog=modal(item.name,itemInfo(item,esc,options.lang,local));
    const supplement=dialog?.querySelector('[data-supplement]');
    if(supplement)supplement.onclick=()=>showIntake(ui, options, item);
  };
  const showResource = async id => {
    try {
      const record = items.get(id) || (await api(endpoint+'?'+new URLSearchParams({id,...(options.sort ? {sort:options.sort} : {})}))).items
        .find(item=>item.id===id || item.aliases?.includes(id));
      if (!isCurrent()) return;
      if (!record) return ui.notify?.('这条资源已合并或不在当前目录中，请按名称查找。');
      showDetail({...record,position:null});
    } catch (error) {
      if (isCurrent()) ui.notify?.(error.message);
    }
  };
  if (view==='catalog' && params.get('id')) await showResource(params.get('id'));
  if (!isCurrent()) return;
  root.onclick = (e) => {
    const page=e.target.closest('.ds-pages a, .ds-hot-catalog');
    if(page && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)root.dataset.reveal=page.hash;
    const pick=e.target.closest('[data-pick]');
    if(pick){void showResource(pick.dataset.pick);return}
    const detail = e.target.closest('[data-resource-detail]');
    if (detail) {
      const entry = result.editorial.find(item=>item.id===detail.dataset.resourceDetail);
      if (entry) void showResource(entry.id);
      return;
    }
    const button = e.target.closest('button[data-item]');
    const item = button && items.get(button.dataset.item);
    if (item) showDetail(item);
  };
}

// Read-only projection of existing test records. The public site has no intake service.
function testRecords({records},esc) {
  return '<div class="trial-log"><section class="ds-panel trial-review">' +
    '<div class="row between wrap"><h2>工具实测</h2><a class="secondary" href="#/discover?sort=trial">目录试排 →</a></div>' +
    records.map(row=>'<article><small>已实测</small><h3><a href="#/discover?id='+esc(encodeURIComponent(row.id))+'">'+
      esc(row.name)+' ↗</a></h3><p>'+esc(row.description)+'</p>'+
      (row.id==='pymupdf4llm' ? '<a class="text-link" href="#/tasks/tool-check?run=pdf-table-2514">查看单测结果与原工单 →</a>' : '')+
      '</article>').join('')+'</section></div>';
}

const entryKinds={tool:'工具 / Harness',skill:'Skill',mcp:'MCP',api:'API',model:'模型',architecture:'架构',rule:'规则',loop:'循环'};
function showIntake(ui, options, existing) {
  const dialog=ui.modal(existing?'补充材料':'新增能力',`<form class="resource-intake">
   <p class="entry-context" hidden></p>
   <div role="status" aria-live="polite"></div><div data-choices></div>
   <label class="field">资源名称或公开链接<input name="query" type="text" required maxlength="1700" placeholder="例如 MinerU、GitHub 仓库或公众号文章"></label>
   <div class="entry-fields"><label class="field">类型<select name="kind">${Object.entries(entryKinds).map(([id,name])=>`<option value="${id}" ${id===options.kind?'selected':''}>${name}</option>`).join('')}</select></label>
   <label class="field">显示名称（选填）<input name="name" maxlength="140" placeholder="默认读取原文标题"></label></div>
   <label class="field">补充链接（选填）<input name="evidenceUrl" type="url" maxlength="1700" placeholder="说明用途、用法的公开项目文档或文章"></label>
   <label class="field">补充材料（选填）<textarea name="notes" maxlength="6000" rows="2" placeholder="粘贴原文片段可辅助定位用途，备注将随线索保留"></textarea></label>
   <p class="muted">在线原型仅预览，不会上传资料或写入目录。</p>
   <div class="entry-buttons"><button class="primary" type="submit" data-prototype-test>检索并收录</button><button class="secondary" type="button" data-clear>清空</button></div>
   </form>`);
  const form=dialog.querySelector('form');
  if (existing) {
    form.elements.query.value=existing.url||existing.name;
    form.elements.namedItem('name').value=existing.name;
    if (Object.hasOwn(entryKinds,existing.kind)) form.elements.kind.value=existing.kind;
  }
  form.querySelector('[data-clear]').onclick=()=>form.reset();
  form.onsubmit=e=>{ e.preventDefault(); ui.unsupported(); };
}

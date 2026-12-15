import { wikiRoute } from './team-wiki-page.js';

export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
export const reportTime = (value) =>
  value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : '';
const fmt = (value) => Number(value || 0).toLocaleString('zh-CN');
const clean = (value) =>
  String(value ?? '')
    .replace(/^\s*[#>]+\s*/u, '')
    .trim();
const types = {
  harness:'Harness',
  model: '模型',
  mcp: 'MCP',
  tool: '工具',
  skill: 'Skill',
  api: 'API',
  paper: '论文',
  architecture: '架构',
  rule: '规则',
  loop: '循环',
  analysis: '分析',
  benchmark: '榜单',
};
function webLink(raw, label) {
  const url = typeof raw === 'string' && URL.parse(raw);
  return url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
    ? '<a href="' +
        esc(url.href) +
        '" target="_blank" rel="noopener noreferrer">' +
        esc(label) +
        ' ↗</a>'
    : '';
}
function knowledgeLink(hit, label) {
  return hit?.id ? '<a href="' + esc(wikiRoute(hit.id)) + '">' + esc(label || hit.name) + '</a>' : '';
}
const lines = (values) => values.map((v) => '<li>' + esc(v) + '</li>').join('');
const pills = (values) => (values || []).map((v) => '<span>' + esc(v) + '</span>').join('');
function disclosure(label, html) {
  return html
    ? '<details class="rr-details"><summary>' +
        esc(label) +
        '</summary><div class="rr-detail-body">' +
        html +
        '</div></details>'
    : '';
}
function gapItem(gap) {
  const step = gap.match(/^「([^」]+)」(.+)/u);
  if (step) return '<li><strong>' + esc(step[1]) + '</strong><p>' + esc(step[2]) + '</p></li>';
  const extract = gap.match(/^(.+?)\s*中的(.+?)[：:]\s*[“"]([\s\S]+?)[”"]$/u);
  if (extract)
    return (
      '<li><strong>' +
      esc(extract[2]) +
      '</strong><p>' +
      esc(extract[3]) +
      '</p><small>' +
      esc(extract[1]) +
      '</small></li>'
    );
  return '<li><p>' + esc(gap) + '</p></li>';
}
function source(hit) {
  const citations = (hit.citations || [])
    .map(
      (c) =>
        '<blockquote><p>' +
        esc(c.quote) +
        '</p><footer>' +
        [esc(c.source), esc(c.locator), webLink(c.url, '原文')].filter(Boolean).join(' · ') +
        '</footer></blockquote>',
    )
    .join('');
  return (
    '<details class="rr-source"><summary><span>' +
    esc(hit.name) +
    '</span><small>' +
    esc(types[hit.kind] || hit.type || '') +
    '</small></summary><div class="rr-detail-body">' +
    (hit.summary ? '<p>' + esc(hit.summary) + '</p>' : '') +
    (hit.reason ? '<p>入选依据 · ' + esc(hit.reason) + '</p>' : '') +
    '<p class="rr-meta">' +
    esc([hit.status, hit.version].filter(Boolean).join(' · ')) +
    '</p>' +
    citations +
    knowledgeLink(hit, '查看 Wiki 知识页') +
    '</div></details>'
  );
}
function publicEvidence(e) {
  const m = e.measurement;
  const measurement = m
    ? [m.benchmark, m.datasetVersion, m.metric, m.value, m.unit, m.configuration]
        .filter((x) => x != null && x !== '')
        .join(' · ')
    : '';
  const label =
    { measurement: '公开测项', documentation: '公开文档', lead: '第三方线索' }[e.kind] || '公开资料';
  return (
    '<li><strong>' +
    label +
    (e.direction === 'unsupported' ? ' · 不支持' : '') +
    '</strong>' +
    (e.summary && e.summary !== e.quote ? '<p>' + esc(e.summary) + '</p>' : '') +
    (e.quote ? '<blockquote>' + esc(e.quote) + '</blockquote>' : '') +
    (measurement ? '<p>' + esc(measurement) + '</p>' : '') +
    '<small>' +
    esc([e.revision, e.locator].filter(Boolean).join(' · ')) +
    '</small> ' +
    webLink(e.source, '原始出处') +
    '</li>'
  );
}
function taskLink(run) {
  const id = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(run.taskId) ? run.taskId.slice(0, 8) : run.taskId;
  const label = run.taskName || '评测任务 ' + id;
  return '<a href="#/tasks/' + encodeURIComponent(run.taskId) + '" data-task="' + esc(run.taskId) + '">' + esc(label) + '</a>';
}
function measurementGroup(g) {
  return (
    '<li><strong>' +
    esc([g.datasetName, g.datasetVersion].filter(Boolean).join(' · ')) +
    '</strong><p>' +
    esc([g.ruleId, g.ruleVersion, g.scene].filter(Boolean).join(' · ')) +
    '</p><ul>' +
    (g.runs || [])
      .map(
        (r) =>
          '<li>' + taskLink(r) + ' · ' +
          esc(r.passed) +
          ' / ' +
          esc(r.total ?? r.evaluated) +
          ' 条样本通过' + (r.total != null && r.total !== r.evaluated ? '，已判 ' + esc(r.evaluated) + ' 条' : '') + '</li>',
      )
      .join('') +
    '</ul></li>'
  );
}
export function radarHtml(chart) {
  if (chart?.mode !== 'weight') return '';
  const axes = chart.axes.filter(axis => axis.value != null && axis.abilities?.length);
  if (axes.length < 3 || axes.length > 6) return '';
  const maximum = chart.mode === 'priority' ? 3 : Math.max(1, ...axes.map(axis => axis.value));
  const point = (i, ratio) => {
    const angle = i * 2 * Math.PI / axes.length - Math.PI / 2;
    return [146 + 81 * ratio * Math.cos(angle), 109 + 81 * ratio * Math.sin(angle)];
  };
  const polygon = values => values.map((v,i) => point(i,v).map(n => n.toFixed(1)).join(',')).join(' ');
  const unit = chart.mode === 'weight' ? '项目权重' : '需求优先程度';
  const shape = axes.every(a => a.value != null) ?
    '<polygon class="shape" points="' + polygon(axes.map(a => a.value / maximum)) + '"/>' :
    axes.flatMap((a,i) => {
      if (a.value == null) return [];
      const [x,y] = point(i, a.value / maximum);
      return ['<path d="M146 109 L' + x + ' ' + y + '" stroke="#37683c" stroke-width="2"/><circle cx="' + x + '" cy="' + y + '" r="3" fill="#37683c"/>'];
    }).join('');
  return '<figure class="rr-radar"><svg viewBox="0 0 292 224" role="img" aria-label="需求画像，' + unit + '">' +
    [0.25,0.5,0.75,1].map(r => '<polygon class="grid" points="' + polygon(axes.map(() => r)) + '"/>').join('') +
    axes.map((_,i) => '<line x1="146" y1="109" x2="' + point(i,1)[0] + '" y2="' + point(i,1)[1] + '"/>').join('') +
    shape +
    axes.map((a,i) => {
      const [x,y] = point(i,1.22);
      return '<text x="' + x + '" y="' + y + '" text-anchor="middle" dominant-baseline="middle">' + esc(a.name) + '</text>';
    }).join('') + '</svg><figcaption><strong>' + unit + '</strong><dl>' + axes.map(a =>
      '<div><dt>' + esc(a.name) + '</dt><dd>' + esc(a.value == null ? a.abilities?.length ? '待确认' : '未指定' :
        chart.mode === 'weight' ? a.value : ['','次要','常规','重点'][a.value]) + '</dd></div>').join('') +
    '</dl></figcaption></figure>';
}
export function pendingHtml(rows = []) {
  if (!rows?.length) return '';
  return disclosure('待确认的要求 · '+rows.length+' 条',
    '<p>下面的建议不会自动加入推荐。撤销范围不明确时保留原要求。请核对原文和能力定义。</p><ul>'+
    rows.map(r=>'<li><b>'+esc(r.fileName)+'</b> · '+esc(r.reason)+'<p>'+esc(r.quote)+'</p>'+
      (r.suggestions||[]).map(s=>'<a href="#/standards?section='+encodeURIComponent(s.id)+'">'+esc(s.name)+' ↗</a>').join('　')+'</li>').join('')+'</ul>');
}
export function contextHtml(rows = []) {
  const labels={excluded:'明确排除',supplied:'已有材料',constraint:'限制条件',background:'背景说明'};
  return rows.length?disclosure('单独核对的原文 · '+rows.length+' 条','<ul>'+rows.map(r=>
    '<li><b>'+esc(labels[r.role]||'背景说明')+'</b> · '+esc(r.fileName)+'<p>'+esc(r.quote)+'</p></li>').join('')+'</ul>'):'';
}
export function requirementsHtml(rows = []) {
  if (!rows.length) return '';
  const priority = {focus:'重点', required:'必需', optional:'次要', ordinary:'常规'};
  const evidence = {measured:'有关联团队实测', public:'有候选 · 待专项实测', leads:'只有待核线索', missing:'尚无候选', historical:'按当时记录'};
  const hasResults = rows.some(row => row.evidence);
  return '<div class="rr-demand-wrap"><table class="rr-demand"><thead><tr><th scope="col">交付要求</th><th scope="col">对应能力</th><th scope="col">项目要求</th>' +
    (hasResults ? '<th scope="col">候选与依据</th>' : '') +
    '</tr></thead><tbody>' + rows.map(row => {
      const quotes = (row.sources || []).filter(source => source.quote);
      const requirement = quotes.length ? '<strong>' + esc(quotes[0].quote) + '</strong>' +
        '<small>' + esc(quotes[0].fileName || '') + '</small>' + (quotes.length > 1 ? '<details><summary>其余原文 · ' +
          (quotes.length - 1) + ' 条</summary><ul>' + quotes.slice(1).map(source => '<li>' +
            esc(source.fileName + ' · ' + source.quote) + '</li>').join('') + '</ul></details>' : '') : '—';
      return '<tr><td>' + requirement + '</td><td><strong>' + esc(row.name) + '</strong><small>' +
        esc([row.group,row.inferred ? '辅助步骤' : ''].filter(Boolean).join(' · ')) + '</small></td><td>' +
        esc(priority[row.priority] || '未指定') + '</td>' + (hasResults ? '<td>' + esc(evidence[row.evidence] || '待核对') +
          '<small>' + esc(row.candidateNames?.length ? row.candidateNames.join('、') + (row.candidateCount > row.candidateNames.length ? '等' + row.candidateCount + ' 个' : '') : row.candidateCount ? row.candidateCount + ' 个候选' : row.leads ? row.leads + ' 条线索' : '') + '</small></td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div>';
}
const iconPaths = {
  MCP:'<path d="M7 7l3-3m1 7l5-5m0 8l4-4M5 9l8 8m-9-3l6 6m3-3l-3 3"/>',
  API:'<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"/>',
  Skill:'<path d="m12 3 2 6 6 3-6 2-2 7-2-7-6-2 6-3z"/>',
  模型:'<path d="m12 3 8 5v9l-8 4-8-4V8zm0 9 8-4M4 8l8 4v9"/>',
  工具:'<path d="M14 5a5 5 0 0 0-6 6l-5 6a2 2 0 0 0 3 3l6-6a5 5 0 0 0 6-7l-3 3-3-2z"/>',
};
function candidate(c, key, selectable) {
  const evidence = c.evidence || [], obs = c.observations || [];
  const basis = (evidence.length ? '<ul>' + evidence.map(publicEvidence).join('') + '</ul>' : '') +
    (obs.length ? '<ul>' + obs.map(measurementGroup).join('') + '</ul>' : '');
  const source = evidence.map(e => e.source).find(raw => typeof raw === 'string' && ['http:','https:'].includes(URL.parse(raw)?.protocol));
  const facts = [];
  for (const group of obs) {
    const run = [...(group.runs || [])].reverse().find(r => r.evaluated > 0);
    if (run) facts.push('<span title="' + esc(group.datasetName || '') + '">BENCH · ' + esc(group.scene || group.datasetName) +
      ' ' + esc(run.passed) + ' / ' + esc(run.evaluated) + ' 通过</span>');
  }
  return '<article class="rr-candidate"><header><span class="rr-type-icon" aria-hidden="true"><svg viewBox="0 0 24 24">' +
    (iconPaths[c.type] || iconPaths.工具) + '</svg></span><div class="rr-resource-title"><small>' +
    esc([c.type, c.version].filter(Boolean).join(' · ')) + '</small><h4>' + esc(c.name) + '</h4></div>' +
    (selectable ? '<button type="button" class="secondary" data-choose="' + key + '">加入候选区</button>' : '') +
    '</header><p class="rr-resource-summary">' + esc(c.summary || evidence[0]?.summary || evidence[0]?.quote || c.trial) + '</p>' +
    '<div class="rr-resource-meta">' + (source ? webLink(source, URL.parse(source).hostname) : '') +
    (c.wikiId ? knowledgeLink({id:c.wikiId},'工具 Wiki') : '') + facts.join('') + '</div>' +
    (c.conditionGaps?.length ? '<ul class="rr-conditions">' + lines(c.conditionGaps) + '</ul>' : '') +
    (c.evidenceBasis === 'profile' ? '<small>中文用途与本步骤匹配，实际效果待测</small>' : '') +
    (c.evidenceBasis === 'semantic' ? '<small>原文语义匹配 · 待业务验证</small>' : '') +
    (c.rankNote ? '<p class="rr-meta">' + esc(c.rankNote) + '</p>' : '') +
    (c.taskEvidence ? '<blockquote class="rr-task-evidence">' + esc(c.taskEvidence.quote) + '</blockquote>' : '') +
    disclosure('核对依据 · ' + evidence.length + ' 条公开资料，' + obs.length + ' 组团队实测',
      (c.status ? '<p>' + esc(c.status) + '</p>' : '') + basis) + '</article>';
}
function rankingFeedback(step, index) {
  if (!step.rankScope || step.candidates.length < 2) return '';
  const options = step.candidates.map((c,i) => '<option value="' + i + '">' + esc(c.name) + '</option>');
  return disclosure('留下排序案例','<form class="rr-rank-feedback" data-rank-step="' + index + '"><label>优先推荐<select name="preferred">' +
    options.join('') + '</select></label><label>对比候选<select name="alternative">' +
    options.map((option,i) => i === 1 ? option.replace('<option ', '<option selected ') : option).join('') +
    '</select></label><label>在这类需求下，为什么优先选它？<textarea name="reason" required maxlength="800" rows="2"></textarea></label>' +
    '<button type="submit" class="secondary">保存到排序知识库</button><span role="status"></span></form>');
}
function stepsHtml(steps, retrieval, choose, feedback, card) {
  return steps
    .map((step, i) => {
      const stage = retrieval?.steps?.find((s) => s.query === step.name);
      const extra = (step.modelRequirements || [])
        .map(
          (m) =>
            '<li>' +
            esc(m.description) +
            ' · ' +
            (m.priority === 'required' ? '必需' : '偏好') +
            ' · ' +
            (m.basis === 'inferred' ? '推导步骤' : '原文要求') +
            '<p>' +
            esc(m.source?.name) +
            ' · ' +
            esc(m.source?.quote) +
            '</p>' +
            (m.acceptance ? '<p>验收要求 · ' + esc(m.acceptance) + '</p>' : '') +
            '</li>',
        )
        .join('');
      const context =
        (step.quote
          ? '<p>' +
            esc(step.inferred ? '建议的辅助步骤' : '需求依据') +
            ' · ' +
            esc(step.fileName) +
            '</p><blockquote>' +
            esc(step.quote) +
            '</blockquote>'
          : '') +
        (extra ? '<ul>' + extra + '</ul>' : '') +
        (stage?.hits?.length
          ? '<ul>' +
            stage.hits
              .map(
                (h) =>
                  '<li>' +
                  knowledgeLink(h) +
                  (h.covers?.length ? ' · ' + esc(h.covers.join('、')) : '') +
                  '</li>',
              )
              .join('') +
            '</ul>'
          : '');
      return (
        '<section class="rr-step"><header><span>' +
        String(i + 1).padStart(2, '0') +
        '</span><h3>' +
        esc(step.name) +
        '</h3></header>' +
        (stage?.status ? '<p>' + esc(stage.status) + '</p>' : '') +
        disclosure('步骤依据', context) +
        (step.productionGap ? '<p class="sol-gap">' + esc(step.productionGap) + '</p>' : '') +
        (step.solutionCandidates||[]).map(c=>card(c,true)).join('') +
        '<div class="rr-resource-grid">' +
        ((step.candidates || []).map((c, j) => candidate(c, i + '-' + j, choose)).join('') ||
          (!stage?.status && !step.solutionCandidates?.length ? '<p class="rr-meta">此步尚无可选候选。</p>' : '')) +
        '</div>' +
        (step.pending?.length ? disclosure('待核线索 · ' + step.pending.length, '<ul>' + step.pending.map(item =>
          '<li><strong>' + (item.wikiId ? knowledgeLink({id:item.wikiId,name:item.name}) : esc(item.name)) + '</strong> · ' +
          esc(item.reason) + (item.quote ? '<p>' + esc(item.quote) + '</p>' : '') + webLink(item.source,'出处') + '</li>').join('') + '</ul>') :
          step.unverifiedCount ? '<p class="rr-meta">有 ' + esc(step.unverifiedCount) + ' 条待核线索。</p>' : '') +
        (feedback ? rankingFeedback(step, i) : '') +
        (step.total > step.candidates?.length
          ? '<small>已展示 ' + step.candidates.length + ' / ' + step.total + ' 个候选。</small>'
          : '') +
        '</section>'
      );
    })
    .join('');
}
function samplePlan(plan) {
  return (
    '<p>' +
    esc(plan.protocol) +
    '</p><ol class="rr-plan">' +
    plan.cases
      .map(
        (c) =>
          '<li><h3>' +
          esc(c.name) +
          '</h3><dl>' +
          '<dt>如何取样</dt><dd>' +
          esc(c.selection) +
          '</dd><dt>如何判断</dt><dd>' +
          esc(c.check) +
          '</dd></dl>' +
          disclosure(
            '需求原文 · ' + (c.source?.fileName || ''),
            '<blockquote>' + esc(c.source?.quote) + '</blockquote>',
          ) +
          '</li>',
      )
      .join('') +
    '</ol>'
  );
}
function audit(report) {
  const r = report.retrieval,
    trace = r?.trace,
    extraction = report.extraction;
  const stages = trace?.stages || [],
    shortlist = trace?.shortlist || [];
  const words = trace?.terms || [];
  const stageLookups = (r?.steps || [])
    .map(
      (s) =>
        '<li><strong>' +
        esc(s.query) +
        '</strong><p>' +
        esc(s.status) +
        '</p>' +
        ((s.queries || []).length
          ? '<ul>' +
            s.queries
              .map((q) => '<li>' + esc(q.query) + ' · 命中 ' + fmt(q.matched) + '</li>')
              .join('') +
            '</ul>'
          : '') +
        (s.hits || []).map((h) => knowledgeLink(h)).join(' · ') +
        (s.gaps?.length ? '<p>待核实 · ' + esc(s.gaps.join('、')) + '</p>' : '') +
        '</li>',
    )
    .join('');
  const traceHtml = trace
    ? '<p>' +
      esc(
        [
          trace.model || '本地检索',
          { rules: '本地匹配', fallback: '已回退', model: '模型参与' }[trace.status] || trace.status,
        ]
          .filter(Boolean)
          .join(' · '),
      ) +
      '</p>' +
      '<ol class="rr-stages">' +
      stages
        .map((s) => '<li><strong>' + esc(s.name) + '</strong><p>' + esc(s.detail) + '</p></li>')
        .join('') +
      '</ol>' +
      disclosure(
        '检索词 · ' + words.length,
        words.length ? '<div class="rr-pills">' + pills(words) + '</div>' : '',
      ) +
      disclosure(
        '初筛候选及命中词',
        shortlist.length
          ? '<ul>' +
              shortlist
                .map(
                  (s) =>
                    '<li><strong>' +
                    esc(s.name) +
                    '</strong><p>' +
                    esc((s.matched || []).join('、')) +
                    '</p></li>',
                )
                .join('') +
              '</ul>'
          : '',
      ) +
      disclosure('分步检索记录', stageLookups ? '<ol>' + stageLookups + '</ol>' : '')
    : '';
  const snap = extraction
    ? '<dl class="rr-fields">' +
      [
        ['提取方式', extraction.status === 'model' ? extraction.model : '本地字典与匹配规则'],
        ['检索策略', extraction.strategyVersion],
        ['字典版本', report.dictionaryVersion],
        ['输入 SHA-256', extraction.inputHash],
        ['提示词版本', extraction.promptHash],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>')
        .join('') +
      '</dl>'
    : '';
  const materials = (report.materials || [])
    .map((m) => disclosure(m.fileName || '需求原文', '<pre>' + esc(m.text) + '</pre>'))
    .join('');
  return (
    traceHtml +
    disclosure('提取方式与快照', snap) +
    disclosure('查看提交的需求', materials) +
    '<p class="rr-meta">' +
    esc(
      report.indexedCount != null ? '检索范围包含 ' + fmt(report.indexedCount) + ' 项已收录资料。' : '',
    ) +
    esc(report.coverage?.outdated ? ' ' + fmt(report.coverage.outdated) + ' 项已过期画像排除。' : '') +
    esc(report.coverage?.uncompiled ? ' ' + fmt(report.coverage.uncompiled) + ' 项资料待编译。' : '') +
    '</p>'
  );
}

const projectLabels = {unranked:'仅对照（总权重为零）',preferred:'池内首选',provisional:'待验证首选',tied:'并列首选',none:'全池未达标',insufficient:'现有证据不可区分'};
function projectHeading(match) {
  return [projectLabels[match.status], ...match.leaders.map(c => c.name + ' · ' + c.version)].join(' / ');
}
function projectHtml(match) {
  const heading = esc(projectHeading(match));
  const details = match.candidates.map(c => {
    const configs = [...new Set(c.axes.flatMap(a => a.runs.map(r => r.composition)).filter(Boolean))];
    const composition = configs.length
      ? '<p><strong>方案组成与输入</strong></p>' + configs.map(v => '<p>' + esc(v) + '</p>').join('')
      : '<p>尚未记录本版本的方案组成，可查看下方逐题证据。</p>';
    const criteria = c.conditions.map(h => h.condition + ' · ' + ({met:'已核实',conflict:'冲突',unknown:'待核实'})[h.status] + (h.evidence ? ' · ' + h.evidence : ''));
    const bounds = (low, high) => low == null ? '未加权' : low === high ? low.toFixed(1) : low.toFixed(1) + ' 至 ' + high.toFixed(1);
    const rows = c.axes.map(a => {
      const runs = a.runs.map(r => taskLink(r) + ' · ' +
        esc(r.evaluated ? r.passed + '/' + r.evaluated + ' 项已判通过' + (r.evaluated < r.total ? '，另有 ' + (r.total - r.evaluated) + ' 项待判' : '') : r.total + ' 项尚无判定')).join('、');
      return '<li><strong>' + esc(a.label + ' · ' + a.scene) + '</strong><p>' + esc('权重 ' + a.weight + (a.targetPercent == null ? '' : (a.priority === 'ordinary' ? ' · 达标封顶 ' : ' · 重点目标 ') + a.targetPercent + '%') + (a.minPercent == null ? '' : ' · 最低 ' + a.minPercent + '%')) +
        ' · ' + esc((a.runs.some(r => r.evaluated) ? '观测范围 ' : '未知，可能范围 ') + bounds(a.low, a.high) + '%') + ' · ' + (runs || '缺少实测') + '</p>' + (a.gap ? '<small>' + esc(a.gap) + '</small>' : '') + '</li>';
    }).join('');
    return disclosure(c.name + ' · ' + c.version + (c.excluded ? ' · 硬条件冲突' : ''),
      composition + '<p>加权贡献范围 ' + esc(bounds(c.lower, c.upper)) + '</p><ul>' + rows + lines(criteria) + '</ul>' + (c.nextTest ? '<p>' + esc(c.nextTest) + '</p>' : ''));
  }).join('');
  return '<p class="rr-lead">' + heading + '</p><p>按可核实贡献的下界比较。缺测项保留可能范围，复测结果保留最低与最高值。</p>' + details;
}

export function renderReportReader(box, report, { basket=()=>[], onSelectCandidate, onOpenTask, onSaveRanking } = {}) {
  const steps = report.steps || [],
    retrieval = report.retrieval,
    gaps = report.gaps || [],
    experimentalEvidence = report.experimentalEvidence || [];
  const candidates = steps.flatMap((s) => s.candidates || []);
  const solutions=report.recommendations||[], frames=report.harnessCandidates||[], rank=report.solutionRanking;
  const count = report.projectMatch?.candidates.length ?? (solutions.length ?
    new Set([...candidates,...solutions,...frames,...solutions.flatMap(s=>s.tools||[])].map(c=>c.uri||c.name)).size :
    report.candidateCount ?? new Set(candidates.map((c) => c.uri || c.name)).size);
  const tested = report.projectMatch ? report.projectMatch.candidates.filter(c => c.axes.some(a => a.runs.length)).length : new Set(
    [...candidates.filter(c=>c.observations?.some(o=>o.runs?.length)||c.toolFit?.trial||c.linkedCheck),
      ...solutions.flatMap(s=>s.tools||[]).filter(t=>t.trial)].map(c=>c.uri||c.name),
  ).size;
  const hits = retrieval?.hits || [];
  const sources = new Map();
  for (const hit of [...hits, ...(retrieval?.steps || []).flatMap((step) => step.hits || [])]) {
    const saved = sources.get(hit.id);
    if (!saved) {
      sources.set(hit.id, { ...hit, citations: [...(hit.citations || [])] });
      continue;
    }
    for (const citation of hit.citations || []) {
      const alreadyShown = saved.citations.some((c) =>
        c.id && citation.id ? c.id === citation.id :
          c.url === citation.url && c.locator === citation.locator && c.quote === citation.quote,
      );
      if (!alreadyShown) saved.citations.push(citation);
    }
  }
  const doc = report.materials?.find((m) => m.fileName === report.title);
  const docTitle = doc?.text?.match(/^#\s+([^\n]+)/m)?.[1];
  const requestedTitle=solutions.some(c=>c.userRequested) && report.originalQuestion?.startsWith(report.title)
    ? report.originalQuestion.split(/[。！？\n]/u)[0].slice(0,80) : '';
  const firstSentence = clean(docTitle || requestedTitle || report.title || '问询报告').split(/[\n。！？；：]/u)[0];
  const topic = firstSentence.length > 40 ? firstSentence.split(/[，,]/u)[0] : firstSentence;
  const missingFromProfile = report.projectProfile && report.projectDraft ? [
    ...report.projectDraft.axes.filter(a => !report.projectProfile.axes.some(v => v.capabilityId === a.capabilityId)).map(a => a.label),
    ...report.projectDraft.hardConditions.filter(h => !(report.projectProfile.hardConditions || []).includes(h.condition)).map(h => h.condition),
  ] : [];
  const scopeNote = missingFromProfile.length ? '以下原文要求尚待纳入本次比较：' + missingFromProfile.join('、') + '。' : '';
  const hasRoutes = !report.projectMatch && solutions.length > 0;
  const testedSummary = tested
    ? '其中 ' + fmt(tested) + ' 个候选有团队评测或单项实测。整套方案仍需单独验证。'
    : '这些候选的业务效果仍需团队样本验证。';
  const lead = report.projectMatch ? projectHeading(report.projectMatch) + '。' + tested + ' 个配置有可追溯实测。' + scopeNote : report.example
    ? '示例选取了 ' + fmt(count) + ' 个候选，可查看其公开依据并带入评测。'
    : count
    ? (hasRoutes ? '合并各步骤、方案和可选框架后，共 ' + fmt(count) + ' 个不同候选。' :
      '找到 ' + fmt(count) + ' 个可供评测的候选。') + testedSummary
    : '本次问询未找到符合要求的候选。';
  const requirements = report.requirements?.length ? report.requirements : steps.map(step => ({
    name:step.name, sources:[{quote:step.quote,fileName:step.fileName}], inferred:step.inferred,
    candidateCount:step.candidates?.length, candidateNames:step.candidates?.slice(0,2).map(item => item.name), leads:step.pending?.length,
    evidence:step.candidates?.some(candidate => candidate.observations?.some(item => item.runs?.some(run => run.evaluated > 0))) ?
      'measured' : step.candidates?.length ? 'public' : step.pending?.length ? 'leads' : 'missing',
  }));
  const noCandidates = requirements.filter(row => row.evidence === 'missing' || row.evidence === 'leads').length;
  const noMeasurements = requirements.filter(row => row.evidence !== 'measured').length;
  const choices=[];
  function add(c,label='加入候选区'){
    if(!onSelectCandidate||!c.uri)return '';
    const i=choices.push(c)-1;
    const has=basket().some(s=>s.reportId===report.id&&s.uri===c.uri&&(s.version||'')===(c.version||''));
    return `<button class="secondary" type="button" data-solution="${i}" ${has?'disabled':''}>${has?'已加入':esc(label)}</button>`;
  }
  function card(c,compact=false){
    const source=(c.evidence||[]).map(e=>{
      const url=String(e.url||'');
      const a=url.startsWith('#/cte?')?`<a href="${esc(url)}">CTE · ${esc(e.title)} →</a>`:
        url.startsWith('#/tasks/')?`<a href="${esc(url)}">${esc(e.title)} →</a>`:webLink(url,e.title)||esc(e.title);
      const visibleTrial = c.standalone && c.tools[0].trial && c.tools[0].trial === e.summary;
      return `<p>${a}${e.observedAt?` · 收录于 ${esc(e.observedAt.slice(0,10))}`:''}${visibleTrial?'':'<br>'+esc(e.summary)}</p>`;
    }).join('');
    const after=c.afterRank;
    const route=c.standalone?'独立工具':c.proposed?'工具试配':solutions[0]?.proposed&&!c.tools?.length?'不加工具':'';
    return `<article class="sol-card ${compact?'compact':''}"><div><strong>${after&&!compact?String(after).padStart(2,'0')+'　':''}${esc(c.name)}</strong>${add(c)}</div>
      <small>${esc([route,c.evaluationStatus,c.model&&'模型版本 '+(c.modelVersion||'未披露'),c.reasoning&&'推理设置 '+c.reasoning,!c.userRequested&&c.harness&&'框架版本 '+(c.harnessVersion||'未披露')].filter(Boolean).join(' · '))}</small>
      ${compact?'':`<p>${esc(c.reason)}</p>`}
      ${c.standalone?`<p>用于${esc(c.tools[0].task)}</p><small>${esc(c.version?.startsWith('文档 ')?'来源'+c.version:'版本 '+(c.version||'未披露'))}</small>
        ${c.tools[0].trial?`<p>实测范围　${esc(c.tools[0].trial)}</p>`:''}`:''}
      ${(c.standalone?[]:c.tools||[]).map(t=>`<section class="sol-tool">
        <div><b>${esc(t.name)}</b> <small>${esc(t.version||'版本未披露')}</small> ${add(t,'单独加入')}</div>
        ${t.task?`<p>用于${esc(t.task)}</p>`:''}
        <p>${esc(t.reason)}</p>
        ${t.trial?`<small>独立工具实测　${esc(t.trial)}</small>`:''}
        ${t.limits?`<small>${esc(t.limits)}</small>`:''}
        ${t.url?.startsWith('#/cte?')?'':webLink(t.url,'查看工具出处')}
      </section>`).join('')}
      ${(c.reviewTips||[]).map(t=>`<p><a href="${esc(t.url)}">人工验收建议 · ${esc(t.title)}</a></p><small>${esc(t.summary)}</small>`).join('')}
      ${(c.evidence||[]).filter(e=>e.kind==='cte'&&e.url?.startsWith('#/cte?')).map(e=>`<a href="${esc(e.url)}">查看经验与轨迹 · ${esc(e.title)} →</a>`).join('')}
      ${compact?'':`<small>${after?'召回第 '+esc(c.beforeRank)+' → 推荐第 '+esc(after)+'　':''}${esc(c.changeReason)}</small>`}
      ${!compact&&c.gaps?.length?`<p class="sol-gap">${esc(c.gaps.join(' · '))}</p>`:''}
      ${disclosure('查看依据与适用条件',(compact?`<p>${esc([c.reason,...c.gaps||[]].filter(Boolean).join(' · '))}</p>`:'')+source)}
    </article>`;
  }
  const sections = [
    {id:'solutions',label:report.localPairsOnly?'点名搭配':solutions.some(c=>c.status==='verified')?'推荐方案':'推荐试用方案',
      html:solutions.length?solutions.slice(0,2).map(c=>card(c)).join('')+
      (solutions.length>2?disclosure('其他候选 · '+(solutions.length-2),solutions.slice(2).map(c=>card(c)).join('')):'')+
      (frames.length?disclosure('可另行搭配的框架 · 暂无组合成绩',frames.map(c=>card(c)).join('')):'')+
      (rank?disclosure('召回与重排记录',`<p>${esc(rank.channels.join('、'))} → ${esc(rank.method)}</p>
        <h4>重排前</h4><ol>${lines(rank.before)}</ol><h4>重排后</h4><ol>${lines(rank.after)}</ol><p>${esc(rank.limitations.join(' '))}</p>`):''):
        report.clarifications?.length?`<p>${esc(report.clarifications[0].question)}</p><a href="#/inquiry">补充需求</a>`:''},
    {
      id: 'overview',
      label: '报告摘要',
      html:
        '<p class="rr-lead">' +
        esc(report.localPairsOnly?report.extraction.reason:lead) +
        '</p><dl class="rr-stats">' +
        (report.localPairsOnly ? [['可选连接',solutions.length],['需求能力',requirements.length]] : [
          [hasRoutes ? '推荐方案与备选' : '候选方案', hasRoutes ? solutions.length : count],
          [report.example ? '已附实测的候选' : '有实测记录的候选', tested],
          ['暂无候选的要求', noCandidates],
          ['待专项实测的要求', noMeasurements],
        ])
          .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + fmt(v) + '</dd></div>')
          .join('') +
        '</dl>' +
        (report.ranking ? '<p class="rr-meta">' + esc([
          '工具目录 ' + fmt(report.ranking.corpus) + ' 项，召回 ' + fmt(report.ranking.recalled) + ' 个候选' +
            (Number.isInteger(report.ranking.reranked) ? '，其中模型已重排 ' + fmt(report.ranking.graded??report.ranking.reranked) + ' 个' : ''),
          !report.ranking.modelsEnabled ? '工具检索使用本地规则' :
          [report.ranking.vectorFailed ? '向量召回未完成' : '', report.ranking.rerankFailed ? '部分任务未完成模型重排' : ''].filter(Boolean).join(' · ')
        ].filter(Boolean).join(' · ')) + '</p>' : '') +
        recallDetails(steps) +
        (report.extraction?.reason
          ? '<p class="rr-meta">' + esc(report.extraction.reason) + '</p>'
          : ''),
    },
    {id:'demand',label:'需求与能力对照',html:requirementsHtml(requirements) + pendingHtml(report.pendingRequirements) + contextHtml(report.context) + radarHtml(report.demandChart)},
    { id:'steps',label:'按能力选候选',html:stepsHtml(steps, retrieval, !!onSelectCandidate, !!onSaveRanking,card) },
    {id:'profile-draft', label:'验收条件与权重', html:report.projectDraft && (report.projectDraft.axes.some(a => a.targetPercent != null || a.minPercent != null || a.weight != null || a.conflicts?.length) || report.projectDraft.hardConditions.length) ?
      '<p>从需求原文提取，项目权重和题组由负责人核对。</p><ul>' +
      report.projectDraft.axes.filter(a => a.targetPercent != null || a.minPercent != null || a.weight != null || a.conflicts?.length).map(a => '<li><strong>' + esc(a.label) + '</strong> · ' +
        esc('目标 ' + (a.targetPercent == null ? '待核对' : a.targetPercent + '%') + ' · 下限 ' + (a.minPercent == null ? '待核对' : a.minPercent + '%') + ' · 权重 ' + (a.weight ?? '待核对')) +
        a.sources.map(s => '<p>' + esc(s.fileName + ' · ' + s.quote) + '</p>').join('') + '</li>').join('') +
      report.projectDraft.hardConditions.map(h => '<li>硬条件 · ' + esc(h.condition) + '<p>' + esc(h.fileName + ' · ' + h.quote) + '</p></li>').join('') + '</ul>' : ''},
    {id:'project', label:'项目画像与首选', html: report.projectMatch ? projectHtml(report.projectMatch) : ''},
    {
      id:'experimental-evidence',
      label:'相关研究证据',
      html:experimentalEvidence.length
        ? '<p>可参考实验方法与数据条件。项目通过率取自选定题集的评分记录。</p><ul>' +
          experimentalEvidence.map(item => '<li>' + taskLink({taskId:item.taskId, taskName:item.title}) +
            '<p>' + esc(item.summary) + '</p></li>').join('') + '</ul>'
        : '',
    },
    {
      id: 'gaps',
      label: '证据缺口',
      html: gaps.length ? '<ol class="rr-gaps">' + gaps.map(gapItem).join('') + '</ol>' : '',
    },
    {
      id: 'samples',
      label: '首批样本计划',
      html: report.samplePlan?.cases?.length ? samplePlan(report.samplePlan) : '',
    },
    {
      id: 'sources',
      label: 'Wiki 来源',
      html: retrieval
        ? '<p class="rr-meta">' +
          (report.example ? '本示例引用 ' : '检索命中 ' + fmt(retrieval.total ?? retrieval.trace?.matched ?? hits.length) + ' 页。本报告收录 ') +
          fmt(sources.size) +
          ' 个关联知识页。</p>' +
          [...sources.values()].map(source).join('') +
          (retrieval.trace?.analysisPage?.id
            ? knowledgeLink(retrieval.trace.analysisPage, '查看本次 Wiki 分析')
            : '') +
          ((retrieval.relatedAnalyses || []).length
            ? '<ul>' +
              retrieval.relatedAnalyses.map((p) => '<li>' + knowledgeLink(p) + '</li>').join('') +
              '</ul>'
            : '')
        : '',
    },
    { id: 'trace', label: report.example ? '示例查询轨迹' : '查询轨迹', html: audit(report) },
  ].filter((s) => s.html && !(report.localPairsOnly && ['steps','trace','sources'].includes(s.id)));
  box.className = 'rr-shell';
  box.innerHTML =
    '<div class="rr-toolbar"><a href="#/inquiry">← 返回问询台</a><span>' + (report.example ? '示例报告' : '问询报告') + '</span><time>' +
    esc(reportTime(report.createdAt)) +
    '</time>'+(onSelectCandidate?`<a class="sol-basket" href="#/tasks/new">候选区 · <b data-basket-count>${basket().length}</b> →</a>`:'')+'</div>' +
    '<div class="rr-progress"><span></span></div><div class="rr-layout"><nav class="rr-toc" aria-label="章节导航">' +
    '<button type="button" class="rr-toggle" aria-expanded="false" aria-controls="rr-contents">报告目录 <span></span></button><p>报告目录</p><ol id="rr-contents">' +
    sections
      .map((s) => '<li><button type="button" data-jump="' + s.id + '">' + s.label + '</button></li>')
      .join('') +
    '</ol></nav>' +
    '<article class="rr-viewport" tabindex="0" aria-label="问询报告正文"><div class="rr-paper"><header class="rr-title"><h1 tabindex="-1">' +
    esc(topic || '问询报告') +
    '</h1>' +
    '<p>' +
    esc(report.mode) +
    '</p>' + retrievalNotice(report.ranking, count) + '</header>' +
    sections
      .map(
        (s) =>
          '<section class="rr-section" data-section="' +
          s.id +
          '"><h2 tabindex="-1">' +
          s.label +
          '</h2>' +
          s.html +
          '</section>',
      )
      .join('') +
    '</div></article></div>';
  const viewport = box.querySelector('.rr-viewport'),
    toc = box.querySelector('.rr-toc'),
    toggle = box.querySelector('.rr-toggle');
  const sectionsDom = Array.from(box.querySelectorAll('[data-section]')),
    links = Array.from(toc.querySelectorAll('[data-jump]'));
  const progress = box.querySelector('.rr-progress span');
  const track = () => {
    const range = viewport.scrollHeight - viewport.clientHeight,
      position = viewport.scrollTop;
    const bottom = range > 0 && position >= range - 2;
    const top = viewport.getBoundingClientRect().top;
    const active = bottom
      ? sectionsDom.at(-1)
      : sectionsDom.findLast((s) => s.getBoundingClientRect().top <= top + 60) || sectionsDom[0];
    links.forEach((b) =>
      b.dataset.jump === active.dataset.section
        ? b.setAttribute('aria-current', 'location')
        : b.removeAttribute('aria-current'),
    );
    toggle.lastElementChild.textContent = active.querySelector('h2').textContent;
    progress.style.transform = 'scaleX(' + (range > 0 ? Math.min(1, position / range) : 1) + ')';
  };
  const open = (visible) => {
    toc.classList.toggle('rr-open', visible);
    toggle.setAttribute('aria-expanded', String(visible));
  };
  toggle.onclick = () => open(toggle.getAttribute('aria-expanded') !== 'true');
  toc.onkeydown = (e) => {
    if (e.key === 'Escape') {
      open(false);
      toggle.focus();
    }
  };
  toc.onfocusout = (e) => {
    if (!toc.contains(e.relatedTarget)) open(false);
  };
  let frame = 0;
  const schedule = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        track();
      });
  };
  viewport.addEventListener('scroll', schedule, { passive: true });
  viewport.addEventListener('toggle', schedule, true);
  const sizeObserver = new ResizeObserver(schedule);
  sizeObserver.observe(viewport);
  sizeObserver.observe(viewport.firstElementChild);
  box.onclick = async (e) => {
    const btn=e.target.closest('[data-solution]');
    if(btn&&onSelectCandidate){
      const c=choices[+btn.dataset.solution];btn.disabled=true;
      if(await onSelectCandidate({...c,reportId:report.id})){
        for(const other of box.querySelectorAll('[data-solution]')){
          if(choices[+other.dataset.solution].uri===c.uri){other.disabled=true;other.textContent='已加入'}
        }
      } else btn.disabled=false;
      return;
    }
    const jump = e.target.closest('[data-jump]');
    if (jump) {
      const section = sectionsDom.find((s) => s.dataset.section === jump.dataset.jump);
      open(false);
      const top =
        section.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top +
        viewport.scrollTop -
        20;
      viewport.scrollTo({
        top,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
      section.querySelector('h2').focus({ preventScroll: true });
      return;
    }
    const action = e.target.closest('[data-task],[data-choose]');
    if (action?.dataset.task && onOpenTask) {
      e.preventDefault();
      onOpenTask(action.dataset.task);
    }
    if (action?.dataset.choose && onSelectCandidate) {
      const [i, j] = action.dataset.choose.split('-').map(Number);
      if(await onSelectCandidate({ ...steps[i].candidates[j], reportId: report.id })){
        action.disabled=true;action.textContent='已加入';
      }
    }
  };
  if (onSaveRanking) box.onsubmit = async event => {
    const form = event.target.closest('[data-rank-step]');
    if (!form) return;
    event.preventDefault();
    const message = form.querySelector('[role=status]');
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      const saved = await onSaveRanking({stepId:steps[Number(form.dataset.rankStep)].id, preferred:Number(form.elements.preferred.value),
        alternative:Number(form.elements.alternative.value), reason:form.elements.reason.value});
      message.textContent = saved?.message || '已保存，下次同类任务重排时可引用。';
    } catch (error) { message.textContent = error.message; }
    finally { submit.disabled = false; }
  };
  track();
  box.querySelector('h1').focus({ preventScroll: true });
  return () => { sizeObserver.disconnect(); cancelAnimationFrame(frame); };
}


export function recallDetails(steps) {
  const traced = steps.filter(s => s.recall);
  if (!traced.length) return '';
  const statuses = { failed:'不可用，已回退', disabled:'未启用', restricted:'仅核对指定实测', empty:'无材料' };
  const columns = ['步骤','词项','向量','重叠','保留','仅向量','已重排','缺证跳过'];
  const rows = traced.map(step => {
    const r = step.recall;
    const semantic = r.vectorState === 'complete' ? fmt(r.vector) : statuses[r.vectorState] || '未完成';
    const cells = [fmt(r.profile), semantic, fmt(r.overlap), fmt(step.recalled), fmt(r.vectorOnly), fmt(r.graded), fmt(r.withheld)];
    return '<tr><th scope="row">' + esc(step.name) + '</th>' +
      cells.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>';
  }).join('');
  return disclosure('查看各步骤的召回和缺证情况',
    '<div class="rr-recall"><table aria-label="按步骤查看检索和重排"><thead><tr>' +
    columns.map(v => '<th scope="col">' + v + '</th>').join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<p>重叠指初筛后词项与语义向量都命中的候选。保留数会再考虑实测、具体用途和版本。仅向量指保留项中只靠语义找到的候选。</p>' +
    '<p>同一候选可以支持多个步骤。跨步骤去重后最多召回 ' + fmt(traced[0].recall.limit) + ' 个，不能把各行直接相加。</p>');
}

export function retrievalNotice(ranking, count) {
  if (!ranking) return '';
  const unavailable = [ranking.vectorFailed && '语义检索', ranking.rerankFailed && '模型重排'].filter(Boolean);
  const lines = [];
  if (unavailable.length) {
    lines.push(unavailable.join('、') + '未完成。' + (count
      ? '本次使用可用的检索结果和已有证据，恢复后可再次问询。'
      : '恢复后可再次问询。'));
  }
  if (!count) lines.push('没有可确认的执行方案。请补充输入样例、期望的输出或可用的数据来源。');
  return lines.length ? '<div class="rr-fallback" role="note">' + lines.join(' ') +
    ' <a href="#/inquiry">返回问询台</a></div>' : '';
}

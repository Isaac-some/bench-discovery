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
          '<li><a href="#/tasks/' +
          encodeURIComponent(r.taskId) +
          '" data-task="' +
          esc(r.taskId) +
          '">评测任务</a> · ' +
          esc(r.passed) +
          ' / ' +
          esc(r.evaluated) +
          ' 条样本通过</li>',
      )
      .join('') +
    '</ul></li>'
  );
}
function candidate(c, key, selectable) {
  const evidence = c.evidence || [],
    obs = c.observations || [];
  const basis =
    (evidence.length ? '<ul>' + evidence.map(publicEvidence).join('') + '</ul>' : '') +
    (obs.length ? '<ul>' + obs.map(measurementGroup).join('') + '</ul>' : '');
  return (
    '<article class="rr-candidate"><header><div><small>' +
    esc([c.type, c.version].filter(Boolean).join(' · ')) +
    '</small><h4>' +
    esc(c.name) +
    '</h4></div>' +
    (selectable
      ? '<button type="button" class="secondary" data-choose="' + key + '">带入评测</button>'
      : '') +
    '</header>' +
    '<p>' +
    esc(c.trial) +
    '</p><p class="rr-meta">' +
    esc(c.status) +
    '</p>' +
    (c.conditionGaps?.length ? '<ul class="rr-conditions">' + lines(c.conditionGaps) + '</ul>' : '') +
    disclosure('核对依据 · ' + evidence.length + ' 条公开资料，' + obs.length + ' 组团队实测', basis) +
    '</article>'
  );
}
function stepsHtml(steps, retrieval, choose) {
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
        ((step.candidates || []).map((c, j) => candidate(c, i + '-' + j, choose)).join('') ||
          (!stage?.status ? '<p class="rr-meta">此步尚无可选候选。</p>' : '')) +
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

export function renderReportReader(box, report, { onSelectCandidate, onOpenTask } = {}) {
  const steps = report.steps || [],
    retrieval = report.retrieval,
    gaps = report.gaps || [];
  const candidates = steps.flatMap((s) => s.candidates || []);
  const count = report.candidateCount ?? new Set(candidates.map((c) => c.uri || c.name)).size;
  const tested = new Set(
    candidates.filter((c) => c.observations?.some((o) => o.runs?.length)).map((c) => c.uri || c.name),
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
  const firstSentence = clean(docTitle || report.title || '问询报告').split(/[\n。！？；：]/u)[0];
  const topic = firstSentence.length > 40 ? firstSentence.split(/[，,]/u)[0] : firstSentence;
  const testedSummary = tested
    ? '其中 ' + fmt(tested) + ' 个候选关联了团队评测记录。'
    : '这些候选的业务效果仍需团队样本验证。';
  const lead = report.example
    ? '示例选取了 ' + fmt(count) + ' 个候选，可查看其公开依据并带入评测。'
    : count
    ? '找到 ' + fmt(count) + ' 个可供评测的候选。' + testedSummary
    : '本次问询未找到符合要求的候选。';
  const sections = [
    {
      id: 'overview',
      label: '报告摘要',
      html:
        '<p class="rr-lead">' +
        esc(lead) +
        '</p><dl class="rr-stats">' +
        [
          ['候选方案', count],
          [report.example ? '已附实测的候选' : '有团队实测的候选', tested],
          ['证据缺口', gaps.length],
        ]
          .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + fmt(v) + '</dd></div>')
          .join('') +
        '</dl>' +
        (report.extraction?.reason
          ? '<p class="rr-meta">' + esc(report.extraction.reason) + '</p>'
          : ''),
    },
    {
      id: 'gaps',
      label: '证据缺口',
      html: gaps.length ? '<ol class="rr-gaps">' + gaps.map(gapItem).join('') + '</ol>' : '',
    },
    { id: 'steps', label: '步骤与候选', html: stepsHtml(steps, retrieval, !!onSelectCandidate) },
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
  ].filter((s) => s.html);
  box.className = 'rr-shell';
  box.innerHTML =
    '<div class="rr-toolbar"><a href="#/inquiry">← 返回问询台</a><span>' + (report.example ? '示例报告' : '问询报告') + '</span><time>' +
    esc(reportTime(report.createdAt)) +
    '</time></div>' +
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
    '</p></header>' +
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
  box.onclick = (e) => {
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
      onSelectCandidate({ ...steps[i].candidates[j], reportId: report.id });
    }
  };
  track();
  box.querySelector('h1').focus({ preventScroll: true });
}

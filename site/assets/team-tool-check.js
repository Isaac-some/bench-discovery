import { order } from './work-order-data.js';

const route = '#/tasks/tool-check';

function outcome(run) {
  if (run.status === 'invalid') return '记录校验异常';
  return run.status === 'completed' ? `${run.passed} / ${run.total} 题通过` : '执行失败';
}

export function toolTask(run) {
  return {
    ...run, kind: 'tool-check', name: '工具单测 · ' + run.name,
    subtitle: [run.tool, run.version].filter(Boolean).join(' · '),
    scored: run.status === 'completed' ? run.total : 0, outcome: outcome(run),
    terms: [run.tool, run.planId, run.version].join(' '),
    href: route + '?run=' + encodeURIComponent(run.id),
  };
}

export function planUrl(planId, selectionId, options = {}) {
  const params = new URLSearchParams({plan: planId});
  if (selectionId) params.set('selection', selectionId);
  if (options.scope) params.set('scope', options.scope);
  if (options.standard) params.set('standard', options.standard);
  return route + '?' + params;
}

// A candidate can be bound only by its persisted ID. Names and URLs are not identities.
export function eligiblePlans(plans, selectionId) {
  return selectionId ? plans.filter(plan => plan.selectionIds?.includes(selectionId)) : plans;
}

export function resolvePlan(plans, search) {
  const selectionId = search.get('selection');
  const choices = eligiblePlans(plans, selectionId);
  const plan = search.has('plan') ? choices.find(p => p.id === search.get('plan')) : choices[0];
  const scope = plan?.scopes?.find(s => s.id === (search.get('scope') ?? 'both'));
  const standard = plan?.standards?.find(s => s.id === (search.get('standard') ?? 'strict'));
  if ((search.has('scope') && !scope) || (search.has('standard') && !standard))
    return {choices, plan:null, body:null};
  const samples = (plan?.samples || []).filter(s => !scope || scope.id === 'both' || s.id === scope.id);
  const custom = scope && standard && (scope.id !== 'both' || standard.id !== 'strict');
  const body = plan?.ready && samples.length ? {
    planId: plan.id, ...(selectionId ? {selectionId} : {}),
    ...(custom ? {scope:scope.id, standard:standard.id} : {}),
  } : null;
  return {choices, plan, body, scope, standard, samples, custom};
}

function title(name, back, label, action) {
  return `<header class="page-head"><div><a class="text-link" href="${back}">‹ ${label}</a>
    <h1>${name}</h1></div><div class="actions">${action}</div></header>`;
}

function stamp(run, ui) {
  if (!run.createdAt) return '无可信时间';
  const time = Number.isFinite(run.durationMs) ? ' · ' + ui.esc(run.durationMs) + ' 毫秒' : '';
  return ui.esc(ui.date(run.createdAt)) + time;
}

function previous(runs, ui) {
  const {esc} = ui;
  const rows = runs.map(run => `<li><a href="${esc(toolTask(run).href)}"><div><strong>${esc(run.name)}</strong>
      <small>${esc(run.tool)} · ${esc(run.version)}</small></div>
      <span>${esc(outcome(run))}</span><small>${stamp(run, ui)}</small><span aria-hidden="true">›</span></a></li>`).join('');
  return `<section class="panel pad tc-history"><h2>历史记录 · ${runs.length}</h2>
      ${rows ? '<ul>' + rows + '</ul>' : '<p>还没有运行记录。完成单测后，可在这里或评测任务中查看结果。</p>'}</section>`;
}

const customNote = '此配置仅保留单测结果，不作为经验依据。';
function optionFields({plan, scope, standard}, esc) {
  if (!scope || !standard) return '';
  const options = (list, current) => list.map(o =>
    `<option value="${esc(o.id)}" ${o === current ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
  return `<div class="tc-settings">
    <label class="field">题集范围<select data-scope>${options(plan.scopes, scope)}</select></label>
    <label class="field">验收标准<select data-standard>${options(plan.standards, standard)}</select></label>
    </div>`;
}

export function configure(root, ui, search, {plans, runs}) {
  const {esc} = ui;
  const selectionId = search.get('selection');
  let config = resolvePlan(plans, search);
  const {choices, plan, body} = config;
  const describe = c => `<p>${esc(c.scope?.description ?? plan.description)}</p>
    <h3>如何验收</h3><p>${esc(c.standard?.rule ?? plan.rule)}</p>
    ${c.custom ? '<p class="tc-reading">'+customNote+'</p>' : ''}`;
  const sampleList = c => `<h3>内置样本 · ${c.samples.length} 题</h3>
    <ol>${c.samples.map(s => `<li>${esc(s.name)}</li>`).join('')}</ol>
    ${c.samples.length > 1 ? '<p>同一工单的两种版本分别判分，经验审核只算一道独立题。</p>' : ''}`;
  const back = '#/tasks/new' + (selectionId && choices.length ? '?selection=' + encodeURIComponent(selectionId) : '');
  const header = title('工具单测', '#/tasks', '评测任务',
    `<a class="secondary" href="${back}">搭配模型与工具</a>`);
  const hint = selectionId ? '所选工具没有匹配的内置题组，无法关联本次问询。' :
    plans.length ? '找不到该题组，请重新选择。' : '当前工作区还没有可用的工具题组。';
  const activeRuns = selectionId ? runs.filter(r => r.selectionId === selectionId) : runs;
  root.innerHTML = `<div class="tool-check">${header}
    ${plan ? `<section class="panel pad tc-plan"><div class="tc-main">
      <div class="tc-row"><h2>${esc(plan.name)}</h2>${ui.pill(plan.ready ? 'completed' : 'partial',plan.ready ? '历史配置' : '暂不可用')}</div>
      <p class="tc-meta">${esc(plan.tool)} · ${esc(plan.version)}${selectionId ? ' · 已关联问询候选' : ''}</p>
      ${choices.length > 1 ? `<label class="field">切换内置题组<select data-plan>${choices.map(p => `<option value="${esc(p.id)}" ${p === plan ? 'selected' : ''}>${esc(p.name)} · ${esc(p.tool)}</option>`).join('')}</select></label>` : ''}
      ${optionFields(config, esc)}
      <div data-description>${describe(config)}</div></div>
      <aside><div data-samples aria-live="polite">${sampleList(config)}</div>

      <button type="button" class="primary" data-prototype-test data-start ${body ? '' : 'disabled'}>运行工具单测</button>
      ${activeRuns.length ? '<a class="text-link" href="' + esc(toolTask(activeRuns[0]).href) + '">查看已有实测结果</a>' : ''}
      <div role="status" data-progress>${body ? '' : esc(plan.reason || '暂无可执行样本。')}</div></aside></section>`
    : `<section class="panel pad"><h2>${hint}</h2>${plans.length ? '<a class="text-link" href="' + route + '">独立选择题组</a>' : ''}</section>`}
    ${previous(activeRuns, ui)}</div>`;
  const chooser = root.querySelector('[data-plan]');
  if (chooser) chooser.onchange = () => ui.go(planUrl(chooser.value, selectionId));
  if (!plan) return;
  const start = root.querySelector('[data-start]');
  const status = root.querySelector('[data-progress]');
  const scope = root.querySelector('[data-scope]');
  const standard = root.querySelector('[data-standard]');

  if (scope && standard) scope.onchange = standard.onchange = () => {
    const params = new URLSearchParams(search);
    params.set('scope', scope.value);
    params.set('standard', standard.value);
    config = resolvePlan(plans, params);
    start.disabled = !config.body;
    if (!config.plan) return;
    root.querySelector('[data-description]').innerHTML = describe(config);
    root.querySelector('[data-samples]').innerHTML = sampleList(config);
    if (config.body) status.textContent = '';
  };
}

function value(input) {
  return typeof input === 'object' && input !== null ? JSON.stringify(input) : String(input ?? '—');
}

function sourceLink(source, esc) {
  try {
    const url = new URL(source);
    return ['http:', 'https:'].includes(url.protocol) ?
      `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer" class="text-link">工具来源 ↗</a>` : '';
  } catch { return ''; }
}

function reading(run) {
  if (run.status !== 'completed' || run.planId !== 'pdf-table-v1') return '';
  const text = run.samples?.find(s=>s.id === 'records');
  const scan = run.samples?.find(s=>s.id === 'scanned');
  if (!text?.passed || !scan || scan.passed || scan.output?.trim()) return '';
  return '<p class="tc-reading"><strong>适用范围　</strong>文字版工单通过。扫描版未提取出内容。本次只读取 PDF 文字层，处理扫描件时需另行验证文字识别（OCR）方案。</p>';
}

function experienceLink(id) {
  return ` <a class="text-link" href="#/cte?id=${encodeURIComponent(id)}">查看相关经验与审核状态</a>`;
}

export function renderToolResult(run, ui) {
  const {esc} = ui;
  const again = planUrl(run.planId, run.selectionId, run);
  const header = title('工具单测结果', again, '工具单测', `<a class="secondary" href="#/tasks">全部任务</a>
    <a class="primary" href="${esc(again)}">查看运行配置</a>`);
  const samples = run.samples || [];
  const first = Math.max(0, samples.findIndex(s => !s.passed));
  const review = samples.map((s,i) => `<details class="panel tc-item" ${i === first ? 'open' : ''}>
    <summary><span>${String(i+1).padStart(2, '0')}</span><strong>${esc(s.name)}</strong>
      ${ui.pill(s.passed ? 'completed' : 'failed', s.passed ? '通过' : '未通过')}</summary>
    <div class="tc-review"><div><div class="tc-row"><h3>逐项核对</h3>
      ${s.inputHash ? `<a class="text-link" href="./samples/${encodeURIComponent(s.id)}.pdf" download>下载原始样本</a>` : ''}
    </div><table class="data-table"><thead><tr>
      <th>检查项</th><th>预期</th><th>实测</th><th>结论</th></tr></thead>
      <tbody>${(s.checks || []).map(check => `<tr><th scope="row">${esc(check.name)}</th>
        <td>${esc(value(check.expected))}</td><td>${esc(value(check.actual))}</td>
        <td>${ui.pill(check.passed ? 'completed' : 'failed', check.passed ? '通过' : '未通过')}</td></tr>`).join('')}</tbody></table></div>
    <div><h3>工具实际输出</h3><pre tabindex="0">${s.output ? esc(s.output) : '没有输出内容。'}</pre></div></div>
    <details class="tc-source"><summary>查看样本编号与文件指纹</summary>
      <p>样本编号　${esc(s.id)}</p><p>输入　<code>${esc(s.inputHash || '—')}</code></p>
      <p>输出　<code>${esc(s.outputHash || '—')}</code></p></details></details>`).join('');
  return `<div class="tool-check">${header}<section class="panel pad">
    <div class="tc-row"><h2>${esc(run.name)}</h2>${ui.pill(run.status !== 'completed' ? 'failed' :
      run.passed === run.total ? 'completed' : 'partial', esc(outcome(run)))}</div>
    <p class="tc-meta">${esc(run.tool)} · ${esc(run.version)} · ${stamp(run,ui)}
      ${sourceLink(run.sourceUrl,esc)}
      ${run.reportId ? `<a class="text-link" href="#/inquiry/${encodeURIComponent(run.reportId)}">查看原问询</a>` : ''}
      ${experienceLink('pdf-table')}</p>
    ${run.error ? '<p role="alert">' + esc(run.error) + '</p>' : ''}
    ${run.scope || run.standard ? '<p class="tc-reading">'+customNote+'</p>' : ''}
    ${reading(run)}
    ${run.planId === 'pdf-table-v1' && samples.length === 2 ? '<p class="muted">两份样本是同一工单的文字版与扫描版。按版本判分，经验审核只算一道独立题。</p>' : ''}
    <p><strong>验收规则　</strong>${esc(run.rule)}</p><details class="tc-source"><summary>运行记录与校验信息</summary>
      <p>${esc(run.description)}</p><p>运行编号　${esc(run.id)}</p>
</details>
    </section>${review}</div>`;
}

const rule = '核对 Markdown 表头、分隔行、3 行素材编号与帧数、金额及两项合计。每题全部一致才通过。空白输出计未通过。';
const description = '将两份内容相同的 PDF 还原为可复核的表格。仅使用文字层解析，不启用版面模型和 OCR。';
export const plan = {
  id:'pdf-table-v1', name:'标注工单转 Markdown', tool:'PyMuPDF4LLM', version:'2.2',
  sourceUrl:'https://pymupdf.readthedocs.io/en/latest/pymupdf4llm/index.html',
  selectionIds:['work-order'], samples:order.samples, ready:true, rule, description,
  scopes:[
    {id:'both',label:'文字版与扫描版',description},
    {id:'records',label:'只测文字版',description:'只解析有文字层的工单，无法据此判断扫描件。不开启版面模型和 OCR。'},
    {id:'scanned',label:'只测扫描版',description:'只解析扫描版工单。仅使用文字层解析，不启用版面模型和 OCR。'},
  ],
  standards:[
    {id:'strict',label:'原有 8 项',rule},
    {id:'ticket',label:'加验工单编号 · 9 项',rule:'在原有 8 项基础上核对工单编号是否为 2514。'+rule},
  ],
};
export const result = {
  ...plan, id:'pdf-table-2514', planId:plan.id, selectionId:'work-order', reportId:'work-order-report',
  status:'completed', createdAt:'2026-12-15T04:33:24.794Z', durationMs:order.duration,
  total:order.samples.length, passed:order.samples.filter(s=>s.passed).length,
};

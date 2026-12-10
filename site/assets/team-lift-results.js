import { checkpointPanel } from './team-lift-timing-ui.js';
import { memoryEvidenceLines, memoryObservations } from './team-lift-memory.js';
import { baselinePanel } from './team-lift-baseline.js';
import { modelLiftScenario } from './team-lift-core.js';

const groups = {
  corrected: ['改善', '裸模型未达标，框架达标', '#217957'],
  regressed: ['回退', '裸模型达标，框架未达标', '#b75430'],
  bothCorrect: ['保持正确', '两边均达标', '#587b9e'],
  bothWrong: ['保持错误', '两边均未达标', '#77716b'],
  unjudged: ['未判分', '缺少一侧或两侧的有效分数', '#d8d6cd'],
};
const fmt = value => Number.isFinite(value) ? value.toLocaleString('zh-CN', {maximumFractionDigits: 3}) : '—';
const percent = value => Number.isFinite(value) ? fmt(value * 100) + '%' : '—';
const points = value => Number.isFinite(value) ? (value > 0 ? '+' : '') + fmt(value * 100) + ' 个百分点' : '—';
const money = value => Number.isFinite(value) ? value.toLocaleString('zh-CN', {maximumFractionDigits: 6}) : '—';
const usd = value => Number.isFinite(value) ? '$' + money(value) : '未记录';
const duration = ms => Number.isFinite(ms) ? fmt(ms / 1000) + ' 秒' : '未记录';
const taskUrl = id => '#/tasks/' + encodeURIComponent(id);
const required = (s, keys) => keys.every(k => Number.isFinite(s[k]));

function scenarioView(u, s) {
  if (!s) return '<p class="subtle">此项目尚未登记成本假设。可复用配置，为月单量、人工时间和开发投入填写估算。</p>';
  const unit = u.esc(s.currency || '');
  const model = modelLiftScenario(s);
  const estimate = cost => Number.isFinite(cost) ? money(cost) + ' ' + unit : '假设不足';
  let threshold = '补全框架、定制流程的单均成本、开发摊销和月维护费后可计算。';
  if (Number.isFinite(model.breakEvenVolume)) threshold = '每月达到 ' + fmt(model.breakEvenVolume) + ' 单时，定制流程的月总成本可低于或等于框架方案。';
  else if (required(s,['laborHourly','reviewMinutes','frameworkUnitCost','customMinutes','customUnitCost','developmentCost','maintenanceMonthly','months']))
    threshold = '按登记假设，增加单量不会使定制流程比框架方案更省。';
  return '<p>登记情景 · 月业务量 ' + fmt(s.monthlyVolume) + ' 单，币种 ' + unit + '。开发费按 ' + fmt(s.months) + ' 个月分摊。</p>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>生产方式</th><th>预计月成本</th></tr></thead><tbody>' +
    [['全人工',estimate(model.manualMonthly)],['框架加人工复核',estimate(model.frameworkMonthly)],['定制流程加人工复核',estimate(model.customMonthly)]]
      .map(([k,v]) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>').join('') + '</tbody></table></div>' +
    '<p>' + threshold + '</p>';
}

function sources(project, u) {
  const refs = project.bindings || [];
  if (!refs.length) return '<p class="subtle">绑定真实任务后可查看两侧的运行来源、耗时与费用。</p>';
  const { cost, timing } = project.comparison;
  return '<p>已绑定任务合计 · 裸模型 ' + duration(timing.baselineMs) + ' / ' + usd(cost.baselineUsd) +
    '，框架 ' + duration(timing.variantMs) + ' / ' + usd(cost.variantUsd) + '。每组费用需全部有依据才能合计。</p>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>批次 / 原任务</th><th>执行条件</th><th>执行耗时</th><th>费用与来源</th></tr></thead><tbody>' +
    refs.map(b => '<tr><td>批次 ' + u.esc(b.batch) + '<small><a class="text-link" href="' + taskUrl(b.runId) + '">查看原任务 · ' + u.esc(b.runId) +
      '</a></small></td><td>' + (b.role === 'baseline' ? '裸模型' : u.esc(project.harness)) +
      '<small>' + u.esc(({external:'外部回传',direct:'平台执行',native:'本机原生框架',archive:'公开运行档案'})[b.source] || '来源未记录') + ' · ' +
      (b.verified ? '执行身份已核实' : '执行身份未完整核实') + '</small></td><td>' + (Number.isFinite(b.elapsedMs) ? duration(b.elapsedMs) : '墙钟耗时未记录') +
      (Number.isFinite(b.itemDurationTotalMs) ? '<small>逐题耗时合计 ' + duration(b.itemDurationTotalMs) + '</small>' : '') +
      '</td><td>' + usd(b.costUsd) + (b.costSource ? '<small>' + u.esc(b.costSource) + '</small>' : '') + '</td></tr>').join('') +
    '</tbody></table></div>';
}

function memoryPanel(project, coldProjects, u) {
  if (project.session !== 'persistent') return '';
  const variants=(project.bindings || []).filter(b=>b.role==='variant');
  const comparisons=memoryObservations(project,coldProjects);
  const link = (runId,label) => '<a class="text-link" href="' + taskUrl(runId) + '">' + label + '</a>';
  const logs=variants.map(b=>'<details><summary>批次 '+u.esc(b.batch)+' · '+
    u.esc(memoryEvidenceLines(b,project.id)[0])+'</summary><p>'+link(b.runId,'打开框架任务')+
    (b.memoryEvidence?.source==='platform' ? ' · '+link(b.memoryEvidence.teachingRef,'打开首次教学任务') : '')+'</p><ul>'+
    memoryEvidenceLines(b,project.id).slice(1).map(line=>'<li>'+u.esc(line)+'</li>').join('')+'</ul></details>').join('');
  const score=n=>Number.isFinite(n)?fmt(n):'未判分';
  const pairs=comparisons.map(row=>{
    const numbers=row.reason ? '<p>冷暖差值暂缺 · '+u.esc(row.reason)+'。</p>' :
      '<p>在两端有分的 '+fmt(row.paired)+' 项中，改善 '+fmt(row.corrected)+' 项，回退 '+fmt(row.regressed)+
      ' 项。达标率观察差值 '+points(row.net)+'。</p>';
    const rows=row.items.map(i=>'<tr><td>'+u.esc(i.sampleId)+'</td><td>'+score(i.before)+'</td><td>'+score(i.after)+'</td></tr>').join('');
    return '<div class="control-summary stack"><strong>批次 '+u.esc(row.batch)+' · '+u.esc(row.coldName)+'</strong>'+
      '<p>同一裸模型任务 · '+link(row.baselineId,'查看基线')+'　'+link(row.coldRunId,'查看冷启动任务')+'　'+
      link(row.warmRunId,'查看加载记忆任务')+'</p>'+numbers+'<details><summary>逐题查看冷暖得分 · '+fmt(row.paired)+' / '+fmt(row.items.length)+
      ' 项有双侧分数</summary><div class="table-wrap"><table class="data-table"><thead><tr><th>题号</th><th>冷启动</th><th>加载记忆</th></tr></thead><tbody>'+
      rows+'</tbody></table></div></details></div>';
  }).join('');
  return '<section class="panel pad stack"><h2>原生记忆证据</h2><p>逐批核对教学会话、加载会话与对应的记忆对象。每批列出记录来源和人工介入次数。</p>'+
    (logs || '<p class="subtle">尚未绑定记忆框架任务。</p>')+
    '<h3>同框架冷启动与加载记忆</h3>'+
    (pairs || '<p>等待同模型、同框架、同一题集版本及达标线的冷启动项目。两个项目还需在同批次复用同一裸模型任务。</p>')+'</section>';
}

export function mountLiftResults(root, u, project, coldProjects = []) {
  const comparison = project.comparison;
  const items = comparison?.items || [];
  const counts = comparison?.counts || {};
  const hasWiki = project.bindings?.some(v => v.role==='variant' &&
    project.bindings.some(b => b.batch===v.batch && b.role==='baseline'));
  const missing = new Map();
  for (const binding of project.bindings || []) {
    for (const unit of binding.units || []) if (unit.deliveryOutcome === 'no-delivery')
      missing.set(JSON.stringify([binding.batch,binding.role,unit.sampleId]),{reason:unit.deliveryReason,runId:binding.runId});
  }
  function itemScore(item, role) {
    const score = item[role + 'Score'];
    if (Number.isFinite(score)) return fmt(score);
    const gap = missing.get(JSON.stringify([item.batch,role,item.sampleId]));
    return gap ? '未交付 · 未评分<small>' + u.esc(gap.reason) + '</small><a class="text-link" href="' + taskUrl(gap.runId) + '">查看原任务</a>' : '未判分';
  }
  const wikiLink = '<a class="text-link" href="#/wiki?' + u.esc(new URLSearchParams({id:'lift-'+project.id}).toString()) + '">查看 Wiki 记录</a>';
  const paired = comparison?.paired || 0;
  const expected = comparison?.expected || 0;
  const count = key => Number.isInteger(counts[key]) ? counts[key] : 0;
  const basePass = count('bothCorrect') + count('regressed');
  const variantPass = count('bothCorrect') + count('corrected');
  const verified = comparison?.verifiedPaired || 0;
  const all = Object.keys(groups);
  const segmentTotal = all.reduce((s,k) => s + count(k), 0);
  const bars = segmentTotal ? '<div class="lift-bar" aria-hidden="true">' + all.filter(k => count(k)).map(k =>
    '<span style="width:' + (count(k)/segmentTotal*100) + '%;background-color:' + groups[k][2] + '"></span>').join('') + '</div>' : '';
  root.innerHTML = baselinePanel(project,u) + '<section class="panel pad stack" aria-label="对照结果"><div class="panel-head"><h2>对照结果</h2><button type="button" class="secondary" data-lift-back>返回冻结配置</button></div>' +
    (paired ? '<div class="control-summary"><strong>框架相对裸模型的净提升 ' + points(comparison.netLift) + '</strong><p>在两侧都已判分的 ' + fmt(paired) +
      ' 项中，框架纠正 ' + count('corrected') + ' 项，同时新增 ' + count('regressed') + ' 项失误。</p></div>' :
      '<div class="control-summary"><strong>等待可配对的判分结果</strong><p>同一批次的裸模型和框架都提交有效分数后，这里会显示净提升。</p></div>') +
    '<p>共 ' + fmt(expected) + ' 个批次内判分项，已配对 ' + fmt(paired) + ' 项。单项得分达到 ' + fmt(project.passScore) +
    ' 分计为达标。相同题目在不同批次分别计数。</p>' +
    (paired ? '<div class="control-grid"><div class="control-fixed"><span>裸模型达标率</span><strong>' + percent(basePass / paired) + ' · ' + basePass + ' / ' + paired +
      '</strong></div><div class="control-fixed"><span>框架达标率</span><strong>' + percent(variantPass / paired) + ' · ' + variantPass + ' / ' + paired +
      '</strong></div></div><p>执行条件已核实的配对 ' + fmt(verified) + ' / ' + fmt(paired) +
      (verified ? ' 项，净提升 ' + points(comparison.verifiedNetLift) + '。' : ' 项。') +
      ' ' + wikiLink + '</p>' : hasWiki ? '<p>' + wikiLink + '</p>' : '') +
    '<h3>逐题变化</h3>' + bars + '<div class="actions" role="group" aria-label="按同题结果筛选"><button class="secondary" type="button" data-group="all">全部 ' + items.length + '</button>' +
    all.map(k => '<button class="secondary" type="button" data-group="' + k + '" title="' + groups[k][1] + '"><span aria-hidden="true" style="color:' + groups[k][2] + '">●</span> ' + groups[k][0] + ' ' + count(k) + '</button>').join('') +
    '</div><div data-lift-items aria-live="polite"></div></section>' +
    checkpointPanel(project,u) + memoryPanel(project,coldProjects,u) +
    '<section class="panel pad stack"><h2>来源与实耗</h2>' + sources(project,u) + '</section>' +
    '<section class="panel pad stack"><h2>按登记假设试算</h2>' + scenarioView(u,project.scenario) + '</section>';
  root.querySelector('[data-lift-back]').onclick = () => {
    const header = root.closest('main')?.querySelector('#lift-configuration');
    if (header) { header.focus(); header.scrollIntoView({block:'start'}); }
  };
  const inputs = [...root.querySelectorAll('[data-group]')];
  const target = root.querySelector('[data-lift-items]');
  let selected = 'all';
  let visibleCount = 25;
  function draw() {
    inputs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === selected)));
    const rows = selected === 'all' ? items : items.filter(i => i.status === selected);
    if (!rows.length) {
      target.innerHTML = '<p class="subtle">' + (selected === 'all' ? '尚无逐题配对记录。' : '此分类暂无配对记录。') + '</p>';
      return;
    }
    target.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>批次 / 题号</th><th>裸模型得分</th><th>框架得分</th><th>变化</th><th>核验状态</th></tr></thead><tbody>' +
      rows.slice(0,visibleCount).map(i => '<tr><td>' + u.esc(i.batch) + ' / ' + u.esc(i.sampleId) +
        '</td><td>' + itemScore(i,'baseline') +
        '</td><td>' + itemScore(i,'variant') +
        '</td><td>' + u.esc(groups[i.status]?.[0] || i.status) + '</td><td>' + (i.verified ? '已核实' : '未完整核实') + '</td></tr>').join('') +
      '</tbody></table></div>' + (rows.length > visibleCount ? '<button type="button" class="secondary" data-more>显示更多题目</button>' : '');
    const more = target.querySelector('[data-more]');
    if (more) more.onclick = () => { visibleCount += 25; draw(); };
  }
  inputs.forEach(b => { b.onclick = () => { selected = b.dataset.group; visibleCount = 25; draw(); }; });
  draw();
}

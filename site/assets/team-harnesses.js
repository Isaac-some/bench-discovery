import { conditionsFor } from './team-harness-results.js';

export const harnesses = [
  {id:'codex', measuredAs:'Codex CLI', name:'Codex CLI', names:['Codex CLI'], url:'https://github.com/openai/codex',
    doc:'https://developers.openai.com/codex/noninteractive/', license:'Apache-2.0',
    feature:'可用 codex exec 批量运行，读取逐步事件和结构化输出。',
    control:'固定沙箱、审批和工作区配置，保留运行事件。'},
  {id:'claude-code', measuredAs:'Claude Code', name:'Claude Code', names:['Claude Code'], url:'https://github.com/anthropics/claude-code',
    doc:'https://code.claude.com/docs/en/headless', license:'厂商 CLI',
    feature:'支持非交互运行、工具许可清单和结构化输出。',
    control:'记录实际模型、工具权限与读图方式。'},
  {id:'dsh', measuredAs:'DeepSeek Harness', name:'DeepSeek Harness（DSH）', names:['DSH','DeepSeek Harness'],
    url:'https://github.com/deepseek-ai/deepseek-harness', license:'MIT',
    feature:'通过插件组合工具和运行行为。同一版本可产生多种有效配置。',
    control:'比较时记录启用的插件与工具权限。'},
  {id:'hermes', measuredAs:'Hermes', name:'Hermes Agent', names:['Hermes Agent'], url:'https://github.com/NousResearch/hermes-agent', license:'MIT',
    feature:'带持久记忆和可积累的技能，可以把上次任务的经验带到下一次。',
    control:'横评时每题从干净环境启动。测跨项目复用时，另开一组，只改变可读取的历史。'},
  {id:'opencode', measuredAs:'OpenCode', name:'OpenCode', names:['OpenCode v2','OpenCode v1'], url:'https://github.com/anomalyco/opencode', license:'MIT',
    feature:'支持多个模型供应方，内置执行和规划两种工作模式。',
    control:'适合考察更换模型供应方后的可移植性。记录主版本与 build / plan 模式。'},
  {id:'pi', name:'Pi', names:['Pi'], url:'https://github.com/earendil-works/pi', license:'MIT',
    feature:'精简的编码循环，可以通过扩展改变工具和交互。',
    control:'适合用作轻量框架对照。记录扩展列表及模型通信协议。'},
  {id:'mini-swe-agent', name:'mini-SWE-agent', names:['mini-SWE-agent'], url:'https://github.com/SWE-agent/mini-swe-agent', license:'MIT',
    feature:'通过 Bash 执行动作，逐步累积一条线性的执行记录。',
    control:'适合做最简命令行基线，检查复杂框架额外完成了哪些题。'},
];

export function matchesHarness(h, query) {
  const text = [h.name, h.id, ...h.names, h.feature, h.control, h.license, 'Agent 运行框架 Harness'].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}

const score = value => Number.isFinite(value) ? value.toFixed(2) : '—';
const seconds = value => Number.isFinite(value) ? Number(value.toFixed(3)) + ' 秒' : '—';
const statusLabel = {
  qualified: '合格', delivered: '已交付', objective_pass: '客观检查通过，待盲评', partial: '部分交付', no_delivery: '未交付',
};
const armLabel = { A: 'A · 基础组', B: 'B · 工具组' };

function storyboardDelivery(run) {
  const evidence = run.storyboardEvidence;
  if (!evidence || run.status === 'no_delivery') return '';
  const files = [];
  if (evidence.moviePresent) files.push('已交 MP4');
  if (Number.isInteger(evidence.rootJpegs)) files.push(evidence.rootJpegs + ' 个 JPG 文件');
  if (evidence.manifestPresent === false) files.push('缺少镜头清单');
  return files.join('，');
}

function dimensionScores(run, dimensions, esc) {
  const measured = Object.entries(run.dimensions || {}).filter(([, points]) => Number.isFinite(points));
  if (!measured.length) return '';
  const values = measured.map(([id, points]) => {
    const rubric = dimensions.find(d => d.id === id);
    return esc(rubric?.label || id) + ' ' + score(points) + (rubric ? ' / ' + esc(rubric.max) : '');
  });
  return '<details><summary>各项得分</summary><small>' + values.join('<br>') + '</small></details>';
}

function comparisonTable(dataset, condition, frameworks, dimensions, esc) {
  const caption = [dataset.name, condition.model, armLabel[condition.arm] || condition.arm, '限时 ' + seconds(condition.deadlineSeconds)];
  const rows = frameworks.flatMap(h => {
    const runs = condition.runs.filter(run => run.harness === h.measuredAs);
    const name = '<th scope="row">' + esc(h.name) + '</th>';
    if (!runs.length) return ['<tr>' + name + '<td colspan="4">此条件下未运行</td></tr>'];
    return runs.map(run => {
      const note = [storyboardDelivery(run), run.confirmedModel === false ? '模型回执未完全确认' : '', run.interruption].filter(Boolean);
      return '<tr>' + name + '<td>' + esc(statusLabel[run.status] || run.status) +
        (note.length ? '<small>' + note.map(esc).join('<br>') + '</small>' : '') + '</td><td>' + score(run.score) +
        dimensionScores(run, dimensions, esc) + '</td><td>' + seconds(run.elapsedSeconds) +
        (Number.isFinite(run.firstArtifactSeconds) ? '<small>首个文件 ' + seconds(run.firstArtifactSeconds) + '</small>' : '') +
        (Number.isFinite(run.firstQualifiedSeconds) ? '<small>首次合格 ' + seconds(run.firstQualifiedSeconds) + '</small>' : '') +
        '</td><td><a href="#/tasks/' + encodeURIComponent(run.id) + '">查看原任务</a></td></tr>';
    });
  });
  return '<div class="ds-harness-table"><table><caption>' + caption.map(esc).join(' · ') +
    '</caption><thead><tr><th scope="col">框架</th><th scope="col">交付情况</th><th scope="col">得分 / 100</th>' +
    '<th scope="col">耗时</th><th scope="col">任务记录</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
}

function comparison(frameworks, data, esc) {
  if (!data) return '<p role="status">原片实测记录暂时无法读取，请刷新重试。</p>';
  const names = new Set(frameworks.map(h => h.measuredAs));
  const runs = data.runs.filter(run => names.has(run.harness));
  const scored = runs.filter(run => Number.isFinite(run.score));
  const intro = '<p>共 ' + runs.length + ' 次独立运行，' + scored.length + ' 次取得数值成绩。同一张表固定题目、模型、工具条件和限时，重复运行逐次列出。分数栏的横线表示尚无可比较的成绩。</p>';
  const sections = data.datasets.map(dataset => {
    const conditions = conditionsFor(dataset, runs);
    return '<section><h3><a href="#/datasets/' + encodeURIComponent(dataset.id) + '">' + esc(dataset.name) + '</a></h3>' +
      (conditions.length ? conditions.map(c => comparisonTable(dataset, c, frameworks, data.dimensions, esc)).join('') :
        '<p>所选框架在此题还没有公开运行。</p>') + '</section>';
  });
  return intro + sections.join('');
}

function projectCards(list, esc) {
  return '<div class="ds-harness-cards">' + list.map(h => '<article><h3>' + esc(h.name) + '</h3><small>' + esc(h.license) +
    '</small><p>' + esc(h.feature) + '</p><p>' + esc(h.control) + '</p><a href="' + esc(h.doc || h.url) +
    '" target="_blank" rel="noopener noreferrer">项目文档 ↗</a></article>').join('') + '</div>';
}

export function harnessPanel(query, esc, data) {
  const matches = harnesses.filter(h => matchesHarness(h, query));
  const measured = matches.filter(h => h.measuredAs);
  const other = matches.filter(h => !h.measuredAs);
  return '<section class="ds-panel ds-harness"><h2>原片实测</h2>' +
    (measured.length ? comparison(measured, data, esc) : '<p>没有匹配的实测框架。<a href="#/discover?view=harnesses">查看全部框架</a></p>') +
    (measured.length ? '<h2>本轮框架与官方文档</h2>' + projectCards(measured, esc) : '') +
    (other.length ? '<h2>其他开源框架</h2>' + projectCards(other, esc) : '') + '</section>';
}

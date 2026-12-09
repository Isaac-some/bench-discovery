import { frontier } from './team-harness-results.js';

const publication = 'https://github.com/frontier-harness-eval/eval/blob/';
export const firstStudy = publication + frontier.v1 + '/results/eval-data.json';
export const secondStudy = publication + frontier.v11 + '/README.md';
export const harnesses = [
  {id:'codex', name:'Codex CLI', names:['Codex CLI'], url:'https://github.com/openai/codex',
    doc:'https://developers.openai.com/codex/noninteractive/', license:'Apache-2.0',
    feature:'可用 codex exec 批量运行，读取逐步事件和结构化输出。',
    control:'固定沙箱、审批和工作区配置，保留运行事件。可用作已有视频试验的参照。'},
  {id:'claude-code', name:'Claude Code', names:['Claude Code'], url:'https://github.com/anthropics/claude-code',
    doc:'https://code.claude.com/docs/en/headless', license:'厂商 CLI',
    feature:'支持非交互运行、工具许可清单和结构化输出。',
    control:'记下工具许可与实际模型。先验证当前模型网关支持相应的协议、读图和工具调用。'},
  {id:'dsh', name:'DeepSeek Harness（DSH）', names:['DSH Minimal','DSH Creator','DSH Standard','DSH Code','DSH PTC'],
    url:'https://github.com/deepseek-ai/deepseek-harness', license:'MIT',
    feature:'通过插件组合工具和运行行为。同一版本可产生多种有效配置。',
    control:'首轮选 Minimal 并记录插件清单。Creator、Standard、Code 和旧版 PTC 分别保留。'},
  {id:'hermes', name:'Hermes Agent', names:['Hermes Agent'], url:'https://github.com/NousResearch/hermes-agent', license:'MIT',
    feature:'带持久记忆和可积累的技能，可以把上次任务的经验带到下一次。',
    control:'横评时每题从干净环境启动。测跨项目复用时，另开一组，只改变可读取的历史。'},
  {id:'pi', name:'Pi', names:['Pi'], url:'https://github.com/earendil-works/pi', license:'MIT',
    feature:'精简的编码循环，可以通过扩展改变工具和交互。',
    control:'适合用作轻量框架对照。记录扩展列表及模型通信协议。'},
  {id:'opencode', name:'OpenCode', names:['OpenCode v2','OpenCode v1'], url:'https://github.com/anomalyco/opencode', license:'MIT',
    feature:'支持多个模型供应方，内置执行和规划两种工作模式。',
    control:'适合考察更换模型供应方后的可移植性。记录主版本与 build / plan 模式。'},
  {id:'mini-swe-agent', name:'mini-SWE-agent', names:['mini-SWE-agent'], url:'https://github.com/SWE-agent/mini-swe-agent', license:'MIT',
    feature:'通过 Bash 执行动作，逐步累积一条线性的执行记录。',
    control:'适合做最简命令行基线，检查复杂框架额外完成了哪些题。'},
];

export const findingsFor = h => h.names.map(name => frontier.results.find(r => r.name === name));
export function matchesHarness(h, query) {
  const text = [h.name, h.id, ...h.names, h.feature, h.control, h.license, 'Agent 运行框架 Harness'].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}

function external(url, label) {
  return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + ' ↗</a>';
}
function tableRow(row, esc) {
  const a = row.first, b = row.second;
  return '<tr><th scope="row">' + esc(row.name) + '</th><td>' +
    (a ? a.passed.length + '/30<small>v' + esc(a.version) + '</small>' : '—') + '</td><td>' +
    (b ? b.passRate.toFixed(1) + '%<small>v' + esc(b.version) + '</small>' : '—') + '</td><td>' +
    (b ? '$' + b.costPerPassUsd : '—') + '</td></tr>';
}
function taskComparison(configs, esc) {
  const measured = configs.filter(c => c.first);
  if (!measured.length) return '';
  return '<details><summary>按题目查通过的配置（v1 · 30 题）</summary><div class="ds-harness-table"><table><thead><tr><th>题目标识</th><th>在当前筛选中通过的配置</th></tr></thead><tbody>' +
    frontier.taskIds.map(id => {
      const passed = measured.filter(c => c.first.passed.includes(id)).map(c => esc(c.name));
      return '<tr><th scope="row">' + esc(id) + '</th><td>' + (passed.join('、') || '无') + '</td></tr>';
    }).join('') + '</tbody></table></div></details>';
}
export function harnessPanel(query, esc) {
  const matches = harnesses.filter(h => matchesHarness(h, query));
  const configs = matches.flatMap(findingsFor);
  const mkCards = list => list.map(h => '<article><h3>' + esc(h.name) + '</h3><small>' + esc(h.license) +
    '</small><p>' + esc(h.feature) + '</p><p>' + esc(h.control) + '</p>' +
    external(h.doc || h.url, '项目文档') + '</article>').join('');
  const core = matches.filter(h => harnesses.indexOf(h) < 4);
  const others = matches.filter(h => harnesses.indexOf(h) >= 4);
  return '<section class="ds-panel ds-harness"><h2>Agent 运行框架</h2><p>比较同一模型交给不同 Harness 执行时的表现。这里保留外部评测的题集、配置、版本和原始出处。</p>' +
    (configs.length ? '<div class="ds-harness-table"><table><caption>终端与软件工程任务 · 外部实测</caption><thead><tr><th>运行配置</th><th>v1 · Kimi K3<br>通过题数</th><th>v1.1 · 五款模型<br>通过率</th><th>v1.1 · 每次通过<br>折算成本（美元）</th></tr></thead><tbody>' +
      configs.map(row => tableRow(row, esc)).join('') + '</tbody></table></div>' +
      '<p>v1 固定 30 题，取每题首次有效尝试。v1.1 每种配置共 1,240 次计分尝试（62 题 × 5 款模型 × 4 次），按报告的 Token 和标价折算成本。横杠表示该版无对应成绩。</p>' +
      '<p>' + external(firstStudy, 'v1 逐题结果') + ' · ' + external(secondStudy, 'v1.1 完整报告') + '</p>' + taskComparison(configs, esc) :
      '<p>没有匹配的运行框架。<a href="#/discover?view=harnesses">查看全部框架</a></p>') +
    (core.length ? '<h2>本轮关注的框架</h2><div class="ds-harness-cards">' + mkCards(core) + '</div>' : '') +
    (others.length ? '<h2>其他可复测的开源框架</h2><p>以下项目均有公开实现、可定位的发行版本和第三方同题成绩。</p><div class="ds-harness-cards">' + mkCards(others) + '</div>' : '') +
    (configs.length ? '<details><summary>怎么安排第一次业务对照</summary><p>先在一个带人物框的视频运动题上验证四种配置都能读图、调用同一工具并交回同一格式。随后固定题包、模型版本、外部工具、任务提示、预算和评分，在干净工作区逐题对照。各框架自带的系统提示与编排策略随框架登记。</p><p>同时看每题交付、耗时、工具调用与成本；连接失败保留错误，单列执行覆盖率。运动、OCR 等业务能力须由相应题包补测。</p><a href="#/tasks">打开评测任务</a></details>' : '') + '</section>';
}

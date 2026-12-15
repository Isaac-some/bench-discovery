import { archiveTasks } from './task-archive.js';
import { harnessStatus } from './harness-evidence.js';
function stats(rows, { esc, icon }) {
  return (
    '<div class="stats">' +
    rows
      .map(
        ([label, value, note, ico]) =>
          '<div class="stat"><div class="label">' +
          esc(label) +
          icon(ico) +
          '</div><strong class="value">' +
          esc(value) +
          '</strong><small>' +
          esc(note) +
          '</small></div>',
      )
      .join('') +
    '</div>'
  );
}
export async function mountDashboard(root, ui) {
  const { api, esc, icon, pill } = ui;
  const [sets, saved, reports] = await Promise.all(
    ['datasets', 'runs', 'inquiries'].map(p => api('/api/team/' + p)),
  );
  reports.reports.unshift({id:'work-order-report',title:'把带文字层的 PDF 文档转成 Markdown',candidateCount:20});
  const runs = [...archiveTasks(), ...saved].sort((a,b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const archived = runs.filter(r => r.archived).length;
  root.innerHTML =
    '<div class="page-head"><div><h1>工作概览</h1><p>' +
    '团队评测进度与最近的选型记录' +
    '</p></div><a class="primary" href="#/tasks/new">' +
    icon('plus') +
    '配置评测任务</a></div>' +
      '<section class="bench-overview-callout"><div><h2>为数据生产选方案</h2><p>先描述要交付的结果，再用样本核对候选。已测任务可回看原件和判定依据。</p></div><div class="actions"><a class="secondary" href="#/tasks/tool-check">工具单测</a><a class="primary" href="#/inquiry">从需求开始</a></div></section>'+
    stats(
      [
        ['评测任务', runs.length, archived + ' 份公开实测 · ' + (runs.length - archived) + ' 个个人任务', 'tasks'],
        [
          '可评测题目',
          sets.reduce((n, s) => n + s.readyCount, 0),
          '来自 ' + sets.length + ' 个评测集版本',
          'datasets',
        ],
        ['已启用模型', 0, '0 个连接配置', 'models'],
        ['问询报告', reports.reports.length, '已发表的实测案例', 'inquiry'],
      ],
      ui,
    ) +
    '<div class="two-col bench-recent"><section class="panel"><header class="panel-head"><h2>最近评测</h2><a class="text-link" href="#/tasks">全部任务 ' +
    icon('arrow') +
    '</a></header>' +
    (runs.length
      ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>任务 / 执行对象</th><th>状态</th><th>已判分</th><th>成绩</th></tr></thead><tbody>' +
        runs
          .slice(0, 7)
          .map(
            (r) =>
              '<tr><td><a href="#/tasks/' +
              esc(r.route || r.id) +
              '">' +
              esc(r.name) +
              '</a><small>' +
              esc(r.actor || r.model.name) + (r.archived ? ' · 公开实测' : '') +
              '</small></td><td>' +
              pill(r.status,r.stateLabel || harnessStatus[r.outcome]) +
              '</td><td>' +
              (r.countLabel || r.scored + ' / ' + r.total) +
              '</td><td>' +
              (r.resultLabel || (r.id.startsWith('archive-business-') ? (Number.isFinite(r.score) ? r.score.toFixed(2) + ' 分' : '—') : pct(r.score))) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '<div class="empty"><h3>还没有评测任务</h3><p>选择题集后，可以保存任务草稿。</p><a class="secondary" href="#/datasets">查看评测集</a></div>') +
    '</section>' +
    '<section class="panel"><header class="panel-head"><h2>' +
    '最近问询' +
    '</h2><a class="text-link" href="#/inquiry">进入问询台 ' +
    icon('arrow') +
    '</a></header>' +
    (reports.reports.length
      ? '<div class="pad">' +
        reports.reports
          .slice(0, 4)
          .map(
            (r) =>
              '<div class="entry"><a href="#/inquiry/' +
              esc(r.route || r.id) +
              '">' +
              esc(r.title) +
              '</a><p class="small">' +
              '实测问询 · ' +
              r.candidateCount +
              ' 个候选</p></div>',
          )
          .join('') +
        '</div>'
      : '<div class="empty"><p>上传需求文档或描述交付目标，查看 Wiki 中有依据的候选。</p></div>') +
    '</section></div><div class="actions bench-archive-links"><a class="secondary" href="#/discover?view=harnesses">查看原片实测</a><a class="secondary" href="#/tasks/lift">查看历史对照</a></div>';

}
function pct(n) {
  return typeof n === 'number' ? Number(n.toFixed(1)) + '%' : '—';
}

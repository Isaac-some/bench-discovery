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
  const { api, esc, icon, pill, date, publicDemo } = ui;
  const [sets, models, saved, reports] = await Promise.all(
    ['datasets', 'models', 'runs', 'inquiries'].map(p => api('/api/team/' + p)),
  );
  const runs = [...saved].sort((a,b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const archived = runs.filter(r => r.archived).length;
  const active = runs.filter((r) => ['running', 'queued'].includes(r.status)).length;
  root.innerHTML =
    '<div class="page-head"><div><h1>工作概览</h1><p>' +
    (publicDemo ? '查看模型与 Agent 的实测结果，或在当前浏览器运行自己的评测。' : '团队评测进度与最近的选型记录') +
    '</p></div><a class="' +
    (publicDemo ? 'secondary' : 'primary') +
    '" href="#/tasks/new">' +
    icon('plus') +
    '发布评测任务</a></div>' +
    '<section class="demo-start"><div><h2>框架对照</h2><p>先跑模型基线，再看各框架纠正了哪些题、引入了哪些新错。</p></div><div class="actions">' +
    (archived ? '<a class="secondary" href="#/discover?view=harnesses">查看原片实测</a>' : '') +
    '<a class="primary" href="#/tasks/lift">进入对照项目</a></div></section>' +
    stats(
      [
        ['评测任务', runs.length, publicDemo ? archived + ' 份公开实测 · ' + (runs.length - archived) + ' 个个人任务' : active + ' 个进行中 · ' + archived + ' 份公开实测', 'tasks'],
        [
          '可评测题目',
          sets.reduce((n, s) => n + s.readyCount, 0),
          '来自 ' + sets.length + ' 个评测集版本',
          'datasets',
        ],
        ['已启用模型', models.filter((m) => m.enabled).length, models.length + ' 个连接配置', 'models'],
        ['问询报告', reports.reports.length, publicDemo ? '已发表的实测案例' : '已保存至团队工作区', 'inquiry'],
      ],
      ui,
    ) +
    '<div class="two-col"><section class="panel"><header class="panel-head"><h2>最近评测</h2><a class="text-link" href="#/tasks">全部任务 ' +
    icon('arrow') +
    '</a></header>' +
    (runs.length
      ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>任务 / 执行对象</th><th>状态</th><th>已判分</th><th>成绩</th></tr></thead><tbody>' +
        runs
          .slice(0, 7)
          .map(
            (r) =>
              '<tr><td><a href="#/tasks/' +
              esc(r.id) +
              '">' +
              esc(r.name) +
              '</a><small>' +
              esc(r.actor || r.model.name) + (r.archived ? ' · 公开实测' : '') +
              '</small></td><td>' +
              pill(harnessStatus[r.outcome] || r.status) +
              '</td><td>' +
              r.scored +
              ' / ' +
              r.total +
              '</td><td>' +
              (r.id.startsWith('archive-business-') ? (Number.isFinite(r.score) ? r.score.toFixed(2) + ' 分' : '—') : pct(r.score)) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '<div class="empty"><h3>还没有评测任务</h3><p>装载一份带标准答案的题集，并为它选择评测模型。</p><a class="secondary" href="#/datasets">查看评测集</a></div>') +
    '</section>' +
    '<section class="panel"><header class="panel-head"><h2>' +
    (publicDemo ? '本轮实测问询' : '最近问询') +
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
              esc(r.id) +
              '">' +
              esc(r.title) +
              '</a><p class="small">' +
              (publicDemo ? '实测问询 · ' : esc(date(r.createdAt)) + ' · ') +
              r.candidateCount +
              ' 个候选</p></div>',
          )
          .join('') +
        '</div>'
      : '<div class="empty"><p>上传需求文档或描述交付目标，查看 Wiki 中有依据的候选。</p></div>') +
    '</section></div>';

}
function pct(n) {
  return typeof n === 'number' ? Number(n.toFixed(1)) + '%' : '—';
}

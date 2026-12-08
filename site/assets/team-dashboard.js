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
export async function mountDashboard(root, ui, startExample) {
  const { api, esc, icon, pill, date, publicDemo } = ui;
  const [sets, models, saved, reports, reference] = await Promise.all([
    ...['datasets', 'models', 'runs', 'inquiries'].map(p => api('/api/team/' + p)),
    ui.localOcr ? ui.localOcr().then(m => m.ocrRuns()) : [],
  ]);
  const runs = [...saved, ...reference].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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
    (publicDemo
      ? '<section class="demo-start"><div><h2>订单数值核对</h2><p>用内置算术评测器现场运行示例，逐题查看输出和判分依据。</p></div><button class="primary" type="button" data-start-example>运行示例评测</button></section>'
      : '') +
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
        ['问询报告', reports.reports.length, publicDemo ? '预置展示样例' : '已保存至团队工作区', 'inquiry'],
      ],
      ui,
    ) +
    '<div class="two-col"><section class="panel"><header class="panel-head"><h2>最近评测</h2><a class="text-link" href="#/tasks">全部任务 ' +
    icon('arrow') +
    '</a></header>' +
    (runs.length
      ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>任务 / 执行对象</th><th>状态</th><th>已判分</th><th>正确率</th></tr></thead><tbody>' +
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
              pill(r.status) +
              '</td><td>' +
              r.scored +
              ' / ' +
              r.total +
              '</td><td>' +
              pct(r.score) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '<div class="empty"><h3>还没有评测任务</h3><p>装载一份带标准答案的题集，并为它选择评测模型。</p><a class="secondary" href="#/datasets">查看评测集</a></div>') +
    '</section>' +
    '<section class="panel"><header class="panel-head"><h2>' +
    (publicDemo ? '问询示例' : '最近问询') +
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
              (publicDemo ? '预置报告 · ' : esc(date(r.createdAt)) + ' · ') +
              r.candidateCount +
              ' 个候选</p></div>',
          )
          .join('') +
        '</div>'
      : '<div class="empty"><p>上传需求文档或描述交付目标，查看 Wiki 中有依据的候选。</p></div>') +
    '</section></div>';
  const button = root.querySelector('[data-start-example]');
  if (button)
    button.onclick = async () => {
      button.disabled = true;
      button.textContent = '启动中…';
      try {
        const run = await startExample();
        if (root.isConnected) ui.go('tasks/' + encodeURIComponent(run.id));
      } catch (e) {
        ui.notify(e.message);
      } finally {
        button.disabled = false;
        button.textContent = '运行示例评测';
      }
    };
}
function pct(n) {
  return typeof n === 'number' ? Number(n.toFixed(1)) + '%' : '—';
}

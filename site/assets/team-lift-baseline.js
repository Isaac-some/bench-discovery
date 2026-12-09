// A baseline can be inspected before any framework result is bound to the batch.
export function baselinePanel(project, ui) {
  const runs = (project.bindings || []).filter(b => b.role === 'baseline');
  if (!runs.length) return '';
  const {esc} = ui;
  return '<section class="panel pad stack" aria-label="裸模型校准"><h2>裸模型校准</h2>' +
    runs.map(run => {
      const units = run.units || [];
      const graded = units.filter(item => Number.isFinite(item.score));
      const missed = graded.filter(item => item.score < project.passScore);
      const missing = units.length - graded.length;
      const hint = !graded.length ? '本批尚无有效分数。' : !missed.length ?
        '已判分的题全部达标，这批只能观察框架是否引入新错。' :
        missed.length === graded.length ? '已判分的题全部未达标，这批可以观察纠错，无法观察对原有正确答案的破坏。' :
        '这批同时有达标和未达标题，可以观察框架纠正了哪些题、又把哪些题改错。';
      const failures = missed.length ? '<details><summary>查看未达标题号（' + missed.length + '）</summary><p>' +
        missed.map(item=>esc(item.sampleId)).join('、') + '</p></details>' : '';
      return '<article class="control-summary"><h3>批次 ' + esc(run.batch) + '</h3><p>已判分 ' +
        graded.length + ' / ' + units.length + ' 项，达标 ' + (graded.length - missed.length) + ' 项，未达标 ' +
        missed.length + ' 项，缺分 ' + missing + ' 项。</p><p>' + hint + '</p>' + failures +
        '<a class="text-link" href="#/tasks/' + encodeURIComponent(run.runId) + '">查看这批裸模型原答</a></article>';
    }).join('') + '</section>';
}

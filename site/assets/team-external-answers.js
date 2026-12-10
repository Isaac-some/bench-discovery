export function externalAnswerFields() {
  return '<section class="stack" data-answer-fields><h2>回传逐题结果</h2>' +
    '<fieldset class="stack"><legend>按题填报</legend>' +
    '<label class="field">填报范围<select name="answerScope" disabled><option>先选择评测集</option></select></label>' +
    '<div class="stack" data-one hidden><p class="subtle" data-question></p>' +
    '<label class="field">本题交付情况<select name="answerStatus"><option value="delivered">已交付原答</option><option value="no-delivery">未交付</option></select></label>' +
    '<label class="field" data-output>本题原始回答<textarea name="oneOutput" rows="3"></textarea></label>' +
    '<label class="field" data-reason hidden>本题未交付原因<textarea name="oneReason" rows="2" maxlength="500" placeholder="例如：素材读取失败，执行器未生成回答"></textarea></label></div>' +
    '<div class="stack" data-whole hidden><label class="field">整单未交付原因<textarea name="allReason" rows="2" maxlength="500"></textarea></label>' +
    '<div><button type="button" class="secondary" data-apply-all>将全部题目标记为未交付</button> ' +
    '<button type="button" class="secondary" data-undo hidden>撤销整单修改</button></div></div>' +
    '<small role="status" data-progress></small></fieldset>' +
    '<label class="field">逐题原始回答（JSON）<textarea name="outputs" rows="5" placeholder="可将整批结果粘贴到这里，按题填报的内容也会同步显示。"></textarea></label>' +
    '<div><button type="button" class="secondary" data-template>生成回答模板</button></div></section>';
}

export function bindExternalAnswers(form, api, ids, error) {
  const panel = form.querySelector('[data-answer-fields]');
  if (!panel) return;
  const { answerScope:scope, answerStatus:status, oneOutput, oneReason, allReason, outputs } = form.elements;
  const find = selector => panel.querySelector(selector);
  const progress = find('[data-progress]'), undo = find('[data-undo]');
  let samples = [], revision = 0, lastBulk = null;

  const same = (a, b) => a?.datasetId === b.datasetId && a.sampleId === b.sampleId;
  function read() {
    if (!outputs.value.trim()) return [];
    let rows;
    try { rows = JSON.parse(outputs.value); } catch {}
    if (!Array.isArray(rows)) throw Error('逐题回答需要有效的 JSON 数组。');
    return rows;
  }
  function write(rows) {
    outputs.value = JSON.stringify(rows, null, 2);
    error.textContent = '';
  }
  function resetUndo() {
    lastBulk = null;
    undo.hidden = true;
  }
  function displayRow() {
    const sample = samples[Number(scope.value)];
    const whole = scope.value === 'all';
    find('[data-one]').hidden = whole || !sample;
    find('[data-whole]').hidden = !whole;
    const rows = read();
    const submitted = rows.filter(row => row?.outcome === 'no-delivery' ? row.reason?.trim?.() : row?.output?.trim?.()).length;
    progress.textContent = samples.length ? '已填写 ' + submitted + ' / ' + samples.length + ' 题。未交付题目单列，不参与评分。' : '';
    if (whole || !sample) return;
    const row = rows.find(r => same(r,sample));
    status.value = row?.outcome === 'no-delivery' ? 'no-delivery' : 'delivered';
    oneOutput.value = row?.output || '';
    oneReason.value = row?.reason || '';
    find('[data-question]').textContent = sample.input;
    find('[data-output]').hidden = status.value === 'no-delivery';
    find('[data-reason]').hidden = status.value !== 'no-delivery';
  }
  function protect(action) {
    return () => { try { action(); } catch(e) { error.textContent = e.message; } };
  }
  function editRow() {
    const sample = samples[Number(scope.value)];
    if (!sample) return;
    const rows = read();
    const index = rows.findIndex(r => same(r,sample));
    const entry = {datasetId:sample.datasetId,sampleId:sample.sampleId};
    if (status.value === 'no-delivery') Object.assign(entry,{outcome:'no-delivery',reason:oneReason.value});
    else entry.output = oneOutput.value;
    if (index >= 0) rows[index] = entry;
    else rows.push(entry);
    resetUndo();
    write(rows);
    displayRow();
  }
  async function load() {
    const current = ++revision;
    const chosen = ids();
    samples = [];
    resetUndo();
    scope.disabled = true;
    scope.replaceChildren(new Option(chosen.length ? '正在载入题目' : '先选择评测集',''));
    find('[data-one]').hidden = find('[data-whole]').hidden = true;
    progress.textContent = '';
    if (!chosen.length) return;
    try {
      const sets = await Promise.all(chosen.map(id => api('/api/team/datasets/' + encodeURIComponent(id))));
      if (current !== revision) return;
      samples = sets.flatMap(ds => ds.samples.filter(s => s.ready).map(s => ({
        datasetId:ds.id,sampleId:s.id,input:s.input,label:sets.length > 1 ? ds.name+' / '+s.id : s.id,
      })));
      scope.replaceChildren(...samples.map((s,i) => new Option(s.label,i)),new Option('整单未交付','all'));
      scope.disabled = !samples.length;
      displayRow();
    } catch(e) { if (current === revision) error.textContent = e.message; }
  }
  const loaded = load();
  form.addEventListener('change', e => { if (e.target.name === 'datasets') load(); });
  scope.onchange = protect(displayRow);
  status.onchange = oneOutput.oninput = oneReason.oninput = protect(editRow);
  outputs.oninput = protect(() => { resetUndo(); displayRow(); error.textContent = ''; });
  find('[data-template]').onclick = async () => {
    try {
      await loaded;
      if (!samples.length) await load();
      if (!samples.length) throw Error('先选择有可测题目的评测集。');
      if (outputs.value.trim()) throw Error('请先清空现有回答，再生成模板。');
      write(samples.map(({datasetId,sampleId}) => ({datasetId,sampleId,output:''})));
      displayRow();
    } catch(e) { error.textContent = e.message; }
  };
  find('[data-apply-all]').onclick = protect(() => {
    const reason = allReason.value.trim();
    if (!reason) { allReason.focus(); throw Error('请填写整单未交付的原因。'); }
    lastBulk = outputs.value;
    write(samples.map(({datasetId,sampleId}) => ({datasetId,sampleId,outcome:'no-delivery',reason})));
    undo.hidden = false;
    displayRow();
  });
  undo.onclick = protect(() => {
    outputs.value = lastBulk ?? '';
    allReason.value = '';
    resetUndo();
    displayRow();
  });
  return () => {
    if (scope.value === 'all' && allReason.value.trim() && (lastBulk === null ||
      read().some(row => row.reason !== allReason.value.trim())))
      throw Error('请先将整单未交付原因应用到全部题目。');
    return read();
  };
}

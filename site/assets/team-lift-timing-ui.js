import { recordId } from './team-lift-memory.js';

const statusNames = {
  'no-delivery':'已观察，尚无交付', partial:'部分交付',
  delivered:'已完整交付', accepted:'业务验收通过',
};
export function parseObservationSeconds(raw) {
  const tokens = raw.trim().split(/[,，\s]+/u).filter(Boolean);
  const times = tokens.map(token => {
    if (!/^\d+(?:\.\d{1,3})?$/u.test(token) || !Number.isSafeInteger(Math.round(Number(token)*1000)))
      throw Error('观察时刻请填非负秒数，最多三位小数。');
    return Number(token);
  });
  if (new Set(times).size !== times.length) throw Error('预定观察时刻重复，请核对后重试。');
  return times.sort((a,b)=>a-b);
}
export function observationSummary(seconds,u) {
  return seconds?.length ? '<p>预定观察时刻 · ' + u.esc(seconds.join('、')) + ' 秒</p>' : '';
}

export function checkpointEditor() {
  return '<details data-checkpoint-editor hidden><summary>登记分时交付观测（选填）</summary>' +
    '<p class="subtle">从任务启动时起计秒，按时间先后填写交付情况和可公开的证据编号。</p>' +
    '<div data-checkpoint-rows class="stack"></div><button type="button" class="secondary" data-add-checkpoint>添加观测</button></details>';
}

export function bindCheckpointEditor(form, project, runs, u) {
  const editor = form.querySelector('[data-checkpoint-editor]'), holder = editor.querySelector('[data-checkpoint-rows]');
  const choice = form.elements.runId;
  const sync = () => {
    const run = runs.find(r => r.id === choice.value);
    editor.hidden = run?.source !== 'external';
    if (editor.hidden) editor.open = false;
  };
  let lastRun = choice.value;
  choice.addEventListener('change', () => {
    if (choice.value !== lastRun) holder.replaceChildren();
    lastRun = choice.value;
    sync();
  });
  sync();
  editor.querySelector('[data-add-checkpoint]').onclick = () => {
    const row = document.createElement('div');
    row.className = 'control-grid';
    row.dataset.checkpointRow = '';
    row.innerHTML = '<label class="field">观察秒数<input name="checkpointSeconds" type="number" min="0" step=".001" required' +
      (project.observationSeconds?.length ? ' list="lift-observation-times"' : '') + '></label>' +
      '<label class="field">当时交付状态<select name="checkpointStatus" required><option value="">选择实际状态</option>' +
      Object.entries(statusNames).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('') + '</select></label>' +
      '<label class="field">证据编号<input name="checkpointRef" maxlength="128" required placeholder="观测记录 ID 或 SHA-256"></label>' +
      '<div><button type="button" class="text-link">移除本条观测</button></div>';
    row.querySelector('button').onclick = () => row.remove();
    holder.append(row);
    row.querySelector('input').focus();
  };
  if (project.observationSeconds?.length) {
    const list = document.createElement('datalist'); list.id = 'lift-observation-times';
    list.innerHTML = project.observationSeconds.map(t=>'<option value="'+u.esc(t)+'"></option>').join('');
    editor.append(list);
  }
  return () => {
    if (editor.hidden) return [];
    const checkpoints = [...holder.querySelectorAll('[data-checkpoint-row]')].map(row => {
      const raw = row.querySelector('[name=checkpointSeconds]').value;
      const [seconds] = parseObservationSeconds(raw);
      const status = row.querySelector('select').value, ref = row.querySelector('[name=checkpointRef]').value.trim();
      if (seconds == null || !status || !ref) throw Error('每条分时观测都需要时刻、状态和证据编号。');
      recordId(ref);
      return {seconds,status,ref};
    });
    if (checkpoints.some((r,i)=>i>0 && r.seconds<=checkpoints[i-1].seconds))
      throw Error('请按秒数从小到大登记，每个时刻只填写一次。');
    return checkpoints;
  };
}

const sourceNames = {archive:'归档快照',declared:'执行者登记',platform:'平台实测'};
function observedText(point) {
  if (!point) return '缺观测';
  const scanNames={pending:'等待预定扫描',failed:'扫描失败，缺观测',ended:'任务已结束，缺观测',missed:'未完成扫描，缺观测'};
  const parts = [scanNames[point.scanState] || statusNames[point.status] || '状态未登记',sourceNames[point.source] || '来源未记录'];
  if(point.scanState==='observed')parts.push('实际扫描 '+point.startedSeconds+'–'+point.observedSeconds+' 秒，已核对 '+point.observedFiles+'/'+point.requiredFiles+' 个必交文件指纹');
  else if(point.source==='platform' && Number.isFinite(point.observedSeconds) && !point.scanState){
    if(point.observedSeconds===0)parts.push('启动初值 0 秒，缺少历史文件指纹');
    else parts.push('最近一次状态变更 '+point.observedSeconds+' 秒，缺少历史文件指纹');
  }
  if (point.objectivePass) parts.push('客观检查通过，待盲评');
  if (Number.isFinite(point.score)) parts.push(point.score + ' / 100 分');
  const files = point.files;
  if (files?.video) parts.push('成片');
  if (files?.json) parts.push('清单');
  if (files?.sketches > 0) parts.push(files.sketches + ' 张索引图');
  if (files?.unreferenced_sketches > 0) parts.push(files.unreferenced_sketches + ' 张未关联图片');
  if (Number.isInteger(point.totalItems)) {
    if (Number.isInteger(point.deliveredItems)) parts.push('已交 ' + point.deliveredItems + '/' + point.totalItems + ' 题');
    if (Number.isInteger(point.gradedItems)) parts.push('已判 ' + point.gradedItems + '/' + point.totalItems + ' 题');
    if (Number.isInteger(point.passedItems)) parts.push('评分达标 ' + point.passedItems + '/' + point.totalItems + ' 题');
  }
  if (point.afterEnd) parts.push('该时刻任务已结束，显示归档截止快照');
  if (point.ref) {
    const kind = point.source === 'archive' ? (/^[0-9a-f]{64}$/iu.test(point.ref) ? '归档 SHA-256' : '归档任务编号') :
      point.source === 'platform' ? '平台任务编号' : '观测记录编号';
    parts.push(kind + ' ' + point.ref);
  }
  return parts.join(' · ');
}

export function checkpointPanel(project, u) {
  const timeline = project.comparison?.timeline || [];
  if (!timeline.length) return '';
  const bindings = project.bindings || [];
  const sideCell = (point,role,batch) => {
    const run = bindings.find(r=>r.batch===batch && r.role===role);
    return '<td style="overflow-wrap:anywhere">' + u.esc(observedText(point)) +
      (run ? '<small><a class="text-link" href="#/tasks/' + u.esc(encodeURIComponent(run.runId)) + '">查看原任务</a></small>' : '') + '</td>';
  };
  return '<section class="panel pad stack" aria-label="分时交付"><h2>分时交付</h2><p>按同一批次、同一秒数查看双方的交付。缺观测表示该时刻没有可引用的记录。</p>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>批次</th><th>任务启动后</th><th>裸模型</th><th>框架</th><th>同秒分差</th></tr></thead><tbody>' +
    timeline.map(row=>'<tr><td>' + u.esc(row.batch) + '</td><td>' + u.esc(row.seconds) + ' 秒<small>' +
      (row.planned ? '预定时刻' : '额外观测') + '</small></td>' + sideCell(row.baseline,'baseline',row.batch) + sideCell(row.variant,'variant',row.batch) +
      '<td>' + (Number.isFinite(row.deltaScore) ? u.esc((row.deltaScore > 0 ? '+' : '') + Number(row.deltaScore.toFixed(3))) + ' 分' : '—') +
      (Number.isInteger(row.scoredPairs) && Number.isInteger(row.expectedItems) ? '<small>可比 ' + row.scoredPairs + '/' + row.expectedItems + ' 题</small>' : '') +
      '</td></tr>').join('') +
    '</tbody></table></div></section>';
}

export function checkpointCitations(project, comparison) {
  const result = [];
  for (const row of comparison.timeline || []) {
    for (const [role,label] of [['baseline','裸模型'],['variant','框架']]) {
      const binding = project.bindings.find(b=>b.role===role && b.batch===row.batch);
      result.push({id:'checkpoint-' + row.batch + '-' + row.seconds + '-' + role,
        source:'第 ' + row.batch + ' 批 · ' + row.seconds + ' 秒 · ' + label + (row.planned ? ' · 预定时刻' : ' · 额外观测'),
        quote:observedText(row[role]) + (binding ? '' : ' · 本批尚未绑定原任务'),
        url:binding ? '#/tasks/' + encodeURIComponent(binding.runId) : '#/tasks/lift?project='+encodeURIComponent(project.id)});
    }
  }
  return result;
}

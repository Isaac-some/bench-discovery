import { harnessStatus } from './harness-evidence.js';

const route = (group, id) => '#/' + group + '/' + encodeURIComponent(id);
const seconds = n => Number.isFinite(n) ? n + ' 秒' : '未观测到';
const points = n => Number.isFinite(n) ? n.toFixed(2) + ' 分' : '未评分';
const group = r => r.arm === 'B' ? 'B · 固定工具组' : 'A · 冷启动基础组';
const table = (columns, rows) => '<div class="table-wrap"><table class="data-table"><thead><tr>' +
  columns.map(k => '<th scope="col">' + k + '</th>').join('') + '</tr></thead><tbody>' +
  rows.map(cells => '<tr>' + cells.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') +
  '</tbody></table></div>';
const panel = (title, body) => '<section class="panel"><header class="panel-head"><h2>' + title +
  '</h2></header><div class="pad">' + body + '</div></section>';
function external(url, label, esc) {
  const dest = URL.parse(url);
  if (dest?.protocol !== 'https:' || dest.username || dest.password) return '';
  return '<a class="text-link" href="' + esc(dest.href) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
}
function wikiLinks(data, id, field, esc) {
  return data.wiki.filter(w => w[field].includes(id)).map(w => '<a class="text-link" href="#/wiki?id=' +
    encodeURIComponent(w.id) + '">' + esc(w.title) + '</a>').join(' · ');
}

export function mountHarnessDataset(root, { esc }, data, id) {
  const set = data.datasets.find(d => d.id === id);
  if (!set) throw Error('找不到这份原片评测集');
  const runs = data.runs.filter(r => r.datasetId === id);
  root.innerHTML = '<header class="page-head"><div><a href="#/datasets">返回评测集</a><h1>' + esc(set.name) +
    '</h1><p>' + esc(set.caseId + ' · ' + set.category) + '</p></div>' + external(data.materialsUrl, '下载原片题包', esc) +
    '</header>' + panel('完整题面', '<p>' + esc(set.brief) + '</p><details><summary>查看交给框架的完整原文</summary><pre class="evidence-text">' +
    esc(set.candidateTaskText) + '</pre></details>') +
    panel('题目素材', '<p>' + esc(set.attribution + ' · ' + set.license) + ' · ' + external(set.sourceUrl,'素材来源',esc) +
    '</p>' + table(['输入文件','SHA-256'], Object.entries(set.inputs).map(([file, hash]) => [esc(file), '<code>' + esc(hash) + '</code>']))) +
    panel('实测任务', table(['运行框架与模型','条件','交付状态','总分','首次合格'], runs.map(r => [
      '<a href="' + route('tasks',r.id) + '">' + esc(r.harness) + '</a><small>' + esc(r.model) + '</small>',
      group(r), esc(harnessStatus[r.status] || r.status), points(r.score), seconds(r.firstQualifiedSeconds),
    ]))) + panel('相关 Wiki', wikiLinks(data,id,'datasetIds',esc));
}

function checkpointFiles(files) {
  if (!files) return '—';
  const list = [];
  if (files.video) list.push('成片');
  if (files.json) list.push('清单');
  if (files.sketches) list.push(files.sketches + ' 张索引图');
  if (files.unreferenced_sketches) list.push(files.unreferenced_sketches + ' 张未关联图片');
  return list.join('、') || '无';
}

export function mountHarnessRun(root, { esc }, data, id) {
  const r = data.runs.find(row => row.id === id);
  if (!r) throw Error('找不到这次原片实测');
  const set = data.datasets.find(d => d.id === r.datasetId);
  const movie = r.storyboardEvidence;
  const dims = movie ? table(['整包要求','交付记录'], [
    ['成片', movie.moviePresent ? (movie.fullyDecoded ? '可以完整解码' : '已有文件') : '未交成片'],
    ['逐镜清单', movie.manifestPresent ? '已交' : '未交清单'],
    ['镜头标注字段', (movie.filledLabelFields ?? '未核验') + ' / ' + movie.requiredLabelFields],
    ['可按清单定位的手稿', movie.referencedDecodableJpegs + ' / ' + movie.requiredShots],
    ['未关联到清单的图片', String(movie.unreferencedJpegs)],
  ]) : table(['运动标注维度','满分','实得'], data.dimensions.map(d => [
    esc(d.label), String(d.max), points(r.dimensions?.[d.id]),
  ]));
  const status = { ...harnessStatus, absent: '未观察到交付' };
  root.innerHTML = '<header class="page-head"><div><a href="#/tasks">返回评测任务</a><h1>' + esc(r.harness + ' · ' + set.name) +
    '</h1><p>' + esc(r.model + ' · ' + group(r) + ' · 限时 ' + r.deadlineSeconds + ' 秒') + '</p></div><a class="secondary" href="' +
    route('datasets',set.id) + '">查看题面与素材</a></header>' +
    panel('运行结果', '<p><strong>' + esc(status[r.status]) + ' · ' + points(r.score) + '</strong></p>' +
    '<p>首份交付 ' + seconds(r.firstArtifactSeconds) + '，首次合格 ' + seconds(r.firstQualifiedSeconds) +
    '，本次实际耗时 ' + seconds(r.elapsedSeconds) + '。</p>' + (r.interruption ? '<p>' + esc(r.interruption) + '</p>' : '')) +
    panel('评测维度', dims) + panel('时间线', table(['观测时刻','当时的交付状态','分数','分镜文件'],
      r.checkpoints.map(c => [seconds(c.seconds) +
        (Number.isFinite(r.elapsedSeconds) && c.seconds > r.elapsedSeconds ? '<small>运行结束后的留存状态</small>' : ''),
        esc(status[c.state] || c.state), points(c.score), checkpointFiles(c.files)]))) +
    panel('公开交付', (r.answer ? '<details><summary>查看交回的原始答案</summary><pre class="evidence-text">' + esc(JSON.stringify(r.answer,null,2)) + '</pre></details>'
      : '<p>' + (movie?.moviePresent ? '成片及随附文件的检查记录见上方评测维度。' : '本次未收到可评分的完整交付。') + '</p>') +
    '<p>' + external(data.reportUrl,'查看飞书报告与核验附件',esc) + '</p>') +
    panel('回执与 Wiki', '<p>本次发出 ' + r.attemptCount + ' 笔模型调用，已回执用量 ' + r.knownTokens.toLocaleString('zh-CN') + ' token。' +
    (r.unknownReceiptIds.length ? '另有 ' + r.unknownReceiptIds.length + ' 笔缺逐笔用量回执。' : '') + '</p><p>' +
    wikiLinks(data,id,'runIds',esc) + '</p>');
}

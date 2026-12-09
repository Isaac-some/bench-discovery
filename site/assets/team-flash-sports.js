const all = '#/discover?view=harnesses&sports=all';
const official = '#/discover?view=harnesses';
const titles = {timecodes:'裁剪清单 · 原题 A', 'timecodes-v2':'裁剪清单 · 澄清字段 B', vision:'看图复核'};
const direct = id => '#/discover?view=harnesses&sports=' + encodeURIComponent(id);

export async function readSportsEvidence() {
  const response = await fetch(new URL('./flash-sports.json', import.meta.url), {cache:'no-cache'});
  if (!response.ok) throw Error('体育实测记录读取失败');
  const data = await response.json();
  if (data.schemaVersion !== 1 || !Array.isArray(data.runs) || !data.cost || !data.wiki) throw Error('体育实测记录格式无效');
  return data;
}

function result(run) {
  const grade = run.grade;
  if (run.task === 'vision') return grade.correct + '/' + grade.total + (grade.falsePass.length ? '，误放行 ' + grade.falsePass.join('、') : '，无误放行');
  return grade.eligible ? '清单通过，两段裁剪逐帧一致' : '清单未通过，审核行 ID ' + grade.traceableReviewIds + '/2';
}

function details(run, data, esc) {
  const g = run.grade;
  const measures = run.task === 'vision'
    ? [['判断正确', g.correct + '/' + g.total], ['误放行', g.falsePass.join('、') || '无'], ['误送复核', g.falseReview.join('、') || '无'], ['未回答', g.missing.join('、') || '无']]
    : [['保留源片分组', g.oneSourceGroup ? '正确' : '未满足'], ['交付片段数', g.exactTwoClips ? '2/2' : '未满足'],
      ['绝对起止帧',g.absoluteRanges + '/2'], ['原片裁剪区域',g.exactSourceCrops + '/2'], ['可追溯的审核行 ID',g.traceableReviewIds + '/2'], ['正确处理排除项',g.exclusionGroups + '/4']];
  const files = run.files.map(f => '<li>片段 ' + esc(f.clip) + ' · ' + esc(f.width) + ' × ' + esc(f.height) +
    ' · ' + esc(f.matchedFrames) + '/' + esc(f.frames) + ' 帧解码像素均与原片裁剪一致</li>').join('');
  return '<h2>' + esc(run.harness + ' · ' + titles[run.task]) + '</h2><p>' + esc(result(run)) + '。</p>' +
    '<p>' + esc(data.model) + ' · ' + esc(run.seconds) + ' 秒 · ' + run.knownTokens.toLocaleString('en-US') + ' token</p>' +
    '<div class="ds-harness-table"><table><caption>逐项验收</caption><thead><tr><th>检查项</th><th>实测结果</th></tr></thead><tbody>' +
    measures.map(([label,value]) => '<tr><th scope="row">' + esc(label) + '</th><td>' + esc(value) + '</td></tr>').join('') +
    '</tbody></table></div>' + (files ? '<h3>测试台执行清单后的成片</h3><ul>' + files + '</ul>' : '') +
    (run.task === 'vision' ? '<figure><img src="' + esc(new URL('./team-sports-review.jpg', import.meta.url).href) +
      '" width="640" height="591" style="max-width:100%;height:auto" alt="六格壶铃运动画面，E 图的上边缘裁掉了头部"><figcaption>参考判定：A、D、F 可放行，B、C、E 须复核。画面取自 DVIDS 的 Kettlebell Swing，Capt. Matthew Holfinger / U.S. Marine Corps。</figcaption></figure>' : '') +
    '<p>模型请求回执 ' + run.receiptIds.map(i => '#' + esc(i)).join('、') + '。本次用量已与网关核对。</p>';
}

export function sportsPanel(id, data, esc, query = '') {
  if (!id) {
    const terms = query.trim().toLowerCase().split(/\s+/);
    const scope = ('体育 人工审核 低成本 裁剪 视频 看图 Flash DeepSeek Claude Code OpenCode 模型直连').toLowerCase();
    if (!terms.every(term => scope.includes(term))) return '';
    return '<section class="ds-panel ds-harness"><h2><a href="' + all +
      '">低成本实测 · 体育裁剪与看图复核</a></h2><p>同一 DeepSeek Flash 模型在 Claude Code、OpenCode 和直连接口上的独立对照。</p></section>';
  }
  const start = '<section class="ds-panel ds-harness"><p><a href="' + official + '">返回原片框架对照</a></p>';
  if (!data) return start + '<p role="status">体育实测记录暂时无法读取，请刷新重试。</p></section>';
  const download = '<a href="' + esc(data.bundleUrl) + '">下载题面、六格图、两段成片与核验 ZIP</a>';
  const wiki = '<a href="#/wiki?id=' + encodeURIComponent(data.wiki.id) + '">查看实测 Wiki</a>';
  if (id !== 'all') {
    const run = data.runs.find(row => row.id === id);
    return start + (run ? details(run, data, esc) : '<p>找不到这条体育实测记录。</p>') +
      '<p><a href="' + all + '">全部体育实测</a> · ' + wiki + ' · ' + download + '</p></section>';
  }
  const rows = [...data.runs].sort((a,b) => Object.keys(titles).indexOf(a.task) - Object.keys(titles).indexOf(b.task));
  return start + '<h2>体育裁剪与看图复核</h2><p>' + esc(data.wiki.body) + '</p>' +
    '<div class="ds-harness-table"><table><caption>同一模型的独立实测</caption><thead><tr><th>任务</th><th>配置</th><th>验收结果</th><th>运行耗时</th><th>用量</th><th>原记录</th></tr></thead><tbody>' +
    rows.map(r => '<tr><th scope="row">' + esc(titles[r.task]) + '</th><td>' + esc(r.harness) + '</td><td>' + esc(result(r)) +
      '</td><td>' + esc(r.seconds) + ' 秒</td><td>' + r.knownTokens.toLocaleString('en-US') + ' token</td><td><a href="' + direct(r.id) +
      '">查看运行详情</a></td></tr>').join('') + '</tbody></table></div><p>费用按网关累计实耗差额核对，匹配 ' + esc(data.cost.requests) +
    ' 笔请求和 ' + data.cost.outputTokens.toLocaleString('en-US') + ' 个输出 token。裁剪和逐帧复核在模型交回清单后执行。</p><p>' + wiki + ' · ' + download + '</p></section>';
}

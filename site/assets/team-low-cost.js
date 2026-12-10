const all = '#/discover?view=harnesses&study=all';
const detail = id => '#/discover?view=harnesses&study=' + encodeURIComponent(id);
const wiki = 'study:low-cost-harness';
const domains = {sport:'体育审核回流', storyboard:'分镜与中帧', visual:'相机、主体与画面边界'};
const runners = {direct:'模型直连', claude:'Claude Code', codex:'Codex CLI', hermes:'Hermes', opencode:'OpenCode', dsh:'DSH'};
const fieldNames = {wholeJson:'整份原答',reviewId:'审核行号',start:'起点',end:'终点',roi:'裁剪区域',duplicate:'重复项',invalid:'无效项',needs_review:'待复核',rejected:'驳回项',shotCount:'镜头数',shot:'镜号',middle:'中帧',camera:'镜头运动',ball_world:'球的场景运动',ball_screen:'球的画面运动',far_screen:'远景运动',near_vs_far:'近远景相对运动',end_vs_gate:'终点与门线',A_cause:'A 段尺度变化',A_ball_vertical:'A 段球的纵向运动',B_cause:'B 段尺度变化',B_ball_vertical:'B 段球的纵向运动',C_cause:'C 段尺度变化',C_ball_vertical:'C 段球的纵向运动',crop_motion:'取景框运动',first_cut:'首帧边界',last_cut:'尾帧边界',feet_world:'足部场景运动',head_screen:'头部画面运动',action:'主体动作'};
const statusNames = {completed:'已结束',partial:'部分完成',failed:'执行失败',cancelled:'已取消'};
const seconds = ms => ms == null ? '无记录' : (ms/1000).toLocaleString('zh-CN',{maximumFractionDigits:3})+' 秒';
const verdict = v => v == null ? '未评分' : v===100 ? '通过' : '未通过';
const scope = r => (r.split==='formal'?'正式留出':'校准')+' · '+domains[r.domain];
const arm = r => runners[r.runner] + (r.runner==='direct' ? '' : (r.session==='persistent'?' · 持久会话':' · 新会话')+(r.toolkit?' · 已提供工具':' · 基础组'));
function table(caption, headers, rows, esc) {
  return '<div class="ds-harness-table"><table><caption>'+esc(caption)+'</caption><thead><tr>'+
    headers.map(v=>'<th scope="col">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map((cell,n)=>n?'<td>'+cell+'</td>':'<th scope="row">'+cell+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function totals(run, key) {
  const seen=run.items.filter(x=>x[key]!=null);
  return seen.length ? seen.filter(x=>x[key]===100).length+'/'+seen.length+' 已判' : '未评分';
}
export async function readLowCostEvidence() {
  const response=await fetch(new URL('./low-cost-harness.json',import.meta.url),{cache:'no-cache'});
  if (!response.ok) throw Error('无法读取低价模型实测');
  const d=await response.json();
  if(d.schemaVersion!==1 || !Array.isArray(d.runs) || !Array.isArray(d.replay?.rows)) throw Error('实测格式不符');
  return d;
}
export function lowCostWiki(d) {
  const formal=d.runs.filter(r=>r.split==='formal'), native=formal.filter(r=>r.runner!=='direct');
  const tested=native.filter(r=>(r.confirmed || ledgerConfirms(r)) && r.items.some(i=>i.score!=null));
  const rows=d.replay.rows.filter(i=>i.before!=null && i.after!=null);
  const improved=rows.filter(i=>i.after>i.before),reverted=rows.filter(i=>i.after<i.before);
  const vision=d.runs.some(r=>r.domain==='visual')?' 视觉判别另按镜头运动、主体运动与画面边界核验。':'';
  const books=new Set(d.runs.map(r=>r.domain+'/'+r.split)).size;
  const uniqueItems=new Set(d.runs.flatMap(r=>r.items.map(i=>i.id))).size;
  const cutoff=d.runs.map(r=>r.finishedDate).filter(Boolean).sort().at(-1);
  const cuts=d.cutReplay?.rows;
  const cutNote=cuts?.length?' 离线核对原片切点后，分镜清单从 '+passPair(cuts,'manifest')+'，成片从 '+passPair(cuts,'movie')+'。两侧使用相同原答与渲染器。':'';
  return {id:wiki,title:'低价模型与框架 · 工单、清单与成片',body:(cutoff?'截至 '+cutoff+' 的阶段性样本。':'阶段性样本。')+'共 '+d.runs.length+' 次运行，覆盖 '+books+' 套业务题集、'+uniqueItems+' 个不同题号，重试保留原题号。固定 '+d.model+'，体育审核回流与分镜分别核验逐题原答、独立清单和实际成片。'+vision+'正式留出已登记 '+formal.filter(r=>r.runner==='direct').length+' 次直连、'+native.length+' 次框架，其中 '+tested.length+' 次框架可用任务或逐笔回执核对模型并取得原答分数。校准阶段对 '+rows.length+' 份已交原答离线重放，修正 '+improved.length+' 份、回退 '+reverted.length+' 份。可比范围以同一模型、同一工单和两侧均有分的题目为准。'+cutNote};
}
function passPair(rows,key) {
  return [0,1].map(side=>rows.filter(r=>r[key][side]===100).length+'/'+rows.length).join(' 提升至 ');
}
function cutReplaySection(replay,esc) {
  if(!replay) return '';
  const {rows,blind,extractor}=replay;
  const paired=rows.map(r=>[esc(r.id),esc(r.cutFrameErrors.map(n=>n===0?'准确':n<0?'早 '+(-n)+' 帧':'晚 '+n+' 帧').join('、')),
    esc(r.manifest.map(verdict).join(' → ')),esc(r.movie.map(verdict).join(' → '))]);
  return '<details><summary>用原片修正一帧切点误差</summary><p>先对体育与分镜的 '+esc(String(extractor.uniqueOrders))+' 份正式原答提取清单，严格导入通过数从 '+esc(String(extractor.strictPassBefore))+' 增至 '+esc(String(extractor.strictPassAfter))+'。'+
    '业务字段前后均有 '+esc(String(extractor.semanticCorrectAfter))+'/'+esc(String(extractor.businessFields))+' 项正确。</p><p>再用原片复核分镜候选切点，只允许在附近一帧内移动。用同一渲染器分别生成两组成片，全程新增模型调用 0 笔。</p>'+
    table('三份历史分镜原答的离线复核',['工单','原切点与参考帧的偏差','清单复核前 → 后','成片复核前 → 后'],paired,esc)+
    '<p>工具开发前已查阅这三份历史成绩。另行封存的 '+esc(String(blind.clips))+' 段新片使用构造的候选切点，偏一帧的硬切修正 '+esc(String(blind.fixed))+'/'+esc(String(blind.offByOne))+' 处，原已准确的切点保留 '+esc(String(blind.correctKept))+'/'+esc(String(blind.originallyCorrect))+' 处，缺乏硬切证据的位置保留 '+esc(String(blind.ambiguousKept))+'/'+esc(String(blind.ambiguousCandidates))+' 处。这组工具验证单独计数，框架实际采用后的效果仍待同题实跑。</p></details>';
}
export function lowCostEntry(query='') {
  const text='低价 模型 与 框架 生产 对照 体育 审核 分镜 成片 工具 灰度 Flash DeepSeek Claude Code OpenCode Hermes Codex DSH'.toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(k=>text.includes(k)) ?
    '<section class="ds-panel ds-harness"><h2><a href="'+all+'">低价模型与框架</a></h2><p>对照同一模型处理审核与分镜工单时的原答、清单和成片。</p></section>' : '';
}
function ledgerConfirms(r) {
  const e=r.modelEvidence;
  return !!(e && e.ledgerVerified && e.received>0 && e.received===e.upstreamBooked && e.reported===e.received && e.localRefused!=null);
}
function verified(r,item) { return item.confirmed || ledgerConfirms(r); }
function contentNumbers(items,key) {
  const values=items.flatMap(x=>Object.values(x[key]?.fields || {})).filter(x=>x!=null);
  const visual=items.flatMap(x=>Object.values(x[key]?.statuses || {}));
  if(visual.length) {
    const right=visual.filter(x=>x==='correct').length,wrong=visual.filter(x=>x==='wrong').length;
    const missing=visual.filter(x=>x==='missing').length,review=visual.filter(x=>x==='review').length;
    return (right+wrong ? right+'/'+(right+wrong)+' 已判正确，'+wrong+' 错' : '无可判字段')+'，'+review+' 待复核，'+missing+' 缺答';
  }
  return values.length ? values.filter(x=>x===100).length+'/'+values.length : '未核验';
}
function checks(x,key) {
  const entry=x[key];
  if(!entry) return '未核验';
  return contentNumbers([x],key)+(entry.statuses?'':' 字段正确')+(entry.extraFilesOnly?'；额外 files 字段':'')+(entry.parse==='frozen-extract'?'；经灰度抽取':'');
}
function receiptText(r) {
  const e=r.modelEvidence;
  if(!e && r.localRefused>0) return '本机实验桥拒发 '+r.localRefused+' 项，原任务均记录 HTTP 429，上游账本无对应请求。';
  if(!e) return r.confirmed?'任务记录已确认模型。':'任务记录缺少模型确认。';
  return '平台整次模型确认：'+(r.confirmed?'是':'否')+'。'+e.reported+'/'+e.received+' 份上游成功回执回报指定模型'+
    (e.ledgerVerified?'，逐笔与账本的输出 token 一致':'')+'。'+(e.localRefused!=null && e.localRefused>0?
      '另有 '+e.localRefused+' 次被本机实验桥拒发，未进入上游账本。':'')+
    (ledgerConfirms(r)?'已入账请求均确认同一模型。':'');
}
function pairNotice(d, r, esc) {
  if(!r.baselineId) return '';
  const b=d.runs.find(x=>x.id===r.baselineId);
  if(!b) return '<p>冻结的直连基线尚未收录。</p>';
  const link='<a href="'+detail(b.id)+'">查看同批直连基线</a>';
  if(!r.confirmed && !ledgerConfirms(r)) return '<p>'+link+' · 本次框架缺少模型确认，无法归因。</p>';
  const rows=r.items.map(v=>{
    const left=b.items.find(x=>x.id===v.id);
    const common=left?.confirmed && verified(r,v) && left.score!=null && v.score!=null;
    const a=left?.content?.fields,biz=v.content?.fields;
    const changed=direction=>common && a && biz ? Object.keys(biz).filter(k=>a[k]!=null && biz[k]!=null && direction*(biz[k]-a[k])>0).map(k=>fieldNames[k]).join('、') || '无' : '无法对照';
    return [esc(v.id),esc(left?verdict(left.score):'未记录'),esc(verdict(v.score)),esc(changed(1)),esc(changed(-1))];
  });
  const paired=r.items.filter(v=>verified(r,v) && v.score!=null && b.items.some(l=>l.id===v.id && l.confirmed && l.score!=null)).length;
  return '<p>'+link+' · 两侧原答均可判 '+paired+'/'+r.items.length+' 题。直连接收工单与冻结代理图，框架还可读取素材和生成文件。</p>'+
    table('同题纠正与回退',['题号','裸模型严格原答','框架严格原答','纠正业务字段','回退业务字段'],rows,esc);
}
function pairedTable(d,esc) {
  const pairs=d.runs.filter(r=>r.split==='formal' && r.baselineId);
  if(!pairs.length) return '<p>当前仅有正式裸模型结果，待同批框架交卷后可比较纠正与回退。</p>';
  const rows=pairs.map(r=>{
    const b=d.runs.find(run=>run.id===r.baselineId);
    const joined=r.items.flatMap(v=>{
      const left=b?.items.find(l=>l.id===v.id);
      return left?.confirmed && verified(r,v) && left.score!=null && v.score!=null ? [[left.score,v.score]] : [];
    });
    const changes=dir=>joined.length ? String(joined.filter(([a,b])=>dir*(b-a)>0).length) : '无可比样本';
    return [esc(domains[r.domain]),'<a href="'+detail(r.id)+'">'+esc(arm(r))+'</a>',esc(joined.length+'/'+r.items.length),
      esc(changes(1)),esc(changes(-1)),esc(r.domain==='visual'||r.runner==='direct'?'未要求文件':totals(r,'movieScore'))];
  });
  return table('正式同批比较',['业务','框架原记录','可比 / 冻结题','严格原答纠正','严格原答回退','成片通过'],rows,esc);
}
function details(d,r,esc) {
  const native=r.runner!=='direct', requestsFiles=native && r.domain!=='visual';
  const itemRows=r.items.map(x=>[esc(x.id),esc(verdict(x.score)),esc(checks(x,'content')),esc(requestsFiles?verdict(x.fileScore):'未要求文件'),esc(requestsFiles?checks(x,'fileContent'):'未要求文件'),
    esc(requestsFiles?(x.movieScore==null?'未评分':verdict(x.movieScore)+(x.movieFrames==null?'':' · '+x.movieFrames+' 帧')):'未要求文件'),esc(seconds(x.atMs))]);
  const files=Number.isInteger(r.archivedFiles)?' 实际归档 '+r.archivedFiles+' 个文件。':'';
  let html='<h2>'+esc(arm(r)+' · '+scope(r))+'</h2><p>'+esc(r.model+' · '+statusNames[r.status]+' · 平台执行耗时 '+seconds(r.elapsedMs))+'</p>'+
    '<p>'+esc(receiptText(r)+files)+(r.timedOut?' · 达到执行时限，按已归档文件验收。':'')+'</p>'+
    table('逐题实收与验收',['题号','原答严格格式与内容','原答业务字段','独立清单严格验收','清单业务字段','实际成片','平台收到该题终态'],itemRows,esc);
  if(r.domain==='visual') {
    html+='<p>视觉工单含可按场景参数验证的自制片段，以及同一段公开体育素材的非重叠节选。单个切片内的多个字段共享画面，不能按独立视频数量解释。</p>';
    html+=table('逐题画面判定',['题号','正确字段','错误字段','待复核字段','缺答字段'],r.items.map(x=>[esc(x.id),...['correct','wrong','review','missing'].map(status=>
      esc(Object.entries(x.content.statuses).filter(([,v])=>v===status).map(([k])=>fieldNames[k]).join('、') || '无'))]),esc);
  }
  if(native) {
    html+=pairNotice(d,r,esc);
    const media=r.items.filter(x=>x.movieSha256 || x.manifestSha256);
    if(media.length) html+='<details><summary>查看成片核验与文件摘要</summary><p>按题目要求核对单路无声视频、尺寸、帧率、帧数和帧间对齐。每帧平均像素误差上限 3，95 分位误差上限 12。</p>'+
      table('归档文件及帧级核验',['题号','清单 SHA-256','视频 SHA-256','像素逐值一致','最差帧平均误差 / 95 分位'],
        media.map(x=>[esc(x.id),x.manifestSha256?'<code>'+esc(x.manifestSha256)+'</code>':'未收',
          x.movieSha256?'<code>'+esc(x.movieSha256)+'</code>':'未收',esc(x.decodedExact==null?'未核验':x.decodedExact?'是':'否'),
          esc((x.worstFrameMAE??'缺测')+' / '+(x.worstFrameP95??'缺测'))]),esc)+'</details>';
  }
  if(r.trace.length) html+=table('平台留存的实际观测',['执行后','已交原答','原答通过','已收文件','尚缺文件'],r.trace.map(row=>[esc(seconds(row.observedAfterMs)),...['delivered','passed','files','missingRequired'].map(k=>esc(String(row[k]??'缺观测')))]),esc);
  return html+'<p>逐笔费用'+(r.costUsd==null?'未核验。':' · '+esc(String(r.costWindows))+' 笔可核对网关窗口合计 US$'+esc(String(r.costUsd))+'。相邻读数的请求数与输出 token 逐笔吻合。')+'</p>'+
    '<details><summary>核对原记录</summary><p>任务编号 <code>'+esc(r.id)+'</code> · 题集版本 <code>'+esc(r.datasetVersion)+'</code></p><p>任务记录 SHA-256 <code>'+esc(r.sourceSha256)+'</code></p>'+
    (r.gradeSha256?'<p>判分记录 SHA-256 <code>'+esc(r.gradeSha256)+'</code></p>':'')+(r.toolkit?'<p>已提供工具 SHA-256 <code>'+esc(r.toolkit)+'</code>。是否实际调用需另有证据。</p>':'')+'</details>';
}
export function lowCostPanel(id,d,esc) {
  const nav='<p><a href="#/discover?view=harnesses">原片框架对照</a> · <a href="#/discover?view=harnesses&sports=all">体育裁剪与看图</a></p>';
  if(!d) return '<section class="ds-panel ds-harness">'+nav+'<p role="status">实测记录暂时无法读取，请刷新重试。</p></section>';
  const footer='<p><a href="#/wiki?id='+encodeURIComponent(wiki)+'">查看实测 Wiki</a></p>';
  if(id!=='all') {
    const r=d.runs.find(x=>x.id===id);
    return '<section class="ds-panel ds-harness"><p><a href="'+all+'">← 全部低价模型实测</a></p>'+(r?details(d,r,esc):'<p>未收录此任务。</p>')+footer+'</section>';
  }
  function group(stage) {
    const rows=d.runs.filter(r=>r.split===stage).map(r=>[esc(domains[r.domain]),esc(arm(r)),esc(totals(r,'score')),esc(contentNumbers(r.items,'content')),esc(String(r.items.filter(x=>x.score==null).length)+'/'+r.items.length),
      esc(r.runner==='direct'||r.domain==='visual'?'未要求文件':totals(r,'fileScore')),esc(r.runner==='direct'||r.domain==='visual'?'未要求文件':totals(r,'movieScore')),esc(seconds(r.elapsedMs)),'<a href="'+detail(r.id)+'">逐题记录</a>']);
    return rows.length ? table(stage==='formal'?'正式留出工单':'校准工单',['业务','执行方式','严格原答通过','业务字段正确','缺分 / 题数','清单通过','成片通过','任务耗时','依据'],rows,esc) : '<p>尚无该阶段的终态记录。</p>';
  }
  const replay=d.replay.rows,known=replay.filter(x=>x.before!=null&&x.after!=null);
  const replayRows=replay.map(x=>['<a href="'+detail(x.runId)+'">'+esc(x.id)+'</a>',esc(verdict(x.before)),esc(verdict(x.after)),esc(x.before==null||x.after==null?'缺原答':x.after>x.before?'修正':x.after<x.before?'回退':'持平')]);
  const bills=d.runs.flatMap(r=>r.billing?[r.billing]:[]);
  const meteredBills=bills.filter(b=>b.knownTokens!=null);
  const tokenText=meteredBills.length ? meteredBills.reduce((s,b)=>s+b.metered,0)+' 笔有用量回执，共 '+
    meteredBills.reduce((s,b)=>s+b.knownTokens,0).toLocaleString('zh-CN')+' token。' : '尚无可核对的 token 用量。';
  const usage=bills.length?'<p>上游账本覆盖 '+bills.length+'/'+d.runs.length+' 次运行，共 '+bills.reduce((s,b)=>s+b.attempts,0)+' 笔尝试、'+
    bills.reduce((s,b)=>s+b.completed,0)+' 笔成功。'+tokenText+'费用按每次运行可核对的网关窗口列于详情。</p>' : '';
  const findings=d.runs.filter(r=>r.split==='formal').map(r=>'<li><a href="'+detail(r.id)+'">'+esc(domains[r.domain]+' · '+arm(r))+'</a> · '+(r.localRefused>0?'未进入上游、缺少可判答卷，':r.items.every(i=>i.score==null) && r.archivedFiles===0?'未交原答或文件，':'')+'严格原答 '+esc(totals(r,'score'))+'，原答业务字段 '+esc(contentNumbers(r.items,'content'))+'，成片 '+esc(r.domain==='visual'||r.runner==='direct'?'未要求文件':totals(r,'movieScore'))+'。</li>');
  return '<section class="ds-panel ds-harness">'+nav+'<h2>低价模型与框架</h2><p>'+esc(lowCostWiki(d).body)+'</p>'+usage+(findings.length?'<ul>'+findings.join('')+'</ul>':'')+pairedTable(d,esc)+
    '<p>每个题号对应一份短工单。通过数以已判题为分母，缺分另列；在详情中可核对耗时、时点和费用来源。</p>'+group('formal')+
    '<details><summary>查看校准运行与工具灰度</summary>'+group('calibration')+'<h3>同份原答的格式抽取</h3><p>同一批 '+known.length+' 份有分原答，直接解析通过 '+known.filter(x=>x.before===100).length+' 份，离线使用冻结工具后通过 '+known.filter(x=>x.after===100).length+' 份。灰度另含 '+d.replay.controls+' 个格式反例。灰度结果仅适用于这些校准原答。</p>'+
    table('离线重放明细',['题号 / 原记录','原评分','工具重放','变化'],replayRows,esc)+'</details>'+
    cutReplaySection(d.cutReplay,esc)+'<details><summary>桌面功能验证</summary><p>本机固定回复验收了 '+d.desktop.filter(r=>r.passed).length+'/'+d.desktop.length+' 个 CLI 的桌面启动、原答、清单回收和成片播放。此组仅用于检查平台功能。</p></details>'+footer+'</section>';
}

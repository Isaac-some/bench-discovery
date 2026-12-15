const url = id => '#/standards?section=' + encodeURIComponent(id);

function resolveSection(id) {
  if (id === 'text-generation--code-behavior') return 'code-generation--code-behavior';
  if (id === 'guided-media-conversion--reference-structure-fidelity') return 'storyboard-sketch--reference-structure-fidelity';
  return id.replace(/^temporal-localization--(interval-overlap|boundary-error)$/, 'action-interval-localization--$1');
}

const memory = {id:'cte',name:'CTE 经验验证',definition:'案例说明问题，轨迹说明实际发生了什么，经验说明哪些做法值得在相似条件下重试。'};
const overview = {id:'overview',name:'评测策略',definition:'判断一项能力，先明确要交付什么，再找能区分对错的证据。每个专项都可沿着同一条路径查到判例、测法和出处。'};
const support = [
  ['原生支持','该版本直接接收目标材料，回执和原答能确认所需行为，没有依赖外部工具完成关键步骤。'],
  ['工具协助','有实际转换或调用的返回证据，能说明工具完成了哪一步、模型收到了什么。成绩归入这套组合。'],
  ['不支持','版本规格明确排除该条件，或受控复核确认该输入路径不可用。单次误答、超时和断流须另记。'],
  ['证据不足','缺回执、原答、输入记录或可比题组，暂时无法归因。保留缺口，不按零分或支持处理。'],
];
const domains = {
  '视觉':'区分单帧可见内容、必须连续观察的变化和跨视角几何。',
  '语言':'检查原文如何读出、归纳、重组并按约定表达。',
  '听觉':'区分语音内容、发声身份、背景声与信号质量。',
  '推理':'依据已知条件判断关系、推导结论或比较可行方案。',
  '生成':'独立检查新交付、指定变更和必须保留的内容。',
  '规划与执行':'从澄清和依赖安排追到真实执行，再独立回读成品。',
  '记忆':'当前任务内的长程回查单列。跨会话经验迁移由 CTE 对照实验验证。',
  '核验':'用可回查的材料检查事实、成品一致性与评分质量。',
};

export function readStrategies(root,{esc,notify},data,search,relatedCases) {
  if (!root.isConnected) return;
  const pages = [...data.entries].sort((a,b) => a.taxonomy.order - b.taxonomy.order);
  const entries = new Map([overview,...pages,memory].map(e=>[e.id,e]));
  const groups = Map.groupBy(pages,e=>e.taxonomy.domain);
  const link = (id,name) => `<a href="${url(id)}" data-section="${esc(id)}">${esc(name)}</a>`;
  const source = (href,title) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`;
  const block = (id,title,body,level='') => `<section><h2 id="${esc(id)}" tabindex="-1">${level?`<small>${level}</small>`:''}${esc(title)}</h2>${body}</section>`;
  const p = s => `<p>${esc(s)}</p>`;
  const list = rows => `<dl class="strategy-list">${rows.map(([a,b])=>`<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
  const snippet = (label,code) => `<div class="strategy-code"><header>${esc(label)}<button type="button" data-copy>复制</button></header><pre><code>${esc(code)}</code></pre></div>`;
  const status = name => `<span class="strategy-basis">${esc(name)}</span>`;
  function introduction() {
    return block('overview--domains','从交付目标找能力',
      `<p>${groups.size} 个领域，${pages.length} 项能力，${pages.reduce((n,e)=>n+e.dimensions.length,0)} 个检查项。一个任务可以涉及多个领域，同一能力也能用不同材料验证。</p>
      <div class="strategy-index">${[...groups].map(([name,rows])=>`<section><h3>${link(rows[0].id,name)}<small>${rows.length} 项</small></h3>${p(domains[name])}
        <div>${[...Map.groupBy(rows,e=>e.taxonomy.branch)].map(([branch,items])=>link(items[0].id,branch)).join('')}</div></section>`).join('')}</div>`,'L1 · 概览')+
      block('overview--boundary','如何判定支持方式',list(support)+p('判断绑定到模型、框架、输入方式、工具版本和证据。可接入文件、做对一道题、达到项目合格线，需要分别核实。'),'L2 · 详情')+
      block('overview--criteria','如何区分相近能力',
        `<p>一段人物向右走、镜头跟拍的视频，可以同时考查 ${link('camera-motion-recognition','摄影机运动')}、${link('action-recognition','主体动作')} 和 ${link('object-tracking','主体持续跟踪')}。答出“行走”只能验证动作。判断机位需要背景参照，验证跟踪还要跨帧确认同一个人。</p>
        <p>把同一问题做成对照，只改变一项条件。记录标准答案、允许的等价表达、最像正确答案的错例和独立复核方式。重新评审时保留旧题和原始分数。</p>
        <p>${source('https://arxiv.org/html/2410.10563v1','MEGA-Bench §3.2–3.3')} 将视觉输入、输出形式与技能分开标注，并回放标准答案检查规则。${source('https://arxiv.org/pdf/2403.18771#page=3','CheckEval §3')} 把开放判断拆成可以分别核对的是非题。上面的领域划分属于 BENCH 的组织方式。</p>`)+
      block('overview--evidence','研究依据与验收线',list([
        ['论文方法','原文直接讨论该问题或测量方式。条目列明实验、页面和可支持的具体判断。'],
        ['相关研究','研究只覆盖部分问题或相邻场景。迁移到本地交付物的检查需要独立复核。'],
        ['业务经验','尚无符合筛选条件的直接论文。保留可复验的业务假设，不能据此宣称已验证通用能力。'],
      ])+p('通过分、权重和容差只引用项目冻结约定。没有参考或分母时注明缺测。变更评分标准后按新版本另做验证。'));
  }

  function memoryMethod() {
    return `<p><a href="#/cte">进入 CTE 知识库，查阅案例、轨迹和经验 →</a></p>` +
      block('cte-case','Case · 案例',p('先固定任务目标、处理对象、材料范围、限制和交付物。同一任务族保留原题编号、题集版本与冻结的验收规则，按实际问题归纳相似点。不同版本、输入条件的结果分开查看。'),'L1 · 概览')+
      block('cte-trajectory','Trajectory · 执行轨迹',p('按原始时间顺序回看输入、请求、工具返回、模型实际收到的内容和最终产物。工具调用成功只说明这次调用完成。若转换结果无法与后续输入、交付文件相互核对，贡献保持未知。初测与补跑保留独立记录。'),'L2 · 详情')+
      block('cte-experience','Experience · 经验',p('一条经验写明何时适用、改变哪项决定、怎样复验、反例和原始轨迹。用未参与提炼的同类新题做启用与停用对照，保持模型版本、框架和题组不变。比较交付成功、误荐和失败原因。能核对过往做法与证明它对新题有帮助是两个结论。')+
        p('同题反复补跑不增加独立样本数。根因未核实或版本已变时，在知识库查看历史依据与待复核条件。撤回影响推荐的经验时，保留原任务记录。'))+
      block('cte-papers','研究依据',`<p>${source('https://arxiv.org/pdf/2509.25140#page=4','ReasoningBank §3.2、§4.2')} 从过往轨迹提炼可复用策略，在后续网页和软件工程任务中检验。</p>
        <p>${source('https://arxiv.org/pdf/2410.10813#page=4','LongMemEval §3.2')} 分开考察信息抽取、跨会话推理、时间、知识更新与拒答。CTE 的三类记录和启停规则是 BENCH 本地实现。</p>`);
  }

  function body(e) {
    if (e === overview) return introduction();
    if (e === memory) return memoryMethod();
    const {id,practice,dimensions,cases=[]} = e;
    const papers = [...new Map(dimensions.flatMap(d=>d.sources).map(s=>[s.url,s])).values()];
    const prefix = id + '--';
    const steps = dimensions.map((d,i)=>block(prefix+d.id,d.name,p(d.method),!i?'L2 · 详情':'')).join('');

    const sets = cases.map(c=>`<p><a href="#/datasets/${encodeURIComponent(c.id)}">${esc(c.caseId)} · ${esc(c.name)}</a></p>`).join('');
    const cte = '#/cte?kind=case&amp;capability=' + encodeURIComponent(id);
    const sources = papers.map(s=>`<li>${source(s.url,s.title)}<small>${esc(s.venue)} · ${esc(s.reference)}</small>${p(s.claim)}</li>`).join('');

    return `<p class="strategy-note">${status(e.evidenceStatus)} ${esc(e.business || e.taxonomy.branch)}　·　${esc(e.taxonomy.materials.join('、'))}</p>`+
      block(prefix+'contract','输入与交付',p(e.contract)+
        (practice.reviewBoundary?'<h3>相邻能力怎么分 · BENCH 标注指引</h3>'+p(practice.reviewBoundary):'')+
        `<h3>怎么选测试样本</h3>${p(practice.sample+'。')}<p class="strategy-formula">${esc(practice.formula)}</p>`,'L1 · 概览')+
      block(prefix+'papers','研究依据',sources ? `<ol class="strategy-sources">${sources}</ol>`+
        p(e.evidenceStatus==='相关研究'?'文献只覆盖上述环节。本页如何计分属于业务推演，尚需用对应题组验证。':'以下是 BENCH 对本任务的具体核对方式。论文没有替项目确定合格线。')
        :p('当前按业务经验提出检查办法。尚未核实能直接支持这一测法的合格论文，不能据此认定通用能力有效。'))+
      steps+
      block(prefix+'examples','判分示例',dimensions.map(d=>p(d.example)).join(''))+
      (id==='scoring-rule-calibration'?block(prefix+'explanation','解释质量怎样复核',`<p>采购单约定预算最多 100 元，须在 10 日前送到。报价表第 1 行的甲方报 90 元、12 日送到。第 2 行的乙方报 98 元、9 日送到。要推荐一家并解释为什么。</p><details class="strategy-check"><summary>答卷 A　选乙，98 元。</summary><p>结论和金额一致。缺少交付日和淘汰甲方的理由，无法复核选择过程。</p></details><details class="strategy-check"><summary>答卷 B　选乙，98 元。甲方超预算。</summary><p>结论、金额仍一致。甲方报价 90 元，超预算与材料矛盾。解释应判为有反证。</p></details><details class="strategy-check"><summary>答卷 C　报价表第 2 行的乙方 98 元，9 日送到。第 1 行的甲方便宜 8 元，但要等到 12 日，超过交期。</summary><p>两项约束和备选均可逐行复查。接受表达不同但引用和推导等价的答案。</p></details><p>每个决策单独核对四件事。原始记录能定位吗？记录支持所引事实吗？结论满足全部约束吗？题面要求比较时，是否解释备选为什么落选？逐项注明支持、反证、缺证或不适用。两人独立复核，争议回看原文。缺少独立留出验证前不把它合成能力分。</p><p><a href="https://aclanthology.org/2025.emnlp-main.796/" target="_blank" rel="noreferrer">CheckEval §3.1–3.3 ↗</a> 支持把评价目标拆成可复判的问题。上面的四问与判例属于 BENCH 项目规则。</p>`):'')+
      block(prefix+'pitfalls','容易误判的情况',dimensions.map(d=>p(d.edge)).join(''))+
      block(prefix+'implementation','怎样复核',
        p('给执行方提供原始材料与任务指令。参考答案、计分脚本和保留题只交给验收方。')+
        snippet('任务提示词示例',practice.prompt)+
        snippet(practice.recipe==='rate'?'Python · 独立判定后汇总通过项':'Python · 局部计算示例',practice.code)+
        p('示例只演示计算步骤。实际记录计划数、有效参考、已交、可评分和失败数，按同一题号与版本复核。分母为零时保留缺测。'))+
      block(prefix+'support','支持方式与项目验收',list(support)+p('项目的通过线、容差与权重以冻结题面为准。未约定时仅列观测值，不能凭样例确定达标。'))+
      block(prefix+'experiments','题集与实测',sets+
        `<div data-evidence></div><p><a href="${cte}">查看此能力的 CTE 记录 →</a></p>`+
        p('关联记录表示任务涉及该能力。整题得分、补跑成功与专项独立通过分开判断。'));
  }


  root.innerHTML = `<div class="strategy-mobile">
      <button type="button" data-directory>☰　能力目录</button>
      <button type="button" popovertarget="strategy-outline">本页导航　⌄</button>
    </div>
    <div class="bench-standard-columns">
      <nav class="bench-standard-nav" aria-label="评测策略目录">
        <label class="strategy-search"><span class="sr">查找专项</span><input type="search" placeholder="搜索能力或编号" autocomplete="off"></label>
        ${link(overview.id,'评测策略总览')}
        ${[...groups].map(([domain,rows])=>`<details data-domain="${esc(domain)}">
          <summary>${esc(domain)}<span>${rows.length}</span></summary>
          ${[...Map.groupBy(rows,e=>e.taxonomy.branch)].map(([title,items])=>`<section><h3>${esc(title)}</h3>
            ${items.map(e=>link(e.id,e.name)).join('')}</section>`).join('')}</details>`).join('')}
        ${link(memory.id,'CTE 经验验证')}
        <p class="muted" data-empty hidden>没有匹配的能力</p>
      </nav>
      <div class="bench-standard-reading">
        <nav class="strategy-path" aria-label="阅读路径"></nav>
        <article></article>
      </div>
      <nav id="strategy-outline" aria-label="页面导航"></nav>
    </div><dialog class="strategy-drawer" aria-label="能力目录"><button type="button" data-close>关闭目录</button></dialog>`;
  const columns = root.querySelector('.bench-standard-columns');
  const directory = root.querySelector('.bench-standard-nav');
  const article = root.querySelector('article');
  const outline = root.querySelector('#strategy-outline');
  const drawer = root.querySelector('.strategy-drawer');
  const input = directory.querySelector('input');
  const compact = matchMedia('(max-width: 900px)');
  const narrow = matchMedia('(max-width: 1160px)');
  let current, headings = [], anchors = [], frame = 0, selected = -1;
  function revealPage() {
    const row=directory.querySelector('[aria-current]');
    if (!row || !directory.clientHeight) return;
    const box=directory.getBoundingClientRect(), item=row.getBoundingClientRect();
    if (item.top<box.top || item.bottom>box.bottom) directory.scrollTop+=item.top-box.top-box.height*.35;
  }
  function position() {
    if (drawer.open) drawer.close();
    if (compact.matches) drawer.append(directory);
    else columns.prepend(directory);
    outline.toggleAttribute('popover',narrow.matches);
    revealPage();
  }
  function filter() {
    const q=input.value.toLowerCase().trim();
    for (const item of directory.querySelectorAll('a')) {
      const e = entries.get(item.dataset.section);
      item.hidden=!!q && ![e.name,e.id,e.taxonomy?.branch,e.taxonomy?.domain,e.business,e.definition,...(e.aliases||[])]
        .filter(Boolean).some(v=>v.toLowerCase().includes(q));
    }
    for(const branch of directory.querySelectorAll('section')) branch.hidden=!branch.querySelector('a:not([hidden])');
    for(const area of directory.querySelectorAll('details')) {
      area.hidden=!area.querySelector('a:not([hidden])');
      area.open=!!q || area.dataset.domain===current?.taxonomy?.domain;
    }
    directory.querySelector('[data-empty]').hidden=!!directory.querySelector('a:not([hidden])');
  }
  input.oninput=filter;
  input.onkeydown=event=>{
    if(event.key==='Enter' && input.value.trim()) directory.querySelector('a:not([hidden])')?.click();
  };
  function followReading() {
    frame=0;
    const end=scrollY+innerHeight>=document.documentElement.scrollHeight-1;
    if (!end) selected=-1;
    const active=selected>=0?selected:end&&scrollY>0?headings.length-1:Math.max(0,headings.findLastIndex(h=>h.getBoundingClientRect().top<=96));
    anchors.forEach((a,i)=>{
      if (i===active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  const schedule=()=>{if(!frame) frame=requestAnimationFrame(followReading);};
  async function evidence(id,host) {
    if (!host) return;
    try {
      const cases = await relatedCases(id);
      if (!host.isConnected) return;
      host.innerHTML=cases.length ? `<p>${cases.length} 类案例 · ${cases.reduce((n,c)=>n+c.trajectoryCount,0)} 条轨迹</p>
        <ul>${cases.slice(0,4).map(c=>`<li><a href="#/cte?kind=case&amp;capability=${encodeURIComponent(id)}&amp;id=${encodeURIComponent(c.id)}">${esc(c.title)}</a> · ${c.trajectoryCount} 条轨迹</li>`).join('')}</ul>`:
        '<p>当前工作区还没有关联到此能力的 CTE 轨迹。</p>';
    } catch {host.textContent='暂时无法读取 CTE 记录。';}
  }
  function displayPage(entry) {
    current=entry;
    input.value='';
    filter();
    directory.querySelector('[aria-current]')?.removeAttribute('aria-current');
    directory.querySelector(`[href="${url(entry.id)}"]`).setAttribute('aria-current','page');
    revealPage();
    const category=entry.taxonomy;
    root.querySelector('.strategy-path').innerHTML=category ? `${link('overview','评测策略')}<span>${esc(category.domain)}</span><span>${esc(category.branch)}</span>`:
      entry===memory ? `${link('overview','评测策略')}<span>评测方法</span>`:'能力字典';
    article.innerHTML=`<header><h1 id="${esc(entry.id)}" tabindex="-1">${esc(entry.name)}</h1>
      <small>L0 · 摘要</small><p>${esc(entry.definition)}</p></header>${body(entry)}`;
    headings=[...article.querySelectorAll('h2')];
    outline.innerHTML='<strong>本页导航</strong>'+headings.map(h=>link(h.id,h.lastChild.textContent)).join('');
    anchors=[...outline.querySelectorAll('a')];
    document.title=entry.name+' · BENCH';
    void evidence(entry.id,article.querySelector('[data-evidence]'));
  }
  function jump(rawId,write=false) {
    const id=resolveSection(rawId||'overview');
    const key=id.replace(/^(axis|group)-/,'').split('--')[0];
    const entry=id.startsWith('cte-')?memory:entries.get(key)||overview;
    if (write && location.hash!==url(id)) history.pushState(history.state,'',url(id));
    if (entry!==current || input.value.trim()) displayPage(entry);
    selected=headings.findIndex(h=>h.id===id);
    const target=headings[selected];
    if (target) target.scrollIntoView({block:'start'}); else window.scrollTo(0,0);
    if (write || target) (target||article.querySelector('h1')).focus({preventScroll:true});
    schedule();
  }
  root.onclick=async event=>{
    const copy=event.target.closest('[data-copy]');
    if(copy) {
      try { await navigator.clipboard.writeText(copy.closest('.strategy-code').querySelector('code').textContent); notify('已复制'); }
      catch {notify('未能复制，请选择代码手动复制。');}
      return;
    }
    const a=event.target.closest('a[data-section]');
    if (!a || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (drawer.open) drawer.close();
    if (outline.matches(':popover-open')) outline.hidePopover();
    jump(a.dataset.section,true);
  };
  root.querySelector('[data-directory]').onclick=()=>{drawer.showModal(); revealPage(); input.focus({preventScroll:true});};
  drawer.querySelector('[data-close]').onclick=()=>drawer.close();
  drawer.onclick=event=>{if(event.target===drawer && event.clientX>=drawer.getBoundingClientRect().right) drawer.close();};
  position();
  jump(search?.get('section'));
  compact.addEventListener('change',position);
  narrow.addEventListener('change',position);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  return ()=>{
    compact.removeEventListener('change',position);
    narrow.removeEventListener('change',position);
    window.removeEventListener('scroll',schedule);
    window.removeEventListener('resize',schedule);
    cancelAnimationFrame(frame);
  };
}

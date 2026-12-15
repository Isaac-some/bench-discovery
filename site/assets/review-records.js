// These are seven bookmarked snapshots. Ordinary catalog searches keep their own route.
const records = {
  wiki: ['tasks/wiki-comparison', '三层 Wiki 检索对照', '评测任务'],
  cases: ['datasets/wiki-comparison', '三层 Wiki 评测集 · 60 题', '评测集'],
  blind: ['discover?view=trials', '目录盲检', '发现'],
  trial: ['discover?sort=trial', '目录试排', '发现'],
  batch: ['tasks/batch?run=podcast-review', '历史播客标注质检', '评测任务'],
  hermes: ['tasks/podcast-first', '播客标注质检 · Hermes', '评测任务'],
  deepseek: ['tasks/podcast-second', '播客标注质检 · DeepSeek Harness', '评测任务'],
};

export function reviewRecordKey(base, params) {
  const route = base + (params.toString() ? '?' + params : '');
  return Object.keys(records).find(k => records[k][0] === route) || '';
}

function link(key, title, primary = false) {
  return `<a class="${primary ? 'primary' : 'secondary'}" href="#/${records[key][0]}">${title}</a>`;
}

function table(headers, rows) {
  return `<div class="review-scroll"><table><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(cells => `<tr>${cells.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function wikiTask() {
  return `<section>
    <h2>前五多命中 3 题，首位少命中 1 题</h2>
    <p>同一批业务问题，把原有目录文本换成 Sol 重建的完整三层 Wiki，前五命中从 35 题增至 38 题。新增 T05、T07、T19、P32，原本排第一的 T26 降到第 11。评审时应同时核对找回与退步的题。</p>
    <div class="actions">${link('cases','逐题看名次与误召', true)}<a class="secondary" href="#/tasks">全部评测任务</a></div>
  </section>
  <section>
    <h2>同一套检索程序，替换可搜索的正文</h2>
    <p>2026 年 12 月 15 日 14:10（北京时间）留存。以下进度为当时的记录，不会实时刷新。</p>
    ${table(['检索材料','进度','首位命中','前三命中','前五命中','干扰题数'],[
      ['旧版目录文本','500 条','25/60','32/60','35/60','6'],
      ['GPT-6.2 Sol · Medium','500/500','24/60','31/60','38/60','3'],
      ['GPT-6 Luna · Max','183/500','待完成','待完成','待完成','待完成'],
    ])}
    <p>两组重建各自从相同原文出发，采用同一套三层结构。Sol 的 6 条资料不足，494 条进入检索，仍按 60 题计分。Luna 当时尚未完成，暂不能比较两套模型配置的优劣。</p>
    <p>旧版采用历史评分时的目录文本。重建还改变了材料覆盖和写法，旧版与 Sol 的差异不能单独归因于模型。</p>
  </section>
  <section>
    <h2>哪些问题更容易找到目标？</h2>
    ${table(['问题类型','题量','旧版前五','Sol 前五','旧版首位','Sol 首位'],[
      ['工具与服务','28','8','10','4','2'],
      ['研究方法','32','27','28','21','22'],
    ])}
    <p>工具题首位命中减少了 2 题，适合先复查。找到论文只说明能定位研究资料，不能据此认定工具可用或已通过测试。</p>
  </section>
  <section>
    <h2>复用同一份 Sol 结果，改变检索范围</h2>
    ${table(['进入检索的字段','首位命中','前三命中','前五命中','干扰题数'],[
      ['L0 摘要','22','28','35','4'],
      ['L0 加 L1 的任务、输入输出、关键词','24','33','36','4'],
      ['再加 L1 的用法、限制和 L2 逐字证据','24','31','38','3'],
    ])}
    <p>都使用同一组 60 题。最后一行同时加入用法、限制和引文，不能把新增命中全部归功于引文。前五至少出现一个预设干扰项就计为一道干扰题，同一道题可能既命中又带入干扰项。</p>
  </section>`;
}

async function wikiCases(root, ui) {
  const response = await fetch(new URL('./review-snapshot.json', import.meta.url));
  if (!response.ok) throw Error('评测集暂时无法读取。');
  // Each public row contains a synthetic case label, group, area, question and two rank/count pairs.
  const rows = await response.json();
  root.innerHTML = `<section>
    <h2>同一批 500 条资源，比较 60 个业务问题</h2>
    <p>2026 年 12 月 15 日 11:28（北京时间），从当时可排序的 10,789 条中固定前 500 条，共 521 段来源材料。其中 398 条为论文，其余 102 条包括技能、接口和工具等。样本只代表当时的高分区间。</p>
    <p>按原文预先编写 28 道工具题、32 道研究方法题，涉及视频 26 题、图像 16 题、数据与评测 18 题。每题指定一个目标与三个容易混淆的候选，题目由 AI 辅助整理，未做独立人工标注。</p>
    <div class="actions">${link('wiki','查看三层 Wiki 对照结果',true)}<a class="secondary" href="#/datasets">全部评测集</a></div>
  </section>
  <section>
    <h2>逐题核对</h2>
    <p>名次和干扰项数量均按旧版 → Sol 完整三层展示，记录于当日 14:10。名次越小越靠前，“未召回”表示检索结果中没有指定目标。干扰项只统计进入前五的预设项。</p>
    <div class="actions">
      <label>题型 <select data-group><option value="">全部题型</option><option>工具</option><option>研究</option></select></label>
      <label>范围 <select data-result><option value="all">全部结果</option><option value="gain">新进前五</option><option value="loss">跌出前五</option><option value="wrong">带入干扰项</option></select></label>
      <span role="status" data-count></span>
    </div><div data-cases></div>
  </section>`;
  const group = root.querySelector('[data-group]');
  const result = root.querySelector('[data-result]');
  const hit = rank => rank > 0 && rank <= 5;
  const rankText = rank => rank ? '第 ' + rank + ' 名' : '未召回';
  function refresh() {
    const selected = rows.filter(([,type,,,a,b,c,d]) => {
      if (group.value && group.value !== type) return false;
      if (result.value === 'gain') return !hit(a) && hit(c);
      if (result.value === 'loss') return hit(a) && !hit(c);
      if (result.value === 'wrong') return b + d > 0;
      return true;
    });
    root.querySelector('[data-count]').textContent = '共 ' + selected.length + ' 题';
    root.querySelector('[data-cases]').innerHTML = selected.length
      ? table(['题号','题型与领域','业务问题','目标名次','前五干扰数'], selected.map(([label,type,area,q,a,b,c,d]) =>
          [ui.esc(label),ui.esc(type + ' · ' + area),ui.esc(q),ui.esc(rankText(a) + ' → ' + rankText(c)),ui.esc(b + ' → ' + d)]))
      : '<p>当前条件没有匹配题目。</p>';
  }
  group.onchange = result.onchange = refresh;
  refresh();
}

function blind() {
  return `<section>
    <h2>首尾随机抽 20 对，18 对前段更适用</h2>
    <p>目标是确认高分资源是否更适合数据生产。从 12,911 条可排序记录的前后各 5% 随机抽取 20 对。打乱材料，隐藏分数和位置，由两位 AI 评阅者独立分级。40 条中 39 条分级一致。</p>
    ${table(['抽检范围','前段更适用','同级','后段更适用','存疑'],[['首尾 20 对','18','1','0','1']])}
    <p>同级的一对分别能辅助驾驶视频复核、将坐标补成地址。具体需求如果是地址补全，通用排序可能低估后一项。另一对的分歧在于通用 JSON 校验能否直接完成业务质检，这取决于是否提供了结构与判定规则。</p>
    <div class="actions">${link('trial','核对目录试排',true)}<a class="secondary" href="#/discover">浏览公开目录</a></div>
  </section><section>
    <h2>中段与末段还有区分度吗？</h2>
    <p>排除已看过的 40 条，从首、中、末三个各占 5% 的区间再抽 10 条，共 30 条，29 条分级一致。每两段交叉比较 10 × 10 次，重复用到同一资源。</p>
    ${table(['对照','前者更适用','同级','后者更适用','存疑'],[
      ['首段与中段','87','3','0','10'],
      ['中段与末段','27','54','0','19'],
      ['首段与末段','99','0','0','1'],
    ])}
    <p>中末段有 54 次同级。初评适合粗分相关性，这组样本不足以确认相邻名次或同分条目之间的优劣。</p>
  </section>`;
}

function trial() {
  return `<section>
    <h2>初评完成，同分复排已暂停</h2>
    <p>2026 年 12 月 15 日，13,136 条初评全部回放核对。其中 12,911 条可排序，包含 8,053 条与这次数据生产目标无关的记录。另有 225 条初评缺证，与送评前的 397 条合计 622 条不计分。</p>
    <p>以初评分、类别基分和固定顺序展示。未完成的复排结果没有进入排序，同分同档不据此判断优劣。</p>
    <div class="actions">${link('blind','查看盲检结果',true)}<a class="secondary" href="#/discover">浏览公开目录</a></div>
  </section><section>
    <h2>9,059 项可见目录里，5,528 项位次变化</h2>
    <p>下表记录试排时的目录显示范围。只在业务条件相同的条目内调整顺序，因此排在前面的条目分数可能更低。</p>
    ${table(['试排状态','条目数','处理方式'],[
      ['初评分可用','5,695','其中 5,528 项位次变化'],
      ['准入等条件保护','3,027','保留原有约束'],
      ['材料已更新','24','旧分失效'],
      ['无评分','313','不使用初评分'],
    ])}
    <p>抽查目录第 1、284、511、567 页。另用相同搜索词核对普通搜索与试排结果。</p>
    ${table(['搜索词','命中数','核对条数','顺序'],[
      ['视频标注','4','4','一致'],['PDF','373','100','一致'],['文字转写','19','19','一致'],
    ])}
    <p>抽查范围内搜索顺序一致。目录试排没有改变问询台推荐。以上是试排当日的数据，当前公开目录仍可独立浏览与搜索。</p>
  </section>`;
}

function podcast(key) {
  const headline = {
    batch:'同一模型换执行框架，首遍相差 30.5 分，第二遍持平',
    hermes:'Hermes 从 100 分到 92.57 分',
    deepseek:'DeepSeek Harness 从 69.5 分到 92.57 分',
  };
  const metric = (id, label) => key === id ? `<strong>${label}</strong>` : label;
  return `<section>
    <h2>${headline[key]}</h2>
    <p>比较两套执行框架做播客标注质检的表现。固定同一批题、GLM 5.3 Flash 与判分规则，只替换执行框架。两轮分别记录得分。</p>
    ${table(['执行框架','首遍得分','第二遍得分','变化'],[
      [metric('hermes','Hermes'),'100','92.57','−7.43'],
      [metric('deepseek','DeepSeek Harness'),'69.5','92.57','+23.07'],
    ])}
    <p>第二遍两者分数相同。两轮不足以判断哪个框架在后续批次更稳定。</p>
    <div class="actions">
      ${key !== 'batch' ? link('batch','查看质检批次') : ''}
      ${key !== 'hermes' ? link('hermes','查看 Hermes') : ''}
      ${key !== 'deepseek' ? link('deepseek','查看 DeepSeek Harness') : ''}
      <a class="secondary" href="#/tasks">全部评测任务</a>
    </div>
  </section><section>
    <h2>整批初测还要看交付情况</h2>
    ${table(['整批执行','已判','待核','执行失败'],[['144 次','44 次','11 次','89 次']])}
    <p>初测整批中 89 次执行失败，占 61.8%。这是整批统计，不能拆作上面任一框架的失败率。只比较已判记录的分数会漏掉交付风险。</p>
  </section>`;
}

export async function mountReviewRecord(root, key, ui) {
  const [route, title, area] = records[key];
  document.title = title + ' · BENCH';
  root.innerHTML = `<article class="review">
    <p class="eyebrow"><a href="#/${route.split(/[/?]/)[0]}">${area}</a> · 历史记录 · 只读</p>
    <h1>${title}</h1><div data-record></div>
  </article>`;
  const body = root.querySelector('[data-record]');
  if (key === 'cases') return wikiCases(body, ui);
  body.innerHTML = key === 'wiki' ? wikiTask() : key === 'blind' ? blind() : key === 'trial' ? trial() : podcast(key);
}

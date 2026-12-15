const library = {
  model: "模型",
  mcp: "MCP",
  skill: "技能",
  tool: "工具",
  api: "API",
  paper: "论文",
  architecture: "架构",
  rule: "规则",
  loop: "循环",
  benchmark: "排行榜",
  source: "信源",
  reference: "历史与待复评线索",
  analysis: "专题分析",
  distilled: "问询沉淀",
  measurement: "团队实测",
};
const groups = [
  ["资源分类", ["model", "mcp", "skill", "tool", "api", "paper"]],
  ["设计与评测", ["measurement", "architecture", "rule", "loop", "benchmark"]],
  ["资料与存档", ["distilled", "source", "reference"]],
];
const format = new Intl.NumberFormat("zh-CN");
const size = 30;
export const wikiRoute = (id) => "#/wiki?" + new URLSearchParams({ id });

function webUrl(value) {
  const url = typeof value === "string" && URL.parse(value);
  return url &&
    ["https:", "http:"].includes(url.protocol) &&
    !url.username &&
    !url.password
    ? url
    : null;
}
function openLink(url, esc) {
  if (typeof url === 'string' && /^#\/tasks\/lift\?project=[\w-]+$/.test(url))
    return '<a class="wk-original" href="' + esc(url) + '">打开逐题对照 →</a>';
  if (typeof url === 'string' && /^#\/discover\?view=harnesses&(?:sports|study)=[a-z0-9-]+$/.test(url))
    return '<a class="wk-original" href="' + esc(url) + '">查看实测结果 →</a>';
  if (typeof url === 'string' && /^#\/(tasks|datasets)\/[\w-]+$/.test(url))
    return '<a class="wk-original" href="' + esc(url) + '">查看' + (url.startsWith('#/tasks/') ? '运行记录' : '题面与素材') + ' →</a>';
  const safe = webUrl(url);
  return safe
    ? '<a class="wk-original" href="' +
        esc(safe.href) +
        '" target="_blank" rel="noopener noreferrer">打开原文 ↗</a>'
    : "";
}
function pager(index, total, link, esc, top = false) {
  if (total < 2) return "";
  return (
    '<nav aria-label="'+ (top ? '知识页上方分页' : '知识页分页') +'" class="ds-pages">' +
    (index > 2 ? '<a href="' + esc(link(1)) + '">首页</a>' : "") +
    (index > 1 ? '<a href="' + esc(link(index - 1)) + '">← 上一页</a>' : "") +
    "<span>第 " +
    index +
    " / " +
    format.format(total) +
    " 页</span>" +
    (index < total
      ? '<a href="' + esc(link(index + 1)) + '">下一页 →</a>'
      : "") +
    (index < total-1 ? '<a href="' + esc(link(total)) + '">末页</a>' : "") +
    '<form data-wiki-pager><input type="number" aria-label="跳转知识页" name="page" min="1" max="'+total+'" required placeholder="页码"><button type="submit">跳转</button></form></nav>'
  );
}
function searchBox(esc, query, label) {
  return (
    '<form class="wk-search" role="search"><input type="search" name="q" aria-label="' +
    esc(label) +
    '" placeholder="' +
    esc(label) +
    '" maxlength="300" value="' +
    esc(query) +
    '"><button class="primary" type="submit">搜索</button></form>'
  );
}
function bindSearch(root, route) {
  const form = root.querySelector(".wk-search");
  form.onsubmit = (e) => {
    e.preventDefault();
    location.hash = route(form.elements.q.value.trim());
  };
}
function libraryHome(page, ui, query, result) {
  const { esc } = ui;
  const refs = page.related || [];
  const indexes = new Map(refs.map((r) => [r.id, r]));
  const topics = refs.filter((r) => r.id.startsWith("analysis:"));
  const search = searchBox(esc, query, "搜索知识页、方法或具体项目");
  const head =
    '<div class="wk-head"><div><h1>' + esc(ui.wikiTitle || '团队 Wiki') + '</h1><p>' +
    esc(page.summary) +
    (ui.platform ? ' <a href="#/discover">返回资源目录 →</a>' : '') +
    "</p></div>" +
    search +
    "</div>";
  if (query) {
    return (
      head +
      '<section class="wk-panel"><header><h2>搜索结果</h2><span>' +
      (result.total > result.hits.length
        ? "共 " +
          format.format(result.total) +
          " 项 · 显示前 " +
          result.hits.length +
          " 项"
        : format.format(result.total) + " 项") +
      '</span><a href="#/wiki">清除搜索</a></header>' +
      (result.hits.length
        ? '<ul class="wk-hits">' +
          result.hits
            .map(
              (hit) =>
                '<li><a href="' +
                esc(wikiRoute(hit.id)) +
                '"><span class="wk-kind">' +
                esc(library[hit.kind] || "知识页") +
                "</span><div><strong>" +
                esc(hit.name) +
                "</strong><p>" +
                esc(hit.readingSummary || hit.summary) +
                '</p></div><span aria-hidden="true">→</span></a></li>',
            )
            .join("") +
          "</ul>"
        : '<p class="wk-empty">没有找到匹配的知识页。试试项目名称或发布方。</p>') +
      "</section>"
    );
  }
  return (
    head +
    '<div class="wk-home"><section class="wk-panel wk-topics"><header><h2>专题分析</h2></header>' +
    (topics.length
      ? topics
          .map(
            (r) =>
              '<a class="wk-topic" href="' +
              esc(wikiRoute(r.id)) +
              '"><h3>' +
              esc(r.name) +
              "</h3><p>" +
              esc(r.summary || "") +
              '</p><span aria-hidden="true">→</span></a>',
          )
          .join("")
      : '<p class="wk-empty">尚无已复评的专题分析。</p>') +
    '</section><aside class="wk-panel wk-indexes">' +
    groups
      .map(([label, types]) => {
        const existing = types
          .map((k) => indexes.get("index:" + k))
          .filter(Boolean);
        return existing.length
          ? "<section><h2>" +
              label +
              "</h2><div>" +
              existing
                .map(
                  (r) =>
                    '<a href="' +
                    esc(wikiRoute(r.id)) +
                    '"><span>' +
                    esc(library[r.id.slice(6)]) +
                    "</span><small>" +
                    (r.count == null ? "→" : format.format(r.count)) +
                    "</small></a>",
                )
                .join("") +
              "</div></section>"
          : "";
      })
      .join("") +
    "</aside></div>"
  );
}
function entryLabel(entry,esc) {
  const summary=entry.summary||'';
  if(entry.kind==='measurement' && /^(?:native-)?[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(entry.name) && summary) {
    const [title,...parts]=summary.split(' · ');
    const detail=parts.filter(v=>!title.includes(v) && !/^配置 [0-9a-f]+$/i.test(v)).join(' · ');
    return '<strong>'+esc(title)+'</strong><p>'+esc(detail)+'</p><small class="wk-run-id">任务 '+esc(entry.name)+'</small>';
  }
  return '<strong>'+esc(entry.name)+'</strong><p>'+esc(summary)+'</p>';
}
function categoryPage(page, params, esc) {
  const filter = params.get("filter") || "";
  const clean = (value) => value.normalize("NFKC").toLowerCase();
  const refs = page.related.filter((r) =>
    clean([r.name, r.id, r.summary].join(" ")).includes(clean(filter)),
  );
  const pages = Math.ceil(refs.length / size);
  const index = Math.min(
    Math.max(1, Number.parseInt(params.get("p"), 10) || 1),
    pages || 1,
  );
  const route = (q, p = 1) =>
    wikiRoute(page.id) +
    (q ? "&" + new URLSearchParams({ filter: q }) : "") +
    (p > 1 ? "&p=" + p : "");
  const rows = refs.slice((index - 1) * size, index * size);
  return (
    '<div class="wk-head"><div><h1>' +
    esc(library[page.kind] || page.name) +
    "</h1><p>共 " +
    format.format(page.related.length) +
    " 个条目</p></div>" +
    searchBox(esc, filter, "在此分类中查找条目") +
    "</div>" +
    '<section class="wk-panel"><header><h2>' +
    (filter ? "匹配条目" : "知识条目") +
    "</h2>" +
    (filter
      ? "<span>" +
        format.format(refs.length) +
        ' 项</span><a href="' +
        esc(route("")) +
        '">清除筛选</a>'
      : "") +
    pager(index, pages, (n) => route(filter, n), esc, true) +
    "</header>" +
    (rows.length
      ? '<ul class="wk-catalog">' +
        rows
          .map(
            (r) =>
              '<li><a href="' +
              esc(wikiRoute(r.id)) +
              '">' +
              '<div>'+entryLabel(r,esc)+'</div><span aria-hidden="true">→</span></a></li>',
          )
          .join("") +
        "</ul>"
      : '<p class="wk-empty">'+(filter?'该分类中没有匹配的条目。试试更短的关键词，或清除筛选。':'此分类暂时没有知识条目。')+'</p>') +
    pager(index, pages, (n) => route(filter, n), esc) +
    "</section>"
  );
}
function article(page, params, esc, local) {
  const refs = page.related || [];
  const citations = page.citations || [];
  const findings = new Map((page.findings || []).map((f) => [f.citationId, f]));
  const total = Math.ceil(Math.max(citations.length, refs.length) / size);
  const index = Math.min(
    Math.max(1, Number.parseInt(params.get("p"), 10) || 1),
    total || 1,
  );
  const chunk = (arr) => arr.slice((index - 1) * size, index * size);
  const read = page.readingSummary && page.readingSummary !== page.summary;
  const profile = page.profile;
  const trial = local && page.trial;
  const tested = trial && {tested:'团队已实测',blocked:'实测受阻',failed:'实测未通过'}[trial.status];
  const sources = {parsed:'已解析',failed:'检测失败',partial:'部分可读',unavailable:'暂不可用',
    unconfigured:'缺少配置',document:'文档可读',archived:'历史快照',pending:'待检查'};
  const status = tested && page.reviewState==='reviewed' ? '收录复评通过' :
    page.kind==='source' && Object.hasOwn(sources,page.status) ? sources[page.status] : page.status;
  const resource = ['tool','mcp','skill','model','paper','architecture','rule','loop','api'].includes(page.kind);
  const guide = profile ? [
    ['渠道登记格式',profile.formats],
    [profile.status==='accepted' ? '怎么用' : '需要补充', profile.usage],
    [profile.status==='accepted' ? '适用限制' : '核实进度', [profile.reason,profile.limits].filter(Boolean).join(' ')],
  ].filter(([,v])=>v) : [];
  const setup = page.externalSetup;
  const setupLabels = {harness:"执行框架",model:"模型",tool:"工具",step:"流程步骤",parameter:"参数",
    prompt:"提示词",environment:"运行环境",input:"输入处理",budget:"执行限制"};
  const settings = setup ? [...Object.entries(setupLabels).filter(([k]) => setup[k]).map(([k,label]) => [label,setup[k]]),
    ...Object.entries(setup.settings || {})] : [];
  const cite = (c) => {
    const finding = findings.get(c.id);
    return (
      '<li><div class="wk-cite-head"><strong>' +
      esc(c.source || c.kind || "来源") +
      "</strong>" +
      openLink(c.url, esc) +
      "</div>" +
      (finding
        ? '<p><a href="' +
          esc(wikiRoute(finding.sourceId)) +
          '">' +
          esc(finding.subject) +
          "</a> · " +
          esc(finding.claim) +
          "</p>"
        : "") +
      "<blockquote>" +
      esc(c.quote) +
      "</blockquote>" +
      (c.locator
        ? "<details><summary>原文位置</summary><code>" +
          esc(c.locator) +
          "</code></details>"
        : "") +
      "</li>"
    );
  };
  return (
    '<article class="wk-article"><header><h1>' +
    esc(page.name) +
    '</h1><p class="wk-lead">' +
    esc(profile?.summary || (read ? page.readingSummary : page.summary)) +
    "</p>" +
    (guide.length ? '<dl class="wk-guide">'+guide.map(([k,v])=>
      '<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>' : '') +
    (read
      ? "<details><summary>来源简介原文</summary><p>" +
        esc(page.summary) +
        "</p></details>"
      : "") +
    '<div class="wk-meta"><span>' +
    esc(library[page.kind] || "知识页") +
    "</span>" +
    (read && page.readingSummaryKind !== "source"
      ? "<span>" +
        esc(
          { translated: "中文译文", name: "名称释义", metadata: "目录信息" }[
            page.readingSummaryKind
          ] || "中文摘要",
        ) +
        "</span>"
      : "") +
    (page.version ? "<span>版本 " + esc(page.version) + "</span>" : "") +
    (status ? "<span>" + esc(status) + "</span>" : "") +
    (local && resource ? '<a href="#/discover?' + esc(new URLSearchParams(page.kind==='paper' ?
      {kind:'paper', q:page.name} : {id:page.id}).toString())+'">' +
      (page.kind==='paper'?'查阅论文材料':profile?.status==='pending'?'查看补证入口':'查看目录详情')+' →</a>' : '') +
    "</div></header>" +
    pager(index,total,n=>wikiRoute(page.id)+'&p='+n,esc,true) +
    (tested ? '<section class="wk-trial"><h2>'+tested+(trial.testedVersion?' <small>执行版本 '+esc(trial.testedVersion)+'</small>':trial.version?' <small>版本 '+esc(trial.version)+'</small>':'')+
      '</h2><p>'+esc((trial.testedVersion && trial.description?.startsWith('工具版本 '+trial.testedVersion+'，')
        ? trial.description.slice(('工具版本 '+trial.testedVersion+'，').length) : trial.description) || '实测过程请查阅对应记录。')+
      '</p><a href="'+(trial.runId?'#/tasks/tool-check?run='+encodeURIComponent(trial.runId):'#/discover?view=trials')+'">查看实测记录 →</a></section>' : '') +
    (page.taskId ? '<p><a class="secondary" href="#/tasks/' + esc(encodeURIComponent(page.taskId)) + '">返回任务查看逐题结果</a></p>' : "") +
    (page.composition ? "<section><h2>方案组成</h2><p>" + esc(page.composition) + "</p></section>" : "") +
    (settings.length ? '<details><summary>查看运行配置</summary><dl>' +
      settings.map(([k,v]) => '<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('') + '</dl></details>' : '') +
    (page.conflicts?.length
      ? "<section><h2>待核实的分歧</h2><ul>" +
        page.conflicts.map((x) => "<li>" + esc(x.reason) + "</li>").join("") +
        "</ul></section>"
      : "") +
    (chunk(citations).length
      ? "<section><h2>" +
        (findings.size ? "判断与原始依据" : "原始依据") +
        " <small>" +
        format.format(citations.length) +
        '</small></h2><ol class="wk-citations" start="' +
        ((index - 1) * size + 1) +
        '">' +
        chunk(citations).map(cite).join("") +
        "</ol></section>"
      : "") +
    (chunk(refs).length
      ? "<section><h2>关联知识页 <small>" +
        format.format(refs.length) +
        '</small></h2><ul class="wk-catalog">' +
        chunk(refs)
          .map(
            (r) =>
              '<li><a href="' +
              esc(wikiRoute(r.id)) +
              '">' +
              esc(r.name) +
              '<span aria-hidden="true">→</span></a></li>',
          )
          .join("") +
        "</ul></section>"
      : "") +
    pager(index, total, (n) => wikiRoute(page.id) + "&p=" + n, esc) +
    "</article>"
  );
}
export async function mountWikiPage(root, { ui, params }) {
  const id = params.get("id") || "index";
  const query = (params.get("q") || "").trim();
  const [page, result] = await Promise.all([
    ui.api("/api/team/wiki/page?" + new URLSearchParams({ id })).catch(error=>{
      if (id!=='index' && /Wiki 页不存在|未找到知识页/.test(error.message)) return null;
      throw error;
    }),
    id === "index" && query
      ? ui.api("/api/team/wiki?" + new URLSearchParams({ q: query }))
      : null,
  ]);
  root.className = "wk-workspace";
  if (!page?.id) {
    root.innerHTML='<section class="wk-panel wk-empty"><h2>未找到知识页</h2><p>这条记录可能已合并。请回到知识库按名称或用途重新查找。</p><a class="secondary" href="#/wiki">返回知识库</a></section>';
    return;
  }
  if (id === "index") {
    root.innerHTML = libraryHome(page, ui, query, result);
    bindSearch(root, (q) =>
      q ? "#/wiki?" + new URLSearchParams({ q }) : "#/wiki",
    );
  } else {
    const parent = page.related.find((r) => r.id.startsWith("index:"));
    const trail =
      '<nav class="wk-trail" aria-label="知识库路径"><a href="#/wiki">' + ui.esc(ui.wikiTitle || '团队 Wiki') + '</a>' +
      (parent
        ? '<span>/</span><a href="' +
          ui.esc(wikiRoute(parent.id)) +
          '">' +
          ui.esc(library[parent.id.slice(6)] || parent.name) +
          "</a>"
        : "") +
      "</nav>";
    root.innerHTML =
      trail +
      (page.type === "index"
        ? categoryPage(page, params, ui.esc)
        : article(page, params, ui.esc, ui.platform));
    if (page.type === "index")
      bindSearch(
        root,
        (q) =>
          wikiRoute(page.id) +
          (q ? "&" + new URLSearchParams({ filter: q }) : ""),
      );
  }
  for (const form of root.querySelectorAll('[data-wiki-pager]')) {
    form.onsubmit = event => {
      event.preventDefault();
      const next = new URLSearchParams(params);
      const number = form.elements.page.valueAsNumber;
      if (number === 1) next.delete('p');
      else next.set('p',number);
      location.hash = '#/wiki?' + next;
      root.scrollIntoView({block:'start'});
    };
  }
}

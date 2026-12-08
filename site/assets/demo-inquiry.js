import { createProject, mountProjectForm, projectChoices } from './demo-project.js';
import { esc, renderReportReader } from './team-report-reader.js';

const pdfSources = [
  {
    id: 'pypi:mineru',
    name: 'MinerU',
    version: '4.3.0',
    kind: 'tool',
    url: 'https://pypi.org/project/mineru/',
    source: 'PyPI',
    locator: '项目简介',
    quote:
      'A practical document parsing tool for converting PDF, OFD, EPUB, HTML, images, CSV, RTF, OOXML, and OpenDocument files into Markdown and JSON',
    summary: '将文档解析为 Markdown 或 JSON。',
    trial: '用同一页扫描件核对段落顺序和表格单元格。',
  },
  {
    id: 'pypi:ocrmypdf',
    name: 'OCRmyPDF',
    version: '17.15.1',
    kind: 'tool',
    url: 'https://pypi.org/project/ocrmypdf/',
    source: 'PyPI',
    locator: '项目简介',
    quote: 'OCRmyPDF adds an OCR text layer to scanned PDF files, allowing them to be searched',
    summary: '为扫描 PDF 添加可检索的 OCR 文本层。',
    trial: '在生成的 PDF 中搜索样本关键词，并对照原页检查结果。',
  },
];
const rankSources = [
  {
    name: 'Qwen3-Reranker-0.6B',
    score: '65.80',
    quote: '| **Qwen3-Reranker-0.6B** | 0.6B | 65.80 | 71.31 | 66.36 | 67.28 | 73.42 | 5.41 |',
    trial: '优先测量单机耗时，再用人工标记核对前五条的相关性。',
  },
  {
    name: 'Qwen3-Reranker-4B',
    score: '69.76',
    quote: '| **Qwen3-Reranker-4B** | 4B | **69.76** | 75.94 | 72.74 | 69.97 | 81.20 | **14.84** |',
    trial: '对同一批查询与候选段落重排，比较首条命中和运行耗时。',
  },
].map((s) => ({
  ...s,
  id: 'modelscope:Qwen/' + s.name,
  kind: 'model',
  source: 'ModelScope 魔搭',
  url: 'https://modelscope.cn/models/Qwen/' + s.name,
  locator: '模型卡 · Evaluation · MTEB-R',
  summary: '发布者报告的 MTEB-R 成绩为 ' + s.score + '。',
}));

const scenarios = [
  {
    id: 'example-document',
    title: '扫描档案转换方案选型',
    category: '文档解析',
    cover: 'team-discovery.webp',
    need: '把一批扫描档案转成可检索文本，同时保留表格与原页的对应关系。',
    sources: pdfSources,
    steps: [
      { name: '提取文档结构', candidates: [0] },
      { name: '验证可检索的文本层', candidates: [1] },
    ],
    gaps: [
      '「跨页表格」合并单元格和重复表头的识别效果需要样本验证。',
      '「原页定位」待核对生成文本和原 PDF 页码的对应关系。',
    ],
    terms: ['扫描 PDF', 'OCR', 'Markdown'],
    sample: {
      name: '两页连续的扫描表格',
      selection: '选一份带合并单元格和重复表头的公开扫描件，人工标记页码和六个目标单元格。',
      check: '逐项核对目标值、行列对应和页码，再尝试搜索含数字的字段。',
    },
  },
  {
    id: 'example-reranking',
    title: '中文知识库的轻量重排选型',
    category: '检索重排',
    cover: 'team-cover-ranker.webp',
    need: '从已召回的段落里选出最相关的答案，比较两个模型在同一台机器上的耗时与排序质量。',
    sources: rankSources,
    steps: [{ name: '对相同候选段落进行重排', candidates: [0, 1] }],
    gaps: [
      '「中文业务问题」公开模型卡分数无法直接给出当前语料的首条命中率。',
      '「本地耗时」需要在目标机器上固定候选数量和段落长度后测量。',
    ],
    terms: ['reranker', '中文检索', 'MTEB-R'],
    sample: {
      name: '近义提问与相似干扰段落',
      selection: '选取十个业务问题，每题准备一段正确答案和四段易混淆文本，记录人工排序。',
      check: '在相同设备上比较两个模型的首条命中数、前五条排序和响应耗时。',
    },
  },
];
function reportFor(scenario) {
  const hits = scenario.sources.map((s) => ({
    ...s,
    citations: [{ url: s.url, quote: s.quote, source: s.source, locator: s.locator }],
  }));
  const steps = scenario.steps.map((step) => ({
    name: step.name,
    quote: scenario.need,
    fileName: '示例需求',
    candidates: step.candidates.map((i) => {
      const s = scenario.sources[i];
      return {
        uri: s.id,
        name: s.name,
        version: s.version || '',
        type: s.kind === 'model' ? '模型' : '工具',
        trial: s.trial,
        status: '示例候选 · 适用性待评测',
        evidence: [
          {
            kind: 'documentation',
            source: s.url,
            quote: s.quote,
            summary: s.summary,
            locator: s.locator,
          },
        ],
      };
    }),
  }));
  return {
    id: scenario.id,
    title: scenario.title,
    example: true,
    mode: '预置示例报告 · 浏览时不调用模型',
    candidateCount: hits.length,
    steps,
    gaps: scenario.gaps,
    materials: [{ fileName: '示例需求', text: scenario.need }],
    retrieval: {
      hits,
      trace: {
        model: '预设查询轨迹',
        status: '示例',
        terms: scenario.terms,
        stages: [
          { name: '分析需求', detail: scenario.need },
          {
            name: '选择资料',
            detail: '本示例选取 ' + hits.map((h) => h.name).join('、') + ' 的公开资料。',
          },
          { name: '提出验证计划', detail: scenario.sample.check },
        ],
      },
    },
    samplePlan: {
      protocol: '固定样本和判定规则，保留原始输入与每次输出。',
      cases: [
        {
          ...scenario.sample,
          source: { fileName: '示例需求', quote: scenario.need },
        },
      ],
    },
  };
}

function getScenario(id) {
  const s = scenarios.find((x) => x.id === id);
  if (!s) throw Error('未找到这份示例报告。');
  return s;
}
export async function demoInquiry(url, options = {}, store) {
  const method = options.method || 'GET';
  const [, , , section, id] = url.pathname.split('/');
  if (section === 'inquiries' && method === 'POST' && !id) return createProject(JSON.parse(options.body),store);
  if (section === 'inquiries' && method === 'GET') {
    if (id === 'config') return { available: false, projectOptions:await projectChoices(store) };
    if (id?.startsWith('project-')) {
      const report=await store.get('reports',id);
      if (!report) throw Error('此浏览器未保存这份项目报告。');
      return report;
    }
    if (id === 'history') return {reports:(await store.list('reports')).filter(r=>r.id.startsWith('project-')).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))};
    if (id) return reportFor(getScenario(id));
    return {
      reports: scenarios.map((s) => ({
        id: s.id,
        title: s.title,
        candidateCount: s.sources.length,
        example: true,
      })),
    };
  }
  if (section === 'selections' && !id) {
    if (method === 'GET') return store.list('selections');
    if (method === 'POST') {
      const { reportId, uri, version } =
        typeof options.body === 'string' ? JSON.parse(options.body) : options.body || {};
      const scenario = getScenario(reportId);
      const candidate = scenario.sources.find((c) => c.id === uri && (c.version || '') === (version || ''));
      if (!candidate) throw Error('此示例报告中没有该候选。');
      const selectionId = [scenario.id, candidate.id].join('/');
      const previous = await store.get('selections', selectionId);
      if (previous) return previous;
      const selection = {
        id: selectionId,
        reportId,
        uri,
        version: version || '',
        name: candidate.name,
        createdAt: new Date().toISOString(),
      };
      await store.put('selections', selection);
      return selection;
    }
  }
  throw Error('问询演示仅提供预置报告。');
}

export async function mountDemoInquiry(root, { id, ui }) {
  if (id) {
    const report = await ui.api('/api/team/inquiries/' + encodeURIComponent(id));
    const box = document.createElement('section');
    root.className = 'team-inquiry ti-reading';
    root.replaceChildren(box);
    return renderReportReader(box, report, {
      onSelectCandidate: async (c) => {
        try {
          const body = JSON.stringify({
            reportId: c.reportId,
            uri: c.uri,
            version: c.version,
          });
          const selection = await ui.api('/api/team/selections', {
            method: 'POST',
            body,
          });
          ui.go('tasks/new?selection=' + encodeURIComponent(selection.id));
        } catch (e) {
          ui.notify(e.message);
        }
      },
    });
  }
  const history = (await ui.api('/api/team/inquiries/history')).reports;
  root.className = 'di-workspace';
  root.innerHTML =
    '<header class="di-head"><h1>问询台</h1><p>选取与当前交付条件接近的实测，保存这次推荐与逐项依据。</p></header>' +
    '<section data-project></section>' +
    (history.length?'<section class="panel pad stack"><h2>本浏览器的项目报告</h2>'+history.map(r=>'<a href="#/inquiry/'+encodeURIComponent(r.id)+'">'+esc(r.title)+'</a>').join('')+'</section>':'') +
    '<section class="di-scenarios" aria-label="示例问询报告">' +
    scenarios
      .map(
        (s) =>
          '<a class="di-scenario" href="#/inquiry/' +
          s.id +
          '"><img src="' +
          esc(new URL('./' + s.cover, import.meta.url).href) +
          '" alt="" width="590" height="180">' +
          '<div><small>示例报告 · ' +
          esc(s.category) +
          '</small><h2>' +
          esc(s.title) +
          '</h2><p>' +
          esc(s.need) +
          '</p>' +
          '<footer><span>' +
          s.sources.length +
          ' 个候选 · ' +
          s.gaps.length +
          ' 个证据缺口</span><strong>阅读报告 →</strong></footer></div></a>',
      )
      .join('') +
    '</section>';
  await mountProjectForm(root.querySelector('[data-project]'),ui);
}

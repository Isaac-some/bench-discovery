// Imports stay in this browser. Public packs load only their fixed, publisher-attributed resources.
import { perceptionVideo, perceptionQuestion, perceptionSource } from './team-perception-example.js';
import { normalizeSamples } from './team-dataset-format.js';
import { capabilityById } from './capability-dictionary.mjs';
import { zipDirectory, zipMember } from './requirement-document.js';

const MiB = 1024 * 1024;
const manifestLimit = 24 * MiB;
const unpackLimit = 384 * MiB;
const utf8 = new TextDecoder('utf-8', { fatal: true });
const orderRows = [
  ['合计金额', '单价 12 元，数量 4 件。计算合计金额。', 48],
  ['折扣金额', '原价 120 元，按八折结算。应付多少元？', 96],
  ['库存余量', '仓库有 75 件商品，发出 18 件后还剩几件？', 57],
  ['订单数量', '第一批有 16 份订单，第二批有 23 份，一共有多少份？', 39],
].map(([id, input, expected]) => ({
  id,
  input,
  expected,
  rule: 'numeric',
  category: '订单数值核对',
  capabilityId: 'constraint-deduction',
}));

function csvRows(text) {
  const rows = [];
  let header,
    fields = [],
    field = '',
    quoted = false,
    closed = false;
  const endRow = () => {
    fields.push(field);
    if (fields.length !== 1 || fields[0] !== '') {
      if (!header) {
        header = fields.map((x) => x.trim());
        if (header.some((x) => !x) || new Set(header).size !== header.length)
          throw Error('CSV 表头为空或重复。');
      } else {
        if (fields.length !== header.length) throw Error('CSV 列数与表头不一致。');
        if (rows.length >= 20000) throw Error('清单最多支持 20,000 题。');
        rows.push(Object.fromEntries(header.map((key, i) => [key, fields[i]])));
      }
    }
    fields = [];
    field = '';
    closed = false;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === ',') {
      fields.push(field);
      field = '';
      closed = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else if (closed) throw Error('CSV 引号后的字符无效。');
    else if (!field && ch === '"') quoted = true;
    else field += ch;
  }
  if (quoted) throw Error('CSV 引号未闭合。');
  if (fields.length || field || closed) endRow();
  return rows;
}
const ext = (name) => name.split('.').pop().toLowerCase();
function parseRows(bytes, filename) {
  if (bytes.byteLength > manifestLimit) throw Error('题目清单超过 24 MiB。');
  const text = utf8.decode(bytes);
  let rows;
  try {
    switch (ext(filename)) {
      case 'csv':
        rows = csvRows(text);
        break;
      case 'jsonl':
        rows = text
          .split(/\r?\n/)
          .filter((l) => l.trim())
          .map((l) => JSON.parse(l));
        break;
      case 'json': {
        const obj = JSON.parse(text);
        rows = Array.isArray(obj) ? obj : (obj?.samples ?? obj?.rows);
        break;
      }
      default:
        throw Error('支持 CSV、JSON、JSONL 和 ZIP。');
    }
  } catch (e) {
    if (e instanceof SyntaxError)
      throw Error('JSON 内容无效，请检查括号和引号；JSONL 每行填写一个题目对象。');
    throw e;
  }
  if (
    !Array.isArray(rows) ||
    rows.length > 20000 ||
    rows.some((r) => !r || typeof r !== 'object' || Array.isArray(r))
  )
    throw Error('清单应为最多 20,000 行的题目对象。');
  return rows;
}

function references(row) {
  let refs = row.attachments || row['附件'] || [];
  if (typeof refs === 'string') refs = [refs];
  if (!Array.isArray(refs)) throw Error('附件列应填写文件名或文件名数组。');
  const paths = refs.map((ref) => (typeof ref === 'object' ? (ref?.path ?? ref?.name) : ref));
  const video = row.video_file || row['视频文件'];
  if (video) paths.push(video);
  else if (
    row.video_tos ||
    ['video', 'image', 'audio', 'shot_clip', 'full_video_with_prompt_interval'].includes(row.input_type)
  )
    paths.push(null);
  return [...new Set(paths)];
}
const mimeByExt = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
};
const leaf = (name) => name.split('/').pop();
function safeRef(ref) {
  return (
    typeof ref === 'string' &&
    ref.length > 0 &&
    ref.length <= 1024 &&
    !/^\/|[:\\\u0000-\u001f]|(?:^|\/)\.\.(?:\/|$)/u.test(ref)
  );
}
function missing(ref) {
  return { id: null, name: safeRef(ref) ? leaf(ref) : '未提供的素材', mime: '', readable: false };
}
function matchesHeader(mime, b) {
  const start = String.fromCharCode(...b);
  if (mime === 'image/png') return start.startsWith('\x89PNG\r\n\x1a\n');
  if (mime === 'image/jpeg') return start.startsWith('\xff\xd8\xff');
  if (mime === 'video/webm') return start.startsWith('\x1aE\xdf\xa3');
  if (mime === 'video/mp4') return b.length >= 12 && ['ftyp', 'moov', 'mdat'].includes(start.slice(4, 8));
  if (mime === 'audio/mpeg') return start.startsWith('ID3') || (b[0] === 255 && (b[1] & 224) === 224);
  return start.startsWith('RIFF') && start.slice(8, 12) === (mime === 'image/webp' ? 'WEBP' : 'WAVE');
}

async function archive(file, id) {
  const { entries, offset } = await zipDirectory(file);
  let total = 0;
  for (const entry of entries.values()) {
    total += entry.uncompressedSize;
    if (entry.encrypted || entry.symlink || total > unpackLimit)
      throw Error('ZIP 含加密文件、链接或展开后超过 384 MiB。');
  }
  const names = [...entries.keys()];
  const choose = (candidates) => {
    if (candidates.length > 1) throw Error('ZIP 含多份候选清单，请只保留一份。');
    return candidates[0];
  };
  const input = choose(names.filter((n) => leaf(n) === 'model_inputs.jsonl'));
  const manifest =
    input ||
    choose(names.filter((n) => /^(samples|questions|data)\.(jsonl?|csv)$/i.test(leaf(n)))) ||
    choose(names.filter((n) => /\.(jsonl?|csv)$/i.test(n)));
  if (!manifest) throw Error('ZIP 缺少题目清单。');
  const prefix = manifest.slice(0, manifest.lastIndexOf('/') + 1);
  const read = async (name) =>
    parseRows(await (await zipMember(file, entries.get(name), offset, manifestLimit)).arrayBuffer(), name);
  const rows = await read(manifest);
  const answers = input
    ? entries.has(prefix + 'reference_answers.jsonl')
      ? await read(prefix + 'reference_answers.jsonl')
      : []
    : null;
  const cache = new Map(),
    assets = [];
  async function resolveAsset(ref) {
    if (!safeRef(ref)) return missing(ref);
    const key = entries.has(prefix + ref) ? prefix + ref : ref;
    if (cache.has(key)) return cache.get(key);
    const mime = mimeByExt[ext(key)];
    if (!entries.has(key) || typeof mime !== 'string') return missing(ref);
    const bytes = await zipMember(file, entries.get(key), offset, unpackLimit);
    let meta = missing(ref);
    if (matchesHeader(mime, new Uint8Array(await bytes.slice(0, 16).arrayBuffer()))) {
      const assetId = id + '-' + assets.length;
      assets.push({ id: assetId, blob: bytes.slice(0, bytes.size, mime) });
      meta = { id: assetId, name: leaf(key), mime, readable: true };
    }
    cache.set(key, meta);
    return meta;
  }
  const media = [];
  for (const row of rows) {
    const refs = [];
    for (const ref of references(row)) refs.push(await resolveAsset(ref));
    media.push(refs);
  }
  return { rows, answers, media, assets };
}
async function sha(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash].map((n) => n.toString(16).padStart(2, '0')).join('');
}
function summary(d) {
  const { samples, ...record } = d;
  const attachmentCounts = {};
  for (const s of samples) if (s.ready && s.goldStatus === 'confirmed')
    for (const asset of s.attachments) attachmentCounts[asset.mime] = (attachmentCounts[asset.mime] || 0) + 1;
  return {...record,attachmentCounts};
}
async function persist(store, id, name, version, parsed, source) {
  const samples = normalizeSamples(parsed, capabilityById);
  const d = {
    id,
    name,
    version,
    createdAt: new Date().toISOString(),
    sampleCount: samples.length,
    readableCount: samples.filter((s) => s.readable).length,
    goldCount: samples.filter((s) => s.goldStatus === 'confirmed').length,
    readyCount: samples.filter((s) => s.ready).length,
    samples,
    ...(source ? { source } : {}),
  };
  const writes = (parsed.assets || []).map((asset) => ['assets', asset]);
  writes.push(['datasets', d]);
  await store.putAll(writes);
  return summary(d);
}

async function importPack(store, key) {
  if (!['order-demo', 'gsm8k-smoke', 'gsm8k', 'perception-test'].includes(key)) throw Error('找不到该内置题集。');
  const id = key === 'order-demo' ? 'demo-order-v1' : 'demo-' + key + '-v1';
  const saved = await store.get('datasets', id);
  if (saved) return summary(saved);
  if (key === 'perception-test') {
    let bytes;
    try {
      const response = await fetch(perceptionVideo.browserUrl, {
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: AbortSignal.timeout(90000),
      });
      if (!response.ok) throw Error('HTTP ' + response.status);
      bytes = await response.arrayBuffer();
    } catch {
      throw Error('未能从 DeepMind 公开数据仓库下载视频，请检查网络后重试。');
    }
    if (bytes.byteLength !== perceptionVideo.size || await sha(bytes) !== perceptionVideo.sha256)
      throw Error('视频文件与已核验的原始样本不符，请重新导入。');
    const mime = 'video/mp4', assetId = id + '-video';
    return persist(store, id, 'Perception Test · 视频样例', perceptionVideo.sha256.slice(0, 12), {
      rows: [perceptionQuestion],
      media: [[{ id: assetId, name: perceptionVideo.filename, mime, readable: true }]],
      assets: [{ id: assetId, blob: new Blob([bytes], { type: mime }) }],
    }, perceptionSource);
  }
  if (key === 'order-demo')
    return persist(store, id, '订单数值核对', 'v1', { rows: orderRows, media: orderRows.map(() => []) });
  const response = await fetch(new URL('./open-datasets/gsm8k-test.jsonl', import.meta.url));
  if (!response.ok) throw Error('GSM8K 题集未能加载，请重试。');
  const lines = (await response.text()).trim().split(/\r?\n/);
  const rows = (key === 'gsm8k-smoke' ? lines.slice(0, 3) : lines).map((line, i) => {
    const { question, answer } = JSON.parse(line);
    const expected = answer.match(/####\s*([^\n]+)\s*$/)?.[1].trim();
    return {
      id: 'gsm8k-' + (i + 1),
      input: question,
      expected,
      category: '数学',
      rule: 'numeric',
      answerFormat: '只给出最终数值。',
      capabilityId: 'constraint-deduction',
    };
  });
  return persist(
    store,
    id,
    key === 'gsm8k-smoke' ? 'GSM8K · 前 3 题' : 'GSM8K · 完整测试集',
    'v1',
    { rows, media: rows.map(() => []) },
    { title: 'OpenAI · GSM8K (test)', url: 'https://github.com/openai/grade-school-math', license: 'MIT' },
  );
}

export async function demoDatasets(url, options, store) {
  const [, id, action, assetKey] = url.pathname.slice('/api/team/'.length).split('/');
  const method = options?.method || 'GET';
  if (method === 'POST' && id === 'public') return importPack(store, JSON.parse(options.body).key);
  if (method === 'GET' && !id)
    return (await store.list('datasets')).map(summary).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (method === 'GET' && id) {
    const d = await store.get('datasets', decodeURIComponent(id));
    if (!d) throw Error('找不到这个评测集版本。');
    if (!action) return d;
    if (action === 'assets' && d.samples.some((s) => s.attachments.some((a) => a.id === assetKey))) {
      const asset = await store.get('assets', assetKey);
      if (asset?.blob) return asset.blob;
    }
    throw Error('找不到这个素材。');
  }
  if (method !== 'POST' || id) throw Error('不支持的评测集请求。');
  const file = options.body;
  const filename = url.searchParams.get('filename') || '';
  const kind = ext(filename);
  if (!(file instanceof Blob) || !file.size || file.size > (kind === 'zip' ? 256 * MiB : manifestLimit))
    throw Error('文件为空或超过大小限制。');
  const name = String(url.searchParams.get('name') || filename.replace(/\.[^.]+$/, ''))
    .trim()
    .slice(0, 180);
  if (!name) throw Error('请填写评测集名称。');
  const bytes = await file.arrayBuffer();
  const digest = await sha(bytes);
  const datasetId = await sha(new TextEncoder().encode(JSON.stringify([name, digest])));
  const saved = await store.get('datasets', datasetId);
  if (saved) return summary(saved);
  const parsed = kind === 'zip' ? await archive(file, datasetId) : { rows: parseRows(bytes, filename) };
  parsed.media ??= parsed.rows.map((row) => references(row).map(missing));
  return persist(store, datasetId, name, digest.slice(0, 12), parsed);
}

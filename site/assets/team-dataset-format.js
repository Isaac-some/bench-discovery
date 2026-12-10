// Normalization shared by the team importer and the browser-local workspace.
const rules = new Set(['exact', 'choice', 'sequence', 'numeric', 'json']);

function invalid(message) {
  return Object.assign(new Error(message), { status: 400, statusCode: 400 });
}
function hasAnswer(value) {
  if (Array.isArray(value))
    return (
      value.length > 0 &&
      value.every((v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== ''))
    );
  return (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && value.trim() !== '')
  );
}
function sampleId(row, index, paired) {
  const id = row.test_id ?? row.id ?? row['题号'] ?? (paired ? '' : String(index + 1));
  if (!['string', 'number'].includes(typeof id) || !String(id).trim() || String(id).length > 256) {
    throw invalid('每道题必须有有效的题号');
  }
  return String(id).trim();
}
function indexAnswers(answers) {
  if (!answers) return null;
  const byId = new Map();
  for (const row of answers) {
    const id = sampleId(row, 0, true);
    if (byId.has(id)) throw invalid('参考答案清单有重复题号');
    byId.set(id, row);
  }
  return byId;
}

function includeOptions(input, options, id) {
  if (options == null) return input;
  if (typeof options === 'string') return input.includes(options) ? input : input + '\n' + options;
  if (typeof options !== 'object') throw invalid('题号 ' + id + ' 的选项应为文字、数组或对照表');
  const entries = Object.entries(options);
  if (!entries.length || entries.some(([, value]) => typeof value !== 'string' || !value.trim())) {
    throw invalid('题号 ' + id + ' 的选项应为非空文本');
  }
  if (entries.every(([, value]) => input.includes(value))) return input;
  const labels = entries.map(([key, value]) => {
    if (!Array.isArray(options)) return key + '. ' + value;
    if (/^[A-Za-z][.、)：:)]/.test(value)) return value;
    return String.fromCharCode(65 + Number(key)) + '. ' + value;
  });
  return input + '\n' + labels.join('\n');
}

export function normalizeSamples({ rows, answers, media }, capabilityById) {
  if (!rows.length) throw invalid('评测集里没有题目');
  const byId = indexAnswers(answers);
  const seen = new Set();
  const missingAnswerIds = [];
  const samples = rows.map((row, i) => {
    const id = sampleId(row, i, !!byId);
    if (seen.has(id)) throw invalid('输入清单有重复题号');
    seen.add(id);
    const reference = byId ? (byId.get(id) ?? {}) : row;
    let expected =
      reference.reference_answer ??
      reference.expected ??
      reference.answer ??
      reference.completion ??
      reference['标准答案'] ??
      reference['参考答案'] ??
      null;
    const category = String(row.category ?? row['类别'] ?? '');
    const capabilityId = String(row.capabilityId ?? '').trim();
    if (capabilityId && !capabilityById.has(capabilityId)) throw invalid('能力 ID 未收录于当前能力字典');
    const status = reference.reference_status ?? reference.goldStatus;
    const goldStatus =
      !status || status === 'confirmed' || status === 'gold_user_designated' ? 'confirmed' : 'pending';
    let rule = reference.rule || row.rule;
    if (!rule) {
      if (expected && typeof expected === 'object' && (!Array.isArray(expected) || expected.some(v => v && typeof v === 'object'))) rule = 'json';
      else if (Array.isArray(expected) || category === '动作先后测试') rule = 'sequence';
      else if (typeof expected === 'number') rule = 'numeric';
      else if (
        Array.isArray(row.options) ||
        row.prompt_parameters?.['选项'] ||
        ['运镜测试', '景别测试'].includes(category)
      )
        rule = 'choice';
      else rule = 'exact';
    }
    if (!rules.has(rule)) throw invalid('评测规则仅支持 exact、choice、numeric、sequence 和 json');
    if (rule === 'json') {
      let value = expected;
      if (typeof value === 'string') {
        try { value = JSON.parse(value); }
        catch { throw invalid('题号 ' + id + ' 的结构化标准答案不是有效 JSON'); }
      }
      if (!value || typeof value !== 'object') throw invalid('题号 ' + id + ' 的结构化标准答案须为 JSON 对象或数组');
      expected = JSON.stringify(value);
    }
    if (rule === 'sequence' && typeof expected === 'string') {
      if (expected.trim().startsWith('[')) {
        try {
          expected = JSON.parse(expected);
        } catch {
          throw invalid('顺序答案中的 JSON 数组无效');
        }
        if (!Array.isArray(expected)) throw invalid('题号 ' + id + ' 的顺序答案必须为数组');
      } else {
        expected = expected
          .split(/\s*(?:→|->|[,，、])\s*/)
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }
    if (!hasAnswer(expected)) {
      missingAnswerIds.push(id);
      return null;
    }
    const options = row.options ?? row.prompt_parameters?.['选项'] ?? row.prompt_parameters?.['事件列表'];
    const answerFormat = row.answerFormat ?? row.answer_format ?? row['作答格式'];
    const requiredFiles = row.requiredFiles ?? [];
    if (!Array.isArray(requiredFiles) || new Set(requiredFiles).size!==requiredFiles.length ||
        requiredFiles.some(name=>typeof name!=='string' || name.length>240 ||
          name.split('/').some(part=>!part || part.startsWith('.') || /[\\\x00-\x1f]/u.test(part))))
      throw invalid('题号 ' + id + ' 的 requiredFiles 须为 out 目录内不重复的相对文件名');
    if (answerFormat != null && typeof answerFormat !== 'string')
      throw invalid('题号 ' + id + ' 的作答格式必须为文字');
    let input = row.prompt ?? row.input ?? row.question ?? row['问题'] ?? row['题目'];
    if (typeof input !== 'string' || !input.trim()) throw invalid('第 ' + (i + 1) + ' 题缺少文字输入');
    input = includeOptions(input, row.options, id);
    const attachments = media[i];
    const readable = attachments.every((a) => a.readable);
    return {
      id,
      input: input.trim(),
      expected,
      category,
      ...(capabilityId ? { capabilityId } : {}),
      ...(options != null ? { options } : {}),
      ...(answerFormat?.trim() ? { answerFormat: answerFormat.trim() } : {}),
      ...(requiredFiles.length ? {requiredFiles} : {}),
      rule,
      goldStatus,
      readable,
      ready: readable && goldStatus === 'confirmed',
      attachments,
    };
  });
  if (missingAnswerIds.length) {
    throw invalid('题号 ' + missingAnswerIds.join('、') + ' 缺少有效标准答案，请补全后重新导入');
  }
  if (byId && [...byId.keys()].some((id) => !seen.has(id))) throw invalid('参考答案含未出现在输入清单的题号');
  return samples;
}

export function attachmentCountsFor(samples) {
  const counts = {};
  for (const s of samples) if (s.ready)
    for (const asset of s.attachments || []) counts[asset.mime] = (counts[asset.mime] || 0) + 1;
  return counts;
}

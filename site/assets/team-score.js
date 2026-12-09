const normalize = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim();
const stripFence = (value) =>
  normalize(value)
    .replace(/^```(?:json|text)?\s*\n([\s\S]*?)\n?```$/i, '$1')
    .trim();

function numberValue(value) {
  const raw = normalize(value);
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return null;
  const numeric = Number(raw.replaceAll(',', ''));
  return Number.isFinite(numeric) ? numeric : null;
}

function sequence(value) {
  if (Array.isArray(value)) return value.map(normalize);
  const text = stripFence(value);
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? parsed.map(normalize) : [];
    } catch {
      return [];
    }
  }
  return text.split(/\s*(?:→|->|、|,|>)\s*/u).map(normalize);
}

// Object property order carries no meaning in JSON. Array positions and value types do.
function sameJson(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b,k) && sameJson(a[k],b[k]));
}

export function scoreTeamAnswer(rule, expected, output) {
  if (rule === 'json') {
    const reference = JSON.parse(expected);
    try { return sameJson(reference,JSON.parse(output)) ? 100 : 0; }
    catch { return 0; }
  }
  if (rule === 'ocr-text') {
    const visibleText = (value) => normalize(value).replace(/\s/gu, '');
    return visibleText(output) === visibleText(expected) ? 100 : 0;
  }
  const answer = stripFence(output);
  if (rule === 'numeric') {
    const actual = numberValue(answer);
    return actual !== null && actual === numberValue(expected) ? 100 : 0;
  }
  if (rule === 'choice') {
    const option = (v) =>
      normalize(v)
        .replace(/^\(([a-z])\)$|^([a-z])[.)]$/i, '$1$2')
        .toUpperCase();
    return option(answer) === option(expected) ? 100 : 0;
  }
  if (rule === 'sequence') {
    const wanted = sequence(expected),
      actual = sequence(answer);
    return wanted.length && wanted.length === actual.length && wanted.every((s, i) => s === actual[i])
      ? 100
      : 0;
  }
  if (rule === 'exact') return normalize(expected) === answer ? 100 : 0;
  throw Error('未配置可用的评分规则。');
}

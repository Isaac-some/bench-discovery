// Offline baseline. Its only argument is the input visible to the assessed solution.
function expression(text) {
  const source = text.replace(/\s+/g, '').replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
  const tokens = source.match(/(?:\d+(?:\.\d+)?|\.\d+)|[+*/()-]/g);
  if (!tokens || tokens.length > 150 || tokens.join('') !== source) return;
  let i = 0;
  function atom() {
    const value = tokens[i++];
    if (value === '-') return -atom();
    if (value === '+') return atom();
    if (value === '(') {
      const result = sum();
      if (tokens[i++] !== ')') return NaN;
      return result;
    }
    return value && /^[\d.]/.test(value) ? Number(value) : NaN;
  }
  function product() {
    let n = atom();
    while (tokens[i] === '*' || tokens[i] === '/') {
      const op = tokens[i++];
      const right = atom();
      n = op === '*' ? n * right : n / right;
    }
    return n;
  }
  function sum() {
    let n = product();
    while (tokens[i] === '+' || tokens[i] === '-') {
      const op = tokens[i++];
      const right = product();
      n = op === '+' ? n + right : n - right;
    }
    return n;
  }
  const result = sum();
  return i === tokens.length ? result : NaN;
}

export function arithmeticAnswer(input) {
  const text = String(input).normalize('NFKC').trim();
  const plain = text
    .replace(/^(?:请问|请)?(?:计算|求解|求值|求)?[:：\s]*/, '')
    .replace(/\s*(?:(?:等于|=)?\s*(?:多少|几|什么)?[?？。！!\s]*)$/, '');
  let answer = expression(plain);
  if (!Number.isFinite(answer)) {
    const numbers = text.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
    const discount = text.match(/按?([一二三四五六七八九]|\d+(?:\.\d+)?)折/);
    if (discount && /原价/.test(text) && /应付|折后|结算/.test(text) && numbers.length) {
      const digits = '零一二三四五六七八九';
      const factor = digits.includes(discount[1]) ? digits.indexOf(discount[1]) : Number(discount[1]);
      if (factor > 0 && factor <= 10) answer = (numbers[0] * factor) / 10;
    } else if (numbers.length === 2) {
      const [a, b] = numbers;
      if (/单价/.test(text) && /数量|购买|买了/.test(text) && /合计|总价|一共/.test(text)) answer = a * b;
      else if (/发出|卖出|用掉|取出/.test(text) && /还剩|剩余|余量/.test(text)) answer = a - b;
      else if (/一共|共计|总和/.test(text) && /第一批|加上|新增/.test(text)) answer = a + b;
      else if (
        /^\s*[-+]?\d+(?:\.\d+)?\s*(加|减|乘以?|除以?)\s*\d+(?:\.\d+)?(?:\s*(?:等于|是)?(?:多少|几)?)?[?？。\s]*$/.test(
          text,
        )
      ) {
        const symbol = plain
          .replace(/加/g, '+')
          .replace(/减/g, '-')
          .replace(/乘以?/g, '*')
          .replace(/除以?/g, '/');
        answer = expression(symbol);
      }
    }
  }
  if (!Number.isFinite(answer)) return '无法用当前算术规则求解';
  return String(Number(answer.toPrecision(15)));
}

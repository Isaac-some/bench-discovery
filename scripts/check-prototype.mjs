// Run before pushing public changes and again before Pages uploads the site.
// Never print matched values, since CI logs are themselves public.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const expected = new Map([
  ['site/samples/records.pdf','86ce29a140e96091d11161b38c9a9f3c5ea0af0bf4a1ec57305e70bf49cee5f3'],
  ['site/samples/scanned.pdf','1e99443957fdca2b86eb74eeffc547377e8ef7ab11202004aa0d7050aabb4ec4'],
]);
const problems = [];
const report = (file, reason) => problems.push(file + ' — ' + reason);
const signals = [
  ['local address', /\blocalhost\b|\b(?:127\.\d+\.\d+\.\d+|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\b|\[::1\]/i],
  ['private path', /(?:^|[^\w])\/(?:Users|private\/var|home|tmp|var\/folders)\/|\b[A-Z]:\\Users\\/i],
  ['private document link', /https?:\/\/[\w.-]+\.(?:feishu\.cn|larkoffice\.com)\/(?:docx?|wiki|sheets|file|base)\//i],
  ['credential format', /\b(?:sk-[a-z0-9_-]{20,}|gh[pouasr]_[a-z0-9_]{30,}|github_pat_[a-z0-9_]{40,}|(?:akia|asia)[a-z0-9]{16}|AIza[a-z0-9_-]{35}|eyJ[a-z0-9_-]+\.eyJ[a-z0-9_-]+\.[a-z0-9_-]+|xox[a-z]-[a-z0-9-]{16,})|-----BEGIN[^\n]{0,24}PRIVATE KEY/i],
  ['credential in URL', /https?:\/\/[^/\s:@]+:[^/@\s]+@|[?&](?:token|access_token|signature|x-amz-signature|sig|x-goog-signature|api[_-]?key|key)=[^&\s"']{8,}/i],
  ['credential assignment', /\b(?:bearer\s+[\w./=+-]{20,}|(?:api[_-]?key|auth[_-]?token|access[_-]?token|client[_-]?secret|password)["']?\s*[:=]\s*["']?(?!your_\w+_api_key\b)[\w./=+-]{16,})/i],
];
const assetTypes = new Set(['.gz','.json','.css','.js','.mjs','.svg','.png','.jpg','.webp','.txt','.pdf','.html']);
let count = 0, compressed = 0;

function inspect(file) {
  const full = join(root, file);
  const stat = lstatSync(full);
  if (stat.isSymbolicLink()) return report(file, 'symbolic link');
  if (stat.isDirectory()) {
    for (const name of readdirSync(full)) inspect(file + '/' + name);
    return;
  }
  const ext = extname(file);
  if (!stat.isFile() || (file !== 'site/.nojekyll' && !(file.startsWith('site/') ? assetTypes.has(ext) : ext === '.md')) ||
      /(?:^|\/)\.(?:data|git|env)|\b(?:team-models|team-model-protocols|team-native-ui|browser-frames)\./i.test(file))
    return report(file, 'unexpected public file');
  count++;
  let text;
  try {
    const bytes = readFileSync(full);
    if (ext === '.pdf' && createHash('sha256').update(bytes).digest('hex') !== expected.get(file))
      report(file, 'unreviewed PDF sample');
    if (ext === '.gz') compressed++;
    text = (ext === '.gz' ? gunzipSync(bytes) : bytes).toString('utf8');
    // Decode JSON escapes before checking all catalog text, including nested fields.
    if (ext === '.gz' || ext === '.json') text = JSON.stringify(JSON.parse(text));
  } catch {
    return report(file, 'unreadable or invalid public snapshot');
  }
  for (const [reason, pattern] of signals) if (pattern.test(text)) report(file, reason);
  if (ext === '.pdf' && /\/(?:JS|JavaScript|Launch|URI|OpenAction|SubmitForm|EmbeddedFiles?|RichMedia|XFA|AcroForm)\b/i.test(text))
    report(file, 'active PDF content');
  if (ext === '.html') {
    const csp = text.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1] || '';
    const rules = csp.split(';').map(r => r.trim());
    for (const rule of ["default-src 'self'", "connect-src 'self'", "script-src 'self'", "form-action 'none'", "worker-src 'none'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'"]) {
      if (rules.find(r => r.startsWith(rule.split(' ')[0] + ' ')) !== rule) report(file,'missing or relaxed ' + rule);
    }
  }
  if (['.mjs','.js','.html','.svg'].includes(ext)) {
    if (/\b(?:XMLHttpRequest|WebSocket|EventSource|sendBeacon|apiKey|api_key|Authorization)\b|\/(?:chat\/completions|v1\/(?:messages|responses|embeddings))|type=["']password["']|\/api\/team\/models\b|#\/models\b/i.test(text))
      report(file,'model or network capability');
    // The public app only fetches its own JSON and compressed catalog snapshots.
    const rest = text.replace(/\bfetch\(new URL\('(?:\.\/[a-z-]+\.json|\.\.\/data\/daily-discovery\.json|\.\.\/data\/' \+ name \+ '\.json\.gz)',\s*import\.meta\.url\)(?:,\s*\{\s*cache:\s*'no-cache'\s*\})?\)/g,'');
    if (/\bfetch\b/.test(rest)) report(file,'unexpected fetch');
  }
  if (/^site\/assets\/(?:team-tasks|work-order|team-lift-setup|public-app|team-inquiry-pairs|team-tool-check|public-access)\.js$/.test(file) && !text.includes('data-prototype-test'))
    report(file, 'missing test guard');
  if (['site/index.html','site/assets/public-app.js','site/assets/work-order.js'].includes(file) && /review-nav|review-links|review-records|prototype-note|留存案例|查看工单示例/.test(text))
    report(file, 'documentation navigation must stay outside the application');
  if (file === 'site/assets/public-access.js' && (/<(?:input|textarea|form|select)\b|\b(?:fetch|api|localStorage|sessionStorage|indexedDB)\b/i.test(text) || !text.includes('未接入 AI，暂不支持配置 AI')))
    report(file, 'public settings must have no fields, stored credentials or connections');
  if (file === 'site/assets/team-discovery.js' && (!text.includes('home ? featured(esc,result.editorial)') || /ds-briefing|ds-highlights/.test(text)))
    report(file,'show featured cards directly on discovery');
  if (file === 'site/assets/team-cte.js' && !text.includes('data-scenes'))
    report(file,'missing data production scenes in CTE');
  if (file === 'site/index.html' && !text.includes('未接入 AI，暂不支持配置 AI，并非落地产品')) report(file,'missing prototype notice');
  if (file === 'site/assets/public-app.js' && !text.includes('在线原型不支持此项演示')) report(file,'missing test guard');
}
for (const file of ['README.md','docs','site']) inspect(file);
for (const file of ['site/index.html','site/assets/public-app.js','site/assets/work-order.js','site/samples/records.pdf','site/samples/scanned.pdf','site/samples/work-order.txt']) {
  if (!lstatSync(join(root,file),{throwIfNoEntry:false})?.size) report(file,'missing required file');
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else console.log('Checked %d public files, including %d compressed snapshots.', count, compressed);

const defs = {
  dashboard: 'M3 3h7v7H3z M14 3h7v4h-7z M14 11h7v10h-7z M3 14h7v7H3z',
  datasets: 'M3 6h7l2 2h9v11H3z M6 3h6l2 2h5',
  models: 'M7 7h10v10H7z M10 3v4m4-4v4m-4 10v4m4-4v4M3 10h4m-4 4h4m10-4h4m-4 4h4',
  tasks: 'M5 3h14v18H5z M8 8h8m-8 4h6m-6 4h4',
  inquiry: 'M3 4h18v12H9l-5 4v-4H3z M7 9h10',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
  book: 'M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3z',
  pulse: 'M2 13h5l3-9 4 16 3-7h5',
  check: 'm4 12 5 5L20 6',
  clock: 'M12 5v7l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
};
const icon = (k) =>
  '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  (defs[k] || defs.tasks) +
  '"/></svg>';
export const displayText = value =>
  String(value ?? '').replace(/\u56fe\u866b\u4e13\u5bb6\u9898(?:改编)?/gu, '长难题目');
const esc = (v) =>
  displayText(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const go = (r) => {
  location.hash = '/' + r.replace(/^#?\/?/, '');
};
let toastTimer;
function notify(m) {
  const t = document.querySelector('#toast');
  t.textContent = displayText(m);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.textContent = ''), 3600);
}
const dialog = document.querySelector('#overlay');
function closeModal() {
  if (dialog.open) dialog.close();
}
function modal(title, html) {
  closeModal();
  dialog.innerHTML =
    '<div class="panel-head"><h2>' +
    esc(title) +
    '</h2><button type="button" class="secondary" aria-label="关闭弹窗">关闭</button></div>' +
    html;
  dialog.querySelector('button').onclick = closeModal;
  dialog.showModal();
  return dialog;
}
const date = (v) =>
  v
    ? new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(v))
    : '—';
const labels = {
  queued: '排队中',
  running: '执行中',
  completed: '已完成',
  partial: '部分完成',
  failed: '失败',
  cancelled: '已停止',
  passed: '答对',
  error: '调用失败',
};
const pill = (s, override) =>
  '<span class="pill ' +
  ({
    completed: 'ok',
    passed: 'ok',
    queued: 'pending',
    running: 'run',
    partial: 'warn',
    failed: 'bad',
    error: 'bad',
  }[s] || '') +
  '">' +
  esc(override || labels[s] || s) +
  '</span>';
export function workspaceUI(api) {
  return { api, displayText, esc, go, notify, modal, closeModal, date, icon, pill };
}

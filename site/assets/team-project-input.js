import { esc } from './team-report-reader.js';

export function requirementComposer({ name, label, placeholder, multiple = false, action }) {
  return `<div class="pi-composer">
    <label class="pi-brief"><strong>${esc(label)}</strong>
      <textarea name="${name}" rows="3" maxlength="48000" placeholder="${esc(placeholder)}"></textarea></label>
    <ul class="pi-files" data-files hidden></ul>
    <div class="pi-tools"><label class="pi-attach"><input type="file" name="document" accept=".docx,.txt,.md"
        aria-label="选择需求文档" aria-describedby="pi-formats" ${multiple ? 'multiple' : ''}>
      <span><b aria-hidden="true">＋</b> 添加文档</span></label>
      <button type="button" class="pi-extract" data-extract>${esc(action)} <span aria-hidden="true">↗</span></button>
    </div>
  </div><small id="pi-formats" class="pi-format">支持 DOCX、Markdown、TXT，每份最多 5 MB。</small>`;
}

export function axisFields({ index, key = index, name, context, checked = false, weight, gate, target }) {
  const numeric = (field, title, value) =>
    `<label>${title}<input type="number" name="${field}${index}" min="0" max="100" step="any" placeholder="待确认" value="${esc(value ?? '')}"></label>`;
  return `<div class="pi-axis" data-axis-key="${esc(key)}"><label class="pi-axis-title">
    <input type="checkbox" name="axis" value="${index}" ${checked ? 'checked' : ''}>
    <span><strong>${esc(name)}</strong><small>${esc(context)}</small></span></label>
    <div class="pi-numbers">${numeric('weight', '权重', weight)}${numeric('gate', '最低通过率（%）', gate)}
    ${numeric('target', '所需水平（%）', target)}
    <label>项目偏好<select name="priority${index}"><option value="focus">重点</option><option value="ordinary">够用即止</option></select></label></div></div>`;
}

export function candidateChoice(candidate, index, checked = false, method = '') {
  return `<label class="pi-choice"><input type="checkbox" name="candidate" value="${index}" ${checked ? 'checked' : ''}>
    <span><strong>${esc(candidate.name)}</strong> <small>${esc(candidate.version)}</small>
      ${method ? '<small>' + esc(method) + '</small>' : ''}</span></label>`;
}

export function updateSelectedCounts(form) {
  const counts = form.querySelector('[data-counts]');
  if (counts) counts.textContent = form.querySelectorAll('[name=axis]:checked').length + ' 个维度 · ' +
    form.querySelectorAll('[name=candidate]:checked').length + ' 个方案';
}

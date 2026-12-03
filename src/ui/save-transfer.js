// Save export/import dialog (JSON download, clipboard copy, file/text import with validation preview).

import { sfx } from '../audio/synth.js';
import { commitImportedSave, exportSaveJson, parseSaveJson, save } from '../core/storage.js';
import { dialog, openDialog } from './interface.js';
import { byId } from '../utils/dom.js';

export const SAVE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';

let stagedImport = null;

function formatSummary(stats) {
  return `<span>${stats.level} 级</span> · <span>开启 ${stats.draws} 包</span> · <span>拥有 ${stats.cards} 张卡</span>`;
}

function downloadSaveFile() {
  const json = exportSaveJson();
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `100bcards-save-${stamp}.json`;
  dialog.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copySaveText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0';
      dialog.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function renderImportStatus(message, isError = false) {
  const el = byId('saveStatus');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('is-error', isError);
}

function renderImportPreview(result) {
  const box = byId('savePreview');
  if (!box) return;
  if (!result) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = `<p class="save-preview-meta"><strong>即将覆盖当前存档</strong><span>${formatSummary(result.stats)}</span></p>
    <button type="button" class="claim" data-save-action="confirm">确认覆盖导入</button>`;
}

function stageImportText(text) {
  const result = parseSaveJson(text);
  if (!result.ok) {
    stagedImport = null;
    renderImportPreview(null);
    const msg = result.error === 'empty'
      ? '请先选择存档文件或粘贴 JSON'
      : '存档格式无效，无法导入';
    renderImportStatus(msg, true);
    return false;
  }
  stagedImport = result;
  renderImportStatus('存档校验通过，请确认导入', false);
  renderImportPreview(result);
  return true;
}

export function openSaveTransfer(back = null) {
  stagedImport = null;
  const current = {
    level: save.level.lv,
    draws: save.draws,
    cards: save.keys.length,
    favorites: save.favorites.length,
  };
  openDialog('存档管理', `<div class="save-panel">
    <p class="save-summary"><span>当前存档</span><strong>${formatSummary(current)}</strong></p>
    <div class="save-section">
      <p class="save-label">导出存档</p>
      <div class="share-actions">
        <button type="button" class="claim" data-save-action="download">下载 JSON</button>
        <button type="button" class="claim" data-save-action="copy">复制 JSON</button>
      </div>
    </div>
    <div class="save-section">
      <p class="save-label">导入存档</p>
      <textarea class="gift-input save-textarea" id="saveImportText" rows="3" placeholder="粘贴存档 JSON 内容…" spellcheck="false" autocomplete="off"></textarea>
      <div class="share-actions">
        <button type="button" class="claim" data-save-action="file">选择文件</button>
        <button type="button" class="claim" data-save-action="parse">读取文本</button>
      </div>
      <input type="file" id="saveImportFile" accept=".json,application/json" hidden>
      <p class="save-status" id="saveStatus" role="status"></p>
      <div class="save-preview" id="savePreview" hidden></div>
    </div>
  </div>`, back);
}

export function initSaveTransfer() {
  dialog.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-save-action]');
    if (!btn) return;
    const action = btn.dataset.saveAction;
    if (action === 'download') {
      sfx('tick');
      downloadSaveFile();
      renderImportStatus('已开始下载存档文件', false);
    } else if (action === 'copy') {
      sfx('tick');
      copySaveText(exportSaveJson()).then((ok) => {
        btn.textContent = ok ? '已复制' : '复制失败';
      });
    } else if (action === 'file') {
      sfx('tick');
      byId('saveImportFile')?.click();
    } else if (action === 'parse') {
      sfx('tick');
      stageImportText(byId('saveImportText')?.value ?? '');
    } else if (action === 'confirm' && stagedImport) {
      const committed = commitImportedSave(stagedImport.data);
      if (!committed.ok) {
        renderImportStatus('写入浏览器存储失败', true);
        return;
      }
      sfx('fav');
      location.reload();
    }
  });

  dialog.addEventListener('change', (event) => {
    if (event.target.id !== 'saveImportFile') return;
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    file.text().then((text) => {
      if (!dialog.open || !byId('saveImportText')) return;
      byId('saveImportText').value = text;
      stageImportText(text);
    }).catch(() => {
      renderImportStatus('读取文件失败', true);
    });
  });
}

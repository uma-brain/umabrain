'use strict';
// 共通部品(通知トースト・読み込み中表示・枠色・モーダルの開閉・文字の安全化)

// ==================== ユーティリティ関数 ====================
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const div = document.createElement('div');
  const colors = type === 'error'
    ? 'bg-red-600 text-white'
    : type === 'info'
    ? 'bg-wood-dark text-white'
    : 'bg-turf-dark text-white';
  div.className = `${colors} px-4 py-2.5 rounded-2xl shadow-lg text-xs font-bold flex items-center gap-2 transition-all duration-300 transform translate-y-0`;
  div.innerHTML = `<span>🐴</span><span>${message}</span>`;
  container.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0';
    setTimeout(() => div.remove(), 300);
  }, 3000);
}

function setLoading(show, title = 'AIブレインが分析中...', subtitle = 'JRA公式情報とマイルールを照合しています') {
  const el = document.getElementById('loadingOverlay');
  document.getElementById('loadingTitle').textContent = title;
  document.getElementById('loadingSubtitle').textContent = subtitle;
  el.classList.toggle('hidden', !show);
}

function getWakuClass(waku) {
  const w = parseInt(waku) || 1;
  return `waku-${Math.min(8, Math.max(1, w))}`;
}

// JRA公式ルールに基づく正確な枠番計算（1〜18頭対応）
function calcDefaultWaku(num, total = 18) {
  const n = Math.max(1, Math.min(18, parseInt(total) || 18));
  const h = Math.max(1, Math.min(n, parseInt(num) || 1));
  if (n <= 8) return h;
  const counts = [1, 1, 1, 1, 1, 1, 1, 1];
  const extra = n - 8;
  for (let i = 0; i < extra; i++) {
    counts[7 - (i % 8)] += 1;
  }
  let cum = 0;
  for (let b = 0; b < 8; b++) {
    cum += counts[b];
    if (h <= cum) return b + 1;
  }
  return 8;
}

function escapeChatHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==================== モーダル共通＆各種編集モーダル ====================
function openModal(html) {
  const backdrop = document.getElementById('modalBackdrop');
  const content = document.getElementById('modalContent');
  if (!backdrop || !content) return;
  content.innerHTML = html;
  backdrop.classList.remove('hidden');
  lucide.createIcons();
}
window.openModal = openModal;

function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  if (backdrop) backdrop.classList.add('hidden');
}
window.closeModal = closeModal;

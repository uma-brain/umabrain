'use strict';
// 画面「レース履歴」(見た目のHTML、検索・絞り込み・削除)

// ---- この画面の見た目(HTML) ----
document.getElementById('tab-history').innerHTML = `
      <div class="wood-panel rounded-3xl p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 class="text-lg font-extrabold text-turf-dark flex items-center gap-2">
            <i data-lucide="book-open" class="w-5 h-5"></i> レース履歴・データ蓄積
          </h2>
          <div class="flex flex-wrap gap-2">
            <input id="historySearch" type="text" oninput="renderHistory()" placeholder="レース名・馬名で検索..." class="bg-white border-2 border-wood-tan rounded-xl px-3 py-1.5 text-xs font-bold">
            <select id="historyFilterGrade" onchange="renderHistory()" class="bg-white border-2 border-wood-tan rounded-xl px-2.5 py-1.5 text-xs font-bold">
              <option value="ALL">全グレード</option>
              <option value="G1">G1</option>
              <option value="G2">G2</option>
              <option value="G3">G3</option>
              <option value="OP/その他">OP/その他</option>
            </select>
            <select id="historyFilterStatus" onchange="renderHistory()" class="bg-white border-2 border-wood-tan rounded-xl px-2.5 py-1.5 text-xs font-bold">
              <option value="ALL">全ステータス</option>
              <option value="HIT">的中あり</option>
              <option value="MISS">不的中</option>
              <option value="PENDING">観戦待ち</option>
            </select>
          </div>
        </div>

        <div id="historyList" class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- JSで描画 -->
        </div>
      </div>
    `;

function renderHistory() {
  const listEl = document.getElementById('historyList');
  if (!listEl) return;

  const q = (document.getElementById('historySearch')?.value || '').trim().toLowerCase();
  const gradeFilter = document.getElementById('historyFilterGrade')?.value || 'ALL';
  const statusFilter = document.getElementById('historyFilterStatus')?.value || 'ALL';

  const filtered = [...state.races]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .filter(r => {
      if (gradeFilter !== 'ALL') {
        if (gradeFilter === 'OP/その他') {
          if (['G1', 'G2', 'G3'].includes(r.grade)) return false;
        } else if (r.grade !== gradeFilter) {
          return false;
        }
      }
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (q) {
        const inRace = `${r.name} ${r.venue} ${r.distance}`.toLowerCase().includes(q);
        const inHorses = (r.horses || []).some(h => `${h.name} ${h.jockey}`.toLowerCase().includes(q));
        if (!inRace && !inHorses) return false;
      }
      return true;
    });

  if (filtered.length === 0) {
    listEl.innerHTML = '<div class="col-span-full bg-white rounded-2xl border border-wood-tan p-8 text-center text-xs text-wood-brown">条件に一致するレース履歴がありません。</div>';
    return;
  }

  listEl.innerHTML = filtered.map(r => {
    const invest = (r.tickets || []).reduce((s, t) => s + (parseInt(t.totalAmount) || 0), 0);
    const payout = (r.tickets || []).reduce((s, t) => s + (parseInt(t.payout) || 0), 0);
    const roi = invest > 0 ? Math.round((payout / invest) * 100) : 0;
    const statusBadge = r.status === 'HIT'
      ? '<span class="bg-amber-400 text-wood-dark text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">🎉 的中</span>'
      : r.status === 'MISS'
      ? '<span class="bg-slate-200 text-slate-600 text-[11px] font-bold px-2.5 py-0.5 rounded-full">不的中</span>'
      : '<span class="bg-turf-light text-turf-dark text-[11px] font-bold px-2.5 py-0.5 rounded-full">観戦待ち</span>';

    const top3Html = r.result && Array.isArray(r.result.top3) && r.result.top3.length >= 3
      ? `<div class="flex flex-wrap items-center gap-1.5 mt-2">
              ${r.result.top3.slice(0, 3).map((num, idx) => {
            const h = (r.horses || []).find(x => parseInt(x.num) === parseInt(num));
            const waku = h ? (parseInt(h.waku) || calcDefaultWaku(num, r.totalHorses || 18)) : calcDefaultWaku(num, r.totalHorses || 18);
            return `<span class="inline-flex items-center gap-1 bg-wood-cream border border-wood-tan rounded-lg px-1.5 py-0.5 text-[11px] font-bold"><span class="text-wood-brown">${idx + 1}着</span><span class="w-4 h-4 rounded flex items-center justify-center text-[10px] font-extrabold ${getWakuClass(waku)}">${num}</span><span>${h ? escapeChatHtml(h.name) : `${num}番`}</span></span>`;
          }).join('')}
            </div>`
      : '';

    return `
          <div class="bg-white rounded-2xl border-2 border-wood-tan p-4 flex flex-col justify-between space-y-3 hover:border-turf transition shadow-2xs">
            <div>
              <div class="flex items-center justify-between gap-2 mb-1">
                <div class="flex items-center gap-1.5 text-[11px] font-bold text-wood-brown">
                  <span>${escapeChatHtml(r.date || '')}</span>
                  <span class="bg-wood-beige px-2 py-0.5 rounded-md text-wood-dark">${escapeChatHtml(r.venue || '')} ${escapeChatHtml(r.distance || '')}</span>
                  <span class="bg-turf-dark text-white px-2 py-0.5 rounded-md">${escapeChatHtml(r.grade || '')}</span>
                </div>
                ${statusBadge}
              </div>
              <h3 class="text-base font-extrabold text-wood-dark">${escapeChatHtml(r.name)}</h3>
              ${top3Html}
              <div class="grid grid-cols-3 gap-2 mt-3 bg-wood-cream/70 rounded-xl p-2 text-center border border-wood-beige">
                <div>
                  <div class="text-[10px] text-wood-brown font-bold">投資</div>
                  <div class="text-xs font-extrabold text-wood-dark">¥${invest.toLocaleString()}</div>
                </div>
                <div>
                  <div class="text-[10px] text-wood-brown font-bold">払戻</div>
                  <div class="text-xs font-extrabold text-turf-dark">¥${payout.toLocaleString()}</div>
                </div>
                <div>
                  <div class="text-[10px] text-wood-brown font-bold">回収率</div>
                  <div class="text-xs font-extrabold ${roi >= 100 ? 'text-amber-600' : 'text-wood-brown'}">${roi}%</div>
                </div>
              </div>
            </div>
            <div class="flex items-center justify-between gap-2 pt-2 border-t border-wood-beige">
              <div class="flex gap-1.5">
                <button onclick="openRaceFromHistory('${r.id}', 'predict')" class="bg-turf-light hover:bg-turf-soft text-turf-dark text-xs font-bold px-3 py-1.5 rounded-xl transition">
                  予想・結果編集
                </button>
                <button onclick="openRaceFromHistory('${r.id}', 'watch')" class="bg-wood-cream hover:bg-wood-beige text-wood-dark border border-wood-tan text-xs font-bold px-3 py-1.5 rounded-xl transition">
                  馬券編集・観戦
                </button>
              </div>
              <button onclick="deleteRaceById('${r.id}')" class="text-wood-tan hover:text-red-500 p-1.5 transition" title="このレースを削除">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        `;
  }).join('');
  lucide.createIcons();
}
window.renderHistory = renderHistory;

window.openRaceFromHistory = function(raceId, tabName) {
  state.activeRaceId = raceId;
  state.watchFilterHorse = null;
  saveActiveRaceId();
  switchTab(tabName);
};

window.deleteRaceById = function(raceId) {
  const target = state.races.find(r => r.id === raceId);
  if (!target) return;
  openModal(`
        <div class="space-y-4">
          <h3 class="text-base font-extrabold text-red-600 flex items-center gap-2">
            <i data-lucide="alert-triangle" class="w-5 h-5"></i> レースを削除しますか？
          </h3>
          <p class="text-xs text-wood-dark leading-relaxed">
            「<strong>${escapeChatHtml(target.name)}</strong>」の予想データ・馬券・会話履歴を削除します。この操作は元に戻せません。
          </p>
          <div class="flex gap-2">
            <button onclick="closeModal()" class="w-1/2 bg-white border border-wood-tan text-wood-dark font-bold text-xs py-2.5 rounded-xl">キャンセル</button>
            <button onclick="executeDeleteRace('${raceId}')" class="w-1/2 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs py-2.5 rounded-xl">削除する</button>
          </div>
        </div>
      `);
};

window.executeDeleteRace = async function(raceId) {
  state.races = state.races.filter(r => r.id !== raceId);
  if (state.activeRaceId === raceId) {
    state.activeRaceId = state.races[0]?.id || null;
  }
  closeModal();
  await saveState();
  renderAll();
  showToast('レースを削除しました', 'info');
};

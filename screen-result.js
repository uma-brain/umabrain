'use strict';
// 画面「AI予想ブレイン」内の レース結果・答え合わせ表示と、結果の手入力

function renderRaceResult() {
  const race = getActiveRace();
  const area = document.getElementById('raceResultArea');
  if (!area) return;

  if (!race || !race.result || !Array.isArray(race.result.top3) || race.result.top3.length < 3) {
    area.innerHTML = `
          <div class="h-full flex flex-col items-center justify-center text-center py-8 space-y-2">
            <div class="w-12 h-12 rounded-2xl bg-wood-cream border border-wood-tan flex items-center justify-center text-2xl">🏁</div>
            <p class="text-xs font-extrabold text-wood-dark">まだレース結果が登録されていません</p>
            <p class="text-[11px] text-wood-brown max-w-xs leading-relaxed">
              レース終了後に「AI結果取得＆分析」または「結果入力・編集」から1〜3着と払戻を登録すると、自動で的中判定＆答え合わせが行われます。
            </p>
          </div>
        `;
    return;
  }

  const top3 = race.result.top3;
  const totalH = race.totalHorses || 18;
  const podiumHtml = top3.slice(0, 3).map((num, idx) => {
    const h = (race.horses || []).find(x => parseInt(x.num) === parseInt(num));
    const waku = h ? (parseInt(h.waku) || calcDefaultWaku(num, totalH)) : calcDefaultWaku(num, totalH);
    const rankColors = [
      'bg-amber-400 text-wood-dark',
      'bg-slate-300 text-slate-800',
      'bg-orange-300 text-wood-dark'
    ];
    return `
          <div class="flex items-center justify-between bg-wood-cream/70 border border-wood-tan rounded-xl px-3 py-2">
            <div class="flex items-center gap-2">
              <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-lg ${rankColors[idx]}">${idx + 1}着</span>
              <span class="w-6 h-6 rounded-md flex items-center justify-center text-xs font-extrabold ${getWakuClass(waku)}">${num}</span>
              <div>
                <div class="text-xs font-extrabold text-wood-dark">${h ? escapeChatHtml(h.name) : `${num}番`}</div>
                <div class="text-[10px] text-wood-brown">${h ? escapeChatHtml(h.jockey || '') : ''}${h && h.time ? ` / ${escapeChatHtml(h.time)}` : ''}</div>
              </div>
            </div>
            ${h && h.mark ? `<span class="text-xs font-extrabold px-2 py-0.5 rounded-lg bg-white border border-wood-tan text-turf-dark">印: ${h.mark}</span>` : ''}
          </div>
        `;
  }).join('');

  const rankedHorses = (race.horses || []).filter(h => typeof h.rank === 'number').sort((a, b) => a.rank - b.rank);
  const standingsHtml = rankedHorses.length > 0 ? `
        <div class="pt-1">
          <button onclick="toggleFullStandings()" class="text-[11px] font-extrabold text-turf-dark hover:underline flex items-center gap-1">
            <i data-lucide="list-ordered" class="w-3.5 h-3.5"></i> 全${rankedHorses.length}頭の公式着順一覧を表示 / 非表示
          </button>
          <div id="fullStandingsList" class="hidden mt-2 max-h-48 overflow-y-auto rounded-xl border border-wood-tan divide-y divide-wood-beige text-[11px]">
            ${rankedHorses.map(h => {
          const waku = parseInt(h.waku) || calcDefaultWaku(h.num, totalH);
          return `
                <div class="flex items-center justify-between px-2.5 py-1.5 bg-white">
                  <div class="flex items-center gap-1.5">
                    <span class="font-extrabold w-6 text-wood-brown">${h.rank}着</span>
                    <span class="w-5 h-5 rounded flex items-center justify-center text-[10px] font-extrabold ${getWakuClass(waku)}">${h.num}</span>
                    <span class="font-bold text-wood-dark">${escapeChatHtml(h.name)}</span>
                    <span class="text-[10px] text-wood-brown">(${escapeChatHtml(h.jockey || '-')})</span>
                  </div>
                  <span class="font-mono text-[10px] text-slate-500">${escapeChatHtml(h.time || '')}</span>
                </div>
              `;
        }).join('')}
          </div>
        </div>
      ` : '';

  const suggestedHtml = race.result.suggestedRule ? `
        <div class="bg-amber-50 border-2 border-amber-300 rounded-xl p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-amber-900 flex items-center gap-1">
              <i data-lucide="lightbulb" class="w-3.5 h-3.5"></i> AIからの新ルール提案
            </span>
            <button onclick="addSuggestedRule()" class="bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition">
              マイルールに追加
            </button>
          </div>
          <div class="text-xs font-extrabold text-wood-dark">${escapeChatHtml(race.result.suggestedRule.title || '')}</div>
          <p class="text-[11px] text-wood-brown leading-relaxed">${escapeChatHtml(race.result.suggestedRule.desc || '')}</p>
        </div>
      ` : '';

  area.innerHTML = `
        <div class="space-y-2">${podiumHtml}</div>
        ${race.result.payoutText ? `
          <div class="bg-turf-light/70 border border-turf-soft rounded-xl px-3 py-2 text-xs text-turf-dark font-bold">
            💰 公式払戻：${escapeChatHtml(race.result.payoutText)}
          </div>
        ` : ''}
        ${race.result.review ? `
          <div class="bg-wood-cream/60 border border-wood-tan rounded-xl p-3">
            <div class="text-[11px] font-extrabold text-wood-brown mb-1">📝 振り返り・ロジック検証</div>
            <p class="text-xs text-wood-dark leading-relaxed whitespace-pre-wrap">${escapeChatHtml(race.result.review)}</p>
          </div>
        ` : ''}
        ${renderSourcesHTML(race.result.sources)}
        ${suggestedHtml}
        ${standingsHtml}
      `;
  lucide.createIcons();
}

window.toggleFullStandings = function() {
  const el = document.getElementById('fullStandingsList');
  if (el) el.classList.toggle('hidden');
};

window.openManualResultModal = function() {
  const race = getActiveRace();
  if (!race) return;
  const horses = getSelectableHorses(race);
  const top3 = race.result?.top3 || ['', '', ''];
  const optionsHtml = (selectedNum) =>
    '<option value="">選択</option>' +
    horses.map(h => `<option value="${h.num}" ${parseInt(selectedNum)===h.num?'selected':''}>${h.num}番 ${escapeChatHtml(h.name)}</option>`).join('');

  const ticketsHtml = (race.tickets || []).map((t, idx) => {
    const statusVal = t.isHit === true ? 'HIT' : t.isHit === false ? 'MISS' : 'PENDING';
    return `
          <div class="bg-white border border-wood-tan rounded-xl p-2.5 space-y-1.5">
            <div class="text-[11px] font-extrabold text-wood-dark">${idx + 1}. ${escapeChatHtml(t.type)}（${escapeChatHtml(t.method)} / ¥${(t.totalAmount || 0).toLocaleString()}）</div>
            <div class="grid grid-cols-2 gap-2">
              <select id="resTicketStatus_${t.id}" class="bg-wood-cream border border-wood-tan rounded-lg px-2 py-1 text-xs font-bold">
                <option value="PENDING" ${statusVal === 'PENDING' ? 'selected' : ''}>自動判定/未確定</option>
                <option value="HIT" ${statusVal === 'HIT' ? 'selected' : ''}>🎉 的中</option>
                <option value="MISS" ${statusVal === 'MISS' ? 'selected' : ''}>不的中</option>
              </select>
              <input id="resTicketPayout_${t.id}" type="number" min="0" step="10" value="${t.payout || 0}" placeholder="払戻(円)" class="bg-wood-cream border border-amber-300 rounded-lg px-2 py-1 text-xs font-extrabold text-amber-800">
            </div>
          </div>
        `;
  }).join('');

  openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark">レース結果の入力・編集</h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-3">
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">1着</label>
              <select id="manualRes1" class="w-full bg-white border-2 border-amber-300 rounded-xl px-2 py-1.5 text-xs font-bold">${optionsHtml(top3[0])}</select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">2着</label>
              <select id="manualRes2" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2 py-1.5 text-xs font-bold">${optionsHtml(top3[1])}</select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">3着</label>
              <select id="manualRes3" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2 py-1.5 text-xs font-bold">${optionsHtml(top3[2])}</select>
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">公式払戻メモ</label>
            <input id="manualResPayout" type="text" value="${escapeChatHtml(race.result?.payoutText || '')}" placeholder="例：三連複 1-2-3 (12,340円)" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-1.5 text-xs">
          </div>
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">振り返りメモ</label>
            <textarea id="manualResReview" rows="3" placeholder="ロジックの的中点や今後の課題など" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs">${escapeChatHtml(race.result?.review || '')}</textarea>
          </div>
          ${ticketsHtml ? `
            <div class="space-y-2 pt-2 border-t border-wood-beige">
              <div class="text-xs font-extrabold text-turf-dark">購入馬券ごとの的中・払戻設定</div>
              ${ticketsHtml}
            </div>
          ` : ''}
          <div class="flex gap-2 pt-2">
            ${race.result ? `<button onclick="clearRaceResult()" class="w-1/3 bg-white border border-wood-tan text-wood-brown font-bold text-xs py-2.5 rounded-xl">観戦待ちに戻す</button>` : ''}
            <button onclick="saveManualResult()" class="flex-1 bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl shadow">結果を保存する</button>
          </div>
        </div>
      `);
};

window.saveManualResult = async function() {
  const race = getActiveRace();
  if (!race) return;
  const r1 = parseInt(document.getElementById('manualRes1')?.value);
  const r2 = parseInt(document.getElementById('manualRes2')?.value);
  const r3 = parseInt(document.getElementById('manualRes3')?.value);
  if (!r1 || !r2 || !r3) return showToast('1着〜3着の馬番を選択してください', 'error');

  const payoutText = (document.getElementById('manualResPayout')?.value || '').trim();
  const review = (document.getElementById('manualResReview')?.value || '').trim();
  race.result = {
    top3: [r1, r2, r3],
    payoutText,
    review,
    suggestedRule: race.result?.suggestedRule || null
  };

  (race.tickets || []).forEach(t => {
    const stVal = document.getElementById(`resTicketStatus_${t.id}`)?.value;
    const payVal = Math.max(0, parseInt(document.getElementById(`resTicketPayout_${t.id}`)?.value) || 0);
    t.payout = payVal;
    if (stVal === 'HIT' || payVal > 0) {
      t.isHit = true;
    } else if (stVal === 'MISS') {
      t.isHit = false;
    } else {
      t.isHit = checkTicketHit(t, race.result.top3, race);
    }
  });

  syncRaceStatusFromResultAndTickets(race);
  closeModal();
  await saveState();
  renderAll();
  showToast('レース結果と馬券の収支を保存しました！');
};

window.clearRaceResult = async function() {
  const race = getActiveRace();
  if (!race) return;
  race.result = null;
  (race.tickets || []).forEach(t => {
    t.isHit = null;
    t.payout = 0;
  });
  syncRaceStatusFromResultAndTickets(race);
  closeModal();
  await saveState();
  renderAll();
  showToast('レースを観戦待ち状態に戻しました', 'info');
};

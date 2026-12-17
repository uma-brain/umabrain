'use strict';
// AI提案買い目の確認モーダルと、馬券ボードへの登録

function buildProposedTicketLegsPreviewHTML(t, race) {
  const totalH = race?.totalHorses || 18;
  return (t.legs || []).map((leg, i) => {
    const badges = leg.map(num => {
      if (t.type === '枠連') {
        return `<span class="inline-flex items-center gap-1 bg-white border border-wood-tan rounded-md px-1.5 py-0.5 text-[11px] font-bold"><span class="w-4 h-4 rounded flex items-center justify-center text-[10px] font-extrabold ${getWakuClass(num)}">${num}</span>${num}枠</span>`;
      }
      const h = (race?.horses || []).find(x => parseInt(x.num) === parseInt(num));
      const waku = h ? h.waku : calcDefaultWaku(num, totalH);
      return `<span class="inline-flex items-center gap-1 bg-white border border-wood-tan rounded-md pr-1.5 pl-0.5 py-0.5 text-[11px] font-bold"><span class="w-4 h-4 rounded flex items-center justify-center text-[10px] font-extrabold ${getWakuClass(waku)}">${num}</span><span class="text-wood-dark">${h ? h.name : `${num}番`}</span></span>`;
    }).join('');
    const label = t.legs.length > 1 ? `<span class="text-[10px] font-bold text-wood-brown">${i + 1}列目:</span>` : '';
    return `<div class="flex flex-wrap items-center gap-1">${label}${badges}</div>`;
  }).join('');
}

async function registerProposedTicketsToBoard(proposedList) {
  const race = getActiveRace();
  if (!race || !Array.isArray(proposedList) || proposedList.length === 0) return 0;
  if (!race.tickets) race.tickets = [];

  let addedCount = 0;
  proposedList.forEach((pt, idx) => {
    const unit = Math.max(100, parseInt(pt.unitAmount, 10) || 100);
    const combos = expandTicketCombinations(pt.type, pt.method, pt.legs);
    const pts = combos.length || pt.points || 1;
    const newTicket = {
      id: `t-ai-${Date.now()}-${idx}`,
      type: pt.type,
      method: pt.method,
      legs: pt.legs.map(l => [...l]),
      points: pts,
      unitAmount: unit,
      totalAmount: pts * unit,
      payout: 0,
      isHit: null,
      memo: pt.memo || 'AIブレイン提案'
    };
    if (race.result && Array.isArray(race.result.top3) && race.result.top3.length >= 3) {
      newTicket.isHit = checkTicketHit(newTicket, race.result.top3, race);
    }
    race.tickets.push(newTicket);
    addedCount++;
  });

  syncRaceStatusFromResultAndTickets(race);
  await saveState();
  renderAll();
  return addedCount;
}

let pendingModalProposal = null;

window.openProposedTicketsConfirmModal = function(tickets, sourceLabel = 'AIブレイン') {
  const race = getActiveRace();
  if (!race || !tickets || tickets.length === 0) return;
  pendingModalProposal = { tickets: JSON.parse(JSON.stringify(tickets)), sourceLabel };

  const cardsHtml = tickets.map((t, idx) => `
        <div class="bg-white border-2 border-turf-soft rounded-2xl p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" id="modalPropCheck_${idx}" checked onchange="recalcModalProposalTotal()" class="w-4 h-4 accent-emerald-700 rounded">
              <span class="bg-turf-dark text-white text-[11px] font-extrabold px-2 py-0.5 rounded-md">${t.type}</span>
              <span class="text-xs font-bold text-wood-brown">${t.method}（${t.points}点）</span>
            </label>
            <div class="flex items-center gap-1">
              <span class="text-[11px] text-wood-brown font-bold">1点¥</span>
              <input type="number" id="modalPropUnit_${idx}" value="${t.unitAmount}" step="100" min="100" oninput="recalcModalProposalTotal()" class="w-20 bg-wood-cream border border-wood-tan rounded-lg px-2 py-0.5 text-xs font-extrabold text-right">
            </div>
          </div>
          <div class="space-y-1 bg-wood-cream/60 p-2 rounded-xl">${buildProposedTicketLegsPreviewHTML(t, race)}</div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-wood-brown truncate max-w-[220px]">📝 ${t.memo || ''}</span>
            <span class="font-extrabold text-turf-dark">小計: ¥<span id="modalPropSub_${idx}">${(t.points * t.unitAmount).toLocaleString()}</span></span>
          </div>
        </div>
      `).join('');

  openModal(`
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-extrabold text-turf-dark flex items-center gap-2">
            <i data-lucide="ticket-plus" class="w-5 h-5 text-amber-500"></i>
            馬券＆観戦ボードに反映しますか？
          </h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <p class="text-xs text-wood-brown mb-3 leading-relaxed">
          ${sourceLabel}が以下の買い目案を提案しました！<br>
          内容と1点あたりの金額を確認して、反映する場合は下のボタンを押してください。
        </p>
        <div class="space-y-2.5 mb-4">${cardsHtml}</div>
        <div class="bg-turf-light rounded-xl px-3.5 py-2.5 mb-4 flex items-center justify-between text-xs font-extrabold text-turf-dark">
          <span>反映予定の合計金額</span>
          <span class="text-base">¥<span id="modalPropGrandTotal">0</span></span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button onclick="declineModalProposal()" class="bg-white hover:bg-wood-beige text-wood-dark border-2 border-wood-tan font-bold text-xs py-2.5 rounded-xl transition">
            今は反映しない
          </button>
          <button onclick="confirmModalProposal(false)" class="bg-turf-dark hover:bg-turf text-white font-extrabold text-xs py-2.5 rounded-xl shadow transition">
            はい、自動登録する
          </button>
        </div>
        <button onclick="confirmModalProposal(true)" class="w-full mt-2 bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs py-2.5 rounded-xl shadow transition flex items-center justify-center gap-1.5">
          <i data-lucide="binoculars" class="w-4 h-4"></i> 登録して「馬券＆観戦ボード」を見る
        </button>
      `);
  recalcModalProposalTotal();
};

window.recalcModalProposalTotal = function() {
  if (!pendingModalProposal) return;
  let grand = 0;
  pendingModalProposal.tickets.forEach((t, idx) => {
    const chk = document.getElementById(`modalPropCheck_${idx}`);
    const unitEl = document.getElementById(`modalPropUnit_${idx}`);
    const subEl = document.getElementById(`modalPropSub_${idx}`);
    const unit = Math.max(100, parseInt(unitEl?.value, 10) || 100);
    const sub = t.points * unit;
    if (subEl) subEl.textContent = sub.toLocaleString();
    if (chk && chk.checked) grand += sub;
  });
  const grandEl = document.getElementById('modalPropGrandTotal');
  if (grandEl) grandEl.textContent = grand.toLocaleString();
};

window.declineModalProposal = function() {
  pendingModalProposal = null;
  closeModal();
  showToast('馬券案の反映を見送りました（後からでも反映できます）', 'info');
};

window.confirmModalProposal = async function(goToWatchTab = false) {
  if (!pendingModalProposal) return;
  const selected = [];
  pendingModalProposal.tickets.forEach((t, idx) => {
    const chk = document.getElementById(`modalPropCheck_${idx}`);
    const unitEl = document.getElementById(`modalPropUnit_${idx}`);
    if (chk && chk.checked) {
      selected.push({
        ...t,
        unitAmount: Math.max(100, parseInt(unitEl?.value, 10) || t.unitAmount || 100)
      });
    }
  });
  if (selected.length === 0) {
    return showToast('反映する馬券案を1つ以上チェックしてください', 'error');
  }
  const race = getActiveRace();
  const count = await registerProposedTicketsToBoard(selected);
  if (race && race.proposedTickets && pendingModalProposal.sourceLabel === '全頭自動分析') {
    race.proposedTicketsStatus = 'accepted';
    await saveState();
    renderAll();
  }
  pendingModalProposal = null;
  closeModal();
  showToast(`${count}件の馬券を「馬券＆観戦ボード」に自動登録しました！`);
  if (goToWatchTab) switchTab('watch');
};

window.acceptChatProposal = async function(chatIdx, goToWatchTab = false) {
  const race = getActiveRace();
  const chat = race?.chats?.[chatIdx];
  if (!chat || !chat.proposedTickets || chat.proposedTickets.length === 0) return;
  const count = await registerProposedTicketsToBoard(chat.proposedTickets);
  chat.proposalStatus = 'accepted';
  await saveState();
  renderAll();
  showToast(`${count}件の馬券案を「馬券＆観戦ボード」に自動登録しました！`);
  if (goToWatchTab) switchTab('watch');
};

window.declineChatProposal = async function(chatIdx) {
  const race = getActiveRace();
  const chat = race?.chats?.[chatIdx];
  if (!chat) return;
  chat.proposalStatus = 'declined';
  await saveState();
  renderChat();
  showToast('今回の買い目案は見送りました', 'info');
};

window.openChatProposalInModal = function(chatIdx) {
  const race = getActiveRace();
  const chat = race?.chats?.[chatIdx];
  if (!chat || !chat.proposedTickets) return;
  openProposedTicketsConfirmModal(chat.proposedTickets, 'AIブレイン相談室');
};

window.openSummaryProposalInModal = function() {
  const race = getActiveRace();
  if (!race || !race.proposedTickets || race.proposedTickets.length === 0) return;
  openProposedTicketsConfirmModal(race.proposedTickets, '全頭自動分析');
};

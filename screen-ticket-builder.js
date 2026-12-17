'use strict';
// 画面「馬券＆観戦ボード」内の 馬券ビルダー(買い目を組んで登録)

// ==================== 馬券ビルダー＆観戦ボード ====================
let builderSelections = { leg1: [], leg2: [], leg3: [] };

// 共通：馬（または枠）ボタン選択UIのHTMLを生成（全頭を常に表示）
function renderLegsPickerHTML(type, method, selectionsObj, toggleFnName, race) {
  const labels = getLegLabels(type, method);
  const isWakuren = (type === '枠連');
  const selectableHorses = getSelectableHorses(race);

  return labels.map((label, idx) => {
    const key = `leg${idx + 1}`;
    const selected = selectionsObj[key] || [];
    let buttonsHtml = '';

    if (isWakuren) {
      buttonsHtml = [1, 2, 3, 4, 5, 6, 7, 8].map(w => {
        const isSel = selected.includes(w);
        return `
              <button type="button" onclick="${toggleFnName}('${key}', ${w})"
                class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition border ${isSel ? 'bg-turf-dark text-white border-turf-dark shadow-sm ring-2 ring-turf/40' : 'bg-white text-wood-dark border-wood-tan hover:bg-turf-light'}">
                <span class="w-5 h-5 rounded text-[11px] flex items-center justify-center font-extrabold ${getWakuClass(w)}">${w}</span>
                <span>${w}枠</span>
              </button>
            `;
      }).join('');
    } else {
      buttonsHtml = selectableHorses.map(h => {
        const isSel = selected.includes(h.num);
        const hasRealName = h.name && h.name !== `${h.num}番`;
        const markBadge = h.mark && h.mark !== '消' ? `<span class="text-[10px] opacity-90">${h.mark}</span>` : '';
        return `
              <button type="button" onclick="${toggleFnName}('${key}', ${h.num})"
                class="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition border ${isSel ? 'bg-turf-dark text-white border-turf-dark shadow-sm ring-2 ring-turf/40' : 'bg-white text-wood-dark border-wood-tan hover:bg-turf-light'}">
                <span class="w-5 h-5 rounded text-[10px] flex items-center justify-center font-extrabold shrink-0 ${getWakuClass(h.waku)}">${h.num}</span>
                ${markBadge}
                <span class="truncate max-w-[82px]">${hasRealName ? h.name : `${h.num}番`}</span>
              </button>
            `;
      }).join('');
    }

    return `
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block text-[11px] font-bold text-wood-dark">${label} <span class="text-turf-dark">(${selected.length}${isWakuren ? '枠' : '頭'}選択)</span></label>
              ${selected.length > 0 ? `<button type="button" onclick="${toggleFnName}('${key}', 'CLEAR')" class="text-[10px] text-wood-brown hover:text-red-500 font-bold">クリア</button>` : ''}
            </div>
            <div class="flex flex-wrap gap-1.5 p-2 bg-wood-cream rounded-xl border border-wood-tan">
              ${buttonsHtml}
            </div>
          </div>
        `;
  }).join('');
}

window.updateRaceTotalHorses = async function(val) {
  const race = getActiveRace();
  if (!race) return;
  race.totalHorses = parseInt(val) || 18;
  await saveState();
  updateTicketBuilderUI();
};

window.updateTicketBuilderUI = function() {
  const type = document.getElementById('ticketType').value;
  const method = document.getElementById('ticketMethod').value;
  const container = document.getElementById('ticketLegsContainer');
  const race = getActiveRace();
  if (!race) return;

  const totalSel = document.getElementById('builderTotalHorses');
  if (totalSel) {
    const maxReg = (race.horses || []).reduce((m, h) => Math.max(m, parseInt(h.num) || 0), 0);
    totalSel.value = String(Math.max(parseInt(race.totalHorses) || 18, maxReg, 8));
  }

  container.innerHTML = renderLegsPickerHTML(type, method, builderSelections, 'toggleBuilderHorse', race);
  recalcTicketPoints();
};

window.toggleBuilderHorse = function(legKey, num) {
  if (num === 'CLEAR') {
    builderSelections[legKey] = [];
  } else {
    const arr = builderSelections[legKey] || [];
    if (arr.includes(num)) {
      builderSelections[legKey] = arr.filter(n => n !== num);
    } else {
      builderSelections[legKey] = [...arr, num];
    }
  }
  updateTicketBuilderUI();
};

window.recalcTicketPoints = function() {
  const type = document.getElementById('ticketType').value;
  const method = document.getElementById('ticketMethod').value;
  const unit = parseInt(document.getElementById('ticketUnitAmount').value) || 100;
  const combos = expandTicketCombinations(type, method, [builderSelections.leg1, builderSelections.leg2, builderSelections.leg3]);
  const pts = combos.length;

  document.getElementById('calcPoints').textContent = pts;
  document.getElementById('calcTotal').textContent = (pts * unit).toLocaleString();
  return { pts, total: pts * unit };
};

window.addTicketToRace = async function() {
  const race = getActiveRace();
  if (!race) return;
  const { pts, total } = recalcTicketPoints();
  if (pts <= 0) return showToast('組み合わせが1点以上になるように馬を選択してください', 'error');

  const type = document.getElementById('ticketType').value;
  const method = document.getElementById('ticketMethod').value;
  const unit = parseInt(document.getElementById('ticketUnitAmount').value) || 100;
  const memo = (document.getElementById('ticketMemoInput')?.value || '').trim();

  const labelCount = getLegLabels(type, method).length;
  const legs = [];
  for (let i = 1; i <= labelCount; i++) {
    legs.push([...(builderSelections[`leg${i}`] || [])]);
  }

  const newTicket = {
    id: 't-' + Date.now(),
    type, method, legs,
    points: pts,
    unitAmount: unit,
    totalAmount: total,
    payout: 0,
    isHit: null,
    memo
  };

  if (race.result && Array.isArray(race.result.top3) && race.result.top3.length >= 3) {
    newTicket.isHit = checkTicketHit(newTicket, race.result.top3, race);
  }

  if (!race.tickets) race.tickets = [];
  race.tickets.push(newTicket);
  syncRaceStatusFromResultAndTickets(race);

  builderSelections = { leg1: [], leg2: [], leg3: [] };
  if (document.getElementById('ticketMemoInput')) document.getElementById('ticketMemoInput').value = '';
  await saveState();
  renderAll();
  showToast(`${type}（${pts}点 / ¥${total.toLocaleString()}）を登録しました！`);
};

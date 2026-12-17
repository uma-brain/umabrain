'use strict';
// 登録済み馬券の編集・削除モーダル

// ==================== 馬券編集モーダル（過去の馬券も自在に編集） ====================
let editTicketState = { ticketId: null, leg1: [], leg2: [], leg3: [] };

window.openEditTicketModal = function(ticketId) {
  const race = getActiveRace();
  if (!race) return;
  const ticket = (race.tickets || []).find(t => t.id === ticketId);
  if (!ticket) return;

  editTicketState = {
    ticketId: ticket.id,
    leg1: [...((ticket.legs && ticket.legs[0]) || [])],
    leg2: [...((ticket.legs && ticket.legs[1]) || [])],
    leg3: [...((ticket.legs && ticket.legs[2]) || [])]
  };

  const statusVal = ticket.isHit === true ? 'HIT' : ticket.isHit === false ? 'MISS' : 'PENDING';
  const ticketTypes = ['三連複', '三連単', '馬連', '馬単', 'ワイド', '枠連', '単勝', '複勝'];
  const methods = ['フォーメーション', '軸1頭流し', '軸2頭流し', 'ボックス', '通常'];

  openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark flex items-center gap-2">
            <i data-lucide="pencil" class="w-4 h-4"></i> 馬券を編集する
          </h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-3">
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">券種</label>
              <select id="editTicketType" onchange="updateEditTicketUI()" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
                ${ticketTypes.map(t => `<option value="${t}" ${ticket.type===t?'selected':''}>${t}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">買い方</label>
              <select id="editTicketMethod" onchange="updateEditTicketUI()" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
                ${methods.map(m => `<option value="${m}" ${ticket.method===m?'selected':''}>${m}</option>`).join('')}
              </select>
            </div>
          </div>

          <div id="editTicketLegsContainer" class="space-y-2.5"></div>

          <div class="grid grid-cols-3 gap-2 pt-2 border-t border-wood-beige">
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">1点金額(円)</label>
              <input id="editTicketUnit" type="number" step="100" min="100" value="${ticket.unitAmount || 100}" oninput="recalcEditTicketPoints()" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-1.5 text-sm font-bold">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">点数(自動/調整可)</label>
              <input id="editTicketPoints" type="number" min="1" value="${ticket.points || 1}" oninput="recalcEditTicketPoints(true)" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-1.5 text-sm font-bold">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">合計投資(円)</label>
              <input id="editTicketTotal" type="number" step="100" min="100" value="${ticket.totalAmount || 100}" class="w-full bg-turf-light border-2 border-turf-soft rounded-xl px-2.5 py-1.5 text-sm font-extrabold text-turf-dark">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2 pt-2 border-t border-wood-beige">
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">的中ステータス</label>
              <select id="editTicketStatus" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
                <option value="PENDING" ${statusVal === 'PENDING' ? 'selected' : ''}>観戦待ち</option>
                <option value="HIT" ${statusVal === 'HIT' ? 'selected' : ''}>🎉 的中</option>
                <option value="MISS" ${statusVal === 'MISS' ? 'selected' : ''}>不的中</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">払戻金額(円)</label>
              <input id="editTicketPayout" type="number" step="10" min="0" value="${ticket.payout || 0}" class="w-full bg-white border-2 border-amber-300 rounded-xl px-2.5 py-1.5 text-sm font-extrabold text-amber-700">
            </div>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-wood-brown mb-1">メモ</label>
            <input id="editTicketMemo" type="text" value="${ticket.memo || ''}" placeholder="狙いや買い目のメモ" class="w-full bg-white border border-wood-tan rounded-xl px-3 py-1.5 text-xs">
          </div>

          <div class="flex gap-2 pt-1">
            <button onclick="closeModal()" class="w-1/3 bg-white border border-wood-tan text-wood-dark font-bold text-sm py-2.5 rounded-xl">キャンセル</button>
            <button onclick="saveEditedTicket()" class="w-2/3 bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl shadow">変更を保存する</button>
          </div>
        </div>
      `);

  updateEditTicketUI(true);
};

window.updateEditTicketUI = function(preserveManualTotals = false) {
  const race = getActiveRace();
  if (!race) return;
  const type = document.getElementById('editTicketType').value;
  const method = document.getElementById('editTicketMethod').value;
  const container = document.getElementById('editTicketLegsContainer');
  container.innerHTML = renderLegsPickerHTML(type, method, editTicketState, 'toggleEditTicketHorse', race);
  if (!preserveManualTotals) {
    recalcEditTicketPoints(false);
  }
};

window.toggleEditTicketHorse = function(legKey, num) {
  if (num === 'CLEAR') {
    editTicketState[legKey] = [];
  } else {
    const arr = editTicketState[legKey] || [];
    if (arr.includes(num)) {
      editTicketState[legKey] = arr.filter(n => n !== num);
    } else {
      editTicketState[legKey] = [...arr, num];
    }
  }
  updateEditTicketUI(false);
};

window.recalcEditTicketPoints = function(fromPointsInput = false) {
  const type = document.getElementById('editTicketType').value;
  const method = document.getElementById('editTicketMethod').value;
  const unit = parseInt(document.getElementById('editTicketUnit').value) || 100;
  const ptsEl = document.getElementById('editTicketPoints');
  const totalEl = document.getElementById('editTicketTotal');

  let pts = parseInt(ptsEl.value) || 0;
  if (!fromPointsInput) {
    const combos = expandTicketCombinations(type, method, [editTicketState.leg1, editTicketState.leg2, editTicketState.leg3]);
    if (combos.length > 0) {
      pts = combos.length;
      ptsEl.value = pts;
    }
  }
  if (pts > 0) {
    totalEl.value = pts * unit;
  }
};

window.saveEditedTicket = async function() {
  const race = getActiveRace();
  if (!race) return;
  const ticket = (race.tickets || []).find(t => t.id === editTicketState.ticketId);
  if (!ticket) return;

  const type = document.getElementById('editTicketType').value;
  const method = document.getElementById('editTicketMethod').value;
  const unit = Math.max(100, parseInt(document.getElementById('editTicketUnit').value) || 100);
  const pts = Math.max(1, parseInt(document.getElementById('editTicketPoints').value) || 1);
  const total = Math.max(100, parseInt(document.getElementById('editTicketTotal').value) || (pts * unit));
  const statusVal = document.getElementById('editTicketStatus').value;
  const payout = Math.max(0, parseInt(document.getElementById('editTicketPayout').value) || 0);
  const memo = document.getElementById('editTicketMemo').value.trim();

  const labelCount = getLegLabels(type, method).length;
  const legs = [];
  for (let i = 1; i <= labelCount; i++) {
    legs.push([...(editTicketState[`leg${i}`] || [])]);
  }
  if (legs.flat().length === 0) {
    return showToast('少なくとも1頭（または1枠）以上選択してください', 'error');
  }

  ticket.type = type;
  ticket.method = method;
  ticket.legs = legs;
  ticket.unitAmount = unit;
  ticket.points = pts;
  ticket.totalAmount = total;
  ticket.payout = payout;
  ticket.isHit = statusVal === 'HIT' ? true : statusVal === 'MISS' ? false : null;
  if (payout > 0 && ticket.isHit !== true) {
    ticket.isHit = true;
  }
  ticket.memo = memo;

  syncRaceStatusFromResultAndTickets(race);
  closeModal();
  await saveState();
  renderAll();
  showToast('馬券の内容を更新しました！');
};

window.deleteTicket = async function(ticketId) {
  const race = getActiveRace();
  if (!race) return;
  race.tickets = (race.tickets || []).filter(t => t.id !== ticketId);
  syncRaceStatusFromResultAndTickets(race);
  await saveState();
  renderAll();
  showToast('馬券を削除しました', 'info');
};

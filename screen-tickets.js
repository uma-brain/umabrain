'use strict';
// 画面「馬券＆観戦ボード」(見た目のHTML、購入馬券一覧・応援馬)

// ---- この画面の見た目(HTML) ----
document.getElementById('tab-watch').innerHTML = `
      <!-- 観戦モード：応援馬ハイライトバー -->
      <div class="wood-panel rounded-3xl p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 class="text-lg font-extrabold text-turf-dark flex items-center gap-2">
              <i data-lucide="binoculars" class="w-5 h-5"></i> レース観戦ボード（応援馬ハイライト）
            </h2>
            <p class="text-xs text-wood-brown">馬をタップすると、その馬が絡んでいる購入馬券だけハイライト表示されます！</p>
          </div>
          <button id="clearFilterHorseBtn" onclick="setWatchFilterHorse(null)" class="hidden text-xs font-bold bg-wood-dark text-white px-3 py-1.5 rounded-xl">
            絞り込み解除
          </button>
        </div>

        <!-- 応援馬カード一覧 -->
        <div id="cheeringHorsesList" class="flex flex-wrap gap-2.5">
          <!-- JSで描画 -->
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- 左側：購入馬券一覧（観戦専用ビュー） -->
        <div class="lg:col-span-7 wood-panel rounded-3xl p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 class="text-sm font-extrabold text-wood-dark flex items-center gap-2">
              <i data-lucide="tickets" class="w-4 h-4 text-turf-dark"></i> このレースの購入馬券一覧
            </h3>
            <div class="flex items-center gap-2">
              <div class="text-xs font-bold bg-white px-3 py-1 rounded-xl border border-wood-tan">
                投資: <span id="watchTotalInvest" class="text-wood-dark text-sm">¥0</span>
              </div>
              <div class="text-xs font-bold bg-turf-light px-3 py-1 rounded-xl border border-turf-soft">
                払戻: <span id="watchTotalPayout" class="text-turf-dark text-sm">¥0</span>
              </div>
            </div>
          </div>
          <div id="watchTicketsList" class="space-y-3">
            <!-- JSで描画 -->
          </div>
        </div>

        <!-- 右側：全券種対応 馬券ビルダー -->
        <div class="lg:col-span-5 wood-panel rounded-3xl p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2 mb-3">
            <h3 class="text-sm font-extrabold text-turf-dark flex items-center gap-2">
              <i data-lucide="plus-square" class="w-4 h-4"></i> 馬券を登録する（全券種・全頭対応）
            </h3>
            <div class="flex items-center gap-1 text-[11px] font-bold text-wood-brown">
              <span>頭数:</span>
              <select id="builderTotalHorses" onchange="updateRaceTotalHorses(this.value)" class="bg-white border border-wood-tan rounded-lg px-1.5 py-0.5 text-xs font-bold text-wood-dark">
                <option value="18">18頭</option>
                <option value="17">17頭</option>
                <option value="16">16頭</option>
                <option value="15">15頭</option>
                <option value="14">14頭</option>
                <option value="13">13頭</option>
                <option value="12">12頭</option>
                <option value="11">11頭</option>
                <option value="10">10頭</option>
                <option value="9">9頭</option>
                <option value="8">8頭</option>
              </select>
            </div>
          </div>

          <div class="space-y-3 bg-white p-4 rounded-2xl border border-wood-tan">
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[11px] font-bold text-wood-brown mb-1">券種</label>
                <select id="ticketType" onchange="updateTicketBuilderUI()" class="w-full border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold bg-wood-cream">
                  <option value="三連複">三連複</option>
                  <option value="三連単">三連単</option>
                  <option value="馬連">馬連</option>
                  <option value="馬単">馬単</option>
                  <option value="ワイド">ワイド</option>
                  <option value="枠連">枠連</option>
                  <option value="単勝">単勝</option>
                  <option value="複勝">複勝</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-wood-brown mb-1">買い方</label>
                <select id="ticketMethod" onchange="updateTicketBuilderUI()" class="w-full border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold bg-wood-cream">
                  <option value="フォーメーション">フォーメーション</option>
                  <option value="軸1頭流し">軸1頭流し</option>
                  <option value="軸2頭流し">軸2頭流し</option>
                  <option value="ボックス">ボックス</option>
                  <option value="通常">通常（1点）</option>
                </select>
              </div>
            </div>

            <!-- 馬選択エリア -->
            <div id="ticketLegsContainer" class="space-y-2.5">
              <!-- JSで1列目/2列目/3列目の選択UIを描画 -->
            </div>

            <!-- 金額設定＆自動計算 -->
            <div class="grid grid-cols-2 gap-2 pt-2 border-t border-wood-beige">
              <div>
                <label class="block text-[11px] font-bold text-wood-brown mb-1">1点あたり金額(円)</label>
                <input id="ticketUnitAmount" type="number" step="100" min="100" value="100" oninput="recalcTicketPoints()" class="w-full border-2 border-wood-tan rounded-xl px-3 py-1.5 text-sm font-bold">
              </div>
              <div class="bg-turf-light rounded-xl p-2 flex flex-col justify-center items-end">
                <span class="text-[11px] font-bold text-turf-dark"><span id="calcPoints">0</span> 点</span>
                <span class="text-sm font-extrabold text-turf-dark">計 ¥<span id="calcTotal">0</span></span>
              </div>
            </div>

            <div>
              <label class="block text-[11px] font-bold text-wood-brown mb-1">メモ（任意）</label>
              <input id="ticketMemoInput" type="text" placeholder="例：◎プルヴィナル軸の本線" class="w-full border border-wood-tan rounded-xl px-3 py-1.5 text-xs">
            </div>

            <button onclick="addTicketToRace()" class="w-full bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl shadow transition flex items-center justify-center gap-2">
              <i data-lucide="check-circle" class="w-4 h-4"></i> 馬券を登録する
            </button>
          </div>
        </div>
      </div>
    `;

window.setWatchFilterHorse = function(num) {
  state.watchFilterHorse = (state.watchFilterHorse === num) ? null : num;
  renderWatchBoard();
};

function renderWatchBoard() {
  const race = getActiveRace();
  const cheeringEl = document.getElementById('cheeringHorsesList');
  const ticketsEl = document.getElementById('watchTicketsList');
  const clearBtn = document.getElementById('clearFilterHorseBtn');
  const investEl = document.getElementById('watchTotalInvest');
  const payoutEl = document.getElementById('watchTotalPayout');

  if (!race) {
    if (cheeringEl) cheeringEl.innerHTML = '<p class="text-xs text-wood-brown">対象レースを選択してください。</p>';
    if (ticketsEl) ticketsEl.innerHTML = '<p class="text-xs text-wood-brown">購入馬券がありません。</p>';
    if (investEl) investEl.textContent = '¥0';
    if (payoutEl) payoutEl.textContent = '¥0';
    return;
  }

  const tickets = race.tickets || [];
  const totalH = race.totalHorses || 18;
  const totalInvest = tickets.reduce((s, t) => s + (parseInt(t.totalAmount) || 0), 0);
  const totalPayout = tickets.reduce((s, t) => s + (parseInt(t.payout) || 0), 0);
  if (investEl) investEl.textContent = `¥${totalInvest.toLocaleString()}`;
  if (payoutEl) payoutEl.textContent = `¥${totalPayout.toLocaleString()}`;

  // 応援馬リストを集計（購入馬券に含まれる馬をカウント）
  const horseCounts = new Map();
  tickets.forEach(t => {
    if (t.type === '枠連') return;
    const uniqueNums = new Set((t.legs || []).flat().map(n => parseInt(n)).filter(n => !isNaN(n)));
    uniqueNums.forEach(num => {
      horseCounts.set(num, (horseCounts.get(num) || 0) + 1);
    });
  });

  const cheeringNums = Array.from(horseCounts.keys()).sort((a, b) => (horseCounts.get(b) - horseCounts.get(a)) || (a - b));
  if (clearBtn) clearBtn.classList.toggle('hidden', state.watchFilterHorse === null);

  if (cheeringEl) {
    if (cheeringNums.length === 0) {
      cheeringEl.innerHTML = '<p class="text-xs text-wood-brown">右のフォームから馬券を登録すると、ここに応援馬バッジが並びます🐴</p>';
    } else {
      cheeringEl.innerHTML = cheeringNums.map(num => {
        const h = (race.horses || []).find(x => parseInt(x.num) === num);
        const waku = h ? (parseInt(h.waku) || calcDefaultWaku(num, totalH)) : calcDefaultWaku(num, totalH);
        const isSelected = state.watchFilterHorse === num;
        const mark = h && h.mark && h.mark !== '消' ? `<span class="text-[11px] font-extrabold ${isSelected ? 'text-amber-300' : 'text-turf-dark'}">${h.mark}</span>` : '';
        return `
              <button onclick="setWatchFilterHorse(${num})"
                class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl border-2 text-xs font-extrabold transition shadow-2xs ${
              isSelected
                ? 'bg-turf-dark text-white border-turf-dark scale-[1.03]'
                : 'bg-white text-wood-dark border-wood-tan hover:bg-turf-light'
            }">
                <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-extrabold ${getWakuClass(waku)}">${num}</span>
                ${mark}
                <span>${h ? escapeChatHtml(h.name) : `${num}番`}</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? 'bg-white/20 text-white' : 'bg-wood-beige text-wood-brown'}">${horseCounts.get(num)}件</span>
              </button>
            `;
      }).join('');
    }
  }

  // 馬券一覧を描画
  if (ticketsEl) {
    const filteredTickets = state.watchFilterHorse === null
      ? tickets
      : tickets.filter(t => {
          if (t.type === '枠連') return false;
          return (t.legs || []).flat().map(Number).includes(state.watchFilterHorse);
        });

    if (filteredTickets.length === 0) {
      ticketsEl.innerHTML = `
            <div class="bg-white rounded-2xl border border-wood-tan p-6 text-center space-y-1.5">
              <p class="text-xs font-bold text-wood-dark">${tickets.length === 0 ? 'まだ購入馬券が登録されていません' : '選択中の応援馬が含まれる馬券はありません'}</p>
              <p class="text-[11px] text-wood-brown">右側の「馬券を登録する」から追加するか、AI予想ブレインの提案から自動登録できます🐴</p>
            </div>
          `;
    } else {
      ticketsEl.innerHTML = filteredTickets.map((t, idx) => {
        const statusBadge = t.isHit === true
          ? `<span class="bg-amber-400 text-wood-dark text-[11px] font-extrabold px-2 py-0.5 rounded-full">🎉 的中 +¥${(t.payout || 0).toLocaleString()}</span>`
          : t.isHit === false
          ? `<span class="bg-slate-200 text-slate-600 text-[11px] font-bold px-2 py-0.5 rounded-full">不的中</span>`
          : `<span class="bg-turf-light text-turf-dark text-[11px] font-bold px-2 py-0.5 rounded-full">観戦待ち</span>`;

        const cardBorder = t.isHit === true
          ? 'border-amber-400 bg-amber-50/40'
          : state.watchFilterHorse !== null
          ? 'border-turf bg-turf-light/30'
          : 'border-wood-tan bg-white';

        const legsHtml = (t.legs || []).map((leg, legIdx) => {
          const labels = getLegLabels(t.type, t.method);
          const legLabel = labels[legIdx] || `${legIdx + 1}列目`;
          const badges = (leg || []).map(num => {
            if (t.type === '枠連') {
              return `<span class="inline-flex items-center gap-1 bg-white border border-wood-tan rounded-lg px-2 py-0.5 text-xs font-extrabold"><span class="w-5 h-5 rounded flex items-center justify-center text-[11px] ${getWakuClass(num)}">${num}</span>${num}枠</span>`;
            }
            const h = (race.horses || []).find(x => parseInt(x.num) === parseInt(num));
            const waku = h ? (parseInt(h.waku) || calcDefaultWaku(num, totalH)) : calcDefaultWaku(num, totalH);
            const isHighlight = state.watchFilterHorse === parseInt(num);
            return `
                  <span class="inline-flex items-center gap-1 rounded-lg pr-2 pl-1 py-0.5 text-xs font-extrabold border ${
                isHighlight
                  ? 'bg-amber-100 border-amber-400 ring-2 ring-amber-300'
                  : 'bg-wood-cream/70 border-wood-tan'
              }">
                    <span class="w-5 h-5 rounded flex items-center justify-center text-[11px] font-extrabold ${getWakuClass(waku)}">${num}</span>
                    <span class="text-wood-dark">${h ? escapeChatHtml(h.name) : `${num}番`}</span>
                  </span>
                `;
          }).join('');
          return `
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] font-bold text-wood-brown min-w-[52px]">${legLabel}:</span>
                  ${badges}
                </div>
              `;
        }).join('');

        return `
              <div class="rounded-2xl border-2 p-3.5 space-y-2.5 shadow-2xs transition ${cardBorder}">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="bg-turf-dark text-white text-xs font-extrabold px-2.5 py-0.5 rounded-lg">${escapeChatHtml(t.type)}</span>
                    <span class="text-xs font-bold text-wood-brown">${escapeChatHtml(t.method)}</span>
                    ${statusBadge}
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button onclick="openEditTicketModal('${t.id}')" class="bg-wood-cream hover:bg-wood-beige text-wood-dark border border-wood-tan text-[11px] font-bold px-2.5 py-1 rounded-lg transition flex items-center gap-1">
                      <i data-lucide="pencil" class="w-3 h-3"></i> 編集
                    </button>
                    <button onclick="deleteTicket('${t.id}')" class="text-wood-tan hover:text-red-500 p-1 rounded-lg transition" title="削除">
                      <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                  </div>
                </div>
                <div class="space-y-1.5 bg-white/80 rounded-xl p-2.5 border border-wood-beige">${legsHtml}</div>
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                  <span class="text-[11px] text-wood-brown truncate max-w-[260px]">${t.memo ? `📝 ${escapeChatHtml(t.memo)}` : ''}</span>
                  <div class="font-extrabold text-wood-dark">
                    ${t.points}点×¥${(t.unitAmount || 100).toLocaleString()} ＝ <span class="text-turf-dark text-sm">¥${(t.totalAmount || 0).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            `;
      }).join('');
    }
  }

  updateTicketBuilderUI();
  lucide.createIcons();
}

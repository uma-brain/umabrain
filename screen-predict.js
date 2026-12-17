'use strict';
// 画面「AI予想ブレイン」(見た目のHTML、出走馬テーブル、レース切替)

// ---- この画面の見た目(HTML) ----
document.getElementById('tab-predict').innerHTML = `
      <!-- AI検索＆取り込みコントロールパネル -->
      <div class="wood-panel rounded-3xl p-4 sm:p-6">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h2 class="text-lg font-extrabold text-turf-dark flex items-center gap-2">
              <i data-lucide="sparkles" class="w-5 h-5 text-amber-500"></i>
              JRA公式AI検索 ＆ 全頭自動診断
            </h2>
            <p class="text-xs text-wood-brown mt-0.5">現在のマイルール（<span id="activeRuleCountText" class="font-bold text-turf-dark">5件</span>）を使って、JRA公式基準の出馬表・過去実績を検索＆分析します。</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button onclick="runAISearchAndAnalyze()" class="bg-turf-dark hover:bg-turf text-white font-bold text-sm px-4 py-2.5 rounded-2xl shadow-md transition flex items-center gap-2">
              <i data-lucide="search" class="w-4 h-4"></i> JRA公式情報をAI検索＆全頭分析
            </button>
            <button onclick="openImportModal()" class="bg-white hover:bg-turf-light text-turf-dark border-2 border-turf font-bold text-xs px-3 py-2 rounded-2xl transition flex items-center gap-1.5">
              <i data-lucide="file-up" class="w-4 h-4"></i> コピペ / 画像から取込
            </button>
          </div>
        </div>

        <!-- AI分析サマリー＆推奨買い目 -->
        <div id="aiSummaryBox" class="hidden bg-turf-light/80 border-2 border-turf-soft rounded-2xl p-4 mb-4">
          <!-- 下書き(まだ保存していないAI分析)のお知らせ -->
          <div id="aiDraftBar" class="hidden draft-bar"></div>
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-extrabold text-turf-dark flex items-center gap-1.5">
              <i data-lucide="bot" class="w-4 h-4"></i> AIブレイン総評 ＆ 推奨買い目案
            </span>
            <span id="aiSummaryDate" class="text-[11px] text-wood-brown"></span>
          </div>
          <p id="aiSummaryText" class="text-sm text-wood-dark leading-relaxed whitespace-pre-wrap"></p>
          <!-- 検索ONの時の出典リンク -->
          <div id="aiSummarySources"></div>
          <!-- AI提案買い目の反映確認エリア -->
          <div id="aiSummaryProposalArea" class="hidden mt-3 pt-3 border-t border-turf-soft"></div>
        </div>

        <!-- 出走馬リスト＆印・評価テーブル -->
        <div class="flex items-center justify-between mb-2 mt-4">
          <h3 class="text-sm font-extrabold text-wood-dark flex items-center gap-1.5">
            <i data-lucide="list-ordered" class="w-4 h-4 text-turf-dark"></i> 出走馬・ロジック評価一覧
          </h3>
          <button onclick="openAddHorseModal()" class="text-xs font-bold text-turf-dark hover:underline flex items-center gap-1">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i> 馬を手動追加
          </button>
        </div>

        <div class="overflow-x-auto rounded-2xl border border-wood-tan bg-white">
          <table class="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr class="bg-wood-beige text-wood-dark text-xs font-extrabold border-b border-wood-tan">
                <th class="py-2.5 px-3 w-16 text-center">枠/番</th>
                <th class="py-2.5 px-3 w-20 text-center">印</th>
                <th class="py-2.5 px-3 w-44">馬名 / 騎手</th>
                <th class="py-2.5 px-3 w-16 text-center">スコア</th>
                <th class="py-2.5 px-3">ロジック別評価・メモ</th>
                <th class="py-2.5 px-3 w-16 text-center">操作</th>
              </tr>
            </thead>
            <tbody id="horsesTableBody" class="divide-y divide-wood-beige text-sm">
              <!-- JSで描画 -->
            </tbody>
          </table>
        </div>
      </div>

      <!-- 下段2カラム：AIブレイン相談チャット ＆ レース結果答え合わせ -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- 会話型AIブレイン相談パネル -->
        <div class="wood-panel rounded-3xl p-4 sm:p-5 flex flex-col h-[440px]">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-extrabold text-turf-dark flex items-center gap-2">
              <i data-lucide="message-circle-heart" class="w-4 h-4"></i> AIブレイン相談室
            </h3>
            <span class="text-[11px] text-wood-brown bg-white px-2 py-0.5 rounded-full border border-wood-tan">ルール連動中</span>
          </div>
          <div id="chatMessages" class="flex-1 overflow-y-auto space-y-2.5 pr-1 mb-3">
            <!-- チャット履歴 -->
          </div>
          <div class="flex flex-wrap gap-1.5 mb-2">
            <button onclick="sendQuickChat('この競馬場・コースの特徴と狙い目は？')" class="text-[11px] bg-white hover:bg-turf-light text-turf-dark border border-turf-soft px-2.5 py-1 rounded-full transition">コース特徴は？</button>
            <button onclick="sendQuickChat('実質1着理論や過去実績から穴馬を1頭挙げて')" class="text-[11px] bg-white hover:bg-turf-light text-turf-dark border border-turf-soft px-2.5 py-1 rounded-full transition">穴馬を教えて</button>
            <button onclick="sendQuickChat('おすすめの三連複フォーメーションを提案して')" class="text-[11px] bg-white hover:bg-turf-light text-turf-dark border border-turf-soft px-2.5 py-1 rounded-full transition">三連複の買い目案</button>
          </div>
          <form onsubmit="handleChatSubmit(event)" class="flex gap-2">
            <input id="chatInput" type="text" placeholder="例：14番と18番はどう評価する？" class="flex-1 bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-turf">
            <button type="submit" class="bg-turf-dark hover:bg-turf text-white px-4 py-2 rounded-xl font-bold text-sm transition flex items-center gap-1">
              <i data-lucide="send" class="w-4 h-4"></i>
            </button>
          </form>
        </div>

        <!-- レース結果のAI自動取得＆答え合わせ分析 -->
        <div class="wood-panel rounded-3xl p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-sm font-extrabold text-wood-dark flex items-center gap-2">
                <i data-lucide="trophy" class="w-4 h-4 text-amber-500"></i> レース結果 ＆ AI答え合わせ
              </h3>
              <div class="flex gap-1.5">
                <button onclick="runAIResultReview()" class="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-sm transition flex items-center gap-1">
                  <i data-lucide="wand-2" class="w-3.5 h-3.5"></i> AI結果取得＆分析
                </button>
                <button onclick="openManualResultModal()" class="bg-white hover:bg-wood-beige text-wood-dark border border-wood-tan text-xs font-bold px-2.5 py-1.5 rounded-xl transition flex items-center gap-1">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i> 結果入力・編集
                </button>
              </div>
            </div>

            <!-- 結果表示エリア -->
            <div id="raceResultArea" class="bg-white rounded-2xl border border-wood-tan p-4 space-y-3 min-h-[280px]">
              <!-- JSで描画 -->
            </div>
          </div>
        </div>
      </div>
    `;

function renderRaceSelector() {
  const sel = document.getElementById('raceSelector');
  if (state.races.length === 0) {
    sel.innerHTML = '<option value="">レースがありません</option>';
    document.getElementById('activeRaceMeta').textContent = '';
    return;
  }
  sel.innerHTML = state.races.map(r => `<option value="${r.id}" ${r.id===state.activeRaceId?'selected':''}>${r.name}</option>`).join('');
  const race = getActiveRace();
  if (race) {
    document.getElementById('activeRaceMeta').textContent = `${race.date} | ${race.venue} ${race.distance} | ${race.grade}`;
  }
}

function renderPredictTab() {
  const race = getActiveRace();
  const tbody = document.getElementById('horsesTableBody');
  const sumBox = document.getElementById('aiSummaryBox');

  if (!race) {
    tbody.innerHTML = '<tr><td colspan="6" class="p-8 text-center text-wood-brown text-xs">「新規レース作成」からレースを登録しましょう🐴</td></tr>';
    sumBox.classList.add('hidden');
    return;
  }

  const draftBar = document.getElementById('aiDraftBar');
  if (draftBar) {
    draftBar.classList.toggle('hidden', !race.isDraft);
    draftBar.innerHTML = race.isDraft ? `
          <span>📝 下書き（まだ保存されていません）。このレースの分析結果と変更は「履歴に保存」で保存されます。</span>
          <button onclick="saveDraftToHistory('${race.id}')" class="bg-turf-dark hover:bg-turf text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1">
            <i data-lucide="save" class="w-3.5 h-3.5"></i> 履歴に保存
          </button>` : '';
  }

  if (race.aiSummary || race.isDraft) {
    sumBox.classList.remove('hidden');
    document.getElementById('aiSummaryText').textContent = race.aiSummary || '';
    document.getElementById('aiSummarySources').innerHTML = renderSourcesHTML(race.aiSources);
    const propArea = document.getElementById('aiSummaryProposalArea');
    if (propArea) {
      if (Array.isArray(race.proposedTickets) && race.proposedTickets.length > 0) {
        propArea.classList.remove('hidden');
        const isAccepted = race.proposedTicketsStatus === 'accepted';
        propArea.innerHTML = `
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs font-extrabold text-turf-dark flex items-center gap-1.5">
                  <i data-lucide="ticket" class="w-4 h-4 text-amber-500"></i>
                  <span>AI推奨買い目案（${race.proposedTickets.length}件）${isAccepted ? '：反映済み' : '：馬券＆観戦ボードに反映できます'}</span>
                </div>
                <button onclick="openSummaryProposalInModal()" class="bg-turf-dark hover:bg-turf text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1">
                  <i data-lucide="plus-circle" class="w-3.5 h-3.5"></i> ${isAccepted ? 'もう一度確認・追加する' : '馬券＆観戦ボードに反映するか確認する'}
                </button>
              </div>
            `;
      } else {
        propArea.classList.add('hidden');
        propArea.innerHTML = '';
      }
    }
  } else {
    sumBox.classList.add('hidden');
  }

  if (!race.horses || race.horses.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="p-8 text-center text-wood-brown text-xs">まだ出走馬が登録されていません。「JRA公式情報をAI検索＆全頭分析」または「コピペ / 画像から取込」で登録しましょう🐴</td></tr>';
  } else {
    const markOptions = ['◎', '○', '▲', '△', '☆', '消'];
    const sortedHorses = race.horses.map((h, origIdx) => ({ ...h, _origIdx: origIdx }))
      .sort((a, b) => (parseInt(a.num) || 99) - (parseInt(b.num) || 99));

    tbody.innerHTML = sortedHorses.map((h) => {
      const waku = parseInt(h.waku) || calcDefaultWaku(h.num, race.totalHorses || 18);
      const isCut = h.mark === '消';
      const isLemaire = (h.jockey || '').includes('ルメール');
      const rankBadge = typeof h.rank === 'number'
        ? `<span class="inline-block ml-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${h.rank === 1 ? 'bg-amber-400 text-wood-dark' : h.rank <= 3 ? 'bg-turf-soft text-turf-dark' : 'bg-wood-beige text-wood-brown'}">${h.rank}着</span>`
        : '';

      return `
            <tr class="hover:bg-turf-light/40 transition ${isCut ? 'opacity-60 bg-slate-50/50' : ''}">
              <td class="py-2.5 px-3 text-center">
                <div class="inline-flex items-center justify-center w-7 h-7 rounded-lg font-extrabold text-xs shadow-xs ${getWakuClass(waku)}">${h.num}</div>
              </td>
              <td class="py-2.5 px-3 text-center">
                <select onchange="updateHorseMark(${h._origIdx}, this.value)" class="bg-wood-cream border border-wood-tan rounded-lg px-1.5 py-1 text-xs font-extrabold text-wood-dark focus:outline-none focus:border-turf">
                  ${markOptions.map(m => `<option value="${m}" ${h.mark===m?'selected':''}>${m}</option>`).join('')}
                </select>
              </td>
              <td class="py-2.5 px-3">
                <div class="font-extrabold text-wood-dark flex items-center flex-wrap gap-0.5">
                  <span>${h.name}</span>${rankBadge}
                </div>
                <div class="text-[11px] text-wood-brown flex items-center gap-1 mt-0.5">
                  <span class="${isLemaire ? 'bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-bold' : ''}">${h.jockey || '未定'}${isLemaire ? ' ★' : ''}</span>
                  ${h.time ? `<span class="text-[10px] text-slate-500 font-mono">${h.time}</span>` : ''}
                </div>
              </td>
              <td class="py-2.5 px-3 text-center">
                <span class="text-xs font-extrabold ${(h.score || 0) >= 85 ? 'text-turf-dark' : (h.score || 0) >= 70 ? 'text-amber-600' : 'text-wood-brown'}">${h.score ?? '-'}</span>
              </td>
              <td class="py-2.5 px-3 text-xs text-wood-dark leading-relaxed">${h.note || ''}</td>
              <td class="py-2.5 px-3 text-center">
                <button onclick="deleteHorse(${h._origIdx})" class="text-wood-tan hover:text-red-500 p-1 transition" title="削除">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </td>
            </tr>
          `;
    }).join('');
  }

  renderChat();
  renderRaceResult();
}

window.selectRace = function(raceId) {
  if (!raceId) return;
  state.activeRaceId = raceId;
  state.watchFilterHorse = null;
  builderSelections = { leg1: [], leg2: [], leg3: [] };
  saveActiveRaceId();
  renderAll();
};

window.updateHorseMark = async function(origIdx, mark) {
  const race = getActiveRace();
  if (!race || !race.horses[origIdx]) return;
  race.horses[origIdx].mark = mark;
  await saveState();
  renderAll();
};

window.deleteHorse = async function(origIdx) {
  const race = getActiveRace();
  if (!race || !race.horses[origIdx]) return;
  race.horses.splice(origIdx, 1);
  await saveState();
  renderAll();
  showToast('出走馬を削除しました', 'info');
};

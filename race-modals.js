'use strict';
// レース作成・レース編集・出走馬追加のモーダル

window.openNewRaceModal = function() {
  const today = new Date().toISOString().split('T')[0];
  openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark">新規レースを作成</h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-3">
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">レース名</label>
            <input id="newRaceName" type="text" placeholder="例：2026年 有馬記念" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-sm font-bold">
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">開催日</label>
              <input id="newRaceDate" type="date" value="${today}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs font-bold">
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">競馬場</label>
              <select id="newRaceVenue" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs font-bold">
                ${['中山', '阪神', '東京', '京都', '中京', '新潟', '福島', '小倉', '札幌', '函館'].map(v => `<option value="${v}">${v}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">コース・距離</label>
              <input id="newRaceDistance" type="text" value="芝2000m" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">グレード</label>
              <select id="newRaceGrade" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
                <option value="G1">G1</option>
                <option value="G2">G2</option>
                <option value="G3">G3</option>
                <option value="OP/その他">OP/その他</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">出走頭数</label>
              <input id="newRaceTotal" type="number" min="5" max="18" value="18" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
            </div>
          </div>
          <button onclick="createNewRace()" class="w-full bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl shadow">レースを作成する</button>
        </div>
      `);
};

window.createNewRace = async function() {
  const name = (document.getElementById('newRaceName')?.value || '').trim();
  if (!name) return showToast('レース名を入力してください', 'error');
  const newRace = {
    id: 'race-' + Date.now(),
    name,
    date: document.getElementById('newRaceDate')?.value || new Date().toISOString().split('T')[0],
    venue: document.getElementById('newRaceVenue')?.value || '中山',
    distance: document.getElementById('newRaceDistance')?.value || '芝2000m',
    grade: document.getElementById('newRaceGrade')?.value || 'G1',
    totalHorses: Math.min(18, Math.max(5, parseInt(document.getElementById('newRaceTotal')?.value) || 18)),
    status: 'PENDING',
    aiSummary: '',
    horses: [],
    tickets: [],
    result: null,
    chats: [{ role: 'ai', text: `「${name}」を作成しました！「JRA公式情報をAI検索＆全頭分析」ボタンからさっそく予想を始めましょう🐴` }]
  };
  state.races.unshift(newRace);
  state.activeRaceId = newRace.id;
  closeModal();
  await saveState();
  renderAll();
  showToast(`「${name}」を作成しました！`);
};

window.openEditRaceModal = function() {
  const race = getActiveRace();
  if (!race) return;
  openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark">レース情報を編集</h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-3">
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">レース名</label>
            <input id="editRaceName" type="text" value="${escapeChatHtml(race.name)}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-sm font-bold">
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">開催日</label>
              <input id="editRaceDate" type="date" value="${escapeChatHtml(race.date || '')}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs font-bold">
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">競馬場</label>
              <select id="editRaceVenue" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs font-bold">
                ${['中山', '阪神', '東京', '京都', '中京', '新潟', '福島', '小倉', '札幌', '函館'].map(v => `<option value="${v}" ${race.venue===v?'selected':''}>${v}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">距離</label>
              <input id="editRaceDistance" type="text" value="${escapeChatHtml(race.distance || '')}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">グレード</label>
              <select id="editRaceGrade" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
                ${['G1', 'G2', 'G3', 'OP/その他'].map(g => `<option value="${g}" ${race.grade===g?'selected':''}>${g}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">頭数</label>
              <input id="editRaceTotal" type="number" min="5" max="18" value="${race.totalHorses || 18}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
            </div>
          </div>
          <div class="flex gap-2 pt-2">
            <button onclick="deleteRaceById('${race.id}')" class="w-1/3 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold text-xs py-2.5 rounded-xl">削除</button>
            <button onclick="saveEditedRace()" class="w-2/3 bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl">変更を保存</button>
          </div>
        </div>
      `);
};

window.saveEditedRace = async function() {
  const race = getActiveRace();
  if (!race) return;
  const name = (document.getElementById('editRaceName')?.value || '').trim();
  if (!name) return showToast('レース名を入力してください', 'error');
  race.name = name;
  race.date = document.getElementById('editRaceDate')?.value || race.date;
  race.venue = document.getElementById('editRaceVenue')?.value || race.venue;
  race.distance = document.getElementById('editRaceDistance')?.value || race.distance;
  race.grade = document.getElementById('editRaceGrade')?.value || race.grade;
  race.totalHorses = Math.min(18, Math.max(5, parseInt(document.getElementById('editRaceTotal')?.value) || 18));
  closeModal();
  await saveState();
  renderAll();
  showToast('レース情報を更新しました！');
};

window.openAddHorseModal = function() {
  const race = getActiveRace();
  if (!race) return showToast('先にレースを作成してください', 'error');
  const nextNum = Math.min(18, (race.horses || []).reduce((m, h) => Math.max(m, parseInt(h.num) || 0), 0) + 1);
  openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark">出走馬を手動追加</h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-3">
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">馬番</label>
              <input id="addHorseNum" type="number" min="1" max="18" value="${nextNum}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">枠番(任意)</label>
              <input id="addHorseWaku" type="number" min="1" max="8" value="${calcDefaultWaku(nextNum, race.totalHorses || 18)}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">印</label>
              <select id="addHorseMark" class="w-full bg-white border-2 border-wood-tan rounded-xl px-2.5 py-2 text-xs font-bold">
                ${['◎', '○', '▲', '△', '☆', '消'].map(m => `<option value="${m}">${m}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">馬名</label>
              <input id="addHorseName" type="text" placeholder="例：イクイノックス" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs font-bold">
            </div>
            <div>
              <label class="block text-xs font-bold text-wood-brown mb-1">騎手</label>
              <input id="addHorseJockey" type="text" placeholder="例：C.ルメール" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs font-bold">
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">評価メモ</label>
            <input id="addHorseNote" type="text" placeholder="距離適性・急坂実績など" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs">
          </div>
          <button onclick="saveNewHorse()" class="w-full bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl">馬を追加する</button>
        </div>
      `);
};

window.saveNewHorse = async function() {
  const race = getActiveRace();
  if (!race) return;
  const num = parseInt(document.getElementById('addHorseNum')?.value) || 1;
  const waku = parseInt(document.getElementById('addHorseWaku')?.value) || calcDefaultWaku(num, race.totalHorses || 18);
  const name = (document.getElementById('addHorseName')?.value || '').trim();
  if (!name) return showToast('馬名を入力してください', 'error');
  if (!race.horses) race.horses = [];
  race.horses.push({
    waku,
    num,
    name,
    jockey: (document.getElementById('addHorseJockey')?.value || '').trim() || '未定',
    mark: document.getElementById('addHorseMark')?.value || '△',
    score: 75,
    note: (document.getElementById('addHorseNote')?.value || '').trim()
  });
  closeModal();
  await saveState();
  renderAll();
  showToast(`${num}番 ${name} を追加しました！`);
};

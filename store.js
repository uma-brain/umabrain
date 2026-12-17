'use strict';
// アプリ全体のデータ(state)と、保存・読み込みの流れ(保存先の細かい処理は db.js)

// 初期データは defaults.js にあります
const DEFAULT_RULES = UMABRAIN_DEFAULTS.rules;

// 公式サンプルレース(呼ぶたびに新しいコピーを返す)
function getSampleRaces() {
  return JSON.parse(JSON.stringify(UMABRAIN_DEFAULTS.sampleRaces));
}

// すでにクラウドに保存されている古いダミーサンプルデータ（馬名不足・仮馬名）をJRA公式全18頭データへ安全に補完する
// ※ユーザーが編集した馬券・会話履歴・結果・印メモは絶対に消さない
function upgradeLegacySampleRaces(races) {
  const samplesById = new Map(getSampleRaces().map(r => [r.id, r]));
  let upgraded = false;
  const updatedRaces = (races || []).map(r => {
    const official = samplesById.get(r.id);
    if (!official) return r;

    const horses = r.horses || [];
    const hasDummyName = horses.some(h => /サンプル/.test(h.name || '') || /^騎手[A-Z]$/.test(h.jockey || ''));
    const isMissingHorses = horses.length === 0;

    if (hasDummyName || isMissingHorses) {
      upgraded = true;
      const existingHorseByNum = new Map(horses.map(h => [parseInt(h.num), h]));
      const mergedHorses = official.horses.map(oh => {
        const eh = existingHorseByNum.get(parseInt(oh.num));
        if (eh && !/サンプル/.test(eh.name || '')) {
          return { ...oh, mark: eh.mark || oh.mark, note: eh.note || oh.note };
        }
        return oh;
      });
      return {
        ...r,
        horses: mergedHorses,
        result: r.result || official.result,
        tickets: Array.isArray(r.tickets) ? r.tickets : official.tickets,
        chats: Array.isArray(r.chats) ? r.chats : official.chats
      };
    }
    return r;
  });
  return { races: updatedRaces, upgraded };
}

// 以前の保存場所(ブラウザの localStorage)。初回起動時に IndexedDB へ引き継ぐためだけに読みます
const LOCAL_STORAGE_KEY = 'umabrain_persistent_state_v1';

let state = {
  appName: 'ウマブレイン',
  rules: JSON.parse(JSON.stringify(DEFAULT_RULES)),
  races: [],
  activeRaceId: null,
  activeTab: 'predict',
  watchFilterHorse: null,
  updatedAt: null
};

// IndexedDB が使えるかどうか(使えない時は画面上だけで動かし、保存はしません)
let storageReady = false;

function restoreTicketLegs(tickets) {
  return (tickets || []).map(t => ({
    ...t,
    legs: Array.isArray(t.legs)
      ? t.legs.map(leg => Array.isArray(leg)
          ? leg
          : (leg && Array.isArray(leg.nums) ? leg.nums : []))
      : []
  }));
}

// 古い形式(Gemini上のクラウド保存)の ticket.legs({nums:[...]} の並び)を、アプリ内で使う2次元配列へ直す
function restoreRaces(races) {
  return (races || []).map(r => ({
    ...r,
    tickets: restoreTicketLegs(r.tickets),
    proposedTickets: restoreTicketLegs(r.proposedTickets),
    chats: (r.chats || []).map(c => ({
      ...c,
      proposedTickets: c.proposedTickets ? restoreTicketLegs(c.proposedTickets) : undefined
    }))
  }));
}

// 読み込んだレースを画面で使う形にそろえます(AI相談室の会話は保存しないので空にします)
function prepareLoadedRaces(races) {
  return restoreRaces(races).map(r => ({ ...r, chats: [], isDraft: false }));
}

// 保存用のレース(AI相談室の会話と下書き印は保存しない)
function toStoredRace(race) {
  const copy = JSON.parse(JSON.stringify(race));
  delete copy.chats;
  delete copy.isDraft;
  return copy;
}

function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    return {
      appName: data.appName || 'ウマブレイン',
      rules: Array.isArray(data.rules) && data.rules.length > 0 ? data.rules : JSON.parse(JSON.stringify(DEFAULT_RULES)),
      races: Array.isArray(data.races) ? prepareLoadedRaces(data.races) : [],
      activeRaceId: data.activeRaceId || null,
      updatedAt: data.updatedAt || null
    };
  } catch (e) {
    console.warn("LocalStorage load error:", e);
    return null;
  }
}

// ==================== 保存(IndexedDB) ====================
// 今の state を端末に保存します。下書き(isDraft)のレースは「履歴に保存」を押すまで書き込みません
async function saveState() {
  state.updatedAt = new Date().toISOString();
  if (!storageReady) return;
  try {
    await dbSaveAll({
      rules: state.rules || [],
      races: (state.races || []).map(toStoredRace),
      skipIds: (state.races || []).filter(r => r.isDraft).map(r => r.id),
      settings: {
        appName: state.appName || 'ウマブレイン',
        activeRaceId: state.activeRaceId || null,
        updatedAt: state.updatedAt
      }
    });
  } catch (e) {
    console.error("IndexedDB save error:", e);
    showToast('端末への保存に失敗しました。バックアップ保存をおすすめします。', 'error');
  }
}

// 選んでいるレースだけを覚えておきます(レースの中身は書き込みません)
function saveActiveRaceId() {
  if (!storageReady) return;
  dbSetSetting('activeRaceId', state.activeRaceId || null).catch(e => console.warn('activeRaceId save error:', e));
}

// 下書きのレース(AI分析結果)を履歴に保存します
window.saveDraftToHistory = async function(raceId) {
  const race = state.races.find(r => r.id === raceId) || getActiveRace();
  if (!race) return;
  race.isDraft = false;
  await saveState();
  renderAll();
  showToast('AI分析の結果を履歴に保存しました！');
};

// ==================== 起動時の読み込み ====================
async function initStorage() {
  let loaded = null;
  try {
    loaded = await dbLoadAll();
    storageReady = true;
  } catch (e) {
    console.error("IndexedDB open error:", e);
  }

  let needSave = false;
  let migrated = false;
  if (loaded && loaded.settings.initialized) {
    // いつもの起動: IndexedDB から読み込む
    const { races: upgraded, upgraded: changed } = upgradeLegacySampleRaces(prepareLoadedRaces(loaded.races));
    state.appName = loaded.settings.appName || 'ウマブレイン';
    state.rules = loaded.rules.length > 0 ? loaded.rules : JSON.parse(JSON.stringify(DEFAULT_RULES));
    state.races = upgraded;
    state.activeRaceId = loaded.settings.activeRaceId;
    state.updatedAt = loaded.settings.updatedAt || null;
    if (changed) needSave = true;
  } else {
    // はじめての起動: 以前の保存(localStorage)があれば引き継ぐ
    const localSaved = loadFromLocalStorage();
    if (localSaved && localSaved.races.length > 0) {
      const { races: upgraded } = upgradeLegacySampleRaces(localSaved.races);
      state.appName = localSaved.appName || 'ウマブレイン';
      state.rules = localSaved.rules;
      state.races = upgraded;
      state.activeRaceId = localSaved.activeRaceId;
      state.updatedAt = localSaved.updatedAt;
      migrated = true;
    }
    needSave = true;
  }

  if (state.races.length === 0) {
    state.races = getSampleRaces().map(r => ({ ...r, chats: [] }));
    needSave = true;
  }
  if (!state.activeRaceId || !state.races.some(r => r.id === state.activeRaceId)) {
    state.activeRaceId = state.races[0]?.id || null;
  }

  if (needSave && storageReady) {
    await saveState();
    await dbSetSetting('initialized', true);
  }

  await loadAISettings();
  document.getElementById('authStatusText').textContent = storageReady ? '端末に自動保存中' : '保存できません（閲覧のみ）';
  renderAll();
  if (migrated) showToast('以前のデータを新しい保存場所に引き継ぎました！');
  if (!storageReady) showToast('このブラウザでは端末に保存できません。バックアップ保存をご利用ください。', 'error');
}

// 馬券選択用：レースの全頭リスト（1番〜出走頭数まで漏れなく生成）
function getSelectableHorses(race) {
  if (!race) return [];
  const registered = race.horses || [];
  const maxRegistered = registered.reduce((max, h) => Math.max(max, parseInt(h.num) || 0), 0);
  const total = Math.max(parseInt(race.totalHorses) || 18, maxRegistered, 8);
  const map = new Map();
  registered.forEach(h => {
    if (h.num) map.set(parseInt(h.num), h);
  });
  const list = [];
  for (let num = 1; num <= total; num++) {
    if (map.has(num)) {
      const h = map.get(num);
      list.push({
        num,
        waku: parseInt(h.waku) || calcDefaultWaku(num, total),
        name: h.name || `${num}番`,
        mark: h.mark || ''
      });
    } else {
      list.push({
        num,
        waku: calcDefaultWaku(num, total),
        name: `${num}番`,
        mark: ''
      });
    }
  }
  return list;
}

function getActiveRace() {
  return state.races.find(r => r.id === state.activeRaceId) || state.races[0] || null;
}

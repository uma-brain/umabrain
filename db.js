'use strict';
// 端末内データベース(IndexedDB)の読み書き。ブラウザの中にデータを保存する仕組みです。
// 保存場所は3つに分かれています:
//   rules    … マイルール(今のルール一覧)
//   races    … 履歴(1レース1件: レース情報・出走馬評価・馬券・結果・AI総評)
//   settings … 設定(この端末だけのもの。アプリ名・選択中のレース・今後のAPIキーなど)

const DB_NAME = 'umabrain';
const DB_VERSION = 1;
let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('IndexedDB is not available'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('rules')) db.createObjectStore('rules', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('races')) db.createObjectStore('races', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('transaction aborted'));
  });
}

// 保存されている全データを読み込みます(並び順も元どおり)
async function dbLoadAll() {
  const db = await openDB();
  const tx = db.transaction(['rules', 'races', 'settings'], 'readonly');
  const [ruleRecs, raceRecs, settingKeys, settingVals] = await Promise.all([
    reqToPromise(tx.objectStore('rules').getAll()),
    reqToPromise(tx.objectStore('races').getAll()),
    reqToPromise(tx.objectStore('settings').getAllKeys()),
    reqToPromise(tx.objectStore('settings').getAll())
  ]);
  const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
  const settings = {};
  settingKeys.forEach((k, i) => { settings[k] = settingVals[i]; });
  return {
    rules: ruleRecs.sort(byOrder).map(r => r.data),
    races: raceRecs.sort(byOrder).map(r => r.data),
    settings
  };
}

// マイルール・履歴・設定をまとめて保存します
//   rules: ルール一覧(全部入れ替え)
//   races: レース一覧(この一覧に無いレースは削除。skipIds のレースは書き込まず、保存済みの内容を残す)
//   settings: { 名前: 値 } のうち渡したものだけ書き込み
async function dbSaveAll({ rules, races, skipIds = [], settings = {} }) {
  const db = await openDB();
  const tx = db.transaction(['rules', 'races', 'settings'], 'readwrite');
  const done = txDone(tx);
  if (Array.isArray(rules)) {
    const rs = tx.objectStore('rules');
    rs.clear();
    rules.forEach((r, i) => rs.put({ id: String(r.id), order: i, data: r }));
  }
  if (Array.isArray(races)) {
    const store = tx.objectStore('races');
    const keepIds = new Set(races.map(r => String(r.id)));
    const keys = await reqToPromise(store.getAllKeys());
    keys.forEach(k => { if (!keepIds.has(k)) store.delete(k); });
    const skip = new Set(skipIds.map(String));
    races.forEach((r, i) => {
      if (!skip.has(String(r.id))) store.put({ id: String(r.id), order: i, data: r });
    });
  }
  const ss = tx.objectStore('settings');
  Object.entries(settings).forEach(([k, v]) => ss.put(v, k));
  await done;
}

async function dbGetSetting(key) {
  const db = await openDB();
  return reqToPromise(db.transaction('settings', 'readonly').objectStore('settings').get(key));
}

async function dbSetSetting(key, value) {
  const db = await openDB();
  const tx = db.transaction('settings', 'readwrite');
  tx.objectStore('settings').put(value, key);
  await txDone(tx);
}

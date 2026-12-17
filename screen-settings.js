'use strict';
// 設定まわり(アプリ名変更・保存状態画面・JSONバックアップの書き出し/読み込み・公式データ反映)

window.openAppNameModal = function() {
  openModal(`
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-extrabold text-turf-dark">アプリ名を変更</h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-3">
          <input id="appNameInput" type="text" value="${escapeChatHtml(state.appName)}" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-sm font-bold" placeholder="キャッチーなアプリ名を入力">
          <button onclick="saveAppName()" class="w-full bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl">保存する</button>
        </div>
      `);
};

window.saveAppName = async function() {
  const val = (document.getElementById('appNameInput')?.value || '').trim();
  if (!val) return showToast('アプリ名を入力してください', 'error');
  state.appName = val;
  closeModal();
  await saveState();
  renderAll();
  showToast(`アプリ名を「${val}」に変更しました！`);
};

// ==================== 保存状態＆JSONバックアップ ====================
window.openAuthModal = function() {
  openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark flex items-center gap-2">
            <i data-lucide="hard-drive" class="w-5 h-5"></i> 保存 ＆ バックアップ
          </h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-4">
          <div class="bg-turf-light border border-turf-soft rounded-2xl p-3 text-xs text-turf-dark">
            <div class="font-extrabold mb-1">現在の保存状態：端末に自動保存中</div>
            <p class="text-[11px] leading-relaxed">マイルール・履歴（馬券・結果・AI総評）はこの端末のブラウザに自動保存されます。AI相談室の会話は保存されません。</p>
          </div>
${renderAISettingsHTML()}
          <div class="border-t-2 border-dashed border-wood-tan pt-3 space-y-2">
            <div class="text-xs font-extrabold text-wood-dark">📦 履歴の引き継ぎ・バックアップ（JSON）</div>
            <p class="text-[11px] text-wood-brown">別の端末やブラウザへ、マイルール・履歴を丸ごと移せます（APIキーなどの設定は含みません）。</p>
            <div class="grid grid-cols-2 gap-2">
              <button onclick="exportBackupJSON()" class="bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs py-2.5 rounded-xl shadow-2xs flex items-center justify-center gap-1">
                <i data-lucide="download" class="w-3.5 h-3.5"></i> バックアップ保存
              </button>
              <button onclick="triggerImportBackupJSON()" class="bg-white hover:bg-turf-light text-turf-dark border-2 border-turf font-extrabold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1">
                <i data-lucide="upload" class="w-3.5 h-3.5"></i> バックアップ復元
              </button>
            </div>
            <input id="backupFileInput" type="file" accept="application/json,.json" onchange="importBackupJSON(event)" class="hidden">
          </div>
        </div>
      `);
};

window.exportBackupJSON = async function() {
  try {
    // 書き出すのは端末に保存済みのデータです(下書き・AI相談室の会話・APIキーなどの設定は含めません)
    const saved = storageReady ? await dbLoadAll() : null;
    const payload = {
      version: 'umabrain-backup-v1',
      exportedAt: new Date().toISOString(),
      appName: saved ? (saved.settings.appName || state.appName) : state.appName,
      rules: saved ? saved.rules : state.rules,
      races: saved ? saved.races : state.races.filter(r => !r.isDraft).map(toStoredRace),
      activeRaceId: state.activeRaceId
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `umabrain-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('バックアップファイルを保存しました！');
  } catch (e) {
    console.error(e);
    showToast('バックアップの書き出しに失敗しました', 'error');
  }
};

window.triggerImportBackupJSON = function() {
  document.getElementById('backupFileInput')?.click();
};

window.importBackupJSON = function(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || !Array.isArray(parsed.races)) {
        throw new Error('Invalid backup format');
      }
      state.appName = parsed.appName || state.appName;
      if (Array.isArray(parsed.rules) && parsed.rules.length > 0) state.rules = parsed.rules;
      // 古いバックアップ(umabrain-backup-v1)もそのまま読めます。AI相談室の会話は読み込みません
      state.races = prepareLoadedRaces(parsed.races);
      state.activeRaceId = parsed.activeRaceId && state.races.some(r => r.id === parsed.activeRaceId)
        ? parsed.activeRaceId
        : (state.races[0]?.id || null);
      closeModal();
      await saveState();
      renderAll();
      showToast('バックアップから馬券・履歴・マイルールを復元しました！');
    } catch (e) {
      console.error(e);
      showToast('バックアップファイルの読み込みに失敗しました', 'error');
    }
  };
  reader.readAsText(file);
};

// 公式サンプルデータを安全に反映（ユーザーの馬券・会話履歴・カスタムレースは絶対に消さない）
window.loadSampleData = async function(safeMerge = true) {
  const officialSamples = getSampleRaces();
  if (!safeMerge || state.races.length === 0) {
    state.races = officialSamples;
    state.activeRaceId = state.races[0]?.id || null;
  } else {
    const existingMap = new Map(state.races.map(r => [r.id, r]));
    officialSamples.forEach(sample => {
      if (existingMap.has(sample.id)) {
        const cur = existingMap.get(sample.id);
        const curHorseMap = new Map((cur.horses || []).map(h => [parseInt(h.num), h]));
        cur.horses = sample.horses.map(sh => {
          const eh = curHorseMap.get(parseInt(sh.num));
          return eh && !/サンプル/.test(eh.name || '')
            ? { ...sh, mark: eh.mark || sh.mark, note: eh.note || sh.note }
            : sh;
        });
        if (!cur.result && sample.result) cur.result = sample.result;
      } else {
        state.races.push(sample);
      }
    });
  }
  await saveState();
  renderAll();
  showToast('JRA公式データを安全に反映しました（馬券・会話履歴は保持されています）！');
};

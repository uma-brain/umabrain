'use strict';
// AI設定(Gemini の APIキー・モデル名・検索ON/OFF・接続テスト)。保存画面の中に表示します
// ※設定はこの端末だけに保存し、バックアップの書き出しには入れません

function renderAISettingsHTML() {
  const s = aiSettings;
  const options = AI_MODEL_SUGGESTIONS.map(m => `<option value="${m}"></option>`).join('');
  return `
          <div class="border-t-2 border-dashed border-wood-tan pt-3 ai-settings">
            <div class="text-xs font-extrabold text-wood-dark">🤖 AI設定（Gemini）</div>
            <p class="ai-note">この端末だけに保存されます。バックアップの書き出しには入りません。</p>
            <label for="aiApiKeyInput">APIキー</label>
            <div class="ai-row">
              <input id="aiApiKeyInput" type="password" autocomplete="off" value="${escapeChatHtml(s.apiKey)}" placeholder="Google AI Studio で作ったキーを貼り付け">
              <button onclick="toggleApiKeyVisible()" class="bg-white hover:bg-wood-beige text-wood-dark border border-wood-tan font-bold text-[11px] px-2 py-1 rounded-lg whitespace-nowrap">表示</button>
            </div>
            <label for="aiModelInput">モデル名</label>
            <input id="aiModelInput" type="text" list="aiModelList" value="${escapeChatHtml(s.model)}" placeholder="${AI_DEFAULT_MODEL}">
            <datalist id="aiModelList">${options}</datalist>
            <button onclick="loadModelList()" class="bg-white hover:bg-wood-beige text-wood-dark border border-wood-tan font-bold text-[11px] px-2 py-1 rounded-lg" style="margin-top:4px;">使えるモデルを取得</button>
            <div id="aiModelChoices" class="ai-model-choices"></div>
            <p class="ai-note">モデル名が「見つかりません」と出たときは、上のボタンで一覧を出して選んでください。</p>
            <label class="ai-row" style="font-weight:800;margin-top:8px;cursor:pointer;">
              <input id="aiUseSearchInput" type="checkbox" ${s.useSearch ? 'checked' : ''}> 検索を使う（Google検索で最新情報を調べ、出典リンクを表示）
            </label>
            <p class="ai-note">無料枠では、3系のモデルは検索が使えません（2026年12月時点の公式の料金ページの情報。変わることがあります）。検索を使うには有料枠の設定が必要です。検索OFFのときは、登録済みの出走馬や貼り付け・画像の内容だけを材料にし、分からない成績は「不明」と答えます。</p>
            <div class="grid grid-cols-2 gap-2" style="margin-top:8px;">
              <button onclick="saveAISettingsFromForm()" class="bg-turf-dark hover:bg-turf text-white font-extrabold text-xs py-2 rounded-xl">AI設定を保存</button>
              <button onclick="testAIConnection()" class="bg-white hover:bg-turf-light text-turf-dark border-2 border-turf font-extrabold text-xs py-2 rounded-xl">接続テスト</button>
            </div>
            <div id="aiTestResult" class="ai-test-result"></div>
          </div>
  `;
}

function readAISettingsForm() {
  return {
    apiKey: (document.getElementById('aiApiKeyInput')?.value || '').trim(),
    model: (document.getElementById('aiModelInput')?.value || '').trim() || AI_DEFAULT_MODEL,
    useSearch: !!document.getElementById('aiUseSearchInput')?.checked
  };
}

// 使えるモデルの一覧を取得して、押すとモデル名欄に入るボタンとして並べます
window.loadModelList = async function() {
  const box = document.getElementById('aiModelChoices');
  if (!box) return;
  const key = (document.getElementById('aiApiKeyInput')?.value || '').trim();
  if (key !== aiSettings.apiKey) await saveAISettings({ apiKey: key });
  box.textContent = '取得中…';
  try {
    const models = await listAvailableModels();
    if (models.length === 0) { box.textContent = '使えるモデルが見つかりませんでした。'; return; }
    box.innerHTML = models.map(m => `<button type="button" class="ai-model-chip" onclick="pickModel('${m}')">${m}</button>`).join('');
  } catch (e) {
    box.textContent = aiErrorMessage(e, 'モデル一覧を取得できませんでした。');
  }
};

window.pickModel = function(id) {
  const el = document.getElementById('aiModelInput');
  if (el) el.value = id;
};

window.toggleApiKeyVisible = function() {
  const el = document.getElementById('aiApiKeyInput');
  if (el) el.type = el.type === 'password' ? 'text' : 'password';
};

window.saveAISettingsFromForm = async function() {
  try {
    await saveAISettings(readAISettingsForm());
    showToast('AI設定を保存しました！');
  } catch (e) {
    console.error(e);
    showToast('AI設定の保存に失敗しました', 'error');
  }
};

// 入力中の設定で、実際にAIへ短い質問をして確かめます(先に設定を保存します)
window.testAIConnection = async function() {
  const out = document.getElementById('aiTestResult');
  const show = (t) => { if (out) out.textContent = t; };
  await saveAISettings(readAISettingsForm());
  show('接続テスト中…');
  const lines = [];
  try {
    const r1 = await askGeminiText('接続テストです。「OK」とだけ返してください。', false);
    lines.push(`✅ AIにつながりました（モデル: ${aiSettings.model}）`);
    if (aiSettings.useSearch) {
      try {
        const r2 = await askGeminiText('Google検索で「JRA 日本中央競馬会」の公式サイトのURLを調べ、URLだけを答えてください。', true);
        lines.push(`✅ 検索も使えます（出典 ${r2.sources.length}件）`);
      } catch (e2) {
        lines.push(`⚠️ 検索は使えませんでした：${aiErrorMessage(e2, '不明なエラー')}`);
      }
    } else {
      lines.push('（検索OFFのため、検索のテストはしていません）');
    }
  } catch (e) {
    lines.push(`❌ ${aiErrorMessage(e, '接続できませんでした')}`);
    if (/モデル名/.test(aiErrorMessage(e, ''))) {
      try {
        const models = await listAvailableModels();
        if (models.length) lines.push(`使えそうなモデル: ${models.slice(0, 6).join(' / ')}\n（「使えるモデルを取得」から選べます）`);
      } catch (e2) { /* 一覧が取れない時は案内だけにします */ }
    }
  }
  show(lines.join('\n'));
};

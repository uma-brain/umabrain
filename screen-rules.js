'use strict';
// 画面「マイルール管理」(見た目のHTML、ルール一覧・追加・編集)

// ---- この画面の見た目(HTML) ----
document.getElementById('tab-rules').innerHTML = `
      <!-- マイルール宣言カード（言語化ビュー） -->
      <div class="turf-banner text-white rounded-3xl p-5 sm:p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div class="flex items-center gap-2">
            <span class="bg-amber-400 text-wood-dark text-xs font-extrabold px-2.5 py-1 rounded-full">Ver.2.1 稼働中</span>
            <h2 class="text-lg font-extrabold">マイルール宣言カード（言語化ビュー）</h2>
          </div>
          <button onclick="copyRulesText()" class="bg-white/20 hover:bg-white/30 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5">
            <i data-lucide="copy" class="w-3.5 h-3.5"></i> テキストをコピー
          </button>
        </div>
        <div id="rulesDeclarationText" class="bg-black/20 rounded-2xl p-4 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-medium">
          <!-- JSで動的生成 -->
        </div>
      </div>

      <!-- ルール一覧＆新規追加 -->
      <div class="wood-panel rounded-3xl p-4 sm:p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-wood-dark flex items-center gap-2">
            <i data-lucide="sliders" class="w-5 h-5 text-turf-dark"></i> 予想ロジックの編集・追加
          </h3>
          <button onclick="openRuleModal()" class="bg-turf-dark hover:bg-turf text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow transition flex items-center gap-1.5">
            <i data-lucide="plus" class="w-4 h-4"></i> 新しいルールを追加
          </button>
        </div>
        <div id="rulesListContainer" class="space-y-3">
          <!-- JSで描画 -->
        </div>
      </div>
    `;

window.addSuggestedRule = async function() {
  const race = getActiveRace();
  const sr = race?.result?.suggestedRule;
  if (!sr) return;
  state.rules.push({
    id: 'r-' + Date.now(),
    title: sr.title,
    weight: sr.weight || '中',
    active: true,
    desc: sr.desc
  });
  race.result.suggestedRule = null;
  await saveState();
  renderAll();
  showToast(`新ルール「${sr.title}」をマイルールに追加しました！`);
};

// ==================== マイルール管理タブ ====================
function renderRulesTab() {
  const declEl = document.getElementById('rulesDeclarationText');
  const listEl = document.getElementById('rulesListContainer');
  if (!declEl || !listEl) return;

  const activeRules = state.rules.filter(r => r.active);
  if (activeRules.length === 0) {
    declEl.textContent = '現在有効なルールがありません。下のリストからルールをONにするか、新しく追加してください。';
  } else {
    declEl.textContent = activeRules
      .map((r, i) => `【ルール${i + 1}：${r.title}】（重要度：${r.weight}）\n　→ ${r.desc}`)
      .join('\n\n');
  }

  listEl.innerHTML = state.rules.map((r, idx) => `
        <div class="bg-white rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition ${r.active ? 'border-turf-soft' : 'border-wood-beige opacity-60'}">
          <div class="space-y-1.5 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="w-6 h-6 rounded-full bg-turf-dark text-white text-xs font-extrabold flex items-center justify-center">${idx + 1}</span>
              <h4 class="text-sm font-extrabold text-wood-dark">${escapeChatHtml(r.title)}</h4>
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${r.weight === '高' ? 'bg-amber-100 text-amber-800' : 'bg-wood-beige text-wood-brown'}">重要度: ${escapeChatHtml(r.weight)}</span>
            </div>
            <p class="text-xs text-wood-brown leading-relaxed pl-8">${escapeChatHtml(r.desc)}</p>
          </div>
          <div class="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
            <button onclick="toggleRuleActive('${r.id}')" class="px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${r.active ? 'bg-turf-light text-turf-dark border-turf-soft' : 'bg-slate-100 text-slate-500 border-slate-200'}">
              ${r.active ? 'ON' : 'OFF'}
            </button>
            <button onclick="openRuleModal('${r.id}')" class="bg-wood-cream hover:bg-wood-beige text-wood-dark border border-wood-tan px-2.5 py-1.5 rounded-xl text-xs font-bold transition">
              編集
            </button>
            <button onclick="deleteRule('${r.id}')" class="text-wood-tan hover:text-red-500 p-1.5 transition" title="削除">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      `).join('');
  lucide.createIcons();
}

window.toggleRuleActive = async function(ruleId) {
  const r = state.rules.find(x => x.id === ruleId);
  if (!r) return;
  r.active = !r.active;
  await saveState();
  renderAll();
};

window.deleteRule = async function(ruleId) {
  state.rules = state.rules.filter(x => x.id !== ruleId);
  await saveState();
  renderAll();
  showToast('ルールを削除しました', 'info');
};

window.copyRulesText = function() {
  const text = document.getElementById('rulesDeclarationText')?.textContent || '';
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('マイルールのテキストをコピーしました！');
  } catch (e) {
    showToast('コピーに失敗しました', 'error');
  }
  document.body.removeChild(ta);
};

window.openRuleModal = function(ruleId = null) {
  const rule = ruleId ? state.rules.find(r => r.id === ruleId) : null;
  openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark">${rule ? 'マイルールを編集' : '新しいマイルールを追加'}</h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="space-y-3">
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">ルール名</label>
            <input id="ruleModalTitle" type="text" value="${escapeChatHtml(rule?.title || '')}" placeholder="例：前走不利（直線詰まり・外回し）の逆算" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-sm font-bold">
          </div>
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">重要度</label>
            <select id="ruleModalWeight" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs font-bold">
              ${['高', '中', '低'].map(w => `<option value="${w}" ${(rule?.weight||'高')===w?'selected':''}>${w}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold text-wood-brown mb-1">具体的な判断基準（言語化）</label>
            <textarea id="ruleModalDesc" rows="4" placeholder="どんな馬を評価し、どんな馬を切るか具体的に書いておくとAI予想に反映されます。" class="w-full bg-white border-2 border-wood-tan rounded-xl px-3 py-2 text-xs">${escapeChatHtml(rule?.desc || '')}</textarea>
          </div>
          <button onclick="saveRule('${ruleId || ''}')" class="w-full bg-turf-dark hover:bg-turf text-white font-extrabold text-sm py-2.5 rounded-xl shadow">保存する</button>
        </div>
      `);
};

window.saveRule = async function(ruleId) {
  const title = (document.getElementById('ruleModalTitle')?.value || '').trim();
  const weight = document.getElementById('ruleModalWeight')?.value || '中';
  const desc = (document.getElementById('ruleModalDesc')?.value || '').trim();
  if (!title || !desc) return showToast('ルール名と内容を入力してください', 'error');

  if (ruleId) {
    const target = state.rules.find(r => r.id === ruleId);
    if (target) {
      target.title = title;
      target.weight = weight;
      target.desc = desc;
    }
  } else {
    state.rules.push({
      id: 'r-' + Date.now(),
      title,
      weight,
      active: true,
      desc
    });
  }
  closeModal();
  await saveState();
  renderAll();
  showToast(ruleId ? 'マイルールを更新しました！' : '新しいマイルールを追加しました！');
};

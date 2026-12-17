'use strict';
// 起動処理と画面全体の描画・タブ切り替え(いちばん最後に読み込む)

// ==================== 描画関数群 ====================
function renderAll() {
  document.getElementById('headerAppName').textContent = state.appName;
  document.getElementById('activeRuleCountText').textContent = `${state.rules.filter(r => r.active).length}件`;
  renderRaceSelector();
  renderPredictTab();
  renderWatchBoard();
  renderHistory();
  renderAnalytics();
  renderRulesTab();
  lucide.createIcons();
}

// ==================== ナビゲーション＆レース切替 ====================
window.switchTab = function(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  const target = document.getElementById(`tab-${tabName}`);
  if (target) target.classList.remove('hidden');

  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  const raceBar = document.getElementById('activeRaceBar');
  if (raceBar) {
    raceBar.classList.toggle('hidden', !['predict', 'watch'].includes(tabName));
  }

  if (tabName === 'analytics') renderAnalytics();
  if (tabName === 'watch') renderWatchBoard();
  if (tabName === 'history') renderHistory();
  if (tabName === 'rules') renderRulesTab();
  lucide.createIcons();
};

// 保存していない下書き(AI分析結果)がある時は、画面を閉じる前にブラウザが確認します
window.addEventListener('beforeunload', (e) => {
  if (state.races.some(r => r.isDraft)) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// ==================== 起動処理 ====================
window.onload = function() {
  const backdrop = document.getElementById('modalBackdrop');
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
  }
  initStorage();
  lucide.createIcons();
};

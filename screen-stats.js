'use strict';
// 画面「収支＆分析」(見た目のHTML、数字カード・グラフ・表の描画)

// ---- この画面の見た目(HTML) ----
document.getElementById('tab-analytics').innerHTML = `
      <!-- KPIカード -->
      <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div class="wood-panel rounded-2xl p-4">
          <p class="text-xs font-bold text-wood-brown">累計投資金額</p>
          <p id="kpiInvest" class="text-xl font-extrabold text-wood-dark mt-1">¥0</p>
        </div>
        <div class="wood-panel rounded-2xl p-4">
          <p class="text-xs font-bold text-wood-brown">累計払戻金額</p>
          <p id="kpiPayout" class="text-xl font-extrabold text-turf-dark mt-1">¥0</p>
        </div>
        <div class="wood-panel rounded-2xl p-4">
          <p class="text-xs font-bold text-wood-brown">純収支</p>
          <p id="kpiProfit" class="text-xl font-extrabold mt-1">¥0</p>
        </div>
        <div class="wood-panel rounded-2xl p-4">
          <p class="text-xs font-bold text-wood-brown">総合回収率</p>
          <p id="kpiRoi" class="text-xl font-extrabold text-amber-600 mt-1">0%</p>
        </div>
        <div class="wood-panel rounded-2xl p-4 col-span-2 lg:col-span-1">
          <p class="text-xs font-bold text-wood-brown">レース的中率</p>
          <p id="kpiHitRate" class="text-xl font-extrabold text-turf mt-1">0%</p>
        </div>
      </div>

      <!-- グラフエリア -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="wood-panel rounded-3xl p-4 sm:p-5">
          <h3 class="text-sm font-extrabold text-turf-dark mb-3 flex items-center gap-2">
            <i data-lucide="trending-up" class="w-4 h-4"></i> レース別 投資 vs 払戻 ＆ 累計収支
          </h3>
          <div class="bg-white rounded-2xl p-3 border border-wood-tan h-64">
            <canvas id="chartProfit"></canvas>
          </div>
        </div>

        <div class="wood-panel rounded-3xl p-4 sm:p-5">
          <h3 class="text-sm font-extrabold text-turf-dark mb-3 flex items-center gap-2">
            <i data-lucide="pie-chart" class="w-4 h-4"></i> 券種別 回収率（%）
          </h3>
          <div class="bg-white rounded-2xl p-3 border border-wood-tan h-64">
            <canvas id="chartTicketType"></canvas>
          </div>
        </div>
      </div>

      <!-- 印別＆競馬場別テーブル -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="wood-panel rounded-3xl p-4 sm:p-5">
          <h3 class="text-sm font-extrabold text-wood-dark mb-3 flex items-center gap-2">
            <i data-lucide="target" class="w-4 h-4 text-turf-dark"></i> 予想印別（◎○▲△☆）成績分析
          </h3>
          <div class="bg-white rounded-2xl border border-wood-tan overflow-hidden">
            <table class="w-full text-xs text-left">
              <thead class="bg-wood-beige text-wood-dark font-extrabold">
                <tr>
                  <th class="p-2.5 text-center">印</th>
                  <th class="p-2.5 text-center">出走数</th>
                  <th class="p-2.5 text-center">勝率</th>
                  <th class="p-2.5 text-center">連対率</th>
                  <th class="p-2.5 text-center">複勝率</th>
                </tr>
              </thead>
              <tbody id="markStatsBody" class="divide-y divide-wood-beige"></tbody>
            </table>
          </div>
        </div>

        <div class="wood-panel rounded-3xl p-4 sm:p-5">
          <h3 class="text-sm font-extrabold text-wood-dark mb-3 flex items-center gap-2">
            <i data-lucide="map-pin" class="w-4 h-4 text-turf-dark"></i> 競馬場別 収支・回収率
          </h3>
          <div class="bg-white rounded-2xl border border-wood-tan overflow-hidden">
            <table class="w-full text-xs text-left">
              <thead class="bg-wood-beige text-wood-dark font-extrabold">
                <tr>
                  <th class="p-2.5">競馬場</th>
                  <th class="p-2.5 text-right">投資</th>
                  <th class="p-2.5 text-right">払戻</th>
                  <th class="p-2.5 text-right">回収率</th>
                </tr>
              </thead>
              <tbody id="venueStatsBody" class="divide-y divide-wood-beige"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

// ==================== 収支＆分析ダッシュボード ====================
let chartProfitInstance = null;
let chartTicketTypeInstance = null;

function renderAnalytics() {
  // 数字の計算は stats.js の computeStats() が担当します
  const {
    totalInvest, totalPayout, netProfit, roi, hitRate,
    raceChartLabels, raceInvestData, racePayoutData, raceCumProfitData,
    ticketTypeMap, venueMap, markStats
  } = computeStats(state.races);

  const kpiInvest = document.getElementById('kpiInvest');
  const kpiPayout = document.getElementById('kpiPayout');
  const kpiProfit = document.getElementById('kpiProfit');
  const kpiRoi = document.getElementById('kpiRoi');
  const kpiHitRate = document.getElementById('kpiHitRate');

  if (kpiInvest) kpiInvest.textContent = `¥${totalInvest.toLocaleString()}`;
  if (kpiPayout) kpiPayout.textContent = `¥${totalPayout.toLocaleString()}`;
  if (kpiProfit) {
    kpiProfit.textContent = `${netProfit >= 0 ? '+' : '-'}¥${Math.abs(netProfit).toLocaleString()}`;
    kpiProfit.className = `text-xl font-extrabold mt-1 ${netProfit >= 0 ? 'text-turf-dark' : 'text-red-600'}`;
  }
  if (kpiRoi) kpiRoi.textContent = `${roi}%`;
  if (kpiHitRate) kpiHitRate.textContent = `${hitRate}%`;

  // 印別テーブル
  const markBody = document.getElementById('markStatsBody');
  if (markBody) {
    markBody.innerHTML = Object.entries(markStats).map(([mark, s]) => {
      const winR = s.count ? Math.round((s.win / s.count) * 100) : 0;
      const placeR = s.count ? Math.round((s.place / s.count) * 100) : 0;
      const showR = s.count ? Math.round((s.show / s.count) * 100) : 0;
      return `
            <tr>
              <td class="p-2.5 text-center font-extrabold text-turf-dark">${mark}</td>
              <td class="p-2.5 text-center font-bold">${s.count}</td>
              <td class="p-2.5 text-center">${winR}%</td>
              <td class="p-2.5 text-center">${placeR}%</td>
              <td class="p-2.5 text-center font-extrabold text-amber-600">${showR}%</td>
            </tr>
          `;
    }).join('');
  }

  // 競馬場別テーブル
  const venueBody = document.getElementById('venueStatsBody');
  if (venueBody) {
    const entries = Object.entries(venueMap);
    if (entries.length === 0) {
      venueBody.innerHTML = '<tr><td colspan="4" class="p-4 text-center text-wood-brown">購入データがありません</td></tr>';
    } else {
      venueBody.innerHTML = entries.map(([v, d]) => {
        const vRoi = d.invest > 0 ? Math.round((d.payout / d.invest) * 100) : 0;
        return `
              <tr>
                <td class="p-2.5 font-extrabold text-wood-dark">${escapeChatHtml(v)}</td>
                <td class="p-2.5 text-right">¥${d.invest.toLocaleString()}</td>
                <td class="p-2.5 text-right font-bold text-turf-dark">¥${d.payout.toLocaleString()}</td>
                <td class="p-2.5 text-right font-extrabold ${vRoi >= 100 ? 'text-amber-600' : 'text-wood-brown'}">${vRoi}%</td>
              </tr>
            `;
      }).join('');
    }
  }

  // Chart.js グラフ描画（分析タブ表示時またはキャンバスが存在するとき）
  if (typeof Chart !== 'undefined') {
    const ctxProfit = document.getElementById('chartProfit');
    if (ctxProfit) {
      if (chartProfitInstance) chartProfitInstance.destroy();
      chartProfitInstance = new Chart(ctxProfit, {
        type: 'bar',
        data: {
          labels: raceChartLabels,
          datasets: [
            { label: '投資(円)', data: raceInvestData, backgroundColor: '#C2A885', borderRadius: 6 },
            { label: '払戻(円)', data: racePayoutData, backgroundColor: '#2F6F4E', borderRadius: 6 },
            {
              label: '累計収支(円)',
              data: raceCumProfitData,
              type: 'line',
              borderColor: '#D97706',
              backgroundColor: '#D97706',
              tension: 0.3,
              borderWidth: 2.5
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { font: { size: 11 } } } },
          scales: { y: { beginAtZero: true } }
        }
      });
    }

    const ctxType = document.getElementById('chartTicketType');
    if (ctxType) {
      if (chartTicketTypeInstance) chartTicketTypeInstance.destroy();
      const typeLabels = Object.keys(ticketTypeMap);
      const typeRois = typeLabels.map(k => {
        const d = ticketTypeMap[k];
        return d.invest > 0 ? Math.round((d.payout / d.invest) * 100) : 0;
      });
      chartTicketTypeInstance = new Chart(ctxType, {
        type: 'bar',
        data: {
          labels: typeLabels.length ? typeLabels : ['データなし'],
          datasets: [{
            label: '回収率 (%)',
            data: typeLabels.length ? typeRois : [0],
            backgroundColor: typeRois.map(v => v >= 100 ? '#2F6F4E' : '#D97706'),
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { x: { beginAtZero: true } }
        }
      });
    }
  }
}

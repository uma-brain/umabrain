'use strict';
// 収支の計算(レース履歴の馬券から集計。画面描画はしない)

// レース一覧から収支・回収率・的中率・券種別・競馬場別・印別の成績を計算して返します
// (結果は screen-stats.js の renderAnalytics() で表示に使います)
function computeStats(races) {
  let totalInvest = 0;
  let totalPayout = 0;
  let settledRaces = 0;
  let hitRaces = 0;

  const raceChartLabels = [];
  const raceInvestData = [];
  const racePayoutData = [];
  const raceCumProfitData = [];
  let runningProfit = 0;

  const ticketTypeMap = {};
  const venueMap = {};
  const markStats = {
    '◎': { count: 0, win: 0, place: 0, show: 0 },
    '○': { count: 0, win: 0, place: 0, show: 0 },
    '▲': { count: 0, win: 0, place: 0, show: 0 },
    '△': { count: 0, win: 0, place: 0, show: 0 },
    '☆': { count: 0, win: 0, place: 0, show: 0 }
  };

  const sortedRaces = [...(races || [])].sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  sortedRaces.forEach(r => {
    const tickets = r.tickets || [];
    let rInvest = 0;
    let rPayout = 0;

    tickets.forEach(t => {
      const inv = parseInt(t.totalAmount) || 0;
      const pay = parseInt(t.payout) || 0;
      rInvest += inv;
      rPayout += pay;

      if (!ticketTypeMap[t.type]) ticketTypeMap[t.type] = { invest: 0, payout: 0 };
      ticketTypeMap[t.type].invest += inv;
      ticketTypeMap[t.type].payout += pay;
    });

    totalInvest += rInvest;
    totalPayout += rPayout;

    if (r.status === 'HIT' || r.status === 'MISS') {
      settledRaces++;
      if (r.status === 'HIT') hitRaces++;
    }

    if (rInvest > 0 || rPayout > 0) {
      runningProfit += (rPayout - rInvest);
      raceChartLabels.push((r.name || '').replace(/^\d{4}年\s*/, '').slice(0, 10));
      raceInvestData.push(rInvest);
      racePayoutData.push(rPayout);
      raceCumProfitData.push(runningProfit);

      const v = r.venue || 'その他';
      if (!venueMap[v]) venueMap[v] = { invest: 0, payout: 0 };
      venueMap[v].invest += rInvest;
      venueMap[v].payout += rPayout;
    }

    if (r.result && Array.isArray(r.result.top3) && r.result.top3.length >= 3) {
      const [first, second, third] = r.result.top3.map(Number);
      (r.horses || []).forEach(h => {
        if (markStats[h.mark]) {
          const num = parseInt(h.num);
          markStats[h.mark].count++;
          if (num === first) markStats[h.mark].win++;
          if (num === first || num === second) markStats[h.mark].place++;
          if (num === first || num === second || num === third) markStats[h.mark].show++;
        }
      });
    }
  });

  const netProfit = totalPayout - totalInvest;
  const roi = totalInvest > 0 ? Math.round((totalPayout / totalInvest) * 1000) / 10 : 0;
  const hitRate = settledRaces > 0 ? Math.round((hitRaces / settledRaces) * 1000) / 10 : 0;

  return {
    totalInvest, totalPayout, netProfit, roi, hitRate, settledRaces, hitRaces,
    raceChartLabels, raceInvestData, racePayoutData, raceCumProfitData,
    ticketTypeMap, venueMap, markStats
  };
}

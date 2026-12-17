'use strict';
// 馬券の計算ルール(買い目の展開・点数・的中判定・AI提案の整形)

// ==================== AI提案買い目の正規化・確認・自動登録 ====================
function normalizeTicketType(rawType) {
  const s = String(rawType || '').replace(/3/g, '三').trim();
  const allowed = ['三連複', '三連単', '馬連', '馬単', 'ワイド', '枠連', '単勝', '複勝'];
  return allowed.find(t => s.includes(t)) || '三連複';
}

function normalizeTicketMethod(rawMethod, type, legs) {
  if (type === '単勝' || type === '複勝') return '通常';
  const s = String(rawMethod || '').trim();
  if (/ボックス|BOX|box/.test(s)) return 'ボックス';
  if (/軸2|2頭軸/.test(s)) return '軸2頭流し';
  if (/軸1|1頭軸|流し/.test(s)) {
    return (legs && legs[0] && legs[0].length === 2 && (type === '三連複' || type === '三連単')) ? '軸2頭流し' : '軸1頭流し';
  }
  if (/通常|1点/.test(s)) return '通常';
  if ((type === '三連複' || type === '三連単') && legs && legs.length === 2) {
    return legs[0].length === 2 ? '軸2頭流し' : '軸1頭流し';
  }
  return 'フォーメーション';
}

function normalizeProposedTickets(rawTickets) {
  if (!Array.isArray(rawTickets)) return [];
  const normalized = [];
  rawTickets.forEach((raw, idx) => {
    if (!raw || !Array.isArray(raw.legs)) return;
    const type = normalizeTicketType(raw.type);
    let legs = raw.legs
      .map(leg => Array.isArray(leg) ? leg.map(n => parseInt(n, 10)).filter(n => !isNaN(n) && n >= 1 && n <= 18) : [])
      .filter(leg => leg.length > 0);
    if (legs.length === 0) return;

    let method = normalizeTicketMethod(raw.method, type, legs);
    const expectedLegs = getLegLabels(type, method).length;
    if (legs.length > expectedLegs) legs = legs.slice(0, expectedLegs);

    let combos = expandTicketCombinations(type, method, legs);
    // もしフォーメーション等で組み合わせが0点になった場合、単一配列ならボックスへフォールバック
    if (combos.length === 0 && legs.length === 1 && legs[0].length >= 2 && type !== '単勝' && type !== '複勝') {
      method = 'ボックス';
      combos = expandTicketCombinations(type, method, legs);
    }
    if (combos.length === 0) return;

    const unitAmount = Math.max(100, Math.round((parseInt(raw.unitAmount, 10) || 100) / 100) * 100);
    const points = combos.length;
    normalized.push({
      id: `prop-${Date.now()}-${idx}`,
      type,
      method,
      legs,
      points,
      unitAmount,
      totalAmount: points * unitAmount,
      memo: (raw.memo || 'AIブレイン提案').trim()
    });
  });
  return normalized;
}

function applyRaceResult(race, top3, payoutText, review, suggestedRule = null) {
  race.result = { top3: top3.map(Number), payoutText, review, suggestedRule };
  (race.tickets || []).forEach(t => {
    if (t.isHit === null || typeof t.isHit === 'undefined') {
      t.isHit = checkTicketHit(t, race.result.top3, race);
    }
  });
  syncRaceStatusFromResultAndTickets(race);
}

function syncRaceStatusFromResultAndTickets(race) {
  if (!race) return;
  const tickets = race.tickets || [];
  const hasHit = tickets.some(t => t.isHit === true || (t.payout || 0) > 0);
  if (hasHit) {
    race.status = 'HIT';
  } else if (race.result && Array.isArray(race.result.top3) && race.result.top3.length >= 3) {
    race.status = tickets.length > 0 ? 'MISS' : 'DONE';
  } else {
    race.status = 'PENDING';
  }
}

// 買い目の組み合わせ展開＆点数計算（全券種・全買い方対応）
function expandTicketCombinations(type, method, legs) {
  const l1 = (legs && legs[0]) ? legs[0].map(Number) : [];
  const l2 = (legs && legs[1]) ? legs[1].map(Number) : [];
  const l3 = (legs && legs[2]) ? legs[2].map(Number) : [];
  const combos = [];
  const seen = new Set();

  const addUnique = (arr, ordered) => {
    const key = ordered ? arr.join('>') : [...arr].sort((a, b) => a - b).join('-');
    if (!seen.has(key)) {
      seen.add(key);
      combos.push(ordered ? arr : [...arr].sort((a, b) => a - b));
    }
  };

  if (type === '単勝' || type === '複勝') {
    l1.forEach(a => addUnique([a], true));
  } else if (type === '三連複') {
    if (method === 'ボックス') {
      for (let i = 0; i < l1.length; i++)
        for (let j = i + 1; j < l1.length; j++)
          for (let k = j + 1; k < l1.length; k++)
            addUnique([l1[i], l1[j], l1[k]], false);
    } else if (method === '軸1頭流し') {
      if (l1.length === 1) {
        const opp = l2.filter(x => x !== l1[0]);
        for (let i = 0; i < opp.length; i++)
          for (let j = i + 1; j < opp.length; j++)
            addUnique([l1[0], opp[i], opp[j]], false);
      }
    } else if (method === '軸2頭流し') {
      if (l1.length === 2) {
        const opp = l2.filter(x => !l1.includes(x));
        opp.forEach(c => addUnique([l1[0], l1[1], c], false));
      }
    } else {
      l1.forEach(a => l2.forEach(b => l3.forEach(c => {
        if (a !== b && b !== c && a !== c) addUnique([a, b, c], false);
      })));
    }
  } else if (type === '三連単') {
    if (method === 'ボックス') {
      l1.forEach(a => l1.forEach(b => l1.forEach(c => {
        if (a !== b && b !== c && a !== c) addUnique([a, b, c], true);
      })));
    } else if (method === '軸1頭流し') {
      if (l1.length === 1) {
        const opp = l2.filter(x => x !== l1[0]);
        opp.forEach(b => opp.forEach(c => {
          if (b !== c) addUnique([l1[0], b, c], true);
        }));
      }
    } else if (method === '軸2頭流し') {
      if (l1.length === 2) {
        const opp = l2.filter(x => !l1.includes(x));
        opp.forEach(c => addUnique([l1[0], l1[1], c], true));
      }
    } else {
      l1.forEach(a => l2.forEach(b => l3.forEach(c => {
        if (a !== b && b !== c && a !== c) addUnique([a, b, c], true);
      })));
    }
  } else {
    // 馬連・ワイド・枠連・馬単
    const isOrder = (type === '馬単');
    const allowSame = (type === '枠連');
    if (method === 'ボックス') {
      for (let i = 0; i < l1.length; i++) {
        for (let j = (isOrder ? 0 : i + 1); j < l1.length; j++) {
          if (i !== j) addUnique([l1[i], l1[j]], isOrder);
        }
      }
    } else {
      l1.forEach(a => l2.forEach(b => {
        if (allowSame || a !== b) addUnique([a, b], isOrder);
      }));
    }
  }
  return combos;
}

function checkTicketHit(ticket, top3, race) {
  if (!top3 || top3.length < 3) return false;
  const [first, second, third] = top3.map(Number);
  const combos = expandTicketCombinations(ticket.type, ticket.method, ticket.legs);
  if (combos.length === 0) return false;

  const getWakuForNum = (num) => {
    const h = (race?.horses || []).find(x => parseInt(x.num) === num);
    return h ? (parseInt(h.waku) || calcDefaultWaku(num, race?.totalHorses || 18)) : calcDefaultWaku(num, race?.totalHorses || 18);
  };

  return combos.some(c => {
    if (ticket.type === '単勝') return c[0] === first;
    if (ticket.type === '複勝') return top3.includes(c[0]);
    if (ticket.type === '枠連') {
      const w1 = getWakuForNum(first), w2 = getWakuForNum(second);
      const target = [w1, w2].sort((a, b) => a - b);
      return c[0] === target[0] && c[1] === target[1];
    }
    if (ticket.type === '馬連') return c.includes(first) && c.includes(second);
    if (ticket.type === 'ワイド') return top3.includes(c[0]) && top3.includes(c[1]);
    if (ticket.type === '馬単') return c[0] === first && c[1] === second;
    if (ticket.type === '三連複') return c.includes(first) && c.includes(second) && c.includes(third);
    if (ticket.type === '三連単') return c[0] === first && c[1] === second && c[2] === third;
    return false;
  });
}

function getLegLabels(type, method) {
  if (type === '単勝' || type === '複勝') return ['購入する馬'];
  if (type === '枠連') {
    if (method === 'ボックス') return ['ボックス選択枠（1〜8枠）'];
    if (method === '軸1頭流し') return ['軸枠', '相手枠'];
    return ['1枠目', '2枠目'];
  }
  if (method === 'ボックス') return ['ボックス選択馬'];
  if (method === '軸1頭流し') return ['軸馬（1頭）', '相手馬'];
  if (method === '軸2頭流し') return ['軸馬（2頭）', '相手馬'];
  return (type === '三連複' || type === '三連単') ? ['1列目', '2列目', '3列目'] : ['1列目', '2列目'];
}

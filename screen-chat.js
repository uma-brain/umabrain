'use strict';
// 画面「AI予想ブレイン」内の AIブレイン相談チャット

// ==================== 会話型AIブレイン相談 ====================
window.sendQuickChat = function(msg) {
  document.getElementById('chatInput').value = msg;
  handleChatSubmit(new Event('submit'));
};

window.handleChatSubmit = async function(e) {
  e.preventDefault();
  const race = getActiveRace();
  const input = document.getElementById('chatInput');
  const userMsg = input.value.trim();
  if (!userMsg || !race) return;

  input.value = '';
  if (!race.chats) race.chats = [];

  // 直前のAIメッセージに「馬券＆観戦ボード反映確認中」の提案がある場合、テキストでの返答（はい/反映して/いいえ等）を自動処理
  const lastPendingIdx = [...race.chats].map((c, idx) => ({ c, idx }))
    .reverse()
    .find(x => x.c.role === 'ai' && x.c.proposalStatus === 'pending' && Array.isArray(x.c.proposedTickets) && x.c.proposedTickets.length > 0)?.idx;

  race.chats.push({ role: 'user', text: userMsg });
  // ※AI相談室の会話は保存しません(画面を閉じると消えます)
  renderChat();

  if (typeof lastPendingIdx === 'number') {
    const isYes = /^(はい|うん|反映|お願い|登録|追加|入れて|よろしく|ok|yes|反映して|反映する|登録して)/i.test(userMsg) || (/(反映|登録|追加)/.test(userMsg) && !/(しない|不要|やめ|結構|いいえ)/.test(userMsg));
    const isNo = /^(いいえ|いや|不要|やめ|結構|反映しない|見送|no)/i.test(userMsg);

    if (isYes) {
      const targetChat = race.chats[lastPendingIdx];
      const count = await registerProposedTicketsToBoard(targetChat.proposedTickets);
      targetChat.proposalStatus = 'accepted';
      race.chats.push({
        role: 'ai',
        text: `承知しました！提案した${count}件の買い目を「馬券＆観戦ボード」に自動で追加登録しました🐴✨\n観戦ボードタブからいつでも枠色付きで確認・金額編集できます！`
      });
      await saveState();
      renderAll();
      showToast(`${count}件の馬券を「馬券＆観戦ボード」に自動登録しました！`);
      return;
    } else if (isNo) {
      race.chats[lastPendingIdx].proposalStatus = 'declined';
      race.chats.push({
        role: 'ai',
        text: '了解しました！今回は反映を見送りますね。別の買い方や条件で調整したい時はいつでも教えてください🐴'
      });
      await saveState();
      renderChat();
      return;
    }
  }

  try {
    const horseList = race.horses.map(h => `${h.waku}枠${h.num}番 ${h.name}(${h.jockey}) 印:${h.mark} ${h.note}`).join('\n');
    const prompt = `あなたはユーザーの相棒「ウマブレイン」です。親しみやすく的確に答えてください。
【対象レース】${race.name}(${race.venue} ${race.distance} ${race.grade})
【マイルール】
${formatRulesForPrompt()}
【現在の出走馬評価】
${horseList}
【ユーザーの質問】
${userMsg}

【重要：馬券の買い方を提案する場合のルール】
もしユーザーへ具体的な馬券の買い目（三連複・三連単・馬連・馬単・ワイド・枠連・単勝・複勝など）を提案する場合は、通常の日本語回答の最後に必ず「この買い目案を『馬券＆観戦ボード』に反映させますか？」と一言添え、さらに応答の末尾に以下の形式のJSONブロックを1つだけ出力してください（買い目提案を含まない通常の質問にはJSONブロックを出力しないでください）。
\`\`\`ticket-proposal
{
  "tickets": [
    {
      "type": "三連複",
      "method": "フォーメーション",
      "legs": [[9], [17, 3, 12], [17, 3, 1, 12, 16]],
      "unitAmount": 300,
      "memo": "買い目の狙いメモ"
    }
  ]
}
\`\`\`
※legsは必ず馬番の数値配列にしてください。methodは「フォーメーション」「軸1頭流し」「軸2頭流し」「ボックス」「通常」から選んでください。`;

    const { text: aiReply, sources } = await askGeminiText(prompt + searchModeNote(true), true);

    let cleanText = aiReply;
    let proposedTickets = [];
    const propMatch = aiReply.match(/```ticket-proposal\s*([\s\S]*?)```/);
    if (propMatch) {
      cleanText = aiReply.replace(/```ticket-proposal[\s\S]*?```/g, '').trim();
      try {
        const parsed = JSON.parse(propMatch[1]);
        proposedTickets = normalizeProposedTickets(parsed.tickets || parsed);
      } catch (parseErr) {
        console.warn('ticket-proposal parse skipped:', parseErr);
      }
    }

    const aiChatItem = { role: 'ai', text: cleanText, sources };
    if (proposedTickets.length > 0) {
      aiChatItem.proposedTickets = proposedTickets;
      aiChatItem.proposalStatus = 'pending';
    }

    race.chats.push(aiChatItem);
    await saveState();
    renderChat();
  } catch (err) {
    race.chats.push({ role: 'ai', text: err && err.userMessage ? `ごめんなさい、${err.userMessage}🐴` : 'ごめんなさい、通信エラーが起きました。もう一度送ってみてください🐴' });
    await saveState();
    renderChat();
  }
};

function renderChat() {
  const race = getActiveRace();
  const box = document.getElementById('chatMessages');
  if (!box) return;
  const chats = race?.chats || [];

  if (chats.length === 0) {
    box.innerHTML = '<div class="text-center text-xs text-wood-brown py-8">このレースについて気になる馬や展開、買い目案などを何でも聞いてみてください🐴</div>';
    return;
  }

  box.innerHTML = chats.map((c, chatIdx) => {
    const cleanText = escapeChatHtml((c.text || '').trim().replace(/\n{3,}/g, '\n\n'));
    let proposalCardHtml = '';
    if (c.role === 'ai' && Array.isArray(c.proposedTickets) && c.proposedTickets.length > 0) {
      const previewItems = c.proposedTickets.map(t => (
        `<div class="bg-wood-cream/80 border border-wood-tan rounded-xl p-2 space-y-1.5">` +
          `<div class="flex flex-wrap items-center justify-between gap-1.5">` +
            `<div class="flex items-center gap-1.5">` +
              `<span class="bg-turf-dark text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded whitespace-nowrap">${t.type}</span>` +
              `<span class="text-[11px] font-bold text-wood-brown whitespace-nowrap">${t.method}</span>` +
            `</div>` +
            `<span class="text-[11px] font-extrabold text-turf-dark whitespace-nowrap">${t.points}点/¥${(t.totalAmount || (t.points * t.unitAmount)).toLocaleString()}</span>` +
          `</div>` +
          `<div class="space-y-1">${buildProposedTicketLegsPreviewHTML(t, race)}</div>` +
        `</div>`
      )).join('');

      if (c.proposalStatus === 'accepted') {
        proposalCardHtml =
          `<div class="mt-2.5 pt-2 border-t border-turf-soft space-y-2 whitespace-normal">` +
            previewItems +
            `<div class="flex flex-wrap items-center justify-between gap-2 bg-turf-light text-turf-dark rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold">` +
              `<span>✅ 馬券＆観戦ボードに登録しました</span>` +
              `<button onclick="switchTab('watch')" class="underline hover:text-wood-dark whitespace-nowrap shrink-0">観戦ボードへ</button>` +
            `</div>` +
          `</div>`;
      } else if (c.proposalStatus === 'declined') {
        proposalCardHtml =
          `<div class="mt-2 pt-2 border-t border-wood-beige flex flex-wrap items-center justify-between gap-2 text-[11px] text-wood-brown whitespace-normal">` +
            `<span>この買い目案は見送りました</span>` +
            `<button onclick="openChatProposalInModal(${chatIdx})" class="text-turf-dark font-bold hover:underline whitespace-nowrap shrink-0">やっぱり反映する</button>` +
          `</div>`;
      } else {
        proposalCardHtml =
          `<div class="mt-2.5 pt-2.5 border-t border-dashed border-turf-soft space-y-2 whitespace-normal">` +
            `<div class="text-[11px] font-extrabold text-turf-dark leading-snug">🎫 この買い目案を「馬券＆観戦ボード」に反映しますか？</div>` +
            previewItems +
            `<div class="flex flex-wrap items-center gap-1.5 pt-0.5">` +
              `<button onclick="acceptChatProposal(${chatIdx}, false)" class="bg-turf-dark hover:bg-turf text-white text-[11px] font-extrabold px-3 py-1.5 rounded-xl shadow-xs transition whitespace-nowrap">はい、自動登録</button>` +
              `<button onclick="openChatProposalInModal(${chatIdx})" class="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[11px] font-bold px-3 py-1.5 rounded-xl transition whitespace-nowrap">金額調整</button>` +
              `<button onclick="declineChatProposal(${chatIdx})" class="bg-white hover:bg-wood-beige text-wood-brown border border-wood-tan text-[11px] font-bold px-3 py-1.5 rounded-xl transition whitespace-nowrap">見送る</button>` +
            `</div>` +
          `</div>`;
      }
    }

    const hasProposal = Boolean(proposalCardHtml);
    const bubbleWidthClass = hasProposal ? 'w-full max-w-[92%]' : 'w-fit max-w-[85%]';
    const bubbleColorClass = c.role === 'user'
      ? 'bg-turf-dark text-white font-bold rounded-br-sm'
      : 'bg-white border border-wood-tan text-wood-dark rounded-bl-sm shadow-2xs';

    return `<div class="flex ${c.role === 'user' ? 'justify-end' : 'justify-start'}">` +
      `<div class="${bubbleWidthClass} rounded-2xl px-3 py-2 text-xs ${bubbleColorClass}">` +
        `<div class="whitespace-pre-wrap break-words leading-relaxed">${cleanText}</div>` +
        (c.role === 'ai' ? renderSourcesHTML(c.sources) : '') +
        proposalCardHtml +
      `</div>` +
    `</div>`;
  }).join('');
  box.scrollTop = box.scrollHeight;
  lucide.createIcons();
}

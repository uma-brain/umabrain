'use strict';
// AI(Gemini)との通信と、AI予想・出馬表取り込み・結果答え合わせ

function formatRulesForPrompt() {
  const activeRules = state.rules.filter(r => r.active);
  return activeRules.map((r, i) => `${i + 1}.【${r.title}】（重要度:${r.weight}）: ${r.desc}`).join('\n');
}

// ※AIの呼び出しそのものは ai-client.js の askGemini() にまとめています

// 検索OFFの時にAIへ渡す材料(登録済みのレース情報と出走馬)
function materialForNoSearch(race) {
  if (aiSettings.useSearch) return '';
  const horses = (race.horses || []).map(h => `${h.waku}枠${h.num}番 ${h.name}（${h.jockey}）${h.note ? ' メモ:' + h.note : ''}`).join('\n');
  return `\n【材料：登録済みのレース情報】\n${race.name}（${race.date} ${race.venue} ${race.distance} ${race.grade || ''}）\n【材料：登録済みの出走馬】\n${horses || '（まだ登録がありません。出走馬が分からない場合は horses を空の配列にしてください）'}\n`;
}

function extractJSON(text) {
  const match = text.match(/```json\s*([\s\S]*?)```/) || text.match(/\{[\s\S]*\}/);
  const raw = match ? (match[1] || match[0]) : text;
  return JSON.parse(raw);
}

// ==================== AI予想＆検索機能 ====================
window.runAISearchAndAnalyze = async function() {
  const race = getActiveRace();
  if (!race) return showToast('先にレースを作成してください', 'error');

  setLoading(true, `${race.name} をAI検索＆全頭分析中...`, 'JRA公式基準の出馬表と過去実績を取得しています');
  try {
    const rulesText = formatRulesForPrompt();
    const prompt = `あなたは最強の競馬予想ブレインです。
${aiSettings.useSearch ? 'Google検索を使って、' : '下の材料をもとに、'}JRA公式サイト基準の「${race.name}」（開催日:${race.date}, 競馬場:${race.venue}, 距離:${race.distance}）の出走馬・枠番・馬番・騎手・過去5走および過去の特徴的実績を調べてください。
その上で、以下の「ユーザーのマイ予想ロジック」に厳密に従って出走馬を評価し、必ず以下のJSON形式のみで出力してください。

【ユーザーのマイ予想ロジック】
${rulesText}

【出力JSON形式】
\`\`\`json
{
  "aiSummary": "コース特性とマイルールに基づく総評・推奨買い目案（三連複フォーメーションなど）",
  "horses": [
    {
      "waku": 1,
      "num": 1,
      "name": "馬名",
      "jockey": "騎手名",
      "mark": "◎",
      "score": 92,
      "note": "マイルールに基づく簡潔な評価理由"
    }
  ],
  "suggestedTickets": [
    {
      "type": "三連複",
      "method": "フォーメーション",
      "legs": [[9], [17, 3, 12], [17, 3, 1, 12, 16]],
      "unitAmount": 300,
      "memo": "◎軸の本線フォーメーション"
    }
  ]
}
\`\`\`
※markは ◎, ○, ▲, △, ☆, 消 のいずれか。必ず出走する全頭（1番から最終馬番まで漏れなく全員）を含めて出力してください。
※suggestedTickets の type は「三連複」「三連単」「馬連」「馬単」「ワイド」「枠連」「単勝」「複勝」のいずれか、method は「フォーメーション」「軸1頭流し」「軸2頭流し」「ボックス」「通常」のいずれかで、1〜2件の具体的な推奨買い目を必ず馬番の数値配列で出力してください。`;

    const { text, sources } = await askGeminiText(prompt + searchModeNote(true) + materialForNoSearch(race), true);

    const parsed = extractJSON(text);
    if (parsed.aiSummary) race.aiSummary = parsed.aiSummary;
    race.aiSources = sources;
    if (Array.isArray(parsed.horses) && parsed.horses.length > 0) {
      race.totalHorses = parsed.horses.length;
      race.horses = parsed.horses.map((h, idx) => ({
        waku: parseInt(h.waku) || calcDefaultWaku(parseInt(h.num) || (idx + 1), parsed.horses.length),
        num: parseInt(h.num) || (idx + 1),
        name: h.name || `馬${idx + 1}`,
        jockey: h.jockey || '未定',
        mark: h.mark || '消',
        score: parseInt(h.score) || 60,
        note: h.note || ''
      }));
    }
    const normalizedProposals = normalizeProposedTickets(parsed.suggestedTickets);
    if (normalizedProposals.length > 0) {
      race.proposedTickets = normalizedProposals;
      race.proposedTicketsStatus = 'pending';
    }
    // 単発分析の結果は下書きにします(「履歴に保存」を押すまで端末に保存しません)
    race.isDraft = true;
    renderAll();
    showToast('AI全頭分析が完了しました！（下書きです。「履歴に保存」で保存されます）');
    if (normalizedProposals.length > 0) {
      openProposedTicketsConfirmModal(normalizedProposals, '全頭自動分析');
    }
  } catch (e) {
    console.error(e);
    showToast(aiErrorMessage(e, 'AI分析中にエラーが発生しました。少し待って再試行してください。'), 'error');
  } finally {
    setLoading(false);
  }
};

// コピペ / 画像からの出馬表取り込み
window.openImportModal = function() {
  const html = `
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-extrabold text-turf-dark">出馬表の簡単取り込み（コピペ / 画像）</h3>
          <button onclick="closeModal()" class="text-wood-brown hover:text-wood-dark"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <p class="text-xs text-wood-brown mb-3">JRA公式サイトの出馬表テキストを貼り付けるか、スクリーンショット画像をアップロードすると、AIが自動で馬リスト＆分析を作成します。</p>
        <div class="space-y-3">
          <div>
            <label class="block text-xs font-bold text-wood-dark mb-1">テキスト貼り付け</label>
            <textarea id="importRawText" rows="5" placeholder="例：1枠1番 ジーティーマイカ 松山弘平..." class="w-full bg-white border-2 border-wood-tan rounded-xl p-2.5 text-xs"></textarea>
          </div>
          <div>
            <label class="block text-xs font-bold text-wood-dark mb-1">または 出馬表スクリーンショット画像</label>
            <input id="importImageFile" type="file" accept="image/*" class="w-full text-xs bg-white border-2 border-wood-tan rounded-xl p-2">
          </div>
          <button onclick="executeImportParse()" class="w-full bg-turf-dark hover:bg-turf text-white font-bold text-sm py-2.5 rounded-xl shadow transition">
            AIで解析して取り込む
          </button>
        </div>
      `;
  openModal(html);
};

window.executeImportParse = async function() {
  const race = getActiveRace();
  if (!race) return;
  const rawText = document.getElementById('importRawText').value.trim();
  const fileInput = document.getElementById('importImageFile');
  const file = fileInput.files[0];

  if (!rawText && !file) return showToast('テキストか画像を入力してください', 'error');
  closeModal();
  setLoading(true, '出馬表データをAI解析中...', '枠番・馬番・馬名・騎手を抽出しています');

  try {
    const parts = [{
      text: `提供された出馬表データ（テキストまたは画像）から、すべての出走馬を抽出し、以下のJSON形式のみで返してください。
\`\`\`json
{
  "horses": [
    { "waku": 1, "num": 1, "name": "馬名", "jockey": "騎手名", "mark": "△", "score": 70, "note": "取り込みデータ" }
  ]
}
\`\`\`
${rawText ? `\n【テキストデータ】\n${rawText}` : ''}`
    }];

    if (file) {
      const base64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(file);
      });
      parts.push({ inlineData: { mimeType: file.type || 'image/png', data: base64 } });
    }

    parts[0].text += '\n※材料（テキスト・画像）に書かれていない項目は推測せず「不明」としてください。';
    const { text } = await askGemini({ parts, wantSearch: false });
    const parsed = extractJSON(text);
    if (Array.isArray(parsed.horses) && parsed.horses.length > 0) {
      race.horses = parsed.horses;
      await saveState();
      renderAll();
      showToast(`${parsed.horses.length}頭の出走馬を取り込みました！`);
    }
  } catch (e) {
    console.error(e);
    showToast(aiErrorMessage(e, '解析に失敗しました。'), 'error');
  } finally {
    setLoading(false);
  }
};

// ==================== レース結果AI取得＆答え合わせ ====================
window.runAIResultReview = async function() {
  const race = getActiveRace();
  if (!race) return;
  if (!aiSettings.useSearch) {
    return showToast('検索OFFのため、結果の自動取得はできません。「結果入力・編集」から入力してください。', 'info');
  }
  setLoading(true, 'レース結果を取得＆答え合わせ中...', 'JRA公式結果とマイルールを照合して振り返りを作成します');
  try {
    const myMarks = race.horses.filter(h => h.mark !== '消').map(h => `${h.mark} ${h.num}番${h.name}`).join(', ');
    const prompt = `Google検索で「${race.name}」（${race.date}）の確定レース結果（1〜3着の馬番と払戻金）を調べてください。
まだレース前・結果未確定の場合は status を "PENDING" にしてください。
結果が出ている場合は、ユーザーの予想印（${myMarks}）とマイルール（\n${formatRulesForPrompt()}\n）を照合し、何が当たり何が盲点だったか、次に追加すべき新ルール案を1つ提案してください。
以下のJSON形式のみで出力してください。
\`\`\`json
{
  "status": "DONE",
  "top3": [1, 2, 3],
  "payoutText": "三連複 1-2-3 12,340円 など",
  "review": "振り返りレポート本文",
  "suggestedRule": {
    "title": "提案ルール名",
    "weight": "中",
    "desc": "ルールの具体的な説明"
  }
}
\`\`\``;

    const { text, sources } = await askGeminiText(prompt, true);
    const parsed = extractJSON(text);
    if (parsed.status === 'PENDING' || !Array.isArray(parsed.top3) || parsed.top3.length < 3) {
      showToast('まだレース結果が確定していないようです！', 'info');
      return;
    }
    applyRaceResult(race, parsed.top3, parsed.payoutText, parsed.review, parsed.suggestedRule);
    if (race.result) race.result.sources = sources;
    await saveState();
    renderAll();
    showToast('レース結果とAI振り返りを保存しました！');
  } catch (e) {
    console.error(e);
    showToast(aiErrorMessage(e, '結果取得に失敗しました。手動入力もお試しください。'), 'error');
  } finally {
    setLoading(false);
  }
};

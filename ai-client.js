'use strict';
// Gemini API との通信(ここ1か所だけでAIを呼び出します)
// ・APIキー/モデル名/検索ON・OFFは「設定」(この端末だけ)から読みます。書き出しには入りません
// ・APIキーはURLに付けず、ヘッダー(x-goog-api-key)で送ります

const AI_DEFAULT_MODEL = 'gemini-2.5-flash';
// 設定画面の候補(自由に入力も可)。料金や無料枠は変わるので、公式の料金ページで確認してください
const AI_MODEL_SUGGESTIONS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];

let aiSettings = { apiKey: '', model: AI_DEFAULT_MODEL, useSearch: true };

// 起動時に設定を読み込みます
async function loadAISettings() {
  if (!storageReady) return;
  try {
    const [apiKey, model, useSearch] = await Promise.all([
      dbGetSetting('apiKey'), dbGetSetting('aiModel'), dbGetSetting('aiUseSearch')
    ]);
    aiSettings = {
      apiKey: apiKey || '',
      model: model || AI_DEFAULT_MODEL,
      useSearch: useSearch === undefined ? true : !!useSearch
    };
  } catch (e) {
    console.warn('AI settings load error:', e);
  }
}

async function saveAISettings(next) {
  aiSettings = { ...aiSettings, ...next };
  if (!storageReady) return;
  await Promise.all([
    dbSetSetting('apiKey', aiSettings.apiKey || ''),
    dbSetSetting('aiModel', aiSettings.model || AI_DEFAULT_MODEL),
    dbSetSetting('aiUseSearch', !!aiSettings.useSearch)
  ]);
}

// 画面に出すための分かりやすいエラー
class AIError extends Error {
  constructor(userMessage, detail = '') {
    super(detail || userMessage);
    this.userMessage = userMessage;
  }
}

// エラーの内容を、姫さま向けの説明に直します
function explainGeminiError(status, body, usedSearch) {
  const err = body?.error || {};
  const msg = String(err.message || '');
  const reason = (err.details || []).map(d => d.reason).filter(Boolean).join(',');
  const text = `${msg} ${reason}`.toLowerCase();
  const model = aiSettings.model;
  if (reason.includes('API_KEY_INVALID') || /api key not valid/i.test(msg)) {
    return 'APIキーが正しくないようです。設定画面でキーを貼り直してください。';
  }
  if (usedSearch && (/search|grounding|google_search|tool/.test(text) || status === 429 && /free|limit: 0|quota/.test(text))) {
    return `このキー・モデル（${model}）では検索が使えないか、検索の回数上限に達しました。設定で「検索を使う」をOFFにするか、モデルを ${AI_DEFAULT_MODEL} に変えてください。`;
  }
  if (status === 429) {
    return usedSearch
      ? `回数の上限に達したか、無料枠ではこのモデル（${model}）で検索が使えません。少し待つか、設定で「検索を使う」をOFFにしてください。`
      : 'AIの回数上限に達しました。少し時間をおいてから試してください。';
  }
  if (status === 404) return `モデル名「${model}」が見つかりません。設定画面でモデル名を確認してください。`;
  if (status === 403) return 'このキーではGemini APIが使えないようです。キーの使える範囲(制限)を確認してください。';
  if (status === 400) return `AIへの依頼が受け付けられませんでした（${msg.slice(0, 80) || '400'}）。`;
  if (status >= 500) return 'Gemini側が混み合っています。少し時間をおいてから試してください。';
  return `AIの呼び出しに失敗しました（${status}）。`;
}

// 回答の根拠になったページ(出典)を取り出します
function extractSources(result) {
  const chunks = result?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  const list = [];
  chunks.forEach(c => {
    const uri = c?.web?.uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      list.push({ title: c.web.title || uri, uri });
    }
  });
  return list;
}

// 検索ON/OFFで、AIへの指示に足す一言
function searchModeNote(wantSearch) {
  if (wantSearch && aiSettings.useSearch) return '';
  return `\n【重要：今回はGoogle検索を使えません】
下に書いた材料（登録済みのレース情報・出走馬データ・貼り付けた文章や画像）だけを使ってください。
材料にない過去成績・数字・結果は推測せず「不明」と書いてください。`;
}

// AIに質問して { text, sources } を返します
//   parts: 送る中身(文章・画像)  wantSearch: この機能で検索を使いたいか(設定でOFFなら使いません)
async function askGemini({ parts, wantSearch = false }) {
  if (!aiSettings.apiKey) {
    throw new AIError('APIキーが未設定です。右上の「端末に自動保存中」ボタンから、AI設定にGeminiのAPIキーを入れてください。');
  }
  const useSearch = wantSearch && aiSettings.useSearch;
  const payload = { contents: [{ role: 'user', parts }] };
  if (useSearch) payload.tools = [{ google_search: {} }];
  const model = encodeURIComponent((aiSettings.model || AI_DEFAULT_MODEL).trim());
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  let delay = 1000;
  for (let attempt = 0; attempt < 3; attempt++) {
    let response;
    try {
      response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiSettings.apiKey },
        body: JSON.stringify(payload)
      });
    } catch (netErr) {
      if (attempt === 2) throw new AIError('インターネットにつながらないか、AIに接続できませんでした。', netErr.message);
      await new Promise(r => setTimeout(r, delay));
      delay *= 2;
      continue;
    }
    const body = await response.json().catch(() => ({}));
    if (response.ok) {
      const text = (body?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (!text) throw new AIError('AIからの応答が空でした。もう一度試してください。');
      return { text, sources: useSearch ? extractSources(body) : [] };
    }
    // 混雑(5xx)は少し待ってやり直し。回数上限(429)は1回だけやり直し
    const retry = response.status >= 500 || (response.status === 429 && attempt === 0 && !useSearch);
    if (!retry || attempt === 2) {
      throw new AIError(explainGeminiError(response.status, body, useSearch), `${response.status} ${body?.error?.message || ''}`);
    }
    await new Promise(r => setTimeout(r, delay));
    delay *= 2;
  }
}

// 文章だけで質問する時の近道
function askGeminiText(prompt, wantSearch = false) {
  return askGemini({ parts: [{ text: prompt }], wantSearch });
}

// エラーを画面向けの文に
function aiErrorMessage(e, fallback) {
  return e && e.userMessage ? e.userMessage : fallback;
}

// 出典リンクのHTML(検索ONの時だけ表示)
function renderSourcesHTML(sources) {
  if (!Array.isArray(sources) || sources.length === 0) return '';
  const links = sources.slice(0, 8).map(s => {
    const safeUri = /^https?:\/\//.test(s.uri) ? s.uri.replace(/"/g, '&quot;') : '#';
    return `<a href="${safeUri}" target="_blank" rel="noopener noreferrer" class="source-link">${escapeChatHtml(s.title || s.uri)}</a>`;
  }).join('');
  return `<div class="source-list"><span class="source-label">出典</span>${links}</div>`;
}

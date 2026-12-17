'use strict';
// Gemini API との通信(ここ1か所だけでAIを呼び出します)
// ・APIキー/モデル名/検索ON・OFFは「設定」(この端末だけ)から読みます。書き出しには入りません
// ・APIキーはURLに付けず、ヘッダー(x-goog-api-key)で送ります

// 初期モデル。2026年12月の公式料金ページで「無料枠あり・現行」と確認できたものです
// (gemini-2.5-flash は新しいキーでは使えなくなっていたため外しました)
const AI_DEFAULT_MODEL = 'gemini-3.5-flash';
// 設定画面の候補(自由に入力も可)。実際に使える一覧は「使えるモデルを取得」で確認できます
const AI_MODEL_SUGGESTIONS = ['gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'];
// 以前の初期値(新しいキーでは使えない)。保存されていたら新しい初期値に直します
const AI_RETIRED_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

// 検索は無料枠では3系のモデルで使えないため、初期値はOFFです(有料枠にしたらONにできます)
let aiSettings = { apiKey: '', model: AI_DEFAULT_MODEL, useSearch: false };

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
      useSearch: useSearch === undefined ? false : !!useSearch
    };
    // 使えなくなった古い初期モデルが保存されていたら、新しい初期値に直します(検索もOFFに)
    if (AI_RETIRED_MODELS.includes(aiSettings.model)) {
      aiSettings.model = AI_DEFAULT_MODEL;
      aiSettings.useSearch = false;
      await saveAISettings({});
    }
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
  if (status === 404) {
    return `モデル名「${model}」は、このキーでは使えません（新しいキーでは終了しているモデルの場合があります）。設定画面の「使えるモデルを取得」を押して、一覧から選んでください。`;
  }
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

// このキーで使えるモデルの一覧を Google に問い合わせます(文章を作れる gemini 系だけ)
// ※一覧に出ても実際には使えないモデルもあるので、選んだあとは「接続テスト」で確かめてください
async function listAvailableModels() {
  if (!aiSettings.apiKey) {
    throw new AIError('先にAPIキーを入れてください。');
  }
  const names = [];
  let pageToken = '';
  for (let i = 0; i < 5; i++) {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200' + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
    let response;
    try {
      response = await fetch(url, { headers: { 'x-goog-api-key': aiSettings.apiKey } });
    } catch (netErr) {
      throw new AIError('インターネットにつながらないか、AIに接続できませんでした。', netErr.message);
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new AIError(explainGeminiError(response.status, body, false), `${response.status}`);
    (body.models || []).forEach(m => {
      const id = String(m.name || '').replace(/^models\//, '');
      const ok = (m.supportedGenerationMethods || []).includes('generateContent');
      if (ok && /^gemini-/.test(id) && !/(embedding|image|tts|live|audio|robotics|computer-use|aqa|learnlm|thinking-exp|-exp)/.test(id)) names.push(id);
    });
    if (!body.nextPageToken) break;
    pageToken = body.nextPageToken;
  }
  // flash / flash-lite を先に、新しい番号を上に並べます
  const rank = id => (/flash-lite/.test(id) ? 1 : /flash/.test(id) ? 0 : 2);
  // 使えなくなった古いモデルは、一覧に出ても実際は使えないので除きます
  return [...new Set(names)].filter(id => !AI_RETIRED_MODELS.includes(id)).sort((a, b) => rank(a) - rank(b) || b.localeCompare(a, 'en', { numeric: true }));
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

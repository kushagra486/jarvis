// J.A.R.V.I.S. — Secure AI Endpoint
// Vercel Serverless Function (CommonJS)
//
// HOW TO SET YOUR API KEY:
// Vercel Dashboard → Your Project → Settings → Environment Variables
//   GROQ_API_KEY        = gsk_xxxxxxxxxxxxxxxx   (get free at console.groq.com)
//   OPENROUTER_API_KEY  = sk-or-v1-xxxxxxxxxx    (get free at openrouter.ai/keys)
// Then: Deployments tab → Redeploy

const { trackChat, reportError } = require('./_helm-report');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { messages, systemPrompt, imageBase64, provider } = req.body || {};
  if (!messages || !systemPrompt) {
    return res.status(400).json({ error: 'Missing messages or systemPrompt' });
  }

  const isGroq = provider === 'groq';
  const apiKey = isGroq ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: `${isGroq ? 'GROQ_API_KEY' : 'OPENROUTER_API_KEY'} not set. ` +
        'Go to Vercel Dashboard → Settings → Environment Variables → add your key → Redeploy.'
    });
  }

  const endpoint = isGroq
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://openrouter.ai/api/v1/chat/completions';

  const OR_MODELS = [
    'google/gemma-2-9b-it:free',
    'mistralai/mistral-7b-instruct:free',
    'qwen/qwen-2.5-7b-instruct:free'
  ];

  const model = isGroq
    ? (imageBase64 ? 'llama-3.2-11b-vision-preview' : 'llama-3.1-8b-instant')
    : (imageBase64 ? 'meta-llama/llama-3.2-11b-vision-instruct:free' : OR_MODELS[0]);

  // Build message array
  const builtMessages = [{ role: 'system', content: systemPrompt }, ...messages];

  // Attach image to last user message
  if (imageBase64) {
    for (let i = builtMessages.length - 1; i >= 0; i--) {
      if (builtMessages[i].role === 'user') {
        builtMessages[i].content = [
          { type: 'text', text: typeof builtMessages[i].content === 'string' ? builtMessages[i].content : '' },
          { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + imageBase64 } }
        ];
        break;
      }
    }
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + apiKey.replace(/[^\x20-\x7E]/g, '').trim()
  };
  if (!isGroq) {
    headers['HTTP-Referer'] = 'https://jarvis-agent.vercel.app';
    headers['X-Title'] = 'JARVIS Agent System';
  }

  async function callModel(modelName) {
    return trackChat(
      isGroq ? 'groq' : 'openrouter',
      modelName,
      isGroq ? 'GROQ_API_KEY' : 'OPENROUTER_API_KEY',
      () => fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model: modelName, messages: builtMessages, max_tokens: 800, temperature: 0.8 })
      })
    );
  }

  try {
    let response = await callModel(model);

    // Auto-fallback for OpenRouter free models
    if (!isGroq && !response.ok) {
      for (const fallback of OR_MODELS.slice(1)) {
        response = await callModel(fallback);
        if (response.ok) break;
      }
    }

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return res.status(response.status).json({
        error: err?.error?.message || 'AI provider error ' + response.status
      });
    }

    const data = await response.json();
    return res.status(200).json({
      reply: data.choices?.[0]?.message?.content || '',
      usage: data.usage || {}
    });

  } catch (err) {
    await reportError(err, { route: '/api/chat' });
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
};

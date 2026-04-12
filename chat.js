// ╔══════════════════════════════════════════════════════╗
// ║  J.A.R.V.I.S. — Secure API Endpoint                 ║
// ║  API key lives here on the server, never in browser  ║
// ║  Set env vars in Vercel Dashboard → Settings → Env   ║
// ║    GROQ_API_KEY       = gsk_xxxxxxxxxxxx             ║
// ║    OPENROUTER_API_KEY = sk-or-v1-xxxxxxxxx           ║
// ╚══════════════════════════════════════════════════════╝

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // CORS headers — allow your own domain only in production
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const { messages, systemPrompt, imageBase64, provider } = req.body;

  if (!messages || !systemPrompt) {
    return res.status(400).json({ error: 'Missing messages or systemPrompt' });
  }

  // ── Pick the right key and endpoint from environment variables ──
  const isGroq = provider === 'groq';
  const apiKey = isGroq
    ? process.env.GROQ_API_KEY
    : process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: isGroq
        ? 'GROQ_API_KEY not set. Add it in Vercel → Settings → Environment Variables.'
        : 'OPENROUTER_API_KEY not set. Add it in Vercel → Settings → Environment Variables.'
    });
  }

  const endpoint = isGroq
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://openrouter.ai/api/v1/chat/completions';

  // ── Choose model ──
  const OR_FALLBACK_MODELS = [
    'google/gemma-2-9b-it:free',
    'mistralai/mistral-7b-instruct:free',
    'qwen/qwen-2.5-7b-instruct:free'
  ];
  const model = isGroq
    ? (imageBase64 ? 'llama-3.2-11b-vision-preview' : 'llama-3.1-8b-instant')
    : (imageBase64 ? 'meta-llama/llama-3.2-11b-vision-instruct:free' : OR_FALLBACK_MODELS[0]);

  // ── Build messages array ──
  const builtMessages = [{ role: 'system', content: systemPrompt }, ...messages];

  // Attach image to last user message if present
  if (imageBase64) {
    for (let i = builtMessages.length - 1; i >= 0; i--) {
      if (builtMessages[i].role === 'user') {
        builtMessages[i].content = [
          { type: 'text', text: builtMessages[i].content },
          { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + imageBase64 } }
        ];
        break;
      }
    }
  }

  // ── Build headers ──
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + apiKey
  };
  if (!isGroq) {
    headers['HTTP-Referer'] = 'https://jarvis-agent.vercel.app';
    headers['X-Title'] = 'JARVIS Agent System';
  }

  // ── Call AI with automatic fallback for OpenRouter ──
  async function tryModel(modelName) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelName,
        messages: builtMessages,
        max_tokens: 800,
        temperature: 0.8
      })
    });
    return response;
  }

  try {
    let aiRes = await tryModel(model);

    // Auto-fallback for OpenRouter if primary model unavailable
    if (!isGroq && !aiRes.ok) {
      const errData = await aiRes.json();
      const errMsg = errData?.error?.message || '';
      if (errMsg.includes('No endpoints') || errMsg.includes('not found') || aiRes.status === 400 || aiRes.status === 404) {
        for (const fallback of OR_FALLBACK_MODELS.slice(1)) {
          aiRes = await tryModel(fallback);
          if (aiRes.ok) break;
        }
      }
    }

    if (!aiRes.ok) {
      const errData = await aiRes.json();
      return res.status(aiRes.status).json({
        error: errData?.error?.message || 'AI provider returned error ' + aiRes.status
      });
    }

    const data = await aiRes.json();
    const reply = data.choices?.[0]?.message?.content || '';
    const usage = data.usage || {};

    return res.status(200).json({ reply, usage });

  } catch (err) {
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
}

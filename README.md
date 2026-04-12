# J.A.R.V.I.S. Agent System
**Just A Rather Very Intelligent System — Stark Industries**

A fully cinematic AI assistant with voice, face tracking, live weather, and a JARVIS HUD — deployed on Vercel with a secure serverless API.

---

## Repository Structure

```
jarvis/
├── api/
│   └── chat.js       ← Vercel serverless function (API key lives here, never in browser)
├── index.html        ← Full JARVIS frontend
└── README.md
```

---

## Deploy to Vercel

### Step 1 — Connect to Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project**
2. Import this GitHub repo
3. Click **Deploy** (no build settings needed)

### Step 2 — Add your API key
Go to **Settings → Environment Variables** and add one:

| Name | Value | Get it free at |
|------|-------|----------------|
| `GROQ_API_KEY` | `gsk_xxxx` | [console.groq.com](https://console.groq.com) |
| `OPENROUTER_API_KEY` | `sk-or-v1-xxxx` | [openrouter.ai/keys](https://openrouter.ai/keys) |

### Step 3 — Disable Deployment Protection
**Settings → Deployment Protection → Disabled**
(Required so the frontend can reach your `/api/chat` endpoint)

### Step 4 — Redeploy
**Deployments → ··· → Redeploy**

Your JARVIS is live at `https://jarvis-xxxx.vercel.app`

---

## Features

| Feature | Technology | Cost |
|---------|-----------|------|
| AI Brain | Groq (Llama 3.1) or OpenRouter | Free |
| Voice Input | Web Speech API | Free (browser) |
| Voice Output | SpeechSynthesis API | Free (browser) |
| Face Tracking | TensorFlow BlazeFace | Free (CDN) |
| Weather | Open-Meteo | Free, no key needed |
| Location | Browser Geolocation + Nominatim | Free, no key needed |
| Serverless API | Vercel Functions | Free tier |

---

## Every Push Auto-Deploys
Since this repo is connected to Vercel, any commit to `main` triggers an automatic deployment.

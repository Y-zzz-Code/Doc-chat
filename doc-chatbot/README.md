# DocChat — Deployment Guide

## File Structure
```
doc-chatbot/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── render.yaml
│   └── .env                  ← local only, never commit
└── frontend/
    ├── public/index.html
    ├── src/
    │   ├── App.jsx
    │   └── index.js
    ├── package.json
    ├── vercel.json
    ├── .env.development       ← local API URL
    └── .env.production        ← production API URL
```

---

## Step 1 — Push to GitHub

```bash
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/YOUR_USERNAME/doc-chatbot.git
git push -u origin main
```

> Make sure `.env` files are in `.gitignore` — never commit API keys!

---

## Step 2 — Deploy Backend on Render (Free)

1. Go to https://render.com → Sign up with GitHub
2. Click **New → Web Service**
3. Connect your GitHub repo → select the repo
4. Set **Root Directory** to `backend`
5. Fill in:
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
6. Under **Environment Variables** add:
   - `GROQ_API_KEY` = your key from console.groq.com
   - `ALLOWED_ORIGINS` = `https://your-app.vercel.app` (add after Vercel deploy)
7. Click **Deploy** — wait ~2 mins
8. Copy your backend URL: `https://doc-chatbot-backend.onrender.com`

---

## Step 3 — Deploy Frontend on Vercel (Free)

1. Go to https://vercel.com → Sign up with GitHub
2. Click **New Project** → Import your repo
3. Set **Root Directory** to `frontend`
4. Under **Environment Variables** add:
   - `REACT_APP_API` = `https://your-backend.onrender.com` (from Step 2)
5. Click **Deploy** — wait ~1 min
6. Copy your frontend URL: `https://your-app.vercel.app`

---

## Step 4 — Update CORS on Render

Go back to Render → your backend service → Environment:
- Update `ALLOWED_ORIGINS` = `https://your-app.vercel.app`
- Click **Save** → Render redeploys automatically

---

## Done! 🎉

| Service | URL |
|---------|-----|
| Frontend | https://your-app.vercel.app |
| Backend  | https://doc-chatbot-backend.onrender.com |

---

## Important Notes

- **Documents reset** on every Render restart (free tier sleeps after 15 mins inactivity)
- **Free tier limits:** Render spins down after inactivity — first request may take ~30s to wake up
- **Groq free tier:** 14,400 requests/day — plenty for personal use

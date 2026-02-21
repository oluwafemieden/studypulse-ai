# StudyPulse AI — Deployment Guide
## GitHub + Vercel + Turso (Free Cloud Database)

---

## Part 1: Push to GitHub

### Step 1 — Create a GitHub Repository

1. Go to **https://github.com/new**
2. Fill in:
   - **Repository name:** `studypulse-ai`
   - **Description:** `AI Academic Early-Warning & Productivity Optimiser`
   - **Visibility:** Private (or Public)
   - **DO NOT** tick "Add a README" (we already have one)
3. Click **Create repository**
4. You'll see a page with setup instructions — **keep this page open**, you'll need the URL

### Step 2 — Push Your Code

Open your terminal, navigate to the unzipped `studypulse-vercel` folder, and run:

```bash
cd studypulse-vercel

# Initialise Git
git init
git add .
git commit -m "Initial commit: StudyPulse AI full-stack app"

# Connect to your GitHub repo (replace with YOUR URL from Step 1)
git remote add origin https://github.com/YOUR-USERNAME/studypulse-ai.git
git branch -M main
git push -u origin main
```

> **If you don't have Git installed:** Download it from https://git-scm.com/downloads  
> **If asked for credentials:** GitHub now uses Personal Access Tokens. Go to  
> GitHub → Settings → Developer Settings → Personal Access Tokens → Generate new token  
> Use the token as your password when prompted.

Your code is now on GitHub! ✅

---

## Part 2: Set Up Turso (Free Cloud Database)

Vercel is **serverless** — it doesn't have a persistent disk, so we can't use a local SQLite file.  
**Turso** gives you a free cloud SQLite database that works perfectly with our app.

### Step 1 — Create a Turso Account

1. Go to **https://turso.tech**
2. Click **Get Started** → Sign up with GitHub
3. It's free — the Starter plan includes 9GB storage and 500 databases

### Step 2 — Create a Database

```bash
# Install the Turso CLI
# macOS:
brew install tursodatabase/tap/turso

# Windows/Linux:
curl -sSfL https://get.tur.so/install.sh | bash
```

Then:

```bash
# Login
turso auth login

# Create your database
turso db create studypulse

# Get your database URL
turso db show studypulse --url
# → Outputs something like: libsql://studypulse-yourname.turso.io

# Create an auth token
turso db tokens create studypulse
# → Outputs a long token string
```

**Save both values** — you'll need them in the next section.

> **Alternative (no CLI):** You can also create the database at https://app.turso.tech  
> Dashboard → Create Database → Copy the URL and create a token from the database settings page.

---

## Part 3: Deploy to Vercel

### Step 1 — Connect to Vercel

1. Go to **https://vercel.com**
2. Sign up / log in with your **GitHub account**
3. Click **"Add New..."** → **"Project"**
4. Find and select your **`studypulse-ai`** repository
5. Click **Import**

### Step 2 — Configure Build Settings

Vercel should auto-detect these from `vercel.json`, but verify:

| Setting | Value |
|---------|-------|
| **Framework Preset** | Vite |
| **Build Command** | `cd client && npm install && npx vite build` |
| **Output Directory** | `client/dist` |
| **Install Command** | `npm install && cd server && npm install && cd ../client && npm install` |

### Step 3 — Add Environment Variables

Click **"Environment Variables"** and add these **four** variables:

| Key | Value |
|-----|-------|
| `ANTHROPIC_API_KEY` | `sk-ant-...` (your Anthropic API key) |
| `JWT_SECRET` | Any random string, e.g. `studypulse-prod-xK9m2pL7qR4` |
| `TURSO_DATABASE_URL` | `libsql://studypulse-yourname.turso.io` (from Part 2) |
| `TURSO_AUTH_TOKEN` | The token from Part 2 |

> **Don't have an Anthropic API key?**  
> Go to https://console.anthropic.com → Sign up → API Keys → Create Key  
> The AI insights will use a fallback engine if no key is set, so the app still works without one.

### Step 4 — Deploy!

Click **"Deploy"** and wait 1-2 minutes.

Once complete, Vercel gives you a live URL like:  
**`https://studypulse-ai.vercel.app`**

Your app is now live! 🚀

---

## Part 4: Verify It Works

1. Open your Vercel URL
2. **Create an account** on the sign-up page
3. **Add a module** manually, or upload the `sample-moodle-export.csv`
4. Go to **Self-Report** → log a weekly report
5. Go to **AI Insights** → watch Claude analyse your data
6. Go to **Deadlines** → add your upcoming assignments

---

## Troubleshooting

### "API routes return 404"
- Check Vercel logs: Dashboard → your project → Deployments → latest → Functions tab
- Make sure all 4 environment variables are set

### "Database error"
- Verify your Turso URL starts with `libsql://`
- Check the auth token is correct (regenerate if needed: `turso db tokens create studypulse`)

### "AI insights not working"
- The app has a fallback engine — it works without an API key
- If you have a key, check it's valid at https://console.anthropic.com

### "Build fails"
- Check Vercel build logs for the specific error
- Common fix: clear cache → Deployments → Redeploy → toggle "Clear Cache"

### Redeploy After Changes
Any push to your `main` branch auto-deploys on Vercel:
```bash
git add .
git commit -m "your change description"
git push
```

---

## Cost Summary

| Service | Cost |
|---------|------|
| **GitHub** | Free |
| **Vercel** (Hobby) | Free (100GB bandwidth/month) |
| **Turso** (Starter) | Free (9GB storage, 500 databases) |
| **Anthropic API** | ~£0.003 per insight generation (pay-as-you-go) |
| **Total** | **£0/month** for the pilot (API costs only) |

---

## Next Steps After Deployment

1. **Custom domain** — Vercel Settings → Domains → Add `studypulse.yourdomain.com`
2. **Analytics** — Vercel has built-in analytics (enable in project settings)
3. **Scale** — Upgrade Vercel/Turso plans when you hit the free limits
4. **Pilot** — Share the URL with your Business School cohort!

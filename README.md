# StudyPulse AI 📊

**Academic Early-Warning & Productivity Optimiser**

A full-stack AI-powered dashboard that helps university students stay on top of their academic workload. It connects to Moodle exports, tracks calendar deadlines, accepts self-reported wellbeing data, flags risk patterns, and generates personalised weekly study plans using Claude AI.

---

## Features

- **🧠 Live AI Insights** — Powered by Claude (Anthropic API). Analyses your grades, deadlines, and wellbeing data to generate risk alerts, personalised recommendations, and optimised weekly study plans.
- **📂 Moodle CSV Import** — Upload your Moodle gradebook export. The parser handles multiple Moodle export formats and auto-detects modules, grades, and deadlines.
- **📅 Deadline Tracker** — Track all upcoming assessments with urgency colour-coding, status progression (Not Started → Planning → In Progress → Completed), and weight indicators.
- **📝 Weekly Self-Report** — Log stress levels, sleep hours, study hours, and mood. This data feeds the AI engine to detect burnout patterns and workload imbalances.
- **📈 Visual Analytics** — Workload vs capacity charts, wellbeing trend bars, academic health radar, and module risk assessment table.
- **🔐 User Accounts** — JWT authentication with bcrypt password hashing. Each student has their own private dashboard.
- **💾 Persistent Storage** — SQLite database stores all data locally. No external database needed.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Recharts |
| Backend | Express.js + Node.js |
| Database | SQLite (via better-sqlite3) |
| AI Engine | Anthropic Claude API (claude-sonnet-4-20250514) |
| Auth | JWT + bcryptjs |
| CSV Parsing | csv-parse (handles multiple Moodle formats) |

---

## Quick Start

### Prerequisites
- Node.js 18+ installed
- An Anthropic API key (get one at https://console.anthropic.com)

### 1. Install Dependencies

```bash
cd studypulse
npm run setup
```

### 2. Configure Environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and add your Anthropic API key:

```env
ANTHROPIC_API_KEY=sk-ant-your-key-here
JWT_SECRET=change-this-to-a-random-string
PORT=3001
CLIENT_URL=http://localhost:5173
```

### 3. Start Development

```bash
npm install          # install root concurrently
npm run dev          # starts both server (3001) and client (5173)
```

Open http://localhost:5173 in your browser.

### 4. Test with Sample Data

1. Create an account on the sign-up page
2. Go to the Overview tab
3. Upload `sample-moodle-export.csv` using the Moodle import zone
4. Your modules, grades, and deadlines will populate automatically
5. Go to Self-Report tab and log your weekly wellbeing data
6. Go to AI Insights tab to get personalised analysis from Claude

---

## Production Deployment

### Build for Production

```bash
npm run build        # builds the React frontend
npm start            # serves everything from Express
```

The Express server serves the built React app in production mode from a single port.

### Deploy to Railway / Render / Fly.io

1. Push your code to a Git repository
2. Set environment variables on your hosting platform:
   - `ANTHROPIC_API_KEY`
   - `JWT_SECRET`
   - `NODE_ENV=production`
   - `PORT=3001`
3. Set build command: `cd client && npm install && npx vite build`
4. Set start command: `cd server && node index.js`

### Deploy to a VPS

```bash
# Clone your repo
git clone <your-repo-url>
cd studypulse

# Install everything
npm run setup
npm run build

# Start with PM2
npm install -g pm2
pm2 start server/index.js --name studypulse --env production
```

---

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/me` | Get current user |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard` | Full dashboard data |

### Modules
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/modules` | List modules with grades |
| POST | `/api/modules` | Add a module |
| DELETE | `/api/modules/:id` | Remove a module |

### Deadlines
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/deadlines` | List all deadlines |
| POST | `/api/deadlines` | Add a deadline |
| PATCH | `/api/deadlines/:id` | Update status/priority |
| DELETE | `/api/deadlines/:id` | Remove a deadline |

### Self-Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/self-reports` | Get recent reports |
| POST | `/api/self-reports` | Submit weekly report |

### Moodle Import
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/moodle/upload` | Upload Moodle CSV |

### AI Insights
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/insights/generate` | Generate fresh AI insights |
| GET | `/api/insights/cached` | Get cached insights |
| POST | `/api/insights/module` | Get module-specific analysis |

---

## Revenue Model

| Tier | Price | Features |
|------|-------|----------|
| Free | £0 | Manual entry, basic dashboard, limited AI (3/month) |
| Student | £5/month | Unlimited AI, Moodle import, full analytics |
| Institution | Custom | Multi-student, admin dashboard, cohort analytics |

---

## Project Structure

```
studypulse/
├── server/
│   ├── index.js          # Express server & API routes
│   ├── database.js       # SQLite schema & init
│   ├── auth.js           # JWT middleware
│   ├── moodleParser.js   # Moodle CSV parser (3 formats)
│   ├── aiEngine.js       # Anthropic Claude integration
│   └── .env.example      # Environment template
├── client/
│   ├── src/
│   │   ├── main.jsx      # Entry point
│   │   ├── App.jsx       # Root component
│   │   ├── pages/
│   │   │   ├── AuthPage.jsx    # Login/Register
│   │   │   └── Dashboard.jsx   # Main dashboard (all tabs)
│   │   ├── hooks/
│   │   │   └── useAuth.js      # Auth state management
│   │   └── utils/
│   │       ├── api.js          # API client
│   │       └── theme.js        # Colours & risk levels
│   ├── index.html
│   └── vite.config.js
├── sample-moodle-export.csv    # Test data
├── package.json                # Root scripts
└── README.md
```

---

## Pilot Strategy

1. **Week 1-2**: Deploy internally, test with 5-10 Business School students
2. **Week 3-4**: Gather feedback, iterate on AI prompt quality
3. **Month 2**: Open to full Business School cohort (50-100 students)
4. **Month 3**: Approach Student Union for partnership
5. **Month 4**: Launch paid tier and approach other departments

---

## License

MIT — Built for the University of Aberdeen Business School pilot programme.

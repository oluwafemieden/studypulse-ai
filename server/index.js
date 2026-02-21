require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { initDB, queryAll, queryOne, execute } = require("./database");
const { generateToken, authMiddleware } = require("./auth");
const { parseMoodleCSV } = require("./moodleParser");
const { generateInsights, generateModuleAnalysis } = require("./aiEngine");

const app = express();
const PORT = process.env.PORT || 3001;

// Multer for CSV uploads (use /tmp on Vercel)
const uploadDir = process.env.VERCEL ? os.tmpdir() : path.join(__dirname, "uploads");
if (!process.env.VERCEL && !fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "text/csv" || file.originalname.endsWith(".csv")) cb(null, true);
    else cb(new Error("Only CSV files are accepted"));
  },
});

// Middleware
const allowedOrigins = [
  process.env.CLIENT_URL || "http://localhost:5173",
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
].filter(Boolean);

app.use(cors({ origin: (origin, cb) => cb(null, true) }));
app.use(express.json());

// Initialize DB on first request
let dbReady = false;
app.use(async (req, res, next) => {
  if (!dbReady) {
    await initDB();
    dbReady = true;
  }
  next();
});

// ===================== AUTH ROUTES =====================

app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, fullName, university, course, yearOfStudy } = req.body;
    if (!email || !password || !fullName) return res.status(400).json({ error: "Email, password, and full name are required" });
    if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });

    const existing = await queryOne("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) return res.status(409).json({ error: "An account with this email already exists" });

    const hash = bcrypt.hashSync(password, 10);
    const result = await execute(
      "INSERT INTO users (email, password_hash, full_name, university, course, year_of_study) VALUES (?, ?, ?, ?, ?, ?)",
      [email, hash, fullName, university || "", course || "", yearOfStudy || 1]
    );

    const user = await queryOne("SELECT * FROM users WHERE id = ?", [result.lastInsertRowid]);
    const token = generateToken(user);
    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, fullName: user.full_name, university: user.university, course: user.course },
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Registration failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await queryOne("SELECT * FROM users WHERE email = ?", [email]);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = generateToken(user);
    res.json({
      token,
      user: { id: user.id, email: user.email, fullName: user.full_name, university: user.university, course: user.course },
    });
  } catch (err) {
    res.status(500).json({ error: "Login failed" });
  }
});

app.get("/api/auth/me", authMiddleware, async (req, res) => {
  const user = await queryOne(
    "SELECT id, email, full_name, university, course, year_of_study FROM users WHERE id = ?",
    [req.user.id]
  );
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user: { ...user, fullName: user.full_name, yearOfStudy: user.year_of_study } });
});

// ===================== MODULE ROUTES =====================

app.get("/api/modules", authMiddleware, async (req, res) => {
  const modules = await queryAll("SELECT * FROM modules WHERE user_id = ? ORDER BY name", [req.user.id]);

  const enriched = [];
  for (const mod of modules) {
    const grades = await queryAll(
      "SELECT * FROM grades WHERE module_id = ? AND user_id = ? ORDER BY created_at",
      [mod.id, req.user.id]
    );
    const gradeValues = grades.filter((g) => g.grade !== null).map((g) => (g.grade / g.max_grade) * 100);
    const currentGrade = gradeValues.length > 0 ? Math.round(gradeValues[gradeValues.length - 1]) : null;
    let trend = 0;
    if (gradeValues.length >= 2) {
      const half = Math.floor(gradeValues.length / 2);
      const recent = gradeValues.slice(half);
      const earlier = gradeValues.slice(0, half);
      trend = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length - earlier.reduce((a, b) => a + b, 0) / earlier.length);
    }
    const deadlines = await queryAll(
      "SELECT * FROM deadlines WHERE module_id = ? AND user_id = ? AND status != 'completed' ORDER BY due_date",
      [mod.id, req.user.id]
    );
    enriched.push({ ...mod, currentGrade, avgGrade: currentGrade, trend, grades, deadlines, pendingDeadlines: deadlines.length, nextDeadline: deadlines[0] || null });
  }

  res.json({ modules: enriched });
});

app.post("/api/modules", authMiddleware, async (req, res) => {
  const { name, code, credits, semester } = req.body;
  if (!name || !code) return res.status(400).json({ error: "Module name and code required" });
  const result = await execute(
    "INSERT INTO modules (user_id, name, code, credits, semester) VALUES (?, ?, ?, ?, ?)",
    [req.user.id, name, code, credits || 15, semester || "S2"]
  );
  const module = await queryOne("SELECT * FROM modules WHERE id = ?", [result.lastInsertRowid]);
  res.status(201).json({ module });
});

app.delete("/api/modules/:id", authMiddleware, async (req, res) => {
  await execute("DELETE FROM modules WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
  res.json({ success: true });
});

// ===================== DEADLINE ROUTES =====================

app.get("/api/deadlines", authMiddleware, async (req, res) => {
  const deadlines = await queryAll(
    `SELECT d.*, m.name as module_name, m.code as module_code 
     FROM deadlines d JOIN modules m ON d.module_id = m.id 
     WHERE d.user_id = ? ORDER BY d.due_date ASC`,
    [req.user.id]
  );
  const enriched = deadlines.map((d) => ({
    ...d,
    daysLeft: Math.max(0, Math.ceil((new Date(d.due_date) - new Date()) / (1000 * 60 * 60 * 24))),
  }));
  res.json({ deadlines: enriched });
});

app.post("/api/deadlines", authMiddleware, async (req, res) => {
  const { moduleId, title, description, dueDate, weight, status, priority } = req.body;
  if (!moduleId || !title || !dueDate) return res.status(400).json({ error: "Module, title, and due date required" });
  const result = await execute(
    "INSERT INTO deadlines (user_id, module_id, title, description, due_date, weight, status, priority) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [req.user.id, moduleId, title, description || "", dueDate, weight || 0, status || "not-started", priority || "medium"]
  );
  const deadline = await queryOne("SELECT * FROM deadlines WHERE id = ?", [result.lastInsertRowid]);
  res.status(201).json({ deadline });
});

app.patch("/api/deadlines/:id", authMiddleware, async (req, res) => {
  const { status, priority } = req.body;
  if (status) await execute("UPDATE deadlines SET status = ? WHERE id = ? AND user_id = ?", [status, req.params.id, req.user.id]);
  if (priority) await execute("UPDATE deadlines SET priority = ? WHERE id = ? AND user_id = ?", [priority, req.params.id, req.user.id]);
  const deadline = await queryOne("SELECT * FROM deadlines WHERE id = ?", [req.params.id]);
  res.json({ deadline });
});

app.delete("/api/deadlines/:id", authMiddleware, async (req, res) => {
  await execute("DELETE FROM deadlines WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
  res.json({ success: true });
});

// ===================== SELF-REPORT ROUTES =====================

app.get("/api/self-reports", authMiddleware, async (req, res) => {
  const reports = await queryAll(
    "SELECT * FROM self_reports WHERE user_id = ? ORDER BY year DESC, week_number DESC LIMIT 12",
    [req.user.id]
  );
  res.json({ reports });
});

app.post("/api/self-reports", authMiddleware, async (req, res) => {
  const { stressLevel, sleepHours, studyHours, mood, notes } = req.body;
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const weekNumber = Math.ceil(((now - startOfYear) / 86400000 + startOfYear.getDay() + 1) / 7);
  const year = now.getFullYear();

  try {
    // Delete existing for this week then insert (upsert workaround)
    await execute("DELETE FROM self_reports WHERE user_id = ? AND week_number = ? AND year = ?", [req.user.id, weekNumber, year]);
    await execute(
      "INSERT INTO self_reports (user_id, week_number, year, stress_level, sleep_hours, study_hours, mood, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [req.user.id, weekNumber, year, stressLevel, sleepHours, studyHours, mood || "neutral", notes || ""]
    );
    res.json({ success: true, weekNumber, year });
  } catch (err) {
    res.status(500).json({ error: "Failed to save self-report" });
  }
});

// ===================== MOODLE IMPORT =====================

app.post("/api/moodle/upload", authMiddleware, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No CSV file uploaded" });

  try {
    const csvContent = fs.readFileSync(req.file.path, "utf-8");
    const parsed = parseMoodleCSV(csvContent, req.user.id);

    const moduleIdMap = {};
    for (const mod of parsed.modules) {
      await execute("INSERT OR IGNORE INTO modules (user_id, name, code) VALUES (?, ?, ?)", [req.user.id, mod.name, mod.code]);
      const existing = await queryOne("SELECT id FROM modules WHERE user_id = ? AND code = ?", [req.user.id, mod.code]);
      if (existing) moduleIdMap[mod.code] = existing.id;
    }

    let gradesImported = 0;
    for (const grade of parsed.grades) {
      const moduleId = moduleIdMap[grade.module_code];
      if (moduleId) {
        await execute(
          "INSERT INTO grades (user_id, module_id, assessment_name, grade, max_grade, weight) VALUES (?, ?, ?, ?, ?, ?)",
          [req.user.id, moduleId, grade.assessment_name, grade.grade, grade.max_grade, grade.weight]
        );
        gradesImported++;
      }
    }

    let deadlinesImported = 0;
    if (parsed.deadlines) {
      for (const dl of parsed.deadlines) {
        const moduleId = moduleIdMap[dl.module_code];
        if (moduleId && dl.due_date) {
          await execute(
            "INSERT INTO deadlines (user_id, module_id, title, due_date, weight, status) VALUES (?, ?, ?, ?, ?, ?)",
            [req.user.id, moduleId, dl.title, dl.due_date, dl.weight, dl.status]
          );
          deadlinesImported++;
        }
      }
    }

    await execute("INSERT INTO moodle_imports (user_id, filename, records_imported) VALUES (?, ?, ?)",
      [req.user.id, req.file.originalname, gradesImported]);

    try { fs.unlinkSync(req.file.path); } catch {}

    res.json({ success: true, summary: { ...parsed.summary, gradesImported, deadlinesImported } });
  } catch (err) {
    try { if (req.file) fs.unlinkSync(req.file.path); } catch {}
    console.error("Moodle import error:", err);
    res.status(400).json({ error: err.message });
  }
});

// ===================== AI INSIGHTS =====================

app.post("/api/insights/generate", authMiddleware, async (req, res) => {
  try {
    const modules = await queryAll("SELECT * FROM modules WHERE user_id = ?", [req.user.id]);
    const enrichedModules = [];
    for (const mod of modules) {
      const grades = await queryAll(
        "SELECT * FROM grades WHERE module_id = ? AND user_id = ? ORDER BY created_at",
        [mod.id, req.user.id]
      );
      const gradeValues = grades.filter((g) => g.grade !== null).map((g) => (g.grade / g.max_grade) * 100);
      const currentGrade = gradeValues.length > 0 ? Math.round(gradeValues[gradeValues.length - 1]) : null;
      let trend = 0;
      if (gradeValues.length >= 2) {
        const half = Math.floor(gradeValues.length / 2);
        const recent = gradeValues.slice(half);
        const earlier = gradeValues.slice(0, half);
        trend = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length - earlier.reduce((a, b) => a + b, 0) / earlier.length);
      }
      enrichedModules.push({ ...mod, currentGrade, trend, gradeCount: grades.length });
    }

    const deadlines = await queryAll(
      `SELECT d.*, m.name as module_name FROM deadlines d 
       JOIN modules m ON d.module_id = m.id 
       WHERE d.user_id = ? AND d.status != 'completed' ORDER BY d.due_date`,
      [req.user.id]
    );
    const deadlinesEnriched = deadlines.map((d) => ({
      ...d,
      daysLeft: Math.max(0, Math.ceil((new Date(d.due_date) - new Date()) / (1000 * 60 * 60 * 24))),
    }));

    const reports = await queryAll(
      "SELECT * FROM self_reports WHERE user_id = ? ORDER BY year DESC, week_number DESC LIMIT 4",
      [req.user.id]
    );
    const latestReport = reports[0] || {};

    const studentData = {
      modules: enrichedModules,
      deadlines: deadlinesEnriched,
      selfReport: {
        stress: latestReport.stress_level || 5,
        sleep: latestReport.sleep_hours || 7,
        hours: latestReport.study_hours || 30,
        mood: latestReport.mood || "neutral",
      },
      recentReports: reports,
      currentDate: new Date().toISOString().split("T")[0],
    };

    const result = await generateInsights(studentData);

    if (result.success) {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await execute("DELETE FROM ai_insights WHERE user_id = ? AND insight_type = 'weekly'", [req.user.id]);
      await execute(
        "INSERT INTO ai_insights (user_id, insight_type, content, expires_at) VALUES (?, 'weekly', ?, ?)",
        [req.user.id, JSON.stringify(result.insights), expiresAt]
      );
    }

    res.json(result);
  } catch (err) {
    console.error("Insights error:", err);
    res.status(500).json({ error: "Failed to generate insights", details: err.message });
  }
});

app.get("/api/insights/cached", authMiddleware, async (req, res) => {
  const cached = await queryOne(
    "SELECT * FROM ai_insights WHERE user_id = ? AND insight_type = 'weekly' AND expires_at > datetime('now') ORDER BY generated_at DESC LIMIT 1",
    [req.user.id]
  );
  if (cached) {
    res.json({ success: true, insights: JSON.parse(cached.content), cached: true });
  } else {
    res.json({ success: false, cached: false });
  }
});

app.post("/api/insights/module", authMiddleware, async (req, res) => {
  try {
    const { moduleId } = req.body;
    const module = await queryOne("SELECT * FROM modules WHERE id = ? AND user_id = ?", [moduleId, req.user.id]);
    if (!module) return res.status(404).json({ error: "Module not found" });
    const grades = await queryAll("SELECT * FROM grades WHERE module_id = ? AND user_id = ?", [moduleId, req.user.id]);
    const deadlines = await queryAll("SELECT * FROM deadlines WHERE module_id = ? AND user_id = ?", [moduleId, req.user.id]);
    const result = await generateModuleAnalysis({ ...module, grades, deadlines }, { userId: req.user.id });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Module analysis failed" });
  }
});

// ===================== DASHBOARD =====================

app.get("/api/dashboard", authMiddleware, async (req, res) => {
  const modules = await queryAll("SELECT * FROM modules WHERE user_id = ?", [req.user.id]);
  const allGrades = await queryAll("SELECT * FROM grades WHERE user_id = ?", [req.user.id]);
  const allDeadlines = await queryAll(
    `SELECT d.*, m.name as module_name FROM deadlines d 
     JOIN modules m ON d.module_id = m.id WHERE d.user_id = ? ORDER BY d.due_date`,
    [req.user.id]
  );
  const reports = await queryAll(
    "SELECT * FROM self_reports WHERE user_id = ? ORDER BY year DESC, week_number DESC LIMIT 8",
    [req.user.id]
  );
  const latestReport = reports[0] || { stress_level: 5, sleep_hours: 7, study_hours: 30 };

  const gradesByModule = {};
  for (const g of allGrades) {
    if (!gradesByModule[g.module_id]) gradesByModule[g.module_id] = [];
    gradesByModule[g.module_id].push((g.grade / g.max_grade) * 100);
  }

  const moduleStats = modules.map((mod) => {
    const grades = gradesByModule[mod.id] || [];
    const currentGrade = grades.length > 0 ? Math.round(grades[grades.length - 1]) : null;
    let trend = 0;
    if (grades.length >= 2) {
      const half = Math.floor(grades.length / 2);
      const recent = grades.slice(half);
      const earlier = grades.slice(0, half);
      trend = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length - earlier.reduce((a, b) => a + b, 0) / earlier.length);
    }
    const deadlines = allDeadlines.filter((d) => d.module_id === mod.id && d.status !== "completed");
    return { ...mod, currentGrade, avgGrade: currentGrade, trend, pendingDeadlines: deadlines.length, nextDeadline: deadlines[0] };
  });

  const overallAvg = moduleStats.filter((m) => m.currentGrade != null);
  const avgGrade = overallAvg.length > 0 ? Math.round(overallAvg.reduce((a, m) => a + m.currentGrade, 0) / overallAvg.length) : null;

  const upcomingDeadlines = allDeadlines
    .filter((d) => d.status !== "completed")
    .map((d) => ({ ...d, daysLeft: Math.max(0, Math.ceil((new Date(d.due_date) - new Date()) / (1000 * 60 * 60 * 24))) }));

  res.json({
    stats: {
      totalModules: modules.length,
      averageGrade: avgGrade,
      upcomingDeadlines: upcomingDeadlines.filter((d) => d.daysLeft <= 7).length,
      notStarted: upcomingDeadlines.filter((d) => d.status === "not-started").length,
      studyHours: latestReport.study_hours || 0,
      stressLevel: latestReport.stress_level || 5,
      sleepHours: latestReport.sleep_hours || 7,
    },
    modules: moduleStats,
    deadlines: upcomingDeadlines,
    reports: reports.reverse(),
    latestReport,
  });
});

// ===================== SERVE / EXPORT =====================

// Only listen when running directly (not on Vercel)
if (!process.env.VERCEL) {
  if (process.env.NODE_ENV === "production") {
    app.use(express.static(path.join(__dirname, "../client/dist")));
    app.get("*", (req, res) => res.sendFile(path.join(__dirname, "../client/dist/index.html")));
  }
  app.listen(PORT, () => {
    console.log(`\n  ✦ StudyPulse AI Server`);
    console.log(`  ├─ http://localhost:${PORT}`);
    console.log(`  ├─ DB: ${process.env.TURSO_DATABASE_URL ? "Turso" : "Local SQLite"}`);
    console.log(`  ├─ AI: ${process.env.ANTHROPIC_API_KEY ? "✓" : "✗"}`);
    console.log(`  └─ Mode: ${process.env.NODE_ENV || "development"}\n`);
  });
}

// Export for Vercel serverless
module.exports = app;

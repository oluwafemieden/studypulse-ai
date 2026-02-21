import { useState, useEffect, useCallback } from "react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis,
} from "recharts";
import { COLORS, RISK_LEVELS, getRiskLevel } from "../utils/theme";
import * as api from "../utils/api";

// ─── Custom Tooltip ────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: COLORS.surfaceAlt, border: `1px solid ${COLORS.border}`,
      borderRadius: 8, padding: "10px 14px", boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
    }}>
      <div style={{ color: COLORS.textMuted, fontSize: 11, marginBottom: 6 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color, fontSize: 13, fontWeight: 600 }}>{p.name}: {p.value}</div>
      ))}
    </div>
  );
}

// ─── Stat Card ─────────────────────────────────────────
function StatCard({ label, value, sub, color, icon }) {
  return (
    <div style={{
      background: COLORS.surface, border: `1px solid ${COLORS.border}`,
      borderRadius: 14, padding: "20px 22px", position: "relative", overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: 0, right: 0, width: 80, height: 80,
        background: `radial-gradient(circle at top right, ${color}15, transparent 70%)`,
      }} />
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{
          fontSize: 18, width: 32, height: 32, background: `${color}18`,
          borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
        }}>{icon}</span>
        <span style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: 500 }}>{label}</span>
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, color: COLORS.text, marginTop: 6, fontFamily: "'DM Sans', sans-serif" }}>
        {value ?? "—"}
      </div>
      {sub && <div style={{ fontSize: 12, color: color || COLORS.textMuted, fontWeight: 500, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// ─── Module Row ────────────────────────────────────────
function ModuleRow({ module, onClick }) {
  const risk = RISK_LEVELS[getRiskLevel(module)];
  const nextDue = module.nextDeadline
    ? new Date(module.nextDeadline.due_date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : "—";

  return (
    <div onClick={() => onClick?.(module)} style={{
      display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr",
      alignItems: "center", padding: "14px 18px",
      borderBottom: `1px solid ${COLORS.border}`, cursor: "pointer", transition: "background 0.2s",
    }}
    onMouseEnter={e => e.currentTarget.style.background = COLORS.surfaceAlt}
    onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
      <div>
        <div style={{ color: COLORS.text, fontWeight: 600, fontSize: 14 }}>{module.name}</div>
        <div style={{ color: COLORS.textDim, fontSize: 12 }}>{module.code}</div>
      </div>
      <div style={{ textAlign: "center" }}>
        <span style={{
          color: module.currentGrade >= 60 ? COLORS.success : module.currentGrade >= 50 ? COLORS.warning : module.currentGrade != null ? COLORS.danger : COLORS.textDim,
          fontWeight: 700, fontSize: 16,
        }}>{module.currentGrade != null ? `${module.currentGrade}%` : "—"}</span>
      </div>
      <div style={{ textAlign: "center" }}>
        {module.trend !== 0 ? (
          <span style={{
            color: module.trend >= 0 ? COLORS.success : module.trend >= -4 ? COLORS.warning : COLORS.danger,
            fontWeight: 600, fontSize: 13,
          }}>
            {module.trend >= 0 ? "↑" : "↓"} {Math.abs(module.trend)}%
          </span>
        ) : <span style={{ color: COLORS.textDim, fontSize: 13 }}>—</span>}
      </div>
      <div style={{ textAlign: "center", color: COLORS.textMuted, fontSize: 13 }}>{nextDue}</div>
      <div style={{ textAlign: "center" }}>
        <span style={{
          background: risk.bg, color: risk.color,
          padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600,
        }}>{risk.icon} {risk.label}</span>
      </div>
    </div>
  );
}

// ─── Deadline Card ─────────────────────────────────────
function DeadlineCard({ deadline, onStatusChange }) {
  const urgencyColor = deadline.daysLeft <= 5 ? COLORS.danger : deadline.daysLeft <= 10 ? COLORS.warning : COLORS.success;
  const statusMap = {
    "not-started": { bg: COLORS.dangerDim, color: COLORS.danger, label: "Not Started" },
    planning: { bg: COLORS.warningDim, color: COLORS.warning, label: "Planning" },
    "in-progress": { bg: COLORS.accentDim, color: COLORS.accent, label: "In Progress" },
    completed: { bg: COLORS.successDim, color: COLORS.success, label: "Completed" },
  };
  const st = statusMap[deadline.status] || statusMap["not-started"];
  const statuses = ["not-started", "planning", "in-progress", "completed"];
  const nextStatus = statuses[Math.min(statuses.indexOf(deadline.status) + 1, statuses.length - 1)];

  return (
    <div style={{
      background: COLORS.surface, border: `1px solid ${COLORS.border}`,
      borderLeft: `3px solid ${urgencyColor}`, borderRadius: 10, padding: "14px 16px",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ color: COLORS.text, fontWeight: 600, fontSize: 14 }}>{deadline.title}</div>
          <div style={{ color: COLORS.textDim, fontSize: 12 }}>{deadline.module_name || "Module"}</div>
        </div>
        <button onClick={() => onStatusChange?.(deadline.id, nextStatus)} style={{
          background: st.bg, color: st.color,
          padding: "3px 10px", borderRadius: 12, fontSize: 11, fontWeight: 600,
          border: "none", cursor: "pointer", fontFamily: "inherit",
        }}>{st.label}</button>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
        <span style={{ color: COLORS.textMuted, fontSize: 12 }}>
          Due: {new Date(deadline.due_date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          {deadline.weight ? ` • Weight: ${deadline.weight}%` : ""}
        </span>
        <span style={{ color: urgencyColor, fontWeight: 700, fontSize: 13 }}>
          {deadline.daysLeft}d left
        </span>
      </div>
    </div>
  );
}

// ─── Moodle Upload ─────────────────────────────────────
function MoodleUpload({ onUploadComplete }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFile = async (file) => {
    if (!file || !file.name.endsWith(".csv")) {
      setError("Please upload a CSV file");
      return;
    }
    setUploading(true);
    setError(null);
    setResult(null);
    try {
      const data = await api.uploadMoodle(file);
      setResult(data.summary);
      onUploadComplete?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
      onClick={() => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".csv";
        input.onchange = (e) => handleFile(e.target.files[0]);
        input.click();
      }}
      style={{
        background: dragging ? COLORS.accentDim : COLORS.surface,
        border: `2px dashed ${dragging ? COLORS.accent : result ? COLORS.success : error ? COLORS.danger : COLORS.border}`,
        borderRadius: 14, padding: "28px 22px", textAlign: "center", cursor: "pointer",
        transition: "all 0.3s",
      }}>
      <div style={{ fontSize: 28, marginBottom: 8 }}>
        {uploading ? "⏳" : result ? "✅" : error ? "❌" : "📂"}
      </div>
      <div style={{ color: COLORS.text, fontWeight: 600, fontSize: 14 }}>
        {uploading ? "Importing..." : result ? "Import Complete!" : "Import Moodle Export"}
      </div>
      <div style={{ color: COLORS.textDim, fontSize: 12, marginTop: 4 }}>
        {uploading ? "Parsing your gradebook data..."
          : result ? `${result.totalModules} modules • ${result.totalGrades || result.gradesImported} grades imported`
          : error ? error
          : "Drop CSV or click to upload your Moodle gradebook export"}
      </div>
    </div>
  );
}

// ─── Self Report ───────────────────────────────────────
function SelfReport({ onSubmit }) {
  const [stress, setStress] = useState(5);
  const [sleep, setSleep] = useState(7);
  const [hours, setHours] = useState(30);
  const [mood, setMood] = useState("neutral");
  const [notes, setNotes] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await api.submitSelfReport(stress, sleep, hours, mood, notes);
      setSubmitted(true);
      onSubmit?.({ stress, sleep, hours, mood });
      setTimeout(() => setSubmitted(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const Slider = ({ label, value, setValue, min, max, unit, color }) => (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ color: COLORS.textMuted, fontSize: 13 }}>{label}</span>
        <span style={{ color, fontWeight: 700, fontSize: 14 }}>{value}{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={1} value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        style={{ width: "100%", accentColor: color, height: 6, cursor: "pointer" }} />
    </div>
  );

  const moods = [
    { value: "great", emoji: "😊", label: "Great" },
    { value: "good", emoji: "🙂", label: "Good" },
    { value: "neutral", emoji: "😐", label: "Okay" },
    { value: "low", emoji: "😔", label: "Low" },
    { value: "struggling", emoji: "😰", label: "Struggling" },
  ];

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
      <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16, marginBottom: 4 }}>Weekly Self-Report</div>
      <div style={{ color: COLORS.textDim, fontSize: 12, marginBottom: 20 }}>How's your week going?</div>

      <Slider label="Stress Level" value={stress} setValue={setStress} min={1} max={10} unit="/10"
        color={stress > 7 ? COLORS.danger : stress > 4 ? COLORS.warning : COLORS.success} />
      <Slider label="Avg. Sleep" value={sleep} setValue={setSleep} min={3} max={10} unit="hrs"
        color={sleep < 6 ? COLORS.danger : sleep < 7 ? COLORS.warning : COLORS.success} />
      <Slider label="Study Hours" value={hours} setValue={setHours} min={10} max={60} unit="hrs"
        color={hours > 45 ? COLORS.danger : hours > 35 ? COLORS.warning : COLORS.accent} />

      <div style={{ marginBottom: 16 }}>
        <div style={{ color: COLORS.textMuted, fontSize: 13, marginBottom: 8 }}>Mood</div>
        <div style={{ display: "flex", gap: 6 }}>
          {moods.map((m) => (
            <button key={m.value} onClick={() => setMood(m.value)} style={{
              flex: 1, padding: "8px 4px",
              background: mood === m.value ? COLORS.accentDim : COLORS.surfaceAlt,
              border: `1px solid ${mood === m.value ? COLORS.accent + "60" : COLORS.border}`,
              borderRadius: 8, cursor: "pointer", textAlign: "center",
              transition: "all 0.2s",
            }}>
              <div style={{ fontSize: 20 }}>{m.emoji}</div>
              <div style={{ fontSize: 10, color: mood === m.value ? COLORS.accentLight : COLORS.textDim, marginTop: 2 }}>{m.label}</div>
            </button>
          ))}
        </div>
      </div>

      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any notes about this week? (optional)"
        style={{
          width: "100%", padding: "10px 14px", background: COLORS.surfaceAlt,
          border: `1px solid ${COLORS.border}`, borderRadius: 8, color: COLORS.text,
          fontSize: 13, fontFamily: "inherit", resize: "vertical", minHeight: 60,
          outline: "none", boxSizing: "border-box", marginBottom: 12,
        }} />

      <button onClick={handleSubmit} disabled={loading} style={{
        width: "100%", padding: "12px 0",
        background: submitted ? COLORS.success : COLORS.accent,
        color: "#fff", border: "none", borderRadius: 10,
        fontWeight: 700, fontSize: 14, cursor: "pointer",
        fontFamily: "inherit", transition: "all 0.3s",
      }}>
        {submitted ? "✓ Logged" : loading ? "Saving..." : "Log This Week"}
      </button>
    </div>
  );
}

// ─── AI Insights Panel ─────────────────────────────────
function AIInsightsPanel() {
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState(null);
  const [error, setError] = useState(null);
  const [fromCache, setFromCache] = useState(false);

  const loadInsights = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      if (!forceRefresh) {
        const cached = await api.getCachedInsights();
        if (cached.success && cached.insights) {
          setInsights(cached.insights);
          setFromCache(true);
          setLoading(false);
          return;
        }
      }
      const result = await api.generateAIInsights();
      setInsights(result.insights);
      setFromCache(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadInsights(); }, [loadInsights]);

  if (loading) {
    return (
      <div style={{
        background: COLORS.surface, border: `1px solid ${COLORS.border}`,
        borderRadius: 14, padding: 40, textAlign: "center",
      }}>
        <div style={{
          width: 44, height: 44, border: `3px solid ${COLORS.border}`,
          borderTopColor: COLORS.accent, borderRadius: "50%",
          margin: "0 auto 16px", animation: "spin 1s linear infinite",
        }} />
        <div style={{ color: COLORS.text, fontWeight: 600, fontSize: 16 }}>Generating AI Analysis...</div>
        <div style={{ color: COLORS.textDim, fontSize: 13, marginTop: 4 }}>
          Cross-referencing your grades, deadlines & wellbeing data
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        background: COLORS.surface, border: `1px solid ${COLORS.border}`,
        borderRadius: 14, padding: 30, textAlign: "center",
      }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
        <div style={{ color: COLORS.text, fontWeight: 600 }}>Insights Unavailable</div>
        <div style={{ color: COLORS.textDim, fontSize: 13, marginTop: 4 }}>{error}</div>
        <div style={{ color: COLORS.textDim, fontSize: 12, marginTop: 8 }}>
          Make sure your ANTHROPIC_API_KEY is set in the server .env file.
          Fallback insights will be used in the meantime.
        </div>
        <button onClick={() => loadInsights(true)} style={{
          marginTop: 16, padding: "10px 24px", background: COLORS.accent,
          color: "#fff", border: "none", borderRadius: 8, cursor: "pointer",
          fontWeight: 600, fontFamily: "inherit",
        }}>Retry</button>
      </div>
    );
  }

  if (!insights) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
      }}>
        <div>
          <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 20 }}>AI Analysis</div>
          {insights.keyInsight && (
            <div style={{ color: COLORS.textMuted, fontSize: 13, marginTop: 4 }}>{insights.keyInsight}</div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {fromCache && <span style={{ color: COLORS.textDim, fontSize: 11 }}>Cached</span>}
          <button onClick={() => loadInsights(true)} style={{
            padding: "8px 16px", background: COLORS.accentDim,
            border: `1px solid ${COLORS.accent}40`, borderRadius: 8,
            color: COLORS.accentLight, fontWeight: 600, fontSize: 12,
            cursor: "pointer", fontFamily: "inherit",
          }}>🔄 Refresh</button>
        </div>
      </div>

      {/* Risk Score */}
      {insights.riskScore != null && (
        <div style={{
          background: COLORS.surface, border: `1px solid ${COLORS.border}`,
          borderRadius: 14, padding: 22, display: "flex", alignItems: "center", gap: 20,
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: "50%",
            background: `conic-gradient(${
              insights.riskScore > 66 ? COLORS.danger : insights.riskScore > 33 ? COLORS.warning : COLORS.success
            } ${insights.riskScore}%, ${COLORS.surfaceAlt} 0%)`,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <div style={{
              width: 50, height: 50, borderRadius: "50%", background: COLORS.surface,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 700, fontSize: 18, color: COLORS.text,
            }}>{insights.riskScore}</div>
          </div>
          <div>
            <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16 }}>Risk Score</div>
            <div style={{ color: COLORS.textMuted, fontSize: 13 }}>
              {insights.riskScore > 66 ? "High risk — immediate action needed" : insights.riskScore > 33 ? "Moderate risk — monitor closely" : "Low risk — keep it up!"}
            </div>
          </div>
        </div>
      )}

      {/* Warnings */}
      {insights.warnings?.length > 0 && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
            <span style={{ fontSize: 18 }}>🚨</span>
            <span style={{ color: COLORS.text, fontWeight: 700, fontSize: 16 }}>Risk Alerts</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {insights.warnings.map((w, i) => (
              <div key={i} style={{
                background: w.type === "danger" ? COLORS.dangerDim : COLORS.warningDim,
                border: `1px solid ${w.type === "danger" ? COLORS.danger : COLORS.warning}30`,
                borderRadius: 10, padding: "12px 16px", color: COLORS.text, fontSize: 13, lineHeight: 1.5,
              }}>
                <span style={{ color: w.type === "danger" ? COLORS.danger : COLORS.warning, fontWeight: 700 }}>
                  {w.type === "danger" ? "⚠ Critical: " : "⚡ Watch: "}
                </span>
                {w.title ? <strong>{w.title} — </strong> : ""}{w.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {insights.recommendations?.length > 0 && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
            <span style={{ fontSize: 18 }}>💡</span>
            <span style={{ color: COLORS.text, fontWeight: 700, fontSize: 16 }}>AI Recommendations</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {insights.recommendations.map((s, i) => (
              <div key={i} style={{
                background: COLORS.surfaceAlt, borderRadius: 10,
                padding: "12px 16px", color: COLORS.text, fontSize: 13,
                lineHeight: 1.5, borderLeft: `3px solid ${COLORS.accent}`,
              }}>
                <span style={{ color: COLORS.accentLight, fontWeight: 600 }}>{i + 1}. </span>{s}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Week Plan */}
      {insights.weekPlan?.length > 0 && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
            <span style={{ fontSize: 18 }}>📅</span>
            <span style={{ color: COLORS.text, fontWeight: 700, fontSize: 16 }}>Optimised Week Plan</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {insights.weekPlan.map((day, i) => (
              <div key={i} style={{
                display: "grid", gridTemplateColumns: "50px 1fr 50px",
                alignItems: "center", padding: "10px 14px",
                background: day.day === "Sun" ? COLORS.successDim : COLORS.surfaceAlt,
                borderRadius: 8, gap: 12,
              }}>
                <span style={{ color: day.day === "Sun" ? COLORS.success : COLORS.accent, fontWeight: 700, fontSize: 13 }}>{day.day}</span>
                <span style={{ color: COLORS.text, fontSize: 13 }}>{day.focus}</span>
                <span style={{ color: COLORS.textMuted, fontSize: 12, textAlign: "right", fontWeight: 600 }}>{day.hours}h</span>
              </div>
            ))}
          </div>
          <div style={{
            marginTop: 14, padding: "10px 14px", background: COLORS.accentDim,
            borderRadius: 8, color: COLORS.accentLight, fontSize: 13, fontWeight: 600, textAlign: "center",
          }}>
            Total: {insights.weekPlan.reduce((a, d) => a + (d.hours || 0), 0)} hours
          </div>
        </div>
      )}

      {/* Wellbeing Note */}
      {insights.wellbeingNote && (
        <div style={{
          background: COLORS.surface, border: `1px solid ${COLORS.border}`,
          borderRadius: 14, padding: 22,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 18 }}>🧘</span>
            <span style={{ color: COLORS.text, fontWeight: 700, fontSize: 16 }}>Wellbeing Note</span>
          </div>
          <div style={{ color: COLORS.textMuted, fontSize: 13, lineHeight: 1.6 }}>{insights.wellbeingNote}</div>
        </div>
      )}
    </div>
  );
}

// ─── Add Module / Deadline Forms ───────────────────────
function AddModuleForm({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  const handleAdd = async () => {
    if (!name || !code) return;
    try {
      await api.createModule(name, code);
      setName("");
      setCode("");
      setOpen(false);
      onAdd?.();
    } catch (err) {
      alert(err.message);
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} style={{
        width: "100%", padding: "12px 0", background: COLORS.surfaceAlt,
        border: `1px dashed ${COLORS.border}`, borderRadius: 10,
        color: COLORS.textMuted, fontSize: 13, cursor: "pointer", fontFamily: "inherit",
      }}>+ Add Module</button>
    );
  }

  const inputStyle = {
    flex: 1, padding: "10px 14px", background: COLORS.surfaceAlt,
    border: `1px solid ${COLORS.border}`, borderRadius: 8, color: COLORS.text,
    fontSize: 13, fontFamily: "inherit", outline: "none",
  };

  return (
    <div style={{
      background: COLORS.surface, border: `1px solid ${COLORS.border}`,
      borderRadius: 10, padding: 16, display: "flex", gap: 10, alignItems: "center",
    }}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Module Name" style={inputStyle} />
      <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code" style={{ ...inputStyle, maxWidth: 100 }} />
      <button onClick={handleAdd} style={{
        padding: "10px 20px", background: COLORS.accent, color: "#fff",
        border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
      }}>Add</button>
      <button onClick={() => setOpen(false)} style={{
        padding: "10px 14px", background: "none", color: COLORS.textDim,
        border: "none", cursor: "pointer", fontFamily: "inherit",
      }}>Cancel</button>
    </div>
  );
}

function AddDeadlineForm({ modules, onAdd }) {
  const [open, setOpen] = useState(false);
  const [moduleId, setModuleId] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [weight, setWeight] = useState("");

  const handleAdd = async () => {
    if (!moduleId || !title || !dueDate) return;
    try {
      await api.createDeadline(moduleId, title, dueDate, parseFloat(weight) || 0);
      setTitle("");
      setDueDate("");
      setWeight("");
      setOpen(false);
      onAdd?.();
    } catch (err) {
      alert(err.message);
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} style={{
        padding: "10px 20px", background: COLORS.accentDim,
        border: `1px solid ${COLORS.accent}40`, borderRadius: 8,
        color: COLORS.accentLight, fontWeight: 600, fontSize: 13,
        cursor: "pointer", fontFamily: "inherit",
      }}>+ Add Deadline</button>
    );
  }

  const inputStyle = {
    padding: "10px 14px", background: COLORS.surfaceAlt,
    border: `1px solid ${COLORS.border}`, borderRadius: 8, color: COLORS.text,
    fontSize: 13, fontFamily: "inherit", outline: "none", width: "100%", boxSizing: "border-box",
  };

  return (
    <div style={{
      background: COLORS.surface, border: `1px solid ${COLORS.border}`,
      borderRadius: 10, padding: 18, display: "flex", flexDirection: "column", gap: 10,
    }}>
      <select value={moduleId} onChange={(e) => setModuleId(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
        <option value="">Select Module</option>
        {modules.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}
      </select>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Assignment Title" style={inputStyle} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={inputStyle} />
        <input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Weight %" style={inputStyle} />
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleAdd} style={{
          flex: 1, padding: "10px 0", background: COLORS.accent, color: "#fff",
          border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
        }}>Add Deadline</button>
        <button onClick={() => setOpen(false)} style={{
          padding: "10px 20px", background: "none", color: COLORS.textDim,
          border: "none", cursor: "pointer", fontFamily: "inherit",
        }}>Cancel</button>
      </div>
    </div>
  );
}

// ─── Main Dashboard ────────────────────────────────────
export default function Dashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const result = await api.getDashboard();
      setData(result);
    } catch (err) {
      console.error("Dashboard load error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const handleStatusChange = async (id, status) => {
    try {
      await api.updateDeadline(id, { status });
      loadDashboard();
    } catch (err) {
      console.error(err);
    }
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: "📊" },
    { id: "insights", label: "AI Insights", icon: "🧠" },
    { id: "deadlines", label: "Deadlines", icon: "📅" },
    { id: "report", label: "Self-Report", icon: "📝" },
  ];

  const overallRisk = data?.modules?.filter((m) => getRiskLevel(m) === "high").length >= 2
    ? "high"
    : data?.modules?.filter((m) => getRiskLevel(m) !== "low").length >= 2
    ? "medium"
    : "low";

  // Chart data from self-reports
  const chartData = (data?.reports || []).map((r, i) => ({
    week: `W${r.week_number}`,
    workload: r.study_hours || 0,
    capacity: 35,
    stress: r.stress_level || 0,
    sleep: r.sleep_hours || 0,
  }));

  // Radar data computed from module stats
  const radarData = data?.modules?.length
    ? [
        { subject: "Avg Grade", A: data.stats.averageGrade || 0, fullMark: 100 },
        { subject: "On Track", A: Math.round((data.modules.filter((m) => getRiskLevel(m) === "low").length / data.modules.length) * 100), fullMark: 100 },
        { subject: "Deadlines", A: Math.max(0, 100 - data.stats.notStarted * 20), fullMark: 100 },
        { subject: "Wellbeing", A: Math.max(0, 100 - (data.stats.stressLevel || 5) * 10), fullMark: 100 },
        { subject: "Sleep", A: Math.min(100, (data.stats.sleepHours || 7) * 14), fullMark: 100 },
        { subject: "Balance", A: Math.max(0, 100 - Math.abs((data.stats.studyHours || 30) - 30) * 3), fullMark: 100 },
      ]
    : [];

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh", background: COLORS.bg,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{
            width: 48, height: 48, border: `3px solid ${COLORS.border}`,
            borderTopColor: COLORS.accent, borderRadius: "50%",
            margin: "0 auto 16px", animation: "spin 1s linear infinite",
          }} />
          <div style={{ color: COLORS.text, fontWeight: 600 }}>Loading StudyPulse...</div>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100vh", background: COLORS.bg, color: COLORS.text,
      fontFamily: "'DM Sans', 'Segoe UI', system-ui, sans-serif",
    }}>
      {/* Header */}
      <div style={{
        background: COLORS.surface, borderBottom: `1px solid ${COLORS.border}`,
        padding: "16px 28px", display: "flex", justifyContent: "space-between",
        alignItems: "center", position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36, height: 36,
            background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accentLight})`,
            borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, fontWeight: 700, color: "#fff",
          }}>S</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: -0.3 }}>StudyPulse</div>
            <div style={{ fontSize: 11, color: COLORS.textDim, fontFamily: "'Space Mono', monospace" }}>AI Academic Early-Warning System</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {data?.modules?.length > 0 && (
            <div style={{
              background: RISK_LEVELS[overallRisk].bg, color: RISK_LEVELS[overallRisk].color,
              padding: "6px 16px", borderRadius: 20, fontSize: 13, fontWeight: 700,
            }}>
              {RISK_LEVELS[overallRisk].icon} {RISK_LEVELS[overallRisk].label}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 34, height: 34, background: COLORS.surfaceAlt, borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 13, fontWeight: 700, color: COLORS.accent, border: `2px solid ${COLORS.accent}40`,
            }}>{user?.fullName?.split(" ").map((n) => n[0]).join("").slice(0, 2) || "U"}</div>
            <button onClick={onLogout} style={{
              padding: "6px 12px", background: "none", border: `1px solid ${COLORS.border}`,
              borderRadius: 6, color: COLORS.textDim, fontSize: 12, cursor: "pointer", fontFamily: "inherit",
            }}>Sign Out</button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 24px 40px" }}>
        {/* Tabs */}
        <div style={{
          display: "flex", gap: 6, marginBottom: 24, background: COLORS.surface,
          borderRadius: 12, padding: 4, border: `1px solid ${COLORS.border}`,
        }}>
          {tabs.map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              flex: 1, padding: "10px 16px",
              background: activeTab === tab.id ? COLORS.accentDim : "transparent",
              border: activeTab === tab.id ? `1px solid ${COLORS.accent}40` : "1px solid transparent",
              borderRadius: 8, color: activeTab === tab.id ? COLORS.accentLight : COLORS.textMuted,
              fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              transition: "all 0.2s",
            }}>
              <span>{tab.icon}</span> {tab.label}
            </button>
          ))}
        </div>

        {/* ═══ OVERVIEW TAB ═══ */}
        {activeTab === "overview" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
              <StatCard label="Average Grade" value={data?.stats?.averageGrade ? `${data.stats.averageGrade}%` : "—"}
                sub={data?.stats?.averageGrade >= 60 ? "Above passing" : data?.stats?.averageGrade ? "Below target" : "No grades yet"}
                color={data?.stats?.averageGrade >= 60 ? COLORS.success : COLORS.danger} icon="📈" />
              <StatCard label="Due This Week" value={data?.stats?.upcomingDeadlines ?? 0}
                sub={`${data?.stats?.notStarted || 0} not started`}
                color={data?.stats?.notStarted > 0 ? COLORS.danger : COLORS.success} icon="⏰" />
              <StatCard label="Study Hours" value={`${data?.stats?.studyHours || 0}h`}
                sub={data?.stats?.studyHours > 40 ? "Above capacity" : "Within range"}
                color={data?.stats?.studyHours > 40 ? COLORS.warning : COLORS.success} icon="📚" />
              <StatCard label="Stress Level" value={`${data?.stats?.stressLevel || 0}/10`}
                sub={data?.stats?.stressLevel > 7 ? "Critically high" : data?.stats?.stressLevel > 4 ? "Moderate" : "Healthy"}
                color={data?.stats?.stressLevel > 7 ? COLORS.danger : data?.stats?.stressLevel > 4 ? COLORS.warning : COLORS.success} icon="💭" />
            </div>

            {/* Charts */}
            {chartData.length > 1 && (
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 14 }}>
                <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
                  <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16, marginBottom: 16 }}>Workload vs Capacity</div>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={chartData}>
                      <XAxis dataKey="week" stroke={COLORS.textDim} fontSize={12} />
                      <YAxis stroke={COLORS.textDim} fontSize={12} />
                      <Tooltip content={<ChartTooltip />} />
                      <Line type="monotone" dataKey="workload" stroke={COLORS.accent} strokeWidth={2.5} dot={{ fill: COLORS.accent, r: 4 }} name="Study Hours" />
                      <Line type="monotone" dataKey="capacity" stroke={COLORS.danger} strokeWidth={1.5} strokeDasharray="6 4" dot={false} name="Capacity" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                {radarData.length > 0 && (
                  <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
                    <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16, marginBottom: 8 }}>Academic Health</div>
                    <ResponsiveContainer width="100%" height={220}>
                      <RadarChart data={radarData}>
                        <PolarGrid stroke={COLORS.border} />
                        <PolarAngleAxis dataKey="subject" stroke={COLORS.textDim} fontSize={10} />
                        <PolarRadiusAxis stroke={COLORS.border} fontSize={10} />
                        <Radar name="Score" dataKey="A" stroke={COLORS.accent} fill={COLORS.accent} fillOpacity={0.2} strokeWidth={2} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}

            {/* Wellbeing Chart */}
            {chartData.length > 1 && (
              <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
                <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16, marginBottom: 16 }}>Wellbeing Trends</div>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={chartData}>
                    <XAxis dataKey="week" stroke={COLORS.textDim} fontSize={12} />
                    <YAxis stroke={COLORS.textDim} fontSize={12} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="stress" name="Stress" radius={[4, 4, 0, 0]}>
                      {chartData.map((entry, i) => (
                        <Cell key={i} fill={entry.stress > 7 ? COLORS.danger : entry.stress > 5 ? COLORS.warning : COLORS.success} fillOpacity={0.7} />
                      ))}
                    </Bar>
                    <Bar dataKey="sleep" name="Sleep (hrs)" fill={COLORS.accent} radius={[4, 4, 0, 0]} fillOpacity={0.5} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Module Table */}
            <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, overflow: "hidden" }}>
              <div style={{ padding: "18px 22px", borderBottom: `1px solid ${COLORS.border}` }}>
                <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16 }}>Module Risk Assessment</div>
              </div>
              {data?.modules?.length > 0 ? (
                <>
                  <div style={{
                    display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr",
                    padding: "10px 18px", borderBottom: `1px solid ${COLORS.border}`, background: COLORS.surfaceAlt,
                  }}>
                    {["Module", "Grade", "Trend", "Next Deadline", "Risk"].map((h) => (
                      <div key={h} style={{
                        color: COLORS.textDim, fontSize: 11, fontWeight: 600,
                        textTransform: "uppercase", letterSpacing: 0.8,
                        textAlign: h === "Module" ? "left" : "center",
                      }}>{h}</div>
                    ))}
                  </div>
                  {data.modules.map((m) => <ModuleRow key={m.id} module={m} />)}
                </>
              ) : (
                <div style={{ padding: 30, textAlign: "center", color: COLORS.textDim, fontSize: 13 }}>
                  No modules yet — import from Moodle or add manually below
                </div>
              )}
            </div>

            <AddModuleForm onAdd={loadDashboard} />
            <MoodleUpload onUploadComplete={loadDashboard} />
          </div>
        )}

        {/* ═══ AI INSIGHTS TAB ═══ */}
        {activeTab === "insights" && <AIInsightsPanel />}

        {/* ═══ DEADLINES TAB ═══ */}
        {activeTab === "deadlines" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 18 }}>Upcoming Deadlines</div>
              <AddDeadlineForm modules={data?.modules || []} onAdd={loadDashboard} />
            </div>
            {data?.deadlines?.length > 0 ? (
              data.deadlines
                .filter((d) => d.status !== "completed")
                .sort((a, b) => a.daysLeft - b.daysLeft)
                .map((d) => <DeadlineCard key={d.id} deadline={d} onStatusChange={handleStatusChange} />)
            ) : (
              <div style={{
                background: COLORS.surface, border: `1px solid ${COLORS.border}`,
                borderRadius: 14, padding: 40, textAlign: "center",
              }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📅</div>
                <div style={{ color: COLORS.textMuted, fontSize: 14 }}>No deadlines yet</div>
                <div style={{ color: COLORS.textDim, fontSize: 12, marginTop: 4 }}>Add deadlines manually or import from Moodle</div>
              </div>
            )}
          </div>
        )}

        {/* ═══ SELF-REPORT TAB ═══ */}
        {activeTab === "report" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <SelfReport onSubmit={loadDashboard} />
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
                <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16, marginBottom: 4 }}>Why Self-Report?</div>
                <div style={{ color: COLORS.textDim, fontSize: 13, lineHeight: 1.7 }}>
                  <p style={{ marginBottom: 12 }}>Your weekly self-reports power StudyPulse's AI engine. By logging your stress, sleep, and study hours, the system can:</p>
                  {[
                    { icon: "🎯", text: "Detect burnout patterns before they impact your grades" },
                    { icon: "⚖️", text: "Balance your workload across modules intelligently" },
                    { icon: "📈", text: "Correlate wellbeing metrics with academic performance" },
                    { icon: "🔮", text: "Predict risk weeks and front-load preparation" },
                  ].map((item, i) => (
                    <div key={i} style={{
                      display: "flex", gap: 10, alignItems: "flex-start",
                      background: COLORS.surfaceAlt, padding: "10px 14px", borderRadius: 8, marginBottom: 6,
                    }}>
                      <span style={{ fontSize: 16 }}>{item.icon}</span>
                      <span style={{ color: COLORS.text, fontSize: 13 }}>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Reports */}
              {data?.reports?.length > 0 && (
                <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22 }}>
                  <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 16, marginBottom: 12 }}>Recent Reports</div>
                  {data.reports.slice(-5).reverse().map((r, i) => (
                    <div key={i} style={{
                      display: "grid", gridTemplateColumns: "60px 1fr 1fr 1fr",
                      padding: "8px 12px", background: i % 2 === 0 ? COLORS.surfaceAlt : "transparent",
                      borderRadius: 6, fontSize: 13, gap: 8, alignItems: "center",
                    }}>
                      <span style={{ color: COLORS.accent, fontWeight: 600 }}>W{r.week_number}</span>
                      <span style={{ color: r.stress_level > 7 ? COLORS.danger : COLORS.textMuted }}>Stress: {r.stress_level}/10</span>
                      <span style={{ color: r.sleep_hours < 6 ? COLORS.danger : COLORS.textMuted }}>Sleep: {r.sleep_hours}h</span>
                      <span style={{ color: COLORS.textMuted }}>Study: {r.study_hours}h</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

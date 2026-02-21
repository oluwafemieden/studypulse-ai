import { useState } from "react";
import { COLORS } from "../utils/theme";

export default function AuthPage({ onLogin, onRegister }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [university, setUniversity] = useState("");
  const [course, setCourse] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await onLogin(email, password);
      } else {
        await onRegister(email, password, fullName, university, course);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "12px 16px",
    background: COLORS.surfaceAlt,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 10,
    color: COLORS.text,
    fontSize: 14,
    fontFamily: "inherit",
    outline: "none",
    boxSizing: "border-box",
    transition: "border-color 0.2s",
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: COLORS.bg,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'DM Sans', sans-serif",
      padding: 20,
    }}>
      <div style={{ width: "100%", maxWidth: 420 }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{
            width: 56, height: 56,
            background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accentLight})`,
            borderRadius: 16,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 26,
            fontWeight: 700,
            color: "#fff",
            marginBottom: 16,
          }}>S</div>
          <h1 style={{ color: COLORS.text, fontSize: 28, fontWeight: 700, margin: "0 0 6px" }}>StudyPulse AI</h1>
          <p style={{ color: COLORS.textDim, fontSize: 14, margin: 0 }}>Academic Early-Warning & Productivity Optimiser</p>
        </div>

        {/* Form Card */}
        <div style={{
          background: COLORS.surface,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 16,
          padding: 28,
        }}>
          {/* Tab Toggle */}
          <div style={{
            display: "flex",
            background: COLORS.surfaceAlt,
            borderRadius: 10,
            padding: 3,
            marginBottom: 24,
          }}>
            {["login", "register"].map((m) => (
              <button key={m} onClick={() => { setMode(m); setError(""); }} style={{
                flex: 1,
                padding: "10px 0",
                background: mode === m ? COLORS.accent : "transparent",
                border: "none",
                borderRadius: 8,
                color: mode === m ? "#fff" : COLORS.textMuted,
                fontWeight: 600,
                fontSize: 14,
                cursor: "pointer",
                fontFamily: "inherit",
                transition: "all 0.2s",
              }}>
                {m === "login" ? "Sign In" : "Create Account"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {mode === "register" && (
              <>
                <div>
                  <label style={{ color: COLORS.textMuted, fontSize: 12, fontWeight: 600, marginBottom: 6, display: "block" }}>Full Name</label>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="John Doe" required style={inputStyle} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ color: COLORS.textMuted, fontSize: 12, fontWeight: 600, marginBottom: 6, display: "block" }}>University</label>
                    <input value={university} onChange={(e) => setUniversity(e.target.value)} placeholder="University of Aberdeen" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ color: COLORS.textMuted, fontSize: 12, fontWeight: 600, marginBottom: 6, display: "block" }}>Course</label>
                    <input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="Business Management" style={inputStyle} />
                  </div>
                </div>
              </>
            )}
            <div>
              <label style={{ color: COLORS.textMuted, fontSize: 12, fontWeight: 600, marginBottom: 6, display: "block" }}>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.ac.uk" required style={inputStyle} />
            </div>
            <div>
              <label style={{ color: COLORS.textMuted, fontSize: 12, fontWeight: 600, marginBottom: 6, display: "block" }}>Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 characters" required minLength={6} style={inputStyle} />
            </div>

            {error && (
              <div style={{
                background: COLORS.dangerDim,
                border: `1px solid ${COLORS.danger}30`,
                borderRadius: 8,
                padding: "10px 14px",
                color: COLORS.danger,
                fontSize: 13,
              }}>{error}</div>
            )}

            <button type="submit" disabled={loading} style={{
              padding: "14px 0",
              background: loading ? COLORS.borderLight : COLORS.accent,
              color: "#fff",
              border: "none",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 15,
              cursor: loading ? "wait" : "pointer",
              fontFamily: "inherit",
              marginTop: 4,
              transition: "all 0.2s",
            }}>
              {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>

        <p style={{ textAlign: "center", color: COLORS.textDim, fontSize: 12, marginTop: 20 }}>
          Built for students, by students • Pilot Programme v1.0
        </p>
      </div>
    </div>
  );
}

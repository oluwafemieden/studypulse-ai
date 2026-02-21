export const COLORS = {
  bg: "#0D0F14",
  surface: "#161921",
  surfaceAlt: "#1C1F2A",
  border: "#2A2D3A",
  borderLight: "#353849",
  accent: "#6C63FF",
  accentLight: "#8B83FF",
  accentDim: "rgba(108,99,255,0.15)",
  warning: "#F59E0B",
  warningDim: "rgba(245,158,11,0.15)",
  danger: "#EF4444",
  dangerDim: "rgba(239,68,68,0.15)",
  success: "#10B981",
  successDim: "rgba(16,185,129,0.15)",
  text: "#E8E6F0",
  textMuted: "#8B8DA3",
  textDim: "#5C5E72",
};

export const RISK_LEVELS = {
  low: { label: "Low Risk", color: COLORS.success, bg: COLORS.successDim, icon: "✓" },
  medium: { label: "Medium Risk", color: COLORS.warning, bg: COLORS.warningDim, icon: "⚠" },
  high: { label: "High Risk", color: COLORS.danger, bg: COLORS.dangerDim, icon: "!" },
};

export function getRiskLevel(module) {
  if (!module.currentGrade && !module.trend) return "low";
  if (module.trend <= -6 || (module.currentGrade !== null && module.currentGrade < 50)) return "high";
  if (module.trend <= -3 || (module.currentGrade !== null && module.currentGrade < 60)) return "medium";
  return "low";
}

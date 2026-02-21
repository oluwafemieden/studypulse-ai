const Anthropic = require("@anthropic-ai/sdk");

let client = null;

function getClient() {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY not set in environment");
    }
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

/**
 * Generate comprehensive AI insights from student academic data.
 * Returns risk alerts, recommendations, and an optimised weekly plan.
 */
async function generateInsights(studentData) {
  const anthropic = getClient();

  const systemPrompt = `You are StudyPulse AI, an academic early-warning system for university students. 
You analyse student data to identify risk patterns, flag concerns, and generate actionable study plans.

Your tone is supportive but direct. You are evidence-based and specific. You reference actual module names, grades, deadlines, and trends from the data provided. You never give vague or generic advice.

Always respond in the exact JSON format specified. No markdown, no extra text.`;

  const userPrompt = `Analyse this student's academic data and generate insights.

STUDENT DATA:
${JSON.stringify(studentData, null, 2)}

Respond with ONLY this JSON structure (no markdown fences):
{
  "overallRisk": "low" | "medium" | "high",
  "riskScore": <number 0-100>,
  "warnings": [
    {
      "type": "danger" | "warning",
      "title": "<short title>",
      "text": "<specific, actionable warning referencing actual data>"
    }
  ],
  "recommendations": [
    "<specific recommendation referencing modules, grades, deadlines>"
  ],
  "weekPlan": [
    {
      "day": "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun",
      "focus": "<specific task and module>",
      "hours": <number>
    }
  ],
  "wellbeingNote": "<brief note about stress/sleep/workload balance if self-report data available>",
  "keyInsight": "<one-sentence headline insight about the student's situation>"
}

Be specific. Reference actual module names, grade values, deadline dates, and trend directions from the data. 
If stress > 7 or sleep < 6, flag wellbeing concerns prominently.
If any module grade trend is declining by more than 5%, flag it as high risk.
Prioritise deadlines by urgency (closest first) and weight (highest first).
Suggest a realistic weekly plan that doesn't exceed 35-40 study hours.`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2000,
      messages: [{ role: "user", content: userPrompt }],
      system: systemPrompt,
    });

    const responseText = message.content[0].text.trim();

    // Parse JSON, stripping any markdown fences if present
    const cleaned = responseText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const insights = JSON.parse(cleaned);
    return { success: true, insights };
  } catch (err) {
    console.error("AI insights generation failed:", err.message);
    return {
      success: false,
      error: err.message,
      insights: generateFallbackInsights(studentData),
    };
  }
}

/**
 * Generate module-specific analysis for the detail modal.
 */
async function generateModuleAnalysis(moduleData, studentContext) {
  const anthropic = getClient();

  const prompt = `Analyse this specific module for a student:

MODULE: ${JSON.stringify(moduleData)}
STUDENT CONTEXT: ${JSON.stringify(studentContext)}

Respond with ONLY this JSON (no markdown):
{
  "riskLevel": "low" | "medium" | "high",
  "analysis": "<2-3 sentence specific analysis>",
  "actionItems": ["<specific action 1>", "<specific action 2>", "<specific action 3>"],
  "gradeProjection": "<projected grade range if current trend continues>",
  "hoursNeeded": <recommended weekly hours for this module>
}`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 500,
      messages: [{ role: "user", content: prompt }],
    });

    const cleaned = message.content[0].text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    return { success: true, analysis: JSON.parse(cleaned) };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Fallback insights when API is unavailable
 */
function generateFallbackInsights(data) {
  const { modules = [], deadlines = [], selfReport = {} } = data;

  const warnings = [];
  const recommendations = [];

  // Analyse modules
  const declining = modules.filter((m) => m.trend < -4);
  const lowGrade = modules.filter((m) => m.currentGrade < 55);

  if (declining.length > 0) {
    warnings.push({
      type: "danger",
      title: "Grade Decline Detected",
      text: `${declining.map((m) => m.name).join(", ")} — grades trending downward. Focus revision here before upcoming deadlines.`,
    });
  }

  if (lowGrade.length > 0) {
    warnings.push({
      type: "warning",
      title: "Below Target Grades",
      text: `${lowGrade.map((m) => m.name).join(", ")} — currently below 55%. Additional study time recommended.`,
    });
  }

  if (selfReport.stress > 7) {
    warnings.push({
      type: "danger",
      title: "High Stress Alert",
      text: "Your stress level is critically high. Consider reducing workload and prioritising sleep.",
    });
  }

  if (selfReport.sleep < 6) {
    warnings.push({
      type: "warning",
      title: "Sleep Deficit",
      text: "Below 6 hours of sleep significantly impacts memory retention and academic performance.",
    });
  }

  // Sort deadlines by urgency
  const urgent = (deadlines || [])
    .filter((d) => d.daysLeft <= 7)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  if (urgent.length > 0) {
    recommendations.push(
      `Prioritise ${urgent[0].title} (due in ${urgent[0].daysLeft} days) — start with a focused 2-hour session today.`
    );
  }

  recommendations.push(
    "Block 3 focused study sessions of 90 minutes each across the week for your weakest module."
  );
  recommendations.push(
    "Review lecture notes within 24 hours of each class to boost retention by up to 60%."
  );

  const weekPlan = [
    { day: "Mon", focus: "Weakest module — deep study session", hours: 4 },
    { day: "Tue", focus: "Upcoming deadline — focused work", hours: 3 },
    { day: "Wed", focus: "Second priority module — revision", hours: 4 },
    { day: "Thu", focus: "Deadline module — draft/complete", hours: 3 },
    { day: "Fri", focus: "Review & group work", hours: 3 },
    { day: "Sat", focus: "Light study — catch up", hours: 2 },
    { day: "Sun", focus: "Rest — light reading only", hours: 1 },
  ];

  return {
    overallRisk: declining.length >= 2 || lowGrade.length >= 2 ? "high" : declining.length > 0 ? "medium" : "low",
    riskScore: Math.min(100, declining.length * 25 + lowGrade.length * 20 + (selfReport.stress > 7 ? 15 : 0)),
    warnings,
    recommendations,
    weekPlan,
    wellbeingNote: selfReport.stress > 7
      ? "Your wellbeing indicators suggest you're under significant pressure. Sustainable study habits matter more than extra hours."
      : "Your wellbeing is within manageable range. Maintain current patterns.",
    keyInsight: `${declining.length} module(s) declining, ${urgent.length} deadline(s) due this week — focus your energy strategically.`,
  };
}

module.exports = { generateInsights, generateModuleAnalysis };

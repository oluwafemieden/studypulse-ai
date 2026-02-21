const { parse } = require("csv-parse/sync");

/**
 * Parse a Moodle gradebook CSV export.
 *
 * Moodle exports come in several formats. This parser handles:
 * 1. Standard gradebook export (Grades > Export > CSV)
 *    Columns: "First name", "Surname", "Email", "Assignment: ...", ...
 *
 * 2. Single-column grade export
 *    Columns: "Assignment", "Grade", "Range", "Percentage", "Feedback"
 *
 * 3. Generic CSV with grade-like data
 *    Detects columns containing "grade", "mark", "score", "assignment", etc.
 */
function parseMoodleCSV(csvContent, userId) {
  let records;
  try {
    records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      bom: true,
    });
  } catch (err) {
    throw new Error(`CSV parsing failed: ${err.message}`);
  }

  if (!records || records.length === 0) {
    throw new Error("CSV file is empty or has no data rows");
  }

  const headers = Object.keys(records[0]);

  // Strategy 1: Moodle gradebook export (wide format - assignments as columns)
  if (headers.some(h => /first\s*name/i.test(h)) && headers.some(h => /assignment|quiz|forum/i.test(h))) {
    return parseMoodleGradebook(records, headers, userId);
  }

  // Strategy 2: Personal grade overview (single student)
  if (headers.some(h => /assignment|activity/i.test(h)) && headers.some(h => /grade|score|mark/i.test(h))) {
    return parsePersonalGrades(records, headers, userId);
  }

  // Strategy 3: Generic grade data
  return parseGenericGrades(records, headers, userId);
}

function parseMoodleGradebook(records, headers, userId) {
  const modules = new Map();
  const grades = [];

  // Find assignment columns (they usually follow pattern "Assignment: Name (Real)")
  const assignmentCols = headers.filter(
    h => /assignment|quiz|forum|workshop|lesson/i.test(h) && !/email|name|surname|id/i.test(h)
  );

  // Process each row (each row = one student, but we only care about the user's data)
  // For a personal export, there's usually 1 row or a few
  for (const row of records) {
    for (const col of assignmentCols) {
      const gradeValue = parseFloat(row[col]);
      if (isNaN(gradeValue)) continue;

      // Extract module and assignment info from column name
      const { moduleName, moduleCode, assessmentName } = parseColumnName(col);

      if (!modules.has(moduleCode)) {
        modules.set(moduleCode, {
          name: moduleName,
          code: moduleCode,
          user_id: userId,
        });
      }

      grades.push({
        user_id: userId,
        module_code: moduleCode,
        assessment_name: assessmentName,
        grade: gradeValue,
        max_grade: parseMaxGrade(row, col, headers),
        weight: parseWeight(col),
      });
    }
  }

  return {
    modules: Array.from(modules.values()),
    grades,
    summary: {
      totalModules: modules.size,
      totalGrades: grades.length,
      format: "moodle_gradebook",
    },
  };
}

function parsePersonalGrades(records, headers, userId) {
  const modules = new Map();
  const grades = [];
  const deadlines = [];

  // Detect column mappings
  const assignmentCol = headers.find(h => /assignment|activity|item/i.test(h));
  const gradeCol = headers.find(h => /^grade$|^score$|^mark$/i.test(h));
  const rangeCol = headers.find(h => /range|max|out\s*of/i.test(h));
  const percentCol = headers.find(h => /percent/i.test(h));
  const weightCol = headers.find(h => /weight|contribution/i.test(h));
  const categoryCol = headers.find(h => /category|course|module/i.test(h));
  const dueDateCol = headers.find(h => /due|deadline|date/i.test(h));
  const statusCol = headers.find(h => /status|submission/i.test(h));

  for (const row of records) {
    const assessmentName = row[assignmentCol]?.trim();
    if (!assessmentName || assessmentName === "-" || /^course\s*total/i.test(assessmentName)) continue;

    // Determine module from category or assessment name
    const moduleName = categoryCol ? row[categoryCol]?.trim() : extractModuleName(assessmentName);
    const moduleCode = generateModuleCode(moduleName);

    if (!modules.has(moduleCode)) {
      modules.set(moduleCode, {
        name: moduleName || "Unknown Module",
        code: moduleCode,
        user_id: userId,
      });
    }

    // Parse grade
    let gradeValue = null;
    if (gradeCol && row[gradeCol]) {
      gradeValue = parseFloat(row[gradeCol].replace(/[^0-9.]/g, ""));
    }

    // Parse max grade
    let maxGrade = 100;
    if (rangeCol && row[rangeCol]) {
      const rangeMatch = row[rangeCol].match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/);
      if (rangeMatch) maxGrade = parseFloat(rangeMatch[2]);
      else {
        const single = parseFloat(row[rangeCol].replace(/[^0-9.]/g, ""));
        if (!isNaN(single)) maxGrade = single;
      }
    }

    // Parse weight
    let weight = 0;
    if (weightCol && row[weightCol]) {
      weight = parseFloat(row[weightCol].replace(/[%]/g, "")) || 0;
    }

    // Parse percentage
    if (!gradeValue && percentCol && row[percentCol]) {
      const pct = parseFloat(row[percentCol].replace(/[%]/g, ""));
      if (!isNaN(pct)) {
        gradeValue = (pct / 100) * maxGrade;
      }
    }

    // Parse status and due date
    const status = statusCol && row[statusCol] ? row[statusCol].trim().toLowerCase() : null;
    const dueDate = dueDateCol && row[dueDateCol] ? row[dueDateCol].trim() : null;

    if (gradeValue !== null && !isNaN(gradeValue)) {
      grades.push({
        user_id: userId,
        module_code: moduleCode,
        assessment_name: assessmentName,
        grade: gradeValue,
        max_grade: maxGrade,
        weight,
      });
    }

    // If there's a due date and no grade yet, it's a deadline
    if (dueDate && (gradeValue === null || isNaN(gradeValue))) {
      deadlines.push({
        user_id: userId,
        module_code: moduleCode,
        title: assessmentName,
        due_date: parseDateString(dueDate),
        weight,
        status: mapStatus(status),
      });
    }
  }

  return {
    modules: Array.from(modules.values()),
    grades,
    deadlines,
    summary: {
      totalModules: modules.size,
      totalGrades: grades.length,
      totalDeadlines: deadlines.length,
      format: "personal_grades",
    },
  };
}

function parseGenericGrades(records, headers, userId) {
  const modules = new Map();
  const grades = [];

  // Best-effort column detection
  const nameCol = headers.find(h => /name|title|assessment|task|item/i.test(h)) || headers[0];
  const gradeCol = headers.find(h => /grade|score|mark|result|percent/i.test(h)) || headers[1];
  const moduleCol = headers.find(h => /module|course|subject|class/i.test(h));

  for (const row of records) {
    const name = row[nameCol]?.trim();
    const gradeStr = row[gradeCol];
    if (!name || !gradeStr) continue;

    const gradeValue = parseFloat(gradeStr.replace(/[^0-9.]/g, ""));
    if (isNaN(gradeValue)) continue;

    const moduleName = moduleCol ? row[moduleCol]?.trim() : "Imported Module";
    const moduleCode = generateModuleCode(moduleName);

    if (!modules.has(moduleCode)) {
      modules.set(moduleCode, {
        name: moduleName,
        code: moduleCode,
        user_id: userId,
      });
    }

    grades.push({
      user_id: userId,
      module_code: moduleCode,
      assessment_name: name,
      grade: gradeValue,
      max_grade: 100,
      weight: 0,
    });
  }

  return {
    modules: Array.from(modules.values()),
    grades,
    summary: {
      totalModules: modules.size,
      totalGrades: grades.length,
      format: "generic",
    },
  };
}

// Helpers

function parseColumnName(colName) {
  // "Assignment: Essay Title (Real)" or "Quiz: Module Name - Quiz Title"
  const match = colName.match(/^(\w+):\s*(.+?)(?:\s*\((?:Real|Percentage)\))?$/);
  if (match) {
    return {
      moduleName: "Imported Module",
      moduleCode: generateModuleCode(match[2].split("-")[0].trim()),
      assessmentName: match[2].trim(),
    };
  }
  return {
    moduleName: "Imported Module",
    moduleCode: "IMP001",
    assessmentName: colName.trim(),
  };
}

function extractModuleName(assessmentName) {
  // Try to extract module from patterns like "BS4021: Strategic Management - Essay"
  const match = assessmentName.match(/^([A-Z]{2,4}\d{3,5})[\s:]+(.+?)(?:\s*[-–]|$)/);
  if (match) return match[2].trim();
  return "Unknown Module";
}

function generateModuleCode(name) {
  if (!name) return "UNK001";
  // Check if it already looks like a code
  const codeMatch = name.match(/^[A-Z]{2,4}\d{3,5}/);
  if (codeMatch) return codeMatch[0];
  // Generate from name
  const words = name.replace(/[^a-zA-Z\s]/g, "").trim().split(/\s+/);
  const prefix = words.map(w => w[0]).join("").toUpperCase().slice(0, 3) || "MOD";
  const hash = name.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 9000 + 1000;
  return `${prefix}${hash}`;
}

function parseMaxGrade(row, col, headers) {
  // Look for a corresponding "max" or "range" column
  const maxCol = headers.find(h =>
    h.includes("maximum") || (h.includes("range") && h.includes(col.split(":")[0]))
  );
  if (maxCol && row[maxCol]) {
    const val = parseFloat(row[maxCol]);
    if (!isNaN(val)) return val;
  }
  return 100;
}

function parseWeight(colName) {
  const match = colName.match(/(\d+(?:\.\d+)?)\s*%/);
  return match ? parseFloat(match[1]) : 0;
}

function parseDateString(dateStr) {
  if (!dateStr) return null;
  // Try ISO format first
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) return d.toISOString();
  // Try UK format DD/MM/YYYY
  const ukMatch = dateStr.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (ukMatch) {
    const year = ukMatch[3].length === 2 ? `20${ukMatch[3]}` : ukMatch[3];
    const d2 = new Date(`${year}-${ukMatch[2].padStart(2, "0")}-${ukMatch[1].padStart(2, "0")}`);
    if (!isNaN(d2.getTime())) return d2.toISOString();
  }
  return null;
}

function mapStatus(status) {
  if (!status) return "not-started";
  if (/submit|done|complete|graded/i.test(status)) return "completed";
  if (/progress|draft|started/i.test(status)) return "in-progress";
  if (/plan|outline/i.test(status)) return "planning";
  return "not-started";
}

module.exports = { parseMoodleCSV };

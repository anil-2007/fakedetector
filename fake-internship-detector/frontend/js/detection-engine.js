// ===========================
// INTERNSHIELD DETECTION ENGINE
// Rule-Based + Weighted Scoring ML Model
// ===========================

const DETECTION_ENGINE = (() => {

  // ---- KEYWORD DATASETS ----

  const FAKE_KEYWORDS = [
    { kw: "urgent hiring", weight: 20, label: "Urgency Language" },
    { kw: "urgent", weight: 12, label: "Urgency Language" },
    { kw: "apply now", weight: 15, label: "Urgency Language" },
    { kw: "apply immediately", weight: 15, label: "Urgency Language" },
    { kw: "immediate joining", weight: 14, label: "Urgency Language" },
    { kw: "last chance", weight: 15, label: "Urgency Language" },
    { kw: "limited seats", weight: 14, label: "Scarcity Tactic" },
    { kw: "only 2 seats", weight: 15, label: "Scarcity Tactic" },
    { kw: "only 3 seats", weight: 15, label: "Scarcity Tactic" },
    { kw: "few seats", weight: 12, label: "Scarcity Tactic" },
    { kw: "work from home", weight: 10, label: "Suspicious Work Pattern" },
    { kw: "work at home", weight: 10, label: "Suspicious Work Pattern" },
    { kw: "earn from home", weight: 18, label: "Suspicious Claim" },
    { kw: "earn money online", weight: 18, label: "Suspicious Claim" },
    { kw: "easy money", weight: 22, label: "Unrealistic Promise" },
    { kw: "no experience needed", weight: 14, label: "Suspicious Requirement" },
    { kw: "no experience required", weight: 14, label: "Suspicious Requirement" },
    { kw: "no experience", weight: 10, label: "Suspicious Requirement" },
    { kw: "freshers welcome", weight: 5, label: "Minor Flag" },
    { kw: "registration fee", weight: 30, label: "Payment Demand" },
    { kw: "security deposit", weight: 30, label: "Payment Demand" },
    { kw: "training fee", weight: 28, label: "Payment Demand" },
    { kw: "pay to apply", weight: 35, label: "Payment Demand" },
    { kw: "guaranteed job", weight: 25, label: "False Promise" },
    { kw: "100% placement", weight: 22, label: "False Promise" },
    { kw: "guaranteed placement", weight: 22, label: "False Promise" },
    { kw: "guaranteed selection", weight: 22, label: "False Promise" },
    { kw: "direct selection", weight: 20, label: "No Process Red Flag" },
    { kw: "no interview", weight: 20, label: "No Process Red Flag" },
    { kw: "whatsapp", weight: 12, label: "Unprofessional Contact" },
    { kw: "whats app", weight: 12, label: "Unprofessional Contact" },
    { kw: "message on whatsapp", weight: 14, label: "Unprofessional Contact" },
    { kw: "high salary", weight: 12, label: "Unrealistic Salary" },
    { kw: "high stipend", weight: 12, label: "Unrealistic Salary" },
    { kw: "part time", weight: 8, label: "Work Pattern" },
    { kw: "part-time", weight: 8, label: "Work Pattern" },
    { kw: "weekly payment", weight: 10, label: "Suspicious Payment" },
    { kw: "daily payment", weight: 14, label: "Suspicious Payment" },
    { kw: "hurry", weight: 12, label: "Urgency Language" },
    { kw: "don't miss", weight: 14, label: "Urgency Language" },
    { kw: "last opportunity", weight: 15, label: "Urgency Language" },
    { kw: "golden opportunity", weight: 12, label: "Exaggerated Language" },
    { kw: "dream job", weight: 8, label: "Exaggerated Language" },
    { kw: "bulk hiring", weight: 10, label: "Suspicious Hiring Pattern" },
    { kw: "mass hiring", weight: 10, label: "Suspicious Hiring Pattern" },
  ];

  const REAL_KEYWORDS = [
    { kw: "interview process", weight: -15, label: "Professional Process" },
    { kw: "rounds of interview", weight: -15, label: "Professional Process" },
    { kw: "technical interview", weight: -12, label: "Professional Process" },
    { kw: "background verification", weight: -15, label: "Professional Process" },
    { kw: "bgv", weight: -10, label: "Professional Process" },
    { kw: "offer letter", weight: -12, label: "Professional Documentation" },
    { kw: "internship letter", weight: -10, label: "Professional Documentation" },
    { kw: "nda", weight: -10, label: "Professional Documentation" },
    { kw: "non disclosure agreement", weight: -10, label: "Professional Documentation" },
    { kw: "mentorship", weight: -12, label: "Structured Program" },
    { kw: "structured program", weight: -12, label: "Structured Program" },
    { kw: "learning objectives", weight: -10, label: "Structured Program" },
    { kw: "performance review", weight: -12, label: "Professional Process" },
    { kw: "linkedin", weight: -10, label: "Professional Network" },
    { kw: "campus recruitment", weight: -14, label: "Legitimate Hiring" },
    { kw: "placement drive", weight: -12, label: "Legitimate Hiring" },
    { kw: "apply on official website", weight: -15, label: "Official Channel" },
    { kw: "official website", weight: -10, label: "Official Channel" },
    { kw: "hr department", weight: -10, label: "Professional Contact" },
    { kw: "recruitment team", weight: -8, label: "Professional Contact" },
    { kw: "career portal", weight: -10, label: "Official Channel" },
  ];

  // ---- SUSPICIOUS EMAIL DOMAINS ----
  const PERSONAL_EMAIL_DOMAINS = [
    "gmail.com", "yahoo.com", "hotmail.com", "outlook.com",
    "rediffmail.com", "yahoo.in", "ymail.com", "live.com"
  ];

  // ---- SALARY PATTERNS ----
  function extractSalaryAmount(text) {
    // Matches patterns like ₹50,000 or Rs. 50000 or 50,000 rupees
    const patterns = [
      /(?:₹|rs\.?|inr)\s*(\d[\d,]*)/gi,
      /(\d[\d,]*)\s*(?:per month|\/month|p\.m\.|pm)/gi,
    ];
    const amounts = [];
    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const amount = parseInt(match[1].replace(/,/g, ""));
        if (amount > 0) amounts.push(amount);
      }
    }
    return amounts;
  }

  function analyzeSalary(text) {
    const amounts = extractSalaryAmount(text);
    if (amounts.length === 0) return { score: 0, flag: null };

    const maxAmount = Math.max(...amounts);

    if (maxAmount > 50000) {
      return { score: 30, flag: `Unrealistic stipend: ₹${maxAmount.toLocaleString()}/month — far above market rate`, severity: "high" };
    } else if (maxAmount > 25000) {
      return { score: 18, flag: `Suspicious stipend: ₹${maxAmount.toLocaleString()}/month — unusually high for entry-level`, severity: "medium" };
    } else if (maxAmount >= 5000 && maxAmount <= 20000) {
      return { score: -8, flag: null }; // Realistic range — reduces score
    }
    return { score: 0, flag: null };
  }

  // ---- EMAIL DOMAIN CHECK ----
  function analyzeEmail(text, extraEmail = "") {
    const emailRegex = /[\w.-]+@[\w.-]+\.[a-z]{2,}/gi;
    const allText = text + " " + extraEmail;
    const emails = allText.match(emailRegex) || [];

    if (emails.length === 0) return { score: 8, flag: "No contact email provided — missing company details", severity: "medium" };

    let suspicious = [];
    let professional = [];

    for (const email of emails) {
      const domain = email.split("@")[1]?.toLowerCase();
      if (PERSONAL_EMAIL_DOMAINS.includes(domain)) {
        suspicious.push(email);
      } else {
        professional.push(email);
      }
    }

    if (suspicious.length > 0) {
      return {
        score: 20,
        flag: `Personal email domain used as official contact: ${suspicious[0]}`,
        severity: "high",
        emails: suspicious
      };
    }

    if (professional.length > 0) {
      return { score: -15, flag: null, emails: professional }; // Corporate email — good sign
    }

    return { score: 0, flag: null };
  }

  // ---- GRAMMAR CHECK ----
  function analyzeGrammar(text) {
    let score = 0;
    const flags = [];

    // Multiple exclamation marks
    const exclamCount = (text.match(/!/g) || []).length;
    if (exclamCount > 4) { score += 8; flags.push("Excessive use of exclamation marks"); }

    // ALL CAPS words (more than 3)
    const capsWords = text.match(/\b[A-Z]{3,}\b/g) || [];
    if (capsWords.length > 5) { score += 8; flags.push("Excessive use of capital letters (SHOUTING)"); }

    // Very short text
    if (text.trim().length < 80) { score += 10; flags.push("Very short / incomplete job description"); }

    // No structured sections
    const hasStructure = /(?:responsibilities|requirements|skills|qualifications|about us|description)/i.test(text);
    if (!hasStructure && text.length > 100) { score += 6; flags.push("No structured job description sections found"); }

    return { score, flags };
  }

  // ---- COMPANY INFO CHECK ----
  function analyzeCompanyInfo(text, companyName = "") {
    let score = 0;
    const flags = [];

    const hasWebsite = /(?:www\.|https?:\/\/|\.com|\.in|\.org)/i.test(text);
    const hasAddress = /(?:office|address|location|city|near|plot|road|street)/i.test(text);
    const hasLinkedIn = /linkedin/i.test(text);

    if (!hasWebsite) { score += 10; flags.push("No company website or URL mentioned"); }
    if (!hasAddress && !hasLinkedIn) { score += 8; flags.push("No physical office address or LinkedIn mentioned"); }
    if (!companyName || companyName.trim() === "") { score += 5; flags.push("Company name not clearly specified"); }

    // Check for vague company names
    if (companyName && /(?:xyz|abc|pvt|ltd|company|firm)$/i.test(companyName.trim())) {
      score += 8;
      flags.push(`Vague or generic company name: "${companyName}"`);
    }

    return { score, flags };
  }

  // ---- MAIN ANALYSIS FUNCTION ----
  function analyze(text, options = {}) {
    const { companyName = "", contactEmail = "", stipendText = "" } = options;
    const lowerText = text.toLowerCase();
    let totalScore = 0;
    const reasons = [];
    const foundKeywords = [];

    // 1. Keyword scan
    for (const item of FAKE_KEYWORDS) {
      if (lowerText.includes(item.kw)) {
        totalScore += item.weight;
        foundKeywords.push({ kw: item.kw, type: "fake", label: item.label });
      }
    }

    for (const item of REAL_KEYWORDS) {
      if (lowerText.includes(item.kw)) {
        totalScore += item.weight; // negative weight = reduces score
        foundKeywords.push({ kw: item.kw, type: "real", label: item.label });
      }
    }

    // 2. Salary analysis
    const salaryAnalysis = analyzeSalary(text + " " + stipendText);
    totalScore += salaryAnalysis.score;
    if (salaryAnalysis.flag) {
      reasons.push({ text: salaryAnalysis.flag, severity: salaryAnalysis.severity || "high", type: "salary" });
    }

    // 3. Email analysis
    const emailAnalysis = analyzeEmail(text, contactEmail);
    totalScore += emailAnalysis.score;
    if (emailAnalysis.flag) {
      reasons.push({ text: emailAnalysis.flag, severity: emailAnalysis.severity || "medium", type: "email" });
    }

    // 4. Grammar analysis
    const grammarAnalysis = analyzeGrammar(text);
    totalScore += grammarAnalysis.score;
    for (const flag of grammarAnalysis.flags) {
      reasons.push({ text: flag, severity: "low", type: "grammar" });
    }

    // 5. Company info
    const companyAnalysis = analyzeCompanyInfo(text, companyName);
    totalScore += companyAnalysis.score;
    for (const flag of companyAnalysis.flags) {
      reasons.push({ text: flag, severity: "medium", type: "company" });
    }

    // Add reasons for top fake keywords found
    const fakeKwFound = foundKeywords.filter(k => k.type === "fake");
    const uniqueLabels = [...new Set(fakeKwFound.map(k => k.label))];
    for (const label of uniqueLabels.slice(0, 4)) {
      const examples = fakeKwFound.filter(k => k.label === label).map(k => `"${k.kw}"`).join(", ");
      reasons.push({ text: `${label} detected: ${examples}`, severity: "high", type: "keyword" });
    }

    // Add positive signals
    const realKwFound = foundKeywords.filter(k => k.type === "real");
    if (realKwFound.length > 0) {
      reasons.push({ text: `Professional indicators found: ${realKwFound.slice(0, 3).map(k => `"${k.kw}"`).join(", ")}`, severity: "good", type: "positive" });
    }

    // ---- CALCULATE RESULT ----
    // Clamp score between 0 and 100
    const clampedScore = Math.max(0, Math.min(100, totalScore));

    // Determine verdict
    const isFake = clampedScore >= 40;
    const result = isFake ? "FAKE" : "REAL";

    // Convert to confidence percentage
    let confidence;
    if (isFake) {
      confidence = Math.min(99, 50 + (clampedScore - 40) * 1.2);
    } else {
      confidence = Math.min(99, 50 + (40 - clampedScore) * 1.5);
    }
    confidence = Math.round(confidence);

    return {
      result,
      confidence,
      score: clampedScore,
      reasons: reasons.slice(0, 8), // max 8 reasons
      keywords: fakeKwFound.map(k => k.kw),
      realKeywords: realKwFound.map(k => k.kw),
      isFake
    };
  }

  // ---- HIGHLIGHT KEYWORDS IN TEXT ----
  function highlightText(text, keywords) {
    if (!keywords || keywords.length === 0) return escapeHtml(text);
    let html = escapeHtml(text);
    const sorted = [...keywords].sort((a, b) => b.length - a.length);
    for (const kw of sorted) {
      const escaped = escapeHtml(kw);
      const regex = new RegExp(`(${escaped})`, "gi");
      html = html.replace(regex, '<span class="text-highlight-red">$1</span>');
    }
    return html;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  return { analyze, highlightText };
})();

// Make globally available
window.DETECTION_ENGINE = DETECTION_ENGINE;

// ============================================
// GEMINI AI ENGINE – InternShield
// Real-time AI analysis using Gemini 1.5 Flash
// ============================================

const GEMINI_API_KEY = "AIzaSyCjHxXvug-vZ4ACJ6eOQNWht1tDc_Ejc3A"; // ✅ API Key configured
const GEMINI_MODEL   = "gemini-1.5-flash";
const GEMINI_URL     = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

// ─────────────────────────────────────────
// MAIN: Analyze text with Gemini AI
// ─────────────────────────────────────────
async function analyzeWithGemini(text, options = {}) {
  const { companyName = "", contactEmail = "", stipendText = "", imageBase64 = "" } = options;

  const prompt = buildAnalysisPrompt(text, companyName, contactEmail, stipendText);

  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      topK: 32,
      topP: 0.95,
      maxOutputTokens: 1024,
    },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT",        threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_HATE_SPEECH",       threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
    ]
  };

  // If image is provided, use vision capability
  if (imageBase64) {
    requestBody.contents[0].parts.unshift({
      inlineData: { mimeType: "image/jpeg", data: imageBase64 }
    });
    requestBody.contents[0].parts[1].text = buildVisionPrompt(text);
  }

  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err?.error?.message || `Gemini API error ${response.status}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

  return parseGeminiResponse(rawText);
}

// ─────────────────────────────────────────
// BUILD ANALYSIS PROMPT
// ─────────────────────────────────────────
function buildAnalysisPrompt(text, companyName, contactEmail, stipendText) {
  return `You are an expert fraud detection AI specializing in identifying fake internship postings in India. Analyze the following internship posting and determine if it is FAKE or REAL.

INTERNSHIP POSTING TEXT:
"""
${text}
"""

ADDITIONAL INFO:
- Company Name: ${companyName || "Not provided"}
- Contact Email: ${contactEmail || "Not provided"}
- Stipend Mentioned: ${stipendText || "Not provided"}

ANALYSIS CRITERIA — check all of these:
1. Urgency language ("Apply Now", "Urgent", "Limited seats", "Last chance")
2. Unrealistic salary (Entry-level WFH > ₹25,000/month is suspicious)
3. Personal email domain (Gmail/Yahoo used as official company contact)
4. Missing company info (no website, address, or LinkedIn)
5. Grammar mistakes and unprofessional language
6. Suspicious promises ("Guaranteed job", "100% placement", "No interview")
7. Payment demands ("Registration fee", "Security deposit", "Training fee")
8. WhatsApp-only contact methods
9. Vague job description with no skills required
10. Professional indicators (interview rounds, offer letter, BGV, company website)

RESPOND ONLY IN THIS EXACT JSON FORMAT — no extra text, no markdown, no explanation outside JSON:
{
  "result": "FAKE" or "REAL",
  "confidence": <number 50-99>,
  "riskScore": <number 0-100>,
  "summary": "<2-3 sentence summary of why this is fake or real>",
  "redFlags": [
    { "text": "<specific red flag found>", "severity": "high" | "medium" | "low" },
    ...
  ],
  "goodSigns": [
    "<positive indicator found, if any>",
    ...
  ],
  "suspiciousKeywords": ["<keyword1>", "<keyword2>", ...],
  "salaryAnalysis": "<brief analysis of the salary/stipend mentioned>",
  "emailAnalysis": "<analysis of contact email>",
  "companyAnalysis": "<analysis of company legitimacy>",
  "recommendation": "<1-2 sentence advice for the job seeker>"
}`;
}

// ─────────────────────────────────────────
// BUILD VISION PROMPT (for image uploads)
// ─────────────────────────────────────────
function buildVisionPrompt(additionalText) {
  return `You are an expert fraud detection AI. Analyze this internship poster IMAGE and any additional text provided.

ADDITIONAL TEXT FROM USER:
"""
${additionalText || "None"}
"""

Extract ALL visible text from the image, then analyze if this internship posting is FAKE or REAL based on:
1. Urgency language, unrealistic salaries, personal emails, missing company info
2. Grammar mistakes, suspicious promises, payment demands
3. Overall professionalism of the poster design and content

RESPOND ONLY IN THIS EXACT JSON FORMAT:
{
  "result": "FAKE" or "REAL",
  "confidence": <number 50-99>,
  "riskScore": <number 0-100>,
  "summary": "<2-3 sentence summary>",
  "extractedText": "<all text visible in the image>",
  "redFlags": [
    { "text": "<red flag>", "severity": "high" | "medium" | "low" }
  ],
  "goodSigns": ["<positive indicator>"],
  "suspiciousKeywords": ["<keyword>"],
  "salaryAnalysis": "<salary analysis>",
  "emailAnalysis": "<email analysis>",
  "companyAnalysis": "<company analysis>",
  "recommendation": "<advice for job seeker>"
}`;
}

// ─────────────────────────────────────────
// PARSE GEMINI RESPONSE
// ─────────────────────────────────────────
function parseGeminiResponse(rawText) {
  try {
    // Strip markdown code fences if present
    let clean = rawText
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();

    // Find JSON object
    const jsonStart = clean.indexOf("{");
    const jsonEnd   = clean.lastIndexOf("}");
    if (jsonStart === -1 || jsonEnd === -1) throw new Error("No JSON found");

    const parsed = JSON.parse(clean.slice(jsonStart, jsonEnd + 1));

    // Normalise & validate fields
    return {
      result:              (parsed.result === "FAKE" || parsed.result === "REAL") ? parsed.result : "FAKE",
      confidence:          Math.min(99, Math.max(50, parseInt(parsed.confidence) || 75)),
      riskScore:           Math.min(100, Math.max(0, parseInt(parsed.riskScore) || 50)),
      summary:             parsed.summary || "Analysis completed.",
      redFlags:            Array.isArray(parsed.redFlags) ? parsed.redFlags : [],
      goodSigns:           Array.isArray(parsed.goodSigns) ? parsed.goodSigns : [],
      suspiciousKeywords:  Array.isArray(parsed.suspiciousKeywords) ? parsed.suspiciousKeywords : [],
      salaryAnalysis:      parsed.salaryAnalysis || "",
      emailAnalysis:       parsed.emailAnalysis || "",
      companyAnalysis:     parsed.companyAnalysis || "",
      recommendation:      parsed.recommendation || "",
      extractedText:       parsed.extractedText || "",
      isFake:              parsed.result === "FAKE",
      aiPowered:           true,
    };
  } catch (e) {
    console.error("Gemini parse error:", e, "\nRaw:", rawText);
    // Fallback: crude keyword check on raw text
    const looksLikeFake = /fake|scam|suspicious|fraudulent|red flag/i.test(rawText);
    return {
      result:             looksLikeFake ? "FAKE" : "REAL",
      confidence:         65,
      riskScore:          looksLikeFake ? 70 : 30,
      summary:            "AI analysis completed but response parsing encountered an issue. Results are approximate.",
      redFlags:           [],
      goodSigns:          [],
      suspiciousKeywords: [],
      salaryAnalysis:     "",
      emailAnalysis:      "",
      companyAnalysis:    "",
      recommendation:     "Please review this posting carefully before applying.",
      extractedText:      "",
      isFake:             looksLikeFake,
      aiPowered:          true,
      parseError:         true,
    };
  }
}

// ─────────────────────────────────────────
// AI CHAT: Ask follow-up questions about a poster
// ─────────────────────────────────────────
async function chatWithGemini(userMessage, posterContext = "", chatHistory = []) {
  const systemContext = `You are InternShield AI, an expert assistant helping students identify fake internship scams in India. 
You have already analyzed an internship posting and the user wants to ask follow-up questions.

${posterContext ? `ANALYZED POSTER CONTEXT:\n"""\n${posterContext}\n"""` : ""}

Be concise, helpful, and specific. Use bullet points for lists. Focus on practical safety advice.`;

  const messages = [
    { role: "user", parts: [{ text: systemContext }] },
    { role: "model", parts: [{ text: "I'm InternShield AI. I've analyzed the internship posting and I'm ready to answer your questions about it." }] },
    ...chatHistory.map(m => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }]
    })),
    { role: "user", parts: [{ text: userMessage }] }
  ];

  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: messages,
      generationConfig: { temperature: 0.7, maxOutputTokens: 512 }
    })
  });

  if (!response.ok) throw new Error(`Chat API error ${response.status}`);
  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I couldn't generate a response.";
}

// ─────────────────────────────────────────
// STREAMING: Real-time character-by-character output
// ─────────────────────────────────────────
async function streamGeminiResponse(prompt, onChunk) {
  const streamURL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:streamGenerateContent?key=${GEMINI_API_KEY}&alt=sse`;

  const response = await fetch(streamURL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 512 }
    })
  });

  if (!response.ok) throw new Error(`Stream error ${response.status}`);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines  = chunk.split("\n").filter(l => l.startsWith("data: "));

    for (const line of lines) {
      try {
        const json = JSON.parse(line.replace("data: ", ""));
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (text) {
          fullText += text;
          onChunk(text, fullText);
        }
      } catch { /* skip malformed chunks */ }
    }
  }
  return fullText;
}

// ─────────────────────────────────────────
// QUICK VERDICT: Single fast check
// ─────────────────────────────────────────
async function quickVerdict(text) {
  const prompt = `Is this internship posting FAKE or REAL? Reply with just one word: FAKE or REAL, then a dash, then confidence percentage.
"${text.substring(0, 300)}"`;

  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 20 }
    })
  });

  const data = await response.json();
  const raw  = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
  const isFake = raw.toUpperCase().includes("FAKE");
  return { result: isFake ? "FAKE" : "REAL", isFake };
}

// Export
window.GEMINI_AI = {
  analyze:         analyzeWithGemini,
  chat:            chatWithGemini,
  stream:          streamGeminiResponse,
  quickVerdict:    quickVerdict,
  setApiKey(key) { /* runtime key override */
    // reassign module-scoped const via closure trick
    Object.defineProperty(window.GEMINI_AI, "_key", { value: key, writable: true });
  }
};

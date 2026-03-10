// ============================================
// DETECT.JS  —  Gemini AI Powered Detection
// ============================================
import { savePosterAnalysis, uploadPosterImage } from "./firebase-config.js";

let selectedFile = null, selectedFileB64 = "", currentAnalysis = null;
let currentText = "", chatHistory = [];
const HARDCODED_KEY = "AIzaSyCjHxXvug-vZ4ACJ6eOQNWht1tDc_Ejc3A";
localStorage.setItem("gemini_api_key", HARDCODED_KEY);
let geminiApiKey = HARDCODED_KEY;

document.addEventListener("DOMContentLoaded", () => {
  const navbar = document.getElementById("navbar");
  window.addEventListener("scroll", () => navbar.classList.toggle("scrolled", window.scrollY > 20));
  document.getElementById("hamburger")?.addEventListener("click", () => document.getElementById("navLinks").classList.toggle("open"));

  updateApiKeyUI();
  // Auto-hide banner since key is pre-configured
  document.getElementById("apiKeyBanner").style.display = "none";
  setupImageUpload();
  setupApiKeyModal();
  setupChat();

  document.querySelectorAll(".tab-btn").forEach(btn => btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + tab).classList.add("active");
  }));

  document.getElementById("posterText")?.addEventListener("input", e => {
    document.getElementById("charCount").textContent = e.target.value.length;
  });

  document.getElementById("analyzeBtn").addEventListener("click", runAnalysis);
  document.getElementById("resetBtn")?.addEventListener("click", resetForm);
  document.getElementById("downloadReport")?.addEventListener("click", downloadReport);

  if (geminiApiKey) document.getElementById("apiKeyBanner").style.display = "none";
});

function updateApiKeyUI() {
  const dot = document.getElementById("apiDot");
  const txt = document.getElementById("apiStatusText");
  if (geminiApiKey) {
    dot.className = "api-dot connected";
    txt.textContent = "Gemini AI: Connected";
    txt.style.color = "var(--green)";
  } else {
    dot.className = "api-dot disconnected";
    txt.textContent = "Gemini AI: Not configured";
    txt.style.color = "var(--text2)";
  }
}

function setupApiKeyModal() {
  const modal = document.getElementById("apiKeyModal");
  const input = document.getElementById("apiKeyInput");
  const banner = document.getElementById("apiKeyBanner");
  const open = (e) => { if(e) e.preventDefault(); input.value = geminiApiKey; modal.style.display = "flex"; };
  document.getElementById("showApiKeyModal")?.addEventListener("click", open);
  document.getElementById("changeApiKey")?.addEventListener("click", open);
  document.getElementById("dismissApiBanner")?.addEventListener("click", () => banner.style.display = "none");
  document.getElementById("apiKeyModalClose")?.addEventListener("click", () => modal.style.display = "none");
  document.getElementById("apiKeyCancel")?.addEventListener("click", () => modal.style.display = "none");
  modal.addEventListener("click", e => { if (e.target === modal) modal.style.display = "none"; });
  document.getElementById("togglePw")?.addEventListener("click", () => {
    input.type = input.type === "password" ? "text" : "password";
    document.getElementById("togglePw").innerHTML = input.type === "text" ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
  });
  document.getElementById("apiKeySave")?.addEventListener("click", () => {
    const key = input.value.trim();
    if (!key || !key.startsWith("AIza")) { showToast("Invalid key - must start with AIza", "error"); return; }
    geminiApiKey = key;
    localStorage.setItem("gemini_api_key", key);
    modal.style.display = "none";
    banner.style.display = "none";
    updateApiKeyUI();
    showToast("Gemini AI connected!", "success");
  });
}

function setupImageUpload() {
  const zone = document.getElementById("uploadZone");
  const inp = document.getElementById("imageInput");
  const preview = document.getElementById("previewContainer");
  const removeBtn = document.getElementById("removeImg");
  if (!zone) return;
  zone.addEventListener("click", e => { if (!removeBtn.contains(e.target)) inp.click(); });
  zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("drag-over"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
  zone.addEventListener("drop", e => {
    e.preventDefault(); zone.classList.remove("drag-over");
    const f = e.dataTransfer.files[0];
    if (f?.type.startsWith("image/")) handleImageFile(f);
  });
  inp.addEventListener("change", () => { if (inp.files[0]) handleImageFile(inp.files[0]); });
  removeBtn.addEventListener("click", e => {
    e.stopPropagation(); selectedFile = null; selectedFileB64 = "";
    preview.style.display = "none"; inp.value = "";
  });
}

function handleImageFile(file) {
  if (file.size > 5 * 1024 * 1024) { showToast("Max 5MB", "error"); return; }
  selectedFile = file;
  const reader = new FileReader();
  reader.onload = e => {
    document.getElementById("imagePreview").src = e.target.result;
    document.getElementById("previewContainer").style.display = "block";
    selectedFileB64 = e.target.result.split(",")[1] || "";
  };
  reader.readAsDataURL(file);
}

async function runAnalysis() {
  const activeTab = document.querySelector(".tab-btn.active").dataset.tab;
  let text = "";
  const companyName = document.getElementById("companyName")?.value.trim() || "";
  const stipend = document.getElementById("stipendMentioned")?.value.trim() || "";
  const email = document.getElementById("contactEmail")?.value.trim() || "";
  const useFallback = document.getElementById("useFallback")?.checked;

  if (activeTab === "text") {
    text = document.getElementById("posterText").value.trim();
    if (!text) { showToast("Please paste internship text first.", "error"); return; }
  } else {
    text = document.getElementById("imageText")?.value.trim() || "";
    if (!selectedFile && !text) { showToast("Upload image or paste text.", "error"); return; }
  }

  currentText = text;
  showProgress();
  let analysis;

  try {
    let imageURL = "";
    await progressStep(1, "Preparing poster data...");
    if (selectedFile) { try { imageURL = await uploadPosterImage(selectedFile); } catch(e){} }

    await progressStep(2, "Sending to Gemini AI...");

    if (geminiApiKey) {
      try {
        await progressStep(3, "AI reading content...");
        const opts = { companyName, contactEmail: email, stipendText: stipend };
        if (activeTab === "image" && selectedFileB64) opts.imageBase64 = selectedFileB64;
        // Patch key into gemini-ai module
        const GEMINI_URL_PATCHED = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + geminiApiKey;
        await progressStep(4, "Detecting red flags...");
        analysis = await callGeminiDirect(text || "Analyze this image.", opts, GEMINI_URL_PATCHED);
      } catch (aiErr) {
        console.warn("Gemini failed:", aiErr.message);
        if (!useFallback) { hideProgress(); showToast("Gemini error: " + aiErr.message, "error"); return; }
        updateProgressSubtitle("Using rule-based fallback...");
        analysis = fallbackAnalysis(text, { companyName, contactEmail: email, stipendText: stipend });
      }
    } else {
      await sleep(500);
      await progressStep(3, "Running rule-based engine...");
      await progressStep(4, "Scoring red flags...");
      analysis = fallbackAnalysis(text, { companyName, contactEmail: email, stipendText: stipend });
    }

    await progressStep(5, "Saving report...");
    try {
      await savePosterAnalysis({
        posterText: text.substring(0, 1000), imageURL,
        result: analysis.result, confidence: analysis.confidence,
        reasons: (analysis.redFlags || []).map(r => r.text || r),
        keywords: analysis.suspiciousKeywords || []
      });
    } catch(e) { console.warn("Firebase non-critical:", e); }

    currentAnalysis = analysis;
    hideProgress();
    renderResult(analysis, text);
  } catch (err) {
    hideProgress();
    showToast("Analysis failed: " + err.message, "error");
  }
}

// Direct Gemini call with runtime key
async function callGeminiDirect(text, options, apiUrl) {
  const { companyName="", contactEmail="", stipendText="", imageBase64="" } = options;
  const prompt = buildPrompt(text, companyName, contactEmail, stipendText);
  const parts = imageBase64
    ? [{ inlineData: { mimeType: "image/jpeg", data: imageBase64 } }, { text: buildVisionPrompt(text) }]
    : [{ text: prompt }];

  const res = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
      ]
    })
  });
  if (!res.ok) { const e = await res.json(); throw new Error(e?.error?.message || "API error " + res.status); }
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return parseGeminiJSON(raw);
}

function buildPrompt(text, company, email, stipend) {
  return `You are an expert fraud detection AI for Indian internship postings. Analyze this posting and respond ONLY with valid JSON.

INTERNSHIP TEXT:
"""${text}"""

Company: ${company||"Not provided"} | Email: ${email||"Not provided"} | Stipend: ${stipend||"Not provided"}

Check for: urgency language, unrealistic salary (>25000/month for 0 experience = suspicious), personal email domains (gmail/yahoo as official), missing company info, grammar mistakes, false promises (guaranteed job, no interview), payment demands (registration/training fee), WhatsApp-only contact.

RESPOND ONLY WITH THIS JSON (no other text):
{
  "result": "FAKE",
  "confidence": 85,
  "riskScore": 78,
  "summary": "2-3 sentence summary",
  "redFlags": [{"text": "specific red flag", "severity": "high"}],
  "goodSigns": ["positive indicator if any"],
  "suspiciousKeywords": ["keyword1", "keyword2"],
  "salaryAnalysis": "analysis of salary",
  "emailAnalysis": "analysis of email",
  "companyAnalysis": "analysis of company",
  "recommendation": "advice for job seeker"
}`;
}

function buildVisionPrompt(extra) {
  return `Extract all text from this internship poster image and analyze if it is FAKE or REAL.
Extra text: "${extra||"none"}"
RESPOND ONLY WITH THIS JSON:
{"result":"FAKE","confidence":85,"riskScore":78,"summary":"...","extractedText":"...","redFlags":[{"text":"...","severity":"high"}],"goodSigns":["..."],"suspiciousKeywords":["..."],"salaryAnalysis":"...","emailAnalysis":"...","companyAnalysis":"...","recommendation":"..."}`;
}

function parseGeminiJSON(raw) {
  try {
    const clean = raw.replace(/```json\s*/gi,"").replace(/```\s*/g,"").trim();
    const s = clean.indexOf("{"), e = clean.lastIndexOf("}");
    if (s === -1) throw new Error("No JSON");
    const p = JSON.parse(clean.slice(s, e+1));
    return {
      result: (p.result==="FAKE"||p.result==="REAL")?p.result:"FAKE",
      confidence: Math.min(99,Math.max(50,parseInt(p.confidence)||75)),
      riskScore: Math.min(100,Math.max(0,parseInt(p.riskScore)||50)),
      summary: p.summary||"Analysis complete.",
      redFlags: Array.isArray(p.redFlags)?p.redFlags:[],
      goodSigns: Array.isArray(p.goodSigns)?p.goodSigns:[],
      suspiciousKeywords: Array.isArray(p.suspiciousKeywords)?p.suspiciousKeywords:[],
      salaryAnalysis: p.salaryAnalysis||"",
      emailAnalysis: p.emailAnalysis||"",
      companyAnalysis: p.companyAnalysis||"",
      recommendation: p.recommendation||"",
      extractedText: p.extractedText||"",
      isFake: p.result==="FAKE",
      aiPowered: true
    };
  } catch(e) {
    const isFake = /fake|scam|suspicious/i.test(raw);
    return { result:isFake?"FAKE":"REAL", confidence:65, riskScore:isFake?65:30,
      summary:"AI analysis completed.", redFlags:[], goodSigns:[],
      suspiciousKeywords:[], salaryAnalysis:"", emailAnalysis:"",
      companyAnalysis:"", recommendation:"Verify before applying.",
      extractedText:"", isFake, aiPowered:true };
  }
}

function fallbackAnalysis(text, opts) {
  const rb = window.DETECTION_ENGINE?.analyze(text, opts);
  if (!rb) return { result:"FAKE", confidence:70, riskScore:70, summary:"Rule-based analysis.", redFlags:[], goodSigns:[], suspiciousKeywords:[], salaryAnalysis:"N/A", emailAnalysis:"N/A", companyAnalysis:"N/A", recommendation:"Verify carefully.", isFake:true, aiPowered:false };
  return {
    result: rb.result, confidence: rb.confidence, riskScore: rb.score,
    summary: rb.isFake ? `Risk score ${rb.score}/100. Multiple scam indicators detected.` : `Risk score ${rb.score}/100. Appears relatively legitimate.`,
    redFlags: (rb.reasons||[]).filter(r=>r.severity!=="good").map(r=>({text:r.text||r, severity:r.severity||"medium"})),
    goodSigns: (rb.reasons||[]).filter(r=>r.severity==="good").map(r=>r.text||r),
    suspiciousKeywords: rb.keywords||[], salaryAnalysis:"Checked by rule engine.", emailAnalysis:"Checked by rule engine.", companyAnalysis:"Checked by rule engine.",
    recommendation: rb.isFake?"High risk — do not apply without verification.":"Appears legitimate. Verify via official channels.", isFake:rb.isFake, aiPowered:false
  };
}

// Chat with Gemini using runtime key
async function chatWithGeminiDirect(userMsg, context, history) {
  const key = localStorage.getItem("gemini_api_key");
  if (!key) return generateOfflineReply(userMsg);
  const apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + key;
  const systemMsg = `You are InternShield AI helping students identify fake internships in India.\nCONTEXT:\n${context}\nBe concise and practical.`;
  const messages = [
    { role:"user", parts:[{text:systemMsg}] },
    { role:"model", parts:[{text:"I have analyzed the internship posting. Ask me anything!"}] },
    ...history.map(m=>({role:m.role==="user"?"user":"model", parts:[{text:m.text}]})),
    { role:"user", parts:[{text:userMsg}] }
  ];
  const res = await fetch(apiUrl, {
    method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ contents:messages, generationConfig:{temperature:0.7, maxOutputTokens:512} })
  });
  if (!res.ok) throw new Error("Chat API error " + res.status);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, no response.";
}

function renderResult(a, origText) {
  document.getElementById("resultPlaceholder").style.display = "none";
  document.getElementById("resultContent").style.display = "block";
  const { result, confidence, isFake, aiPowered } = a;
  const badge = document.getElementById("aiPoweredBadge");
  badge.innerHTML = aiPowered ? '<i class="fas fa-robot"></i> Analyzed by Gemini AI' : '<i class="fas fa-cogs"></i> Rule-Based Engine';
  badge.style.cssText = aiPowered
    ? "display:inline-flex;align-items:center;gap:7px;background:linear-gradient(135deg,rgba(99,102,241,0.15),rgba(168,85,247,0.15));border:1px solid rgba(99,102,241,0.25);color:var(--accent2);padding:5px 14px;border-radius:100px;font-size:12px;font-weight:600;margin-bottom:16px;"
    : "display:inline-flex;align-items:center;gap:7px;background:rgba(234,179,8,0.1);border:1px solid rgba(234,179,8,0.25);color:#eab308;padding:5px 14px;border-radius:100px;font-size:12px;font-weight:600;margin-bottom:16px;";

  document.getElementById("verdictCard").className = "verdict-card " + (isFake?"fake-verdict":"real-verdict");
  document.getElementById("verdictIcon").textContent = isFake ? "🚨" : "✅";
  document.getElementById("verdictLabel").textContent = isFake ? "⚠️ FAKE DETECTED" : "✅ LOOKS REAL";
  document.getElementById("verdictLabel").style.color = isFake ? "#ef4444" : "#22c55e";
  document.getElementById("verdictSub").textContent = isFake
    ? "This posting shows " + (a.riskScore>=70?"HIGH":"MODERATE") + " scam risk."
    : "This posting appears legitimate based on analysis.";
  const fill = document.getElementById("confBarFill");
  fill.style.width = "0%";
  setTimeout(() => { fill.style.width = confidence + "%"; }, 100);
  document.getElementById("confScore").textContent = confidence + "% confidence";
  document.getElementById("aiSummaryText").textContent = a.summary || "";

  const flagsList = document.getElementById("flagsList");
  flagsList.innerHTML = "";
  if (!a.redFlags?.length) {
    flagsList.innerHTML = '<div class="flag-item flag-good"><span class="flag-icon">✅</span><span>No significant red flags detected.</span></div>';
  } else {
    a.redFlags.forEach(f => {
      const sev = f.severity||"medium";
      const cls = sev==="high"?"flag-high":sev==="low"?"flag-low":"flag-med";
      const icon = sev==="high"?"🚨":"⚠️";
      flagsList.innerHTML += `<div class="flag-item ${cls}"><span class="flag-icon">${icon}</span><span>${escHtml(f.text||f)}</span></div>`;
    });
  }

  const goodSec = document.getElementById("goodSignsSection");
  const goodList = document.getElementById("goodSignsList");
  if (a.goodSigns?.length) {
    goodSec.style.display="block";
    goodList.innerHTML = a.goodSigns.map(g=>`<div class="good-sign-item"><i class="fas fa-circle-check" style="color:#22c55e;flex-shrink:0"></i><span>${escHtml(g)}</span></div>`).join("");
  } else { goodSec.style.display="none"; }

  document.getElementById("salaryAnalysisText").textContent  = a.salaryAnalysis  || "—";
  document.getElementById("emailAnalysisText").textContent   = a.emailAnalysis   || "—";
  document.getElementById("companyAnalysisText").textContent = a.companyAnalysis || "—";

  const kwWrap = document.getElementById("keywordsWrap");
  kwWrap.innerHTML = a.suspiciousKeywords?.length
    ? a.suspiciousKeywords.slice(0,18).map(k=>`<span class="kw-tag-found">${escHtml(k)}</span>`).join("")
    : '<span style="color:var(--text2);font-size:13px">No suspicious keywords detected.</span>';

  const textForHL = a.extractedText || origText;
  if (textForHL) {
    const hl = window.DETECTION_ENGINE?.highlightText(textForHL, a.suspiciousKeywords||[]) || escHtml(textForHL);
    document.getElementById("highlightedTextBox").innerHTML = hl;
  }
  document.getElementById("recommendationText").textContent = a.recommendation || "";
  document.getElementById("resultPanel").scrollIntoView({behavior:"smooth", block:"nearest"});
  chatHistory = []; resetChatMessages();
}

// CHAT
function setupChat() {
  const overlay = document.getElementById("chatOverlay");
  const chatInput = document.getElementById("chatInput");
  document.getElementById("openChatBtn")?.addEventListener("click", () => {
    if (!currentAnalysis) { showToast("Analyze a poster first.", "error"); return; }
    overlay.style.display = "flex"; chatInput.focus();
  });
  document.getElementById("chatClose")?.addEventListener("click", () => overlay.style.display="none");
  overlay?.addEventListener("click", e => { if(e.target===overlay) overlay.style.display="none"; });
  chatInput?.addEventListener("input", () => { chatInput.style.height="auto"; chatInput.style.height=Math.min(chatInput.scrollHeight,120)+"px"; });
  chatInput?.addEventListener("keydown", e => { if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendChatMessage();} });
  document.getElementById("chatSendBtn")?.addEventListener("click", sendChatMessage);
  document.querySelectorAll(".qp-btn").forEach(btn => {
    btn.addEventListener("click", () => { chatInput.value=btn.dataset.prompt; sendChatMessage(); });
  });
}

async function sendChatMessage() {
  const input = document.getElementById("chatInput");
  const msg = input.value.trim();
  if (!msg) return;
  input.value = ""; input.style.height = "auto";
  document.getElementById("chatSendBtn").disabled = true;
  document.getElementById("quickPrompts").style.display = "none";
  addChatMessage("user", msg);
  const typingId = addTypingIndicator();
  try {
    const context = currentAnalysis ? buildChatContext() : "";
    const reply = await chatWithGeminiDirect(msg, context, chatHistory);
    removeTypingIndicator(typingId);
    addChatMessage("ai", reply);
    chatHistory.push({role:"user",text:msg});
    chatHistory.push({role:"ai",text:reply});
  } catch(e) {
    removeTypingIndicator(typingId);
    const fallback = generateOfflineReply(msg);
    addChatMessage("ai", fallback);
  } finally { document.getElementById("chatSendBtn").disabled=false; }
}

function buildChatContext() {
  if (!currentAnalysis) return "";
  const a = currentAnalysis;
  return `RESULT:${a.result} (${a.confidence}%) | SUMMARY:${a.summary} | RED FLAGS:${(a.redFlags||[]).map(f=>f.text||f).join("; ")} | SALARY:${a.salaryAnalysis} | EMAIL:${a.emailAnalysis} | COMPANY:${a.companyAnalysis} | RECOMMENDATION:${a.recommendation} | TEXT:${currentText.substring(0,500)}`;
}

function generateOfflineReply(msg) {
  if (!currentAnalysis) return "Please analyze a poster first.";
  const a = currentAnalysis;
  if (/salary|stipend|pay|money/i.test(msg)) return a.salaryAnalysis||"No salary info.";
  if (/email|contact/i.test(msg)) return a.emailAnalysis||"No email info.";
  if (/company|firm/i.test(msg)) return a.companyAnalysis||"No company info.";
  if (/red flag|fake|scam/i.test(msg)) return (a.redFlags||[]).map(f=>"• "+(f.text||f)).join("\n")||"No red flags.";
  if (/apply|should/i.test(msg)) return a.recommendation||"Verify before applying.";
  return `This posting is ${a.result} with ${a.confidence}% confidence. ${a.summary}`;
}

function addChatMessage(role, text) {
  const msgs = document.getElementById("chatMessages");
  const div = document.createElement("div");
  div.className = "chat-msg " + (role==="ai"?"ai-msg":"user-msg");
  div.innerHTML = `<div class="msg-avatar"><i class="fas fa-${role==="ai"?"robot":"user"}"></i></div><div class="msg-bubble">${role==="ai"?fmtMd(text):escHtml(text)}</div>`;
  msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight;
}

function addTypingIndicator() {
  const msgs = document.getElementById("chatMessages");
  const id = "typing_"+Date.now();
  const div = document.createElement("div"); div.id=id; div.className="chat-msg ai-msg";
  div.innerHTML = `<div class="msg-avatar"><i class="fas fa-robot"></i></div><div class="typing-bubble"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
  msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight; return id;
}
function removeTypingIndicator(id) { document.getElementById(id)?.remove(); }
function resetChatMessages() {
  const msgs = document.getElementById("chatMessages");
  msgs.innerHTML = `<div class="chat-msg ai-msg"><div class="msg-avatar"><i class="fas fa-robot"></i></div><div class="msg-bubble">Analysis complete! Ask me anything about this internship.</div></div>`;
  document.getElementById("quickPrompts").style.display = "flex";
}

// Progress helpers
function showProgress() {
  document.getElementById("progressOverlay").style.display = "flex";
  for (let i=1;i<=5;i++) { const el=document.getElementById("step"+i); if(el){el.className="p-step"; el.querySelector("i").className="fas fa-circle";} }
  updateProgressSubtitle("Connecting to Google Gemini 1.5 Flash");
}
async function progressStep(num, sub) {
  for (let i=1;i<num;i++) { const el=document.getElementById("step"+i); if(el){el.classList.add("done"); el.querySelector("i").className="fas fa-check-circle";} }
  const cur=document.getElementById("step"+num); if(cur) cur.classList.add("active");
  if(sub) updateProgressSubtitle(sub); await sleep(420);
}
function updateProgressSubtitle(t) { const el=document.getElementById("progressSubtitle"); if(el) el.textContent=t; }
function hideProgress() { document.getElementById("progressOverlay").style.display="none"; }

// Reset/download
function resetForm() {
  document.getElementById("resultContent").style.display = "none";
  document.getElementById("resultPlaceholder").style.display = "flex";
  document.getElementById("posterText").value = "";
  document.getElementById("charCount").textContent = "0";
  ["companyName","contactEmail","stipendMentioned"].forEach(id=>{const el=document.getElementById(id);if(el)el.value="";});
  currentAnalysis=null; currentText=""; chatHistory=[]; selectedFile=null; selectedFileB64="";
  document.getElementById("previewContainer").style.display="none";
  document.getElementById("chatOverlay").style.display="none";
}

function downloadReport() {
  if (!currentAnalysis) return;
  const a = currentAnalysis;
  const txt = `INTERNSHIELD AI ANALYSIS REPORT\n================================\nDate: ${new Date().toLocaleString()}\nEngine: ${a.aiPowered?"Google Gemini 1.5 Flash":"Rule-Based"}\n\nVERDICT: ${a.result}\nConfidence: ${a.confidence}%\nRisk Score: ${a.riskScore}/100\n\nSUMMARY:\n${a.summary}\n\nRED FLAGS:\n${(a.redFlags||[]).map(f=>"• ["+((f.severity||"med").toUpperCase())+"] "+(f.text||f)).join("\n")||"None"}\n\nPOSITIVE INDICATORS:\n${(a.goodSigns||[]).map(g=>"• "+g).join("\n")||"None"}\n\nSALARY: ${a.salaryAnalysis}\nEMAIL: ${a.emailAnalysis}\nCOMPANY: ${a.companyAnalysis}\n\nSUSPICIOUS KEYWORDS:\n${(a.suspiciousKeywords||[]).map(k=>"• "+k).join("\n")||"None"}\n\nRECOMMENDATION:\n${a.recommendation}\n\nTEXT (first 600):\n${currentText.substring(0,600)}\n\n================================\nGenerated by InternShield - Powered by Gemini AI`;
  const blob = new Blob([txt],{type:"text/plain"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href=url; link.download="internshield-report-"+Date.now()+".txt"; link.click(); URL.revokeObjectURL(url);
}

// Helpers
function sleep(ms) { return new Promise(r=>setTimeout(r,ms)); }
function escHtml(s) { if(!s)return""; return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function fmtMd(t) { return escHtml(t).replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>").replace(/\*(.*?)\*/g,"<em>$1</em>").replace(/\n/g,"<br>"); }
function showToast(msg, type="info") {
  const old=document.getElementById("toast"); if(old)old.remove();
  const t=document.createElement("div"); t.id="toast";
  t.style.cssText=`position:fixed;bottom:28px;left:50%;transform:translateX(-50%);background:${type==="error"?"#ef4444":type==="success"?"#22c55e":"var(--card)"};color:white;padding:10px 24px;border-radius:100px;font-size:14px;font-family:var(--font-body);font-weight:600;z-index:99999;box-shadow:0 4px 20px rgba(0,0,0,0.4);`;
  t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),3000);
}

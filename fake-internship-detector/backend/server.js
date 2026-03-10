// ===========================
// INTERNSHIELD BACKEND
// Node.js + Express + Firebase Admin
// ===========================

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const admin = require("firebase-admin");

const app = express();
const PORT = process.env.PORT || 3000;

// ---- FIREBASE ADMIN INIT ----
// For production: set GOOGLE_APPLICATION_CREDENTIALS env var or use service account JSON
try {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: "project-rk2007",
    storageBucket: "project-rk2007.firebasestorage.app"
  });
} catch (e) {
  // Already initialized (hot reload)
}

const db = admin.firestore();
const bucket = admin.storage().bucket();

// ---- MIDDLEWARE ----
app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "../frontend")));

// ---- MULTER (image upload) ----
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only images allowed"), false);
  }
});

// =============================
// DETECTION ENGINE (server-side)
// =============================

const FAKE_KEYWORDS = [
  { kw: "urgent hiring", weight: 20 }, { kw: "urgent", weight: 12 },
  { kw: "apply now", weight: 15 }, { kw: "apply immediately", weight: 15 },
  { kw: "immediate joining", weight: 14 }, { kw: "last chance", weight: 15 },
  { kw: "limited seats", weight: 14 }, { kw: "work from home", weight: 10 },
  { kw: "earn from home", weight: 18 }, { kw: "easy money", weight: 22 },
  { kw: "no experience needed", weight: 14 }, { kw: "no experience required", weight: 14 },
  { kw: "registration fee", weight: 30 }, { kw: "security deposit", weight: 30 },
  { kw: "training fee", weight: 28 }, { kw: "guaranteed job", weight: 25 },
  { kw: "100% placement", weight: 22 }, { kw: "direct selection", weight: 20 },
  { kw: "no interview", weight: 20 }, { kw: "whatsapp", weight: 12 },
  { kw: "high salary", weight: 12 }, { kw: "daily payment", weight: 14 },
  { kw: "weekly payment", weight: 10 }, { kw: "bulk hiring", weight: 10 }
];

const REAL_KEYWORDS = [
  { kw: "interview process", weight: -15 }, { kw: "background verification", weight: -15 },
  { kw: "offer letter", weight: -12 }, { kw: "mentorship", weight: -12 },
  { kw: "structured program", weight: -12 }, { kw: "linkedin", weight: -10 },
  { kw: "campus recruitment", weight: -14 }, { kw: "official website", weight: -10 },
  { kw: "hr department", weight: -10 }, { kw: "performance review", weight: -12 }
];

const PERSONAL_DOMAINS = ["gmail.com","yahoo.com","hotmail.com","outlook.com","rediffmail.com"];

function serverAnalyze(text, options = {}) {
  const { companyName = "", contactEmail = "", stipendText = "" } = options;
  const lower = text.toLowerCase();
  let score = 0;
  const reasons = [];
  const keywords = [];

  // Keyword scan
  for (const { kw, weight } of FAKE_KEYWORDS) {
    if (lower.includes(kw)) { score += weight; keywords.push(kw); }
  }
  for (const { kw, weight } of REAL_KEYWORDS) {
    if (lower.includes(kw)) { score += weight; }
  }

  // Salary check
  const salaryMatches = text.match(/(?:₹|rs\.?|inr)\s*(\d[\d,]*)/gi) || [];
  for (const match of salaryMatches) {
    const amount = parseInt(match.replace(/[₹rsinR\s.,]/gi, ""));
    if (amount > 50000) { score += 30; reasons.push(`Unrealistic stipend: ₹${amount.toLocaleString()}/month`); }
    else if (amount > 25000) { score += 18; reasons.push(`Unusually high stipend: ₹${amount.toLocaleString()}/month`); }
  }

  // Email check
  const emailMatch = (text + " " + contactEmail).match(/[\w.-]+@[\w.-]+\.[a-z]{2,}/gi) || [];
  for (const email of emailMatch) {
    const domain = email.split("@")[1]?.toLowerCase();
    if (PERSONAL_DOMAINS.includes(domain)) {
      score += 20;
      reasons.push(`Personal email used as official contact: ${email}`);
      break;
    }
  }

  // Company check
  if (!companyName) { score += 5; reasons.push("No company name provided"); }
  if (!/(?:www\.|https?:\/\/)/i.test(text)) { score += 10; reasons.push("No company website mentioned"); }

  const clampedScore = Math.max(0, Math.min(100, score));
  const isFake = clampedScore >= 40;
  const confidence = isFake
    ? Math.min(99, Math.round(50 + (clampedScore - 40) * 1.2))
    : Math.min(99, Math.round(50 + (40 - clampedScore) * 1.5));

  return {
    result: isFake ? "FAKE" : "REAL",
    confidence,
    score: clampedScore,
    reasons: reasons.slice(0, 6),
    keywords: keywords.slice(0, 10),
    isFake
  };
}

// =============================
// ROUTES
// =============================

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "InternShield API", version: "1.0.0" });
});

// POST /api/analyzePoster
app.post("/api/analyzePoster", async (req, res) => {
  try {
    const { posterText, companyName, contactEmail, stipendText } = req.body;

    if (!posterText || posterText.trim().length === 0) {
      return res.status(400).json({ error: "posterText is required" });
    }

    const analysis = serverAnalyze(posterText, { companyName, contactEmail, stipendText });
    res.json({ success: true, ...analysis });
  } catch (err) {
    console.error("Analyze error:", err);
    res.status(500).json({ error: "Analysis failed" });
  }
});

// POST /api/uploadPoster (with image + text)
app.post("/api/uploadPoster", upload.single("image"), async (req, res) => {
  try {
    const { posterText, companyName, contactEmail, stipendText } = req.body;
    let imageURL = "";

    // Upload image to Firebase Storage
    if (req.file) {
      const filename = `posters/${Date.now()}_${req.file.originalname}`;
      const fileRef = bucket.file(filename);
      await fileRef.save(req.file.buffer, { contentType: req.file.mimetype });
      await fileRef.makePublic();
      imageURL = `https://storage.googleapis.com/${bucket.name}/${filename}`;
    }

    const text = posterText || "";
    const analysis = serverAnalyze(text, { companyName, contactEmail, stipendText });

    // Save to Firestore
    const docRef = await db.collection("posters").add({
      posterText: text.substring(0, 1000),
      imageURL,
      result: analysis.result,
      confidence: analysis.confidence,
      reasons: analysis.reasons,
      keywords: analysis.keywords,
      timestamp: admin.firestore.Timestamp.now()
    });

    res.json({ success: true, id: docRef.id, ...analysis });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Upload failed: " + err.message });
  }
});

// GET /api/posters
app.get("/api/posters", async (req, res) => {
  try {
    const snapshot = await db.collection("posters")
      .orderBy("timestamp", "desc")
      .limit(100)
      .get();
    const posters = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json({ success: true, posters, total: posters.length });
  } catch (err) {
    console.error("Fetch error:", err);
    res.status(500).json({ error: "Failed to fetch posters" });
  }
});

// GET /api/posters/:id
app.get("/api/posters/:id", async (req, res) => {
  try {
    const doc = await db.collection("posters").doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: "Not found" });
    res.json({ success: true, id: doc.id, ...doc.data() });
  } catch (err) {
    res.status(500).json({ error: "Fetch failed" });
  }
});

// DELETE /api/poster/:id
app.delete("/api/poster/:id", async (req, res) => {
  try {
    await db.collection("posters").doc(req.params.id).delete();
    res.json({ success: true, message: "Deleted successfully" });
  } catch (err) {
    console.error("Delete error:", err);
    res.status(500).json({ error: "Delete failed" });
  }
});

// GET /api/stats
app.get("/api/stats", async (req, res) => {
  try {
    const snapshot = await db.collection("posters").get();
    const posters = snapshot.docs.map(d => d.data());
    const total = posters.length;
    const fakes = posters.filter(p => p.result === "FAKE").length;
    const reals = posters.filter(p => p.result === "REAL").length;
    const avgConf = total > 0 ? Math.round(posters.reduce((s, p) => s + (p.confidence || 0), 0) / total) : 0;
    res.json({ success: true, total, fakes, reals, avgConfidence: avgConf, fakeRate: total > 0 ? Math.round(fakes/total*100) : 0 });
  } catch (err) {
    res.status(500).json({ error: "Stats failed" });
  }
});

// Fallback – serve frontend
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

// ---- ERROR HANDLER ----
app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "File too large. Max 5MB." });
  res.status(500).json({ error: err.message || "Server error" });
});

app.listen(PORT, () => {
  console.log(`\n🛡️  InternShield Server running at http://localhost:${PORT}`);
  console.log(`📊  Admin: http://localhost:${PORT}/admin.html`);
  console.log(`🔍  Detect: http://localhost:${PORT}/detect.html\n`);
});

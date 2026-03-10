# 🛡️ InternShield – Fake Internship Poster Detector

> AI-powered detection system to identify fake internship postings using rule-based ML scoring, keyword analysis, salary detection, and email domain verification.

---

## 📁 Project Structure

```
fake-internship-detector/
├── frontend/
│   ├── index.html          ← Home Page
│   ├── detect.html         ← Detection Page
│   ├── dataset.html        ← How It Works / Training
│   ├── admin.html          ← Admin Dashboard
│   ├── analytics.html      ← Charts & Reports
│   ├── contact.html        ← Awareness & Tips
│   ├── css/
│   │   ├── style.css       ← Global Styles
│   │   ├── home.css
│   │   ├── detect.css
│   │   ├── admin.css
│   │   ├── analytics.css
│   │   ├── dataset.css
│   │   └── contact.css
│   └── js/
│       ├── firebase-config.js   ← Firebase SDK + Helpers
│       ├── detection-engine.js  ← Core AI/ML Detection Logic
│       ├── main.js              ← Shared UI (navbar, animations)
│       ├── detect.js            ← Detection Page Logic
│       ├── admin.js             ← Admin Dashboard Logic
│       ├── analytics.js         ← Charts Logic
│       └── contact.js           ← Contact Page Logic
├── backend/
│   └── server.js           ← Node.js + Express API
├── package.json
└── README.md
```

---

## 🚀 Running the Project

### Option A: Frontend Only (No Backend Needed)

Since the frontend uses Firebase directly via the JS SDK, you can open it directly in a browser or use any static server:

```bash
# Using Python
cd fake-internship-detector/frontend
python3 -m http.server 8080

# Using Node.js live-server
npx live-server frontend/
```

Then open: http://localhost:8080

> **Note:** The HTML files use ES modules (`type="module"` in script tags). You must serve them over HTTP, not `file://`.

### Option B: Full Stack (Frontend + Backend)

**Step 1: Install dependencies**
```bash
cd fake-internship-detector
npm install
```

**Step 2: Firebase Admin Setup**

For the backend to work, you need a Firebase service account key:

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Open your project: `project-rk2007`
3. Go to Project Settings → Service Accounts
4. Click "Generate new private key" → download JSON
5. Save it as `backend/serviceAccountKey.json`
6. Update `server.js` line 16 to use the key file:

```javascript
admin.initializeApp({
  credential: admin.credential.cert(require('./serviceAccountKey.json')),
  projectId: "project-rk2007",
  storageBucket: "project-rk2007.firebasestorage.app"
});
```

**Step 3: Start the server**
```bash
npm start
# or for development with auto-reload:
npm run dev
```

Open: http://localhost:3000

---

## ⚙️ Firebase Firestore Setup

In your Firebase Console, create these Firestore collections:

### `posters` collection
Each document:
```json
{
  "posterText": "string",
  "imageURL": "string (optional)",
  "result": "FAKE | REAL",
  "confidence": 85,
  "reasons": ["array of strings"],
  "keywords": ["array of strings"],
  "timestamp": "Firestore Timestamp"
}
```

### `scam_reports` collection (for contact form)
```json
{
  "name": "string",
  "email": "string",
  "posterText": "string",
  "reason": "string",
  "timestamp": "Firestore Timestamp"
}
```

**Firestore Rules** (set in Firebase Console → Firestore → Rules):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /posters/{document} {
      allow read, write: if true;  // For demo - restrict in production
    }
    match /scam_reports/{document} {
      allow read, write: if true;
    }
  }
}
```

**Storage Rules:**
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if true;  // For demo
    }
  }
}
```

---

## 🤖 How the Detection Algorithm Works

### 1. Keyword Scoring (Weighted)
The engine scans the text against 150+ keywords:
- **Fake indicators** add to the risk score: "urgent hiring" (+20), "registration fee" (+30), "guaranteed job" (+25)
- **Real indicators** reduce the score: "interview process" (-15), "offer letter" (-12)

### 2. Salary Analysis
- Detects ₹ amounts using regex
- Stipend > ₹50,000/month → +30 risk
- Stipend > ₹25,000/month → +18 risk  
- Realistic range (₹5,000–₹20,000) → -8 (reduces risk)

### 3. Email Domain Check
- Personal email (Gmail/Yahoo as official contact) → +20 risk
- Corporate email domain → -15 (reduces risk)

### 4. Grammar & Structure
- Excessive caps, exclamation marks → +8
- No structured sections → +6

### 5. Company Info Check
- No website URL → +10
- No address/LinkedIn → +8

### 6. Final Score
- All scores summed, clamped 0–100
- Score ≥ 40 → **FAKE**
- Score < 40 → **REAL**
- Confidence = derived from distance from threshold

---

## 🌐 Deployment

### Deploy to Vercel (Recommended for Frontend)
```bash
npm install -g vercel
cd fake-internship-detector
vercel --prod
```

### Deploy Backend to Railway/Render
1. Push code to GitHub
2. Connect to [Railway](https://railway.app) or [Render](https://render.com)
3. Set `GOOGLE_APPLICATION_CREDENTIALS` environment variable
4. Deploy

### Deploy to Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# Set public directory to: frontend
firebase deploy
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/analyzePoster` | Analyze text (JSON body) |
| POST | `/api/uploadPoster` | Upload image + analyze (multipart) |
| GET | `/api/posters` | Get all analysis records |
| GET | `/api/posters/:id` | Get single record |
| DELETE | `/api/poster/:id` | Delete a record |
| GET | `/api/stats` | Get aggregate statistics |

### Example: POST /api/analyzePoster
```json
// Request:
{
  "posterText": "URGENT! Work from home internship. Earn ₹50,000/month...",
  "companyName": "XYZ Pvt Ltd",
  "contactEmail": "hr.jobs@gmail.com"
}

// Response:
{
  "success": true,
  "result": "FAKE",
  "confidence": 91,
  "score": 75,
  "reasons": ["Personal email used as official contact: hr.jobs@gmail.com", ...],
  "keywords": ["urgent", "work from home", "earn from home"],
  "isFake": true
}
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, JavaScript (ES Modules) |
| Fonts | Syne (display), DM Sans (body) |
| Icons | Font Awesome 6 |
| Charts | Chart.js 4 |
| Backend | Node.js + Express |
| Database | Firebase Firestore |
| Storage | Firebase Storage |
| AI/ML | Rule-Based + Weighted Scoring Model |

---

## 📊 Sample Fake Internship Dataset

| Feature | Fake Example | Real Example |
|---------|-------------|-------------|
| Salary | ₹50,000/month WFH | ₹10,000–15,000/month |
| Contact | xyz.hr@gmail.com | hr@tcs.com |
| Language | "URGENT! Apply NOW!" | "Apply via career portal" |
| Interview | "Direct selection" | "3 rounds: Technical + HR" |
| Company | "XYZ Pvt Ltd" (no website) | "TCS – tcs.com" |

---

## 👨‍💻 Author
Built for Hackathon — InternShield v1.0

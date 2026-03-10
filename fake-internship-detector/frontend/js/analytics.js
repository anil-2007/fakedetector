// ===========================
// ANALYTICS.JS – Charts & Reports
// ===========================

import { getAllPosters } from "./firebase-config.js";

document.addEventListener("DOMContentLoaded", async () => {

  // Navbar
  const navbar = document.getElementById("navbar");
  window.addEventListener("scroll", () => navbar.classList.toggle("scrolled", window.scrollY > 20));
  document.getElementById("hamburger")?.addEventListener("click", () => {
    document.getElementById("navLinks").classList.toggle("open");
  });

  document.getElementById("recentLoading").style.display = "block";

  const posters = await getAllPosters();

  document.getElementById("recentLoading").style.display = "none";

  updateKPIs(posters);
  renderDoughnut(posters);
  renderBarChart(posters);
  renderHistogram(posters);
  renderRecentTable(posters);
  animateKeywordBars();
});

function updateKPIs(posters) {
  const total = posters.length;
  const fakes = posters.filter(p => p.result === "FAKE").length;
  const reals = posters.filter(p => p.result === "REAL").length;
  const avgConf = total > 0
    ? Math.round(posters.reduce((sum, p) => sum + (p.confidence || 0), 0) / total)
    : 0;

  animNum("kpiTotal", total);
  animNum("kpiFake", fakes);
  animNum("kpiReal", reals);
  document.getElementById("kpiAvgConf").textContent = avgConf + "%";
}

function animNum(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  let start = performance.now();
  const animate = (now) => {
    const p = Math.min((now - start) / 800, 1);
    el.textContent = Math.floor(p * target);
    if (p < 1) requestAnimationFrame(animate);
    else el.textContent = target;
  };
  requestAnimationFrame(animate);
}

function renderDoughnut(posters) {
  const fakes = posters.filter(p => p.result === "FAKE").length;
  const reals = posters.filter(p => p.result === "REAL").length;

  const ctx = document.getElementById("doughnutChart");
  if (!ctx) return;

  new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: ["Fake", "Real"],
      datasets: [{
        data: [fakes || 1, reals || 1],
        backgroundColor: ["rgba(239,68,68,0.8)", "rgba(34,197,94,0.8)"],
        borderColor: ["#ef4444", "#22c55e"],
        borderWidth: 2,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1e1e2e",
          borderColor: "rgba(255,255,255,0.1)",
          borderWidth: 1,
          titleColor: "#e8e8f0",
          bodyColor: "#9898b0"
        }
      }
    }
  });

  // Legend
  const legend = document.getElementById("doughnutLegend");
  if (legend) {
    const total = fakes + reals || 1;
    legend.innerHTML = `
      <div class="legend-item"><div class="legend-dot" style="background:#ef4444"></div>Fake (${Math.round(fakes/total*100)}%)</div>
      <div class="legend-item"><div class="legend-dot" style="background:#22c55e"></div>Real (${Math.round(reals/total*100)}%)</div>
    `;
  }
}

function renderBarChart(posters) {
  const ctx = document.getElementById("barChart");
  if (!ctx) return;

  // Group by day (last 14 days)
  const days = [];
  const fakeCounts = [];
  const realCounts = [];

  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
    days.push(label);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 1000;
    const dayEnd = dayStart + 86400;
    const dayPosters = posters.filter(p => {
      const ts = p.timestamp?.seconds || 0;
      return ts >= dayStart && ts < dayEnd;
    });
    fakeCounts.push(dayPosters.filter(p => p.result === "FAKE").length);
    realCounts.push(dayPosters.filter(p => p.result === "REAL").length);
  }

  new Chart(ctx, {
    type: "bar",
    data: {
      labels: days,
      datasets: [
        {
          label: "Fake",
          data: fakeCounts,
          backgroundColor: "rgba(239,68,68,0.7)",
          borderColor: "#ef4444",
          borderWidth: 1,
          borderRadius: 4
        },
        {
          label: "Real",
          data: realCounts,
          backgroundColor: "rgba(34,197,94,0.7)",
          borderColor: "#22c55e",
          borderWidth: 1,
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#9898b0", font: { family: "DM Sans" } }
        },
        tooltip: {
          backgroundColor: "#1e1e2e",
          borderColor: "rgba(255,255,255,0.1)",
          borderWidth: 1,
          titleColor: "#e8e8f0",
          bodyColor: "#9898b0"
        }
      },
      scales: {
        x: {
          ticks: { color: "#9898b0", font: { size: 11 } },
          grid: { color: "rgba(255,255,255,0.04)" }
        },
        y: {
          beginAtZero: true,
          ticks: { color: "#9898b0", stepSize: 1 },
          grid: { color: "rgba(255,255,255,0.04)" }
        }
      }
    }
  });
}

function renderHistogram(posters) {
  const ctx = document.getElementById("histChart");
  if (!ctx) return;

  // Bucket confidence scores
  const buckets = [0,0,0,0,0]; // 0-20, 20-40, 40-60, 60-80, 80-100
  for (const p of posters) {
    const c = p.confidence || 0;
    const idx = Math.min(4, Math.floor(c / 20));
    buckets[idx]++;
  }

  new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["0–20%", "20–40%", "40–60%", "60–80%", "80–100%"],
      datasets: [{
        label: "Posters",
        data: buckets,
        backgroundColor: [
          "rgba(34,197,94,0.7)", "rgba(34,197,94,0.5)",
          "rgba(234,179,8,0.7)",
          "rgba(239,68,68,0.5)", "rgba(239,68,68,0.8)"
        ],
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1e1e2e",
          borderColor: "rgba(255,255,255,0.1)",
          borderWidth: 1,
          titleColor: "#e8e8f0",
          bodyColor: "#9898b0"
        }
      },
      scales: {
        x: { ticks: { color: "#9898b0" }, grid: { color: "rgba(255,255,255,0.04)" } },
        y: { beginAtZero: true, ticks: { color: "#9898b0", stepSize: 1 }, grid: { color: "rgba(255,255,255,0.04)" } }
      }
    }
  });
}

function renderRecentTable(posters) {
  const tbody = document.getElementById("recentTableBody");
  if (!tbody) return;

  const recent = posters.slice(0, 10);

  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text2);padding:40px">No data yet. Start analyzing posters!</td></tr>`;
    return;
  }

  tbody.innerHTML = recent.map((p, idx) => {
    const date = p.timestamp?.seconds
      ? new Date(p.timestamp.seconds * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
      : "—";
    const preview = p.posterText ? p.posterText.substring(0, 70) + (p.posterText.length > 70 ? "…" : "") : "No text";
    const cls = p.result === "FAKE" ? "fake" : "real";
    return `
      <tr>
        <td>${idx + 1}</td>
        <td><div class="preview-cell">${escHtml(preview)}</div></td>
        <td><span class="result-pill ${cls}">${p.result || "—"}</span></td>
        <td>${p.confidence ? p.confidence + "%" : "—"}</td>
        <td>${date}</td>
      </tr>
    `;
  }).join("");
}

function animateKeywordBars() {
  const fills = document.querySelectorAll(".kw-fill");
  fills.forEach((fill, i) => {
    const targetWidth = fill.style.width;
    fill.style.width = "0%";
    setTimeout(() => { fill.style.width = targetWidth; }, i * 100 + 300);
  });
}

function escHtml(str) {
  if (!str) return "";
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ===========================
// ADMIN.JS – Admin Dashboard
// ===========================

import { getAllPosters, deletePoster } from "./firebase-config.js";

let allPosters = [];
let filteredPosters = [];
let currentPage = 1;
const PAGE_SIZE = 10;
let deleteTargetId = null;

document.addEventListener("DOMContentLoaded", async () => {

  // Navbar
  const navbar = document.getElementById("navbar");
  window.addEventListener("scroll", () => navbar.classList.toggle("scrolled", window.scrollY > 20));
  document.getElementById("hamburger")?.addEventListener("click", () => {
    document.getElementById("navLinks").classList.toggle("open");
  });

  await loadPosters();

  // Controls
  document.getElementById("refreshBtn").addEventListener("click", loadPosters);
  document.getElementById("searchInput").addEventListener("input", applyFilters);
  document.getElementById("filterResult").addEventListener("change", applyFilters);
  document.getElementById("sortBy").addEventListener("change", applyFilters);
  document.getElementById("exportBtn").addEventListener("click", exportCSV);

  // Modal close
  document.getElementById("modalClose").addEventListener("click", closeModal);
  document.getElementById("modalCloseBtn").addEventListener("click", closeModal);
  document.getElementById("modalOverlay").addEventListener("click", (e) => {
    if (e.target === document.getElementById("modalOverlay")) closeModal();
  });

  // Delete confirm
  document.getElementById("confirmCancel").addEventListener("click", () => {
    document.getElementById("confirmOverlay").style.display = "none";
    deleteTargetId = null;
  });

  document.getElementById("confirmDelete").addEventListener("click", async () => {
    if (!deleteTargetId) return;
    const success = await deletePoster(deleteTargetId);
    document.getElementById("confirmOverlay").style.display = "none";
    if (success) {
      allPosters = allPosters.filter(p => p.id !== deleteTargetId);
      deleteTargetId = null;
      closeModal();
      applyFilters();
      updateStats();
    } else {
      alert("Delete failed. Please try again.");
    }
  });

  document.getElementById("modalDeleteBtn").addEventListener("click", () => {
    const id = document.getElementById("modalDeleteBtn").dataset.id;
    if (id) triggerDelete(id);
  });
});

async function loadPosters() {
  document.getElementById("tableLoading").style.display = "block";
  document.getElementById("postersTableBody").innerHTML = "";

  allPosters = await getAllPosters();

  document.getElementById("tableLoading").style.display = "none";
  applyFilters();
  updateStats();
}

function updateStats() {
  const total = allPosters.length;
  const fakes = allPosters.filter(p => p.result === "FAKE").length;
  const reals = allPosters.filter(p => p.result === "REAL").length;
  const pct = total > 0 ? Math.round((fakes / total) * 100) : 0;

  animateNum("totalPosters", total);
  animateNum("fakeCount", fakes);
  animateNum("realCount", reals);
  document.getElementById("fakePercent").textContent = pct + "%";
}

function animateNum(id, target) {
  const el = document.getElementById(id);
  let start = 0;
  const duration = 600;
  const startTime = performance.now();
  const animate = (now) => {
    const p = Math.min((now - startTime) / duration, 1);
    el.textContent = Math.floor(p * target);
    if (p < 1) requestAnimationFrame(animate);
    else el.textContent = target;
  };
  requestAnimationFrame(animate);
}

function applyFilters() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const filterResult = document.getElementById("filterResult").value;
  const sortBy = document.getElementById("sortBy").value;

  filteredPosters = allPosters.filter(p => {
    const matchSearch = !search ||
      p.posterText?.toLowerCase().includes(search) ||
      p.result?.toLowerCase().includes(search);
    const matchResult = filterResult === "all" || p.result === filterResult;
    return matchSearch && matchResult;
  });

  // Sort
  if (sortBy === "newest") filteredPosters.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
  else if (sortBy === "oldest") filteredPosters.sort((a, b) => (a.timestamp?.seconds || 0) - (b.timestamp?.seconds || 0));
  else if (sortBy === "confidence") filteredPosters.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));

  currentPage = 1;
  renderTable();
  renderPagination();
}

function renderTable() {
  const tbody = document.getElementById("postersTableBody");
  const emptyTable = document.getElementById("emptyTable");
  const tableCount = document.getElementById("tableCount");

  tableCount.textContent = filteredPosters.length;

  if (filteredPosters.length === 0) {
    tbody.innerHTML = "";
    emptyTable.style.display = "block";
    return;
  }

  emptyTable.style.display = "none";
  const start = (currentPage - 1) * PAGE_SIZE;
  const page = filteredPosters.slice(start, start + PAGE_SIZE);

  tbody.innerHTML = page.map((poster, idx) => {
    const date = poster.timestamp?.seconds
      ? new Date(poster.timestamp.seconds * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
      : "—";
    const preview = poster.posterText ? poster.posterText.substring(0, 80) + (poster.posterText.length > 80 ? "…" : "") : "No text";
    const resultClass = poster.result === "FAKE" ? "fake" : "real";
    return `
      <tr>
        <td>${start + idx + 1}</td>
        <td><div class="preview-cell">${escHtml(preview)}</div></td>
        <td><span class="result-pill ${resultClass}">${poster.result || "—"}</span></td>
        <td>${poster.confidence ? poster.confidence + "%" : "—"}</td>
        <td>${date}</td>
        <td>
          <div class="table-actions">
            <button class="btn-view-row" onclick="viewPoster('${poster.id}')"><i class="fas fa-eye"></i> View</button>
            <button class="btn-delete-row" onclick="triggerDelete('${poster.id}')"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function renderPagination() {
  const totalPages = Math.ceil(filteredPosters.length / PAGE_SIZE);
  const pagination = document.getElementById("pagination");

  if (totalPages <= 1) { pagination.innerHTML = ""; return; }

  let html = "";
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="page-btn ${i === currentPage ? "active" : ""}" onclick="goToPage(${i})">${i}</button>`;
  }
  pagination.innerHTML = html;
}

window.goToPage = (page) => {
  currentPage = page;
  renderTable();
  renderPagination();
};

window.viewPoster = (id) => {
  const poster = allPosters.find(p => p.id === id);
  if (!poster) return;

  const date = poster.timestamp?.seconds
    ? new Date(poster.timestamp.seconds * 1000).toLocaleString("en-IN")
    : "—";

  const resultClass = poster.result === "FAKE" ? "fake" : "real";

  document.getElementById("modalBody").innerHTML = `
    <div class="modal-detail-row">
      <span class="modal-detail-label">Result</span>
      <span class="modal-detail-value"><span class="result-pill ${resultClass}">${poster.result || "—"}</span></span>
    </div>
    <div class="modal-detail-row">
      <span class="modal-detail-label">Confidence</span>
      <span class="modal-detail-value">${poster.confidence ? poster.confidence + "%" : "—"}</span>
    </div>
    <div class="modal-detail-row">
      <span class="modal-detail-label">Timestamp</span>
      <span class="modal-detail-value">${date}</span>
    </div>
    <div class="modal-detail-row">
      <span class="modal-detail-label">Poster Text</span>
      <span class="modal-detail-value" style="max-height:120px;overflow:auto;background:var(--bg2);padding:10px;border-radius:8px;font-size:13px">${escHtml(poster.posterText || "No text provided")}</span>
    </div>
    <div class="modal-detail-row">
      <span class="modal-detail-label">Detection Reasons</span>
      <span class="modal-detail-value" style="font-size:13px">${(poster.reasons || []).map(r => `<div>• ${escHtml(r)}</div>`).join("") || "—"}</span>
    </div>
    <div class="modal-detail-row">
      <span class="modal-detail-label">Keywords Found</span>
      <span class="modal-detail-value">${(poster.keywords || []).map(k => `<span class="kw-tag-found" style="font-size:11px;margin-right:4px">${escHtml(k)}</span>`).join("") || "—"}</span>
    </div>
    ${poster.imageURL ? `<div class="modal-detail-row"><span class="modal-detail-label">Image</span><img src="${poster.imageURL}" style="max-width:100%;border-radius:8px;margin-top:8px"></div>` : ""}
  `;

  document.getElementById("modalDeleteBtn").dataset.id = id;
  document.getElementById("modalOverlay").style.display = "flex";
};

window.triggerDelete = (id) => {
  deleteTargetId = id;
  document.getElementById("confirmOverlay").style.display = "flex";
};

function closeModal() {
  document.getElementById("modalOverlay").style.display = "none";
}

function exportCSV() {
  if (allPosters.length === 0) { alert("No data to export."); return; }
  const headers = ["ID", "Result", "Confidence", "Text Preview", "Date"];
  const rows = allPosters.map(p => [
    p.id,
    p.result || "",
    p.confidence || "",
    `"${(p.posterText || "").substring(0, 80).replace(/"/g, "'")}"`,
    p.timestamp?.seconds ? new Date(p.timestamp.seconds * 1000).toLocaleDateString("en-IN") : ""
  ]);
  const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `internshield-export-${Date.now()}.csv`;
  a.click();
}

function escHtml(str) {
  if (!str) return "";
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

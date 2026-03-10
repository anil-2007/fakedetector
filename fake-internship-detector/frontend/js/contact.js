// ===========================
// CONTACT.JS – Awareness Page
// ===========================

import { db } from "./firebase-config.js";
import { collection, addDoc, Timestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

document.addEventListener("DOMContentLoaded", () => {

  // Navbar
  const navbar = document.getElementById("navbar");
  window.addEventListener("scroll", () => navbar.classList.toggle("scrolled", window.scrollY > 20));
  document.getElementById("hamburger")?.addEventListener("click", () => {
    document.getElementById("navLinks").classList.toggle("open");
  });

  // ---- CHECKLIST ----
  const checkboxes = document.querySelectorAll(".check-item input[type='checkbox']");
  const checkCount = document.getElementById("checkCount");
  const checkVerdict = document.getElementById("checkVerdict");

  checkboxes.forEach(cb => {
    cb.addEventListener("change", () => {
      const checked = document.querySelectorAll(".check-item input:checked").length;
      checkCount.textContent = checked;

      if (checked === 0) {
        checkVerdict.textContent = "";
        checkVerdict.style.color = "";
      } else if (checked <= 2) {
        checkVerdict.textContent = "🟡 Moderate risk — proceed with caution";
        checkVerdict.style.color = "#eab308";
      } else if (checked <= 4) {
        checkVerdict.textContent = "🟠 High risk — this looks suspicious";
        checkVerdict.style.color = "#f97316";
      } else {
        checkVerdict.textContent = "🔴 Very high risk — this is likely a SCAM!";
        checkVerdict.style.color = "#ef4444";
      }
    });
  });

  // ---- SUBMIT REPORT ----
  const submitBtn = document.getElementById("submitReportBtn");
  if (submitBtn) {
    submitBtn.addEventListener("click", async () => {
      const name = document.getElementById("reportName")?.value.trim();
      const email = document.getElementById("reportEmail")?.value.trim();
      const text = document.getElementById("reportText")?.value.trim();
      const reason = document.getElementById("reportReason")?.value.trim();

      if (!text) {
        showMsg("Please provide the suspicious posting text.", "error");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';

      try {
        await addDoc(collection(db, "scam_reports"), {
          name: name || "Anonymous",
          email: email || "",
          posterText: text,
          reason: reason || "",
          timestamp: Timestamp.now()
        });
        showMsg("✅ Report submitted! Thank you for helping protect students.", "success");
        document.getElementById("reportText").value = "";
        document.getElementById("reportReason").value = "";
        if (document.getElementById("reportName")) document.getElementById("reportName").value = "";
        if (document.getElementById("reportEmail")) document.getElementById("reportEmail").value = "";
      } catch (err) {
        console.error("Report submit error:", err);
        showMsg("❌ Submission failed. Please try again.", "error");
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Report';
      }
    });
  }

  function showMsg(text, type) {
    const msg = document.getElementById("submitMsg");
    msg.textContent = text;
    msg.className = `submit-msg ${type}`;
    setTimeout(() => { msg.textContent = ""; msg.className = "submit-msg"; }, 5000);
  }
});

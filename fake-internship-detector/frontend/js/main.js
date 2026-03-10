// ===========================
// MAIN.JS – Shared UI Logic
// ===========================

document.addEventListener("DOMContentLoaded", () => {

  // ---- NAVBAR SCROLL ----
  const navbar = document.getElementById("navbar");
  window.addEventListener("scroll", () => {
    if (window.scrollY > 20) navbar.classList.add("scrolled");
    else navbar.classList.remove("scrolled");
  });

  // ---- HAMBURGER MENU ----
  const hamburger = document.getElementById("hamburger");
  const navLinks = document.getElementById("navLinks");
  if (hamburger && navLinks) {
    hamburger.addEventListener("click", () => {
      navLinks.classList.toggle("open");
    });
    document.addEventListener("click", (e) => {
      if (!navbar.contains(e.target)) navLinks.classList.remove("open");
    });
  }

  // ---- COUNTER ANIMATION ----
  function animateCounters() {
    const counters = document.querySelectorAll(".stat-num");
    counters.forEach(counter => {
      const target = parseInt(counter.dataset.target || 0);
      const duration = 1800;
      const start = performance.now();
      const animate = (now) => {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        counter.textContent = Math.floor(eased * target).toLocaleString();
        if (progress < 1) requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  // Trigger counters when in viewport
  const statsEl = document.querySelector(".hero-stats");
  if (statsEl) {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        animateCounters();
        observer.disconnect();
      }
    }, { threshold: 0.3 });
    observer.observe(statsEl);
  }

  // ---- ANIMATE ON SCROLL ----
  const animateEls = document.querySelectorAll(".feature-card, .step-card, .tip-card, .algo-step, .kpi-card, .chart-card");
  const fadeObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = "1";
        entry.target.style.transform = "translateY(0)";
        fadeObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  animateEls.forEach((el, i) => {
    el.style.opacity = "0";
    el.style.transform = "translateY(20px)";
    el.style.transition = `opacity 0.4s ease ${i * 0.06}s, transform 0.4s ease ${i * 0.06}s`;
    fadeObserver.observe(el);
  });

});

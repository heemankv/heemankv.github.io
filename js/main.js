(function () {
  "use strict";

  const VALID_TABS = ["career", "hacks", "articles"];
  const STORAGE_KEY = "julian_vance_guestbook_v1";

  /* ------------------------------------------------------------------------
     1. Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  let revealObserver = null;

  function initRevealObserver() {
    const targets = document.querySelectorAll(".reveal-left, .reveal-right");
    if (!targets.length) return;

    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    if (revealObserver) {
      revealObserver.disconnect();
    }

    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    targets.forEach((el) => {
      if (el.classList.contains("is-revealed")) return;
      const rect = el.getBoundingClientRect();
      if (rect.height > 0 && rect.top < window.innerHeight - 20) {
        el.classList.add("is-revealed");
      } else {
        revealObserver.observe(el);
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Homepage Sticky Nav Morph & In-Page Tabs
     ------------------------------------------------------------------------ */
  function initHomepageTabsAndScroll() {
    const siteNav = document.getElementById("site-nav");
    const inpageTabbar = document.getElementById("inpage-tabbar");
    const tabPanels = document.querySelectorAll("[data-tab-panel]");
    const tabButtons = document.querySelectorAll("[data-tab]");
    const workAnchor = document.getElementById("work-tabs-anchor");

    if (!inpageTabbar || !tabPanels.length) return;

    function setActiveTab(tabName, options) {
      const opts = options || {};
      const targetTab = VALID_TABS.includes(tabName) ? tabName : "career";

      tabButtons.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.tab === targetTab);
      });

      tabPanels.forEach((panel) => {
        const active = panel.dataset.tabPanel === targetTab;
        panel.classList.toggle("is-active", active);
      });

      if (opts.updateHash !== false) {
        const nextHash = "#" + targetTab;
        if (window.location.hash !== nextHash) {
          history.replaceState(null, "", nextHash);
        }
      }

      // Re-run reveal observer for newly shown tab
      requestAnimationFrame(() => {
        initRevealObserver();
      });

      if (opts.scrollToContent && workAnchor) {
        const navHeight = 65;
        const targetY =
          workAnchor.getBoundingClientRect().top + window.scrollY - navHeight + 2;
        if (window.scrollY > targetY) {
          window.scrollTo({ top: targetY, behavior: "smooth" });
        }
      }
    }

    // Initial tab from URL hash
    const initialHash = window.location.hash.replace("#", "").toLowerCase();
    setActiveTab(VALID_TABS.includes(initialHash) ? initialHash : "career", {
      updateHash: false,
    });

    // Click handlers for both sticky nav tabs and in-page tabs
    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const isNavTab = btn.closest(".site-nav__center") !== null;
        setActiveTab(btn.dataset.tab, {
          updateHash: true,
          scrollToContent: isNavTab,
        });
      });
    });

    window.addEventListener("hashchange", () => {
      const next = window.location.hash.replace("#", "").toLowerCase();
      if (VALID_TABS.includes(next)) {
        setActiveTab(next, { updateHash: false });
      }
    });

    // Scroll morph: once in-page tab bar reaches top navbar, swap to centered navbar tabs
    function updateNavScrollState() {
      const rect = inpageTabbar.getBoundingClientRect();
      const passedHero = rect.top <= 68;
      if (siteNav) {
        siteNav.classList.toggle("is-scrolled", passedHero);
      }
      inpageTabbar.classList.toggle("is-hidden", passedHero);
    }

    window.addEventListener("scroll", updateNavScrollState, { passive: true });
    window.addEventListener("resize", updateNavScrollState, { passive: true });
    updateNavScrollState();
  }

  /* ------------------------------------------------------------------------
     3. Guestbook Wall & Persistent Dummy Storage
     ------------------------------------------------------------------------ */
  function initGuestbook() {
    const entriesContainer = document.getElementById("guestbook-entries");
    const pillsContainer = document.getElementById("signer-pills");
    const totalCountEl = document.getElementById("guestbook-total");
    const recentOriginEl = document.getElementById("guestbook-origin");
    const form = document.getElementById("guestbook-form");
    const feedbackEl = document.getElementById("guestbook-feedback");

    if (!entriesContainer || !form) return;

    const baseCount = parseInt(entriesContainer.dataset.baseCount || "3", 10);

    function loadSavedEntries() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (_) {
        return [];
      }
    }

    function saveEntries(list) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch (_) {
        // Ignore storage errors
      }
    }

    function sanitizeUrl(input) {
      const trimmed = (input || "").trim();
      if (!trimmed) return "";
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
      return "https://" + trimmed;
    }

    function extractHost(url) {
      if (!url) return "Web";
      try {
        return new URL(url).hostname.replace(/^www\./, "");
      } catch (_) {
        return "Web";
      }
    }

    function createEntryElement(item) {
      const article = document.createElement("article");
      article.className = "guestbook-entry";
      article.id = item.id;

      const head = document.createElement("div");
      head.className = "guestbook-entry__head";

      const meta = document.createElement("span");
      meta.className = "guestbook-entry__meta";
      meta.textContent = item.date + " // " + item.hex;

      const authorWrap = item.social
        ? document.createElement("a")
        : document.createElement("span");
      authorWrap.className = "guestbook-entry__author";
      authorWrap.textContent = item.name;
      if (item.social) {
        authorWrap.href = item.social;
        authorWrap.target = "_blank";
        authorWrap.rel = "noopener noreferrer";
      }

      head.appendChild(meta);
      head.appendChild(authorWrap);

      const body = document.createElement("p");
      body.className = "guestbook-entry__body";
      body.textContent = item.message;

      article.appendChild(head);
      article.appendChild(body);
      return article;
    }

    function createPillElement(item) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "signer-pill";
      btn.dataset.targetEntry = item.id;

      const avatar = document.createElement("img");
      avatar.className = "signer-pill__avatar";
      avatar.src = "assets/images/avatar-default.svg";
      avatar.alt = item.name;

      const label = document.createElement("span");
      label.className = "signer-pill__name";
      label.textContent = item.name;

      btn.appendChild(avatar);
      btn.appendChild(label);

      btn.addEventListener("click", () => {
        const target = document.getElementById(item.id);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });

      return btn;
    }

    function bindExistingPills() {
      document.querySelectorAll(".signer-pill[data-target-entry]").forEach((pill) => {
        pill.addEventListener("click", () => {
          const target = document.getElementById(pill.dataset.targetEntry);
          if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        });
      });
    }

    function renderSaved() {
      const saved = loadSavedEntries();
      saved.forEach((item) => {
        entriesContainer.prepend(createEntryElement(item));
        if (pillsContainer) {
          pillsContainer.prepend(createPillElement(item));
        }
      });

      if (totalCountEl) {
        totalCountEl.textContent = String(baseCount + saved.length);
      }
      if (recentOriginEl && saved.length > 0) {
        recentOriginEl.textContent = extractHost(saved[saved.length - 1].social);
      }
    }

    bindExistingPills();
    renderSaved();

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("gb-name");
      const socialInput = document.getElementById("gb-social");
      const messageInput = document.getElementById("gb-message");

      const name = (nameInput.value || "").trim();
      const socialRaw = (socialInput.value || "").trim();
      const message = (messageInput.value || "").trim();

      if (!name || !message) {
        if (feedbackEl) {
          feedbackEl.textContent = "Please fill in your name and a short note.";
        }
        return;
      }

      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      const hex =
        "0X" +
        Math.floor(0x1000 + Math.random() * 0xefff)
          .toString(16)
          .toUpperCase();

      const newEntry = {
        id: "entry-" + Date.now(),
        name: name,
        social: socialRaw ? sanitizeUrl(socialRaw) : "",
        message: message.slice(0, 300),
        date: yyyy + "." + mm + "." + dd,
        hex: hex,
      };

      const saved = loadSavedEntries();
      saved.push(newEntry);
      saveEntries(saved);

      entriesContainer.prepend(createEntryElement(newEntry));
      if (pillsContainer) {
        pillsContainer.prepend(createPillElement(newEntry));
      }

      if (totalCountEl) {
        totalCountEl.textContent = String(baseCount + saved.length);
      }
      if (recentOriginEl) {
        recentOriginEl.textContent = newEntry.social
          ? extractHost(newEntry.social)
          : "Local";
      }

      form.reset();
      if (feedbackEl) {
        feedbackEl.textContent = "Signed. Your note is pinned at the top of the wall.";
      }
      window.scrollTo({ top: 260, behavior: "smooth" });
    });
  }

  /* ------------------------------------------------------------------------
     4. Modals (Schedule Call & Demo Video Preview)
     ------------------------------------------------------------------------ */
  function initModals() {
    const triggers = document.querySelectorAll("[data-modal-open]");
    const closeBtns = document.querySelectorAll("[data-modal-close]");
    const backdrops = document.querySelectorAll(".modal-backdrop");

    function closeAll() {
      backdrops.forEach((b) => b.classList.remove("is-open"));
    }

    triggers.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const modal = document.getElementById(btn.dataset.modalOpen);
        if (modal) modal.classList.add("is-open");
      });
    });

    closeBtns.forEach((btn) => {
      btn.addEventListener("click", closeAll);
    });

    backdrops.forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeAll();
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll();
    });

    // Contact Page Call Slot Selection
    const slotButtons = document.querySelectorAll(".slot-btn");
    const confirmSlotBtn = document.getElementById("confirm-slot-btn");
    const slotStatus = document.getElementById("slot-status");
    let selectedSlot = "Thu · 10:30 AM";

    slotButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        slotButtons.forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        selectedSlot = btn.textContent.trim();
        if (slotStatus) slotStatus.textContent = "";
      });
    });

    if (confirmSlotBtn && slotStatus) {
      confirmSlotBtn.addEventListener("click", () => {
        slotStatus.textContent =
          "Dummy invite reserved for " + selectedSlot + " (Google Meet).";
      });
    }
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initRevealObserver();
    initHomepageTabsAndScroll();
    initGuestbook();
    initModals();
  });
})();

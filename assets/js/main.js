/* ==========================================================================
   الفرقة المصرية — Main JavaScript
   Handles: Google Analytics / Ads / GTM initialization & conversion events,
   mobile drawer, FAQ behavior, lightbox, and WhatsApp booking builder.
   ========================================================================== */

(function () {
  "use strict";

  const cfg = window.FERQA_CONFIG || {
    phoneE164: "+96565155328",
    whatsappNumber: "96565155328",
    gtmId: "",
    ga4Id: "",
    googleAdsId: "",
    conversions: {}
  };

  /* ------------------------------------------------------------------------
     1. Google Tag Manager / GA4 / Google Ads Safe Loader
        Only loads scripts when real IDs are filled in tracking-config.js
     ------------------------------------------------------------------------ */
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = window.gtag || gtag;

  function loadExternalScript(src) {
    const s = document.createElement("script");
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  const isRealId = (id, prefix) =>
    typeof id === "string" && id.startsWith(prefix) && !id.includes("XXX");

  if (isRealId(cfg.gtmId, "GTM-")) {
    window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    loadExternalScript("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(cfg.gtmId));
  }

  const hasGA4 = isRealId(cfg.ga4Id, "G-");
  const hasAds = isRealId(cfg.googleAdsId, "AW-");

  if (hasGA4 || hasAds) {
    const primaryTagId = hasGA4 ? cfg.ga4Id : cfg.googleAdsId;
    loadExternalScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(primaryTagId));
    gtag("js", new Date());
    if (hasGA4) {
      gtag("config", cfg.ga4Id, { send_page_view: true });
    }
    if (hasAds) {
      gtag("config", cfg.googleAdsId, {
        allow_enhanced_conversions: true
      });
      // Google Ads Website Call Conversion tracking for 65155328
      if (cfg.conversions && cfg.conversions.phoneCallLabel && !cfg.conversions.phoneCallLabel.includes("XXX")) {
        gtag("config", cfg.conversions.phoneCallLabel, {
          phone_conversion_number: cfg.phoneDisplay || "65155328"
        });
      }
    }
  }

  /* ------------------------------------------------------------------------
     2. Unified Conversion Tracking Helper (Phone / WhatsApp / Form)
     ------------------------------------------------------------------------ */
  window.FerqaTracking = {
    track(eventName, meta = {}) {
      window.dataLayer.push({
        event: eventName,
        phone: cfg.phoneE164,
        ...meta
      });

      if (hasGA4 || hasAds) {
        gtag("event", eventName, {
          event_category: "engagement",
          event_label: meta.label || eventName,
          value: meta.value || 1,
          currency: "KWD"
        });
      }

      const convMap = {
        phone_call_click: cfg.conversions && cfg.conversions.phoneCallLabel,
        whatsapp_click: cfg.conversions && cfg.conversions.whatsappClickLabel,
        booking_form_submit: cfg.conversions && cfg.conversions.bookingFormLabel
      };

      const sendTo = convMap[eventName];
      if (hasAds && sendTo && !sendTo.includes("XXX")) {
        gtag("event", "conversion", {
          send_to: sendTo,
          value: meta.value || 1.0,
          currency: "KWD"
        });
      }
    }
  };

  // Track clicks on tel: and wa.me links site-wide
  document.addEventListener("click", function (e) {
    const link = e.target.closest("a[href]");
    if (!link) return;
    const href = link.getAttribute("href") || "";
    const label = link.getAttribute("data-track") || link.textContent.trim().slice(0, 60);

    if (href.startsWith("tel:")) {
      window.FerqaTracking.track("phone_call_click", { label });
    } else if (href.includes("wa.me/") || href.includes("api.whatsapp.com")) {
      window.FerqaTracking.track("whatsapp_click", { label });
    }
  });

  /* ------------------------------------------------------------------------
     3. Header Scroll Elevation & Mobile Drawer
     ------------------------------------------------------------------------ */
  const header = document.querySelector(".site-header");
  if (header) {
    const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  const menuBtn = document.getElementById("menuToggle");
  const drawer = document.getElementById("mobileDrawer");
  if (menuBtn && drawer) {
    const closeDrawer = () => {
      drawer.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    };

    menuBtn.addEventListener("click", () => {
      const open = drawer.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });

    drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeDrawer));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDrawer();
    });
  }

  /* ------------------------------------------------------------------------
     4. Gallery Lightbox
     ------------------------------------------------------------------------ */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxClose = document.getElementById("lightboxClose");

  if (lightbox && lightboxImg) {
    const openLightbox = (src, alt) => {
      lightboxImg.src = src;
      lightboxImg.alt = alt || "";
      if (lightboxCaption) lightboxCaption.textContent = alt || "";
      lightbox.classList.add("open");
      lightbox.setAttribute("aria-hidden", "false");
    };

    const closeLightbox = () => {
      lightbox.classList.remove("open");
      lightbox.setAttribute("aria-hidden", "true");
    };

    document.querySelectorAll("[data-lightbox]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const img = btn.querySelector("img");
        const fullSrc = btn.getAttribute("data-full") || (img && img.currentSrc) || (img && img.src);
        if (img && fullSrc) openLightbox(fullSrc, img.alt);
      });
    });

    if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLightbox();
    });
  }

  /* ------------------------------------------------------------------------
     5. Quick Booking Form -> Opens pre-filled WhatsApp + Tracks Conversion
     ------------------------------------------------------------------------ */
  const form = document.getElementById("bookingForm");
  const feedback = document.getElementById("formFeedback");

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      const name = (form.querySelector("#bfName")?.value || "").trim();
      const phone = (form.querySelector("#bfPhone")?.value || "").trim();
      const eventType = (form.querySelector("#bfEvent")?.value || "").trim();
      const date = (form.querySelector("#bfDate")?.value || "").trim();
      const area = (form.querySelector("#bfArea")?.value || "").trim();
      const notes = (form.querySelector("#bfNotes")?.value || "").trim();

      if (!name || !phone) {
        if (feedback) {
          feedback.textContent = "يرجى إدخال الاسم ورقم الهاتف للتواصل معك.";
          feedback.classList.add("show");
        }
        return;
      }

      const lines = [
        "السلام عليكم، أرغب في الاستفسار عن حجز الفرقة المصرية:",
        `• الاسم: ${name}`,
        `• رقم الهاتف: ${phone}`,
        eventType ? `• نوع المناسبة: ${eventType}` : "",
        date ? `• تاريخ المناسبة: ${date}` : "",
        area ? `• المنطقة / القاعة: ${area}` : "",
        notes ? `• تفاصيل إضافية: ${notes}` : ""
      ].filter(Boolean);

      const waUrl =
        "https://wa.me/" +
        cfg.whatsappNumber +
        "?text=" +
        encodeURIComponent(lines.join("\n"));

      window.FerqaTracking.track("booking_form_submit", {
        label: eventType || "حجز مناسبة",
        value: 1
      });

      if (feedback) {
        feedback.textContent =
          "جاري تحويلك إلى واتساب الفرقة المصرية لإرسال تفاصيل الحجز فوراً...";
        feedback.classList.add("show");
      }

      window.open(waUrl, "_blank", "noopener,noreferrer");
    });
  }

  /* ------------------------------------------------------------------------
     6. Dynamic Copyright Year
     ------------------------------------------------------------------------ */
  const yearEl = document.getElementById("currentYear");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
})();

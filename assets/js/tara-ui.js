// TARA — UI layer for the redesigned pages: pill header, mobile menu, glow cursor,
// card spotlight, hero slider caption, password reveal, request progress.
// Runs after main.js; every part checks for its own markup and does nothing without it.
(function () {
  "use strict";

  var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Header: compact on scroll, menu below 980px ----------
  var header = document.querySelector("[data-header]");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 24); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    var menuBtn = header.querySelector("[data-menu-toggle]");
    var menu = header.querySelector("[data-menu]");
    if (menuBtn && menu) {
      var setOpen = function (open) {
        header.classList.toggle("is-open", open);
        menuBtn.setAttribute("aria-expanded", String(open));
        menuBtn.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
      };
      menuBtn.addEventListener("click", function () { setOpen(!header.classList.contains("is-open")); });
      menu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setOpen(false); }); });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && header.classList.contains("is-open")) { setOpen(false); menuBtn.focus(); }
      });
      window.addEventListener("resize", function () { if (window.innerWidth > 980) { setOpen(false); } });
    }
  }

  // ---------- Glow cursor over [data-cursor] (fine pointers only) ----------
  if (finePointer && !reduced && document.querySelector("[data-cursor]")) {
    var cursor = document.createElement("div");
    cursor.className = "t-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.appendChild(document.createElement("span"));
    document.body.appendChild(cursor);
    document.documentElement.classList.add("has-t-cursor");
    var tx = -200, ty = -200, cx = -200, cy = -200, shown = false, running = false;
    var loop = function () {
      cx += (tx - cx) * 0.2;
      cy += (ty - cy) * 0.2;
      cursor.style.transform = "translate(" + cx + "px," + cy + "px)";
      if (shown || Math.abs(tx - cx) > 0.5 || Math.abs(ty - cy) > 0.5) {
        window.requestAnimationFrame(loop);
      } else {
        running = false;
      }
    };
    window.addEventListener("pointermove", function (event) {
      tx = event.clientX;
      ty = event.clientY;
      if (cx < -100) { cx = tx; cy = ty; }
      var target = event.target.closest && event.target.closest("[data-cursor]");
      if (target && event.target.closest("button, input, textarea, select")) { target = null; }
      if (!!target !== shown) {
        shown = !!target;
        cursor.classList.toggle("is-on", shown);
      }
      if (!running) { running = true; window.requestAnimationFrame(loop); }
    }, { passive: true });
    document.addEventListener("pointerleave", function () { shown = false; cursor.classList.remove("is-on"); });
  }

  // ---------- Soft spotlight that follows the pointer inside [data-spot] ----------
  if (finePointer) {
    document.querySelectorAll("[data-spot]").forEach(function (el) {
      var glow = document.createElement("div");
      glow.className = "t-spot";
      glow.setAttribute("aria-hidden", "true");
      var tone = el.getAttribute("data-spot") === "dark" ? "oklch(84% 0.075 80 / .16)" : "oklch(71% 0.095 75 / .16)";
      el.appendChild(glow);
      el.addEventListener("pointermove", function (event) {
        var r = el.getBoundingClientRect();
        glow.style.background = "radial-gradient(420px circle at " + (event.clientX - r.left) + "px " + (event.clientY - r.top) + "px," + tone + ",transparent 60%)";
        glow.style.opacity = "1";
      });
      el.addEventListener("pointerleave", function () { glow.style.opacity = "0"; });
    });
  }

  // ---------- Hero slider: counter + caption, click the photo for the next one ----------
  var slider = document.querySelector("[data-slider]");
  if (slider) {
    var fa = new Intl.NumberFormat("fa-IR", { useGrouping: false });
    var pad = function (n) { return fa.format(n).padStart(2, "۰"); };
    var slides = slider.querySelectorAll(".hero-slider__slide");
    var countEl = slider.querySelector("[data-slider-count]");
    var captionEl = slider.querySelector("[data-slider-caption]");
    var sync = function (index) {
      if (countEl) { countEl.textContent = pad(index + 1) + " / " + pad(slides.length); }
      var img = slides[index] && slides[index].querySelector("img");
      if (captionEl && img) { captionEl.textContent = img.alt; }
    };
    slider.addEventListener("slidechange", function (event) { sync(event.detail.index); });
    sync(0);
    var stage = slider.querySelector("[data-slider-stage]");
    var nextBtn = slider.querySelector("[data-slider-next]");
    if (stage && nextBtn) {
      stage.addEventListener("click", function (event) {
        if (!event.target.closest("button")) { nextBtn.click(); }
      });
    }
  }

  // ---------- FAQ: keep one answer open at a time where <details name> isn't supported ----------
  var faq = document.querySelector("[data-faq]");
  if (faq && !("name" in document.createElement("details"))) {
    var items = faq.querySelectorAll("details");
    items.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (!item.open) { return; }
        items.forEach(function (other) { if (other !== item) { other.open = false; } });
      });
    });
  }

  // ---------- Password reveal ----------
  document.querySelectorAll("[data-pw-toggle]").forEach(function (btn) {
    var input = document.getElementById(btn.getAttribute("data-pw-toggle"));
    if (!input) { return; }
    btn.addEventListener("click", function () {
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", String(show));
      btn.setAttribute("aria-label", show ? "پنهان کردن رمز" : "نمایش رمز");
    });
  });

  // ---------- Course request: progress bar follows the filled required fields ----------
  var requestForm = document.getElementById("course-request-form");
  var progress = document.querySelector("[data-request-progress]");
  if (requestForm && progress) {
    var required = Array.prototype.slice.call(requestForm.querySelectorAll("[required]"));
    var update = function () {
      var filled = required.filter(function (field) {
        var value = field.value.trim();
        if (field.name === "message") { return value.length >= 10; }
        return value.length > 0 && field.getAttribute("aria-invalid") !== "true";
      }).length;
      progress.style.setProperty("--t-progress", (filled / required.length).toFixed(3));
    };
    requestForm.addEventListener("input", update);
    requestForm.addEventListener("change", update);
    var success = document.getElementById("course-request-success");
    if (success && "MutationObserver" in window) {
      new MutationObserver(function () {
        if (!success.hidden) { progress.style.setProperty("--t-progress", "1"); }
      }).observe(success, { attributes: true, attributeFilter: ["hidden"] });
    }
    update();
  }
})();

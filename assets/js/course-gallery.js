// TARA — course photo gallery with a lightbox (needs the API; stays hidden without it or without photos)
(function () {
  "use strict";

  var section = document.querySelector("[data-course-gallery]");
  var dialog = document.querySelector(".lightbox");
  if (!section || !dialog) { return; }

  var slug = section.getAttribute("data-course-gallery");
  var grid = section.querySelector(".course-gallery__grid");
  var img = dialog.querySelector("[data-lb-img]");
  var caption = dialog.querySelector("[data-lb-caption]");
  var count = dialog.querySelector("[data-lb-count]");
  var prevBtn = dialog.querySelector("[data-lb-prev]");
  var nextBtn = dialog.querySelector("[data-lb-next]");
  var courseTitle = (document.querySelector(".course-hero__title") || {}).textContent || "";
  var numberFormat = new Intl.NumberFormat("fa-IR");
  var canModal = typeof dialog.showModal === "function";

  var photos = [];
  var thumbs = [];
  var current = 0;

  function altFor(photo, index) {
    return photo.caption || "تصویر " + numberFormat.format(index + 1) + " از دوره " + courseTitle.trim();
  }

  function show(index) {
    current = (index + photos.length) % photos.length;
    var photo = photos[current];
    img.src = photo.url;
    img.alt = altFor(photo, current);
    caption.textContent = photo.caption;
    caption.hidden = !photo.caption;
    count.textContent = numberFormat.format(current + 1) + " از " + numberFormat.format(photos.length);
  }

  function open(index) {
    var single = photos.length < 2;
    prevBtn.hidden = single;
    nextBtn.hidden = single;
    count.hidden = single;
    show(index);
    document.body.classList.add("has-dialog");
    dialog.showModal();
  }

  function render() {
    photos.forEach(function (photo, index) {
      var item = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "course-gallery__item";
      var thumb = document.createElement("img");
      thumb.src = photo.url;
      thumb.alt = altFor(photo, index);
      thumb.loading = "lazy";
      thumb.decoding = "async";
      button.appendChild(thumb);
      if (canModal) {
        button.addEventListener("click", function () { open(index); });
      } else {
        // No <dialog> support: the photo itself is the fallback view
        button.addEventListener("click", function () { window.location.href = photo.url; });
      }
      item.appendChild(button);
      grid.appendChild(item);
      thumbs.push(button);
    });
    section.hidden = false;
  }

  prevBtn.addEventListener("click", function () { show(current - 1); });
  nextBtn.addEventListener("click", function () { show(current + 1); });
  dialog.querySelector("[data-lb-close]").addEventListener("click", function () { dialog.close(); });

  // A click on the backdrop (the dialog box itself, outside the figure and buttons) closes it
  dialog.addEventListener("click", function (event) { if (event.target === dialog) { dialog.close(); } });

  // RTL reading order: the next photo is to the left
  dialog.addEventListener("keydown", function (event) {
    if (photos.length < 2) { return; }
    if (event.key === "ArrowLeft") { event.preventDefault(); show(current + 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); show(current - 1); }
  });

  // Horizontal swipe on touch screens; a swipe toward the right edge goes forward, matching RTL
  var startX = null;
  var startY = null;
  dialog.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse") { return; }
    startX = event.clientX;
    startY = event.clientY;
  });
  dialog.addEventListener("pointerup", function (event) {
    if (startX === null || photos.length < 2) { startX = null; return; }
    var dx = event.clientX - startX;
    var dy = event.clientY - startY;
    startX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { show(current + (dx > 0 ? 1 : -1)); }
  });
  dialog.addEventListener("pointercancel", function () { startX = null; });

  dialog.addEventListener("close", function () {
    document.body.classList.remove("has-dialog");
    if (thumbs[current]) { thumbs[current].focus(); }
  });

  fetch("/api/courses/" + encodeURIComponent(slug) + "/gallery")
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (list) {
      if (list && list.length) {
        photos = list;
        render();
      }
    })
    // No API behind this host (e.g. the static preview): the gallery simply stays hidden
    .catch(function () { section.hidden = true; });
})();

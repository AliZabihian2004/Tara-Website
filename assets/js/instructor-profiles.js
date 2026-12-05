// TARA — instructor details as edited in the panel, applied wherever an instructor appears.
// Elements opt in with data-instructor-<field>="<slug>". Without the API (e.g. a static host)
// the text and photos written in the HTML stay as they are.
(function () {
  "use strict";

  var profiles = null;
  var waiting = [];

  // Other scripts that build instructor markup themselves (quick view, hero card, request form) read from here
  window.TaraInstructors = {
    get: function (slug) { return (profiles && profiles[slug]) || null; },
    onReady: function (fn) { if (profiles) { fn(); } else { waiting.push(fn); } }
  };

  function each(field, fn) {
    document.querySelectorAll("[data-instructor-" + field + "]").forEach(function (node) {
      var profile = profiles[node.getAttribute("data-instructor-" + field)];
      if (profile) { fn(node, profile); }
    });
  }

  // Hide the element itself, or the nearest wrapper marked as belonging to it, when there's nothing to show
  function toggle(node, show) {
    (node.closest("[data-instructor-block]") || node).hidden = !show;
  }

  function apply() {
    each("name", function (node, p) { node.textContent = p.name; });
    each("role", function (node, p) { node.textContent = p.role; toggle(node, !!p.role); });
    each("intro", function (node, p) { node.textContent = p.intro; toggle(node, !!p.intro); });
    each("experience", function (node, p) { node.textContent = p.experience; toggle(node, !!p.experience); });
    each("education", function (node, p) { node.textContent = p.education; toggle(node, !!p.education); });

    each("photo", function (img, p) {
      if (p.photo_url) { img.src = p.photo_url; }
      if (img.alt) { img.alt = p.name; }
    });

    // Paragraphs are separated by a blank line
    each("about", function (node, p) {
      node.textContent = "";
      p.about.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (text) {
        var para = document.createElement("p");
        para.textContent = text;
        node.appendChild(para);
      });
      toggle(node, !!p.about);
    });

    each("credentials", function (list, p) {
      list.textContent = "";
      p.credentials.forEach(function (text) {
        var item = document.createElement("li");
        var dot = document.createElement("span");
        dot.className = "dot";
        var label = document.createElement("span");
        label.textContent = text;
        item.appendChild(dot);
        item.appendChild(label);
        list.appendChild(item);
      });
      toggle(list, p.credentials.length > 0);
    });

    var pageSlug = document.body.getAttribute("data-instructor-page");
    if (pageSlug && profiles[pageSlug]) {
      document.title = "پروفایل " + profiles[pageSlug].name + " | آکادمی تارا";
    }
  }

  fetch("/api/instructors")
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (!data) { return; }
      profiles = data;
      apply();
      waiting.splice(0).forEach(function (fn) { fn(); });
    })
    // No API behind this host: the HTML as written stays
    .catch(function () { profiles = null; });
})();

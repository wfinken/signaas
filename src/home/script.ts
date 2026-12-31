/**
 * The homepage's behaviour. It runs in the browser, so it is plain JavaScript in
 * a string; BOOT is replaced with the tones and the opening signature.
 *
 * The server has already written the opening letter, so nothing is requested
 * (or counted) until the visitor changes something.
 */
export const SCRIPT = `
(function () {
  var boot = BOOT;
  var $ = function (id) { return document.getElementById(id); };
  var tones = {};
  boot.tones.forEach(function (tone) { tones[tone.slug] = tone; });
  var fields = ["name", "title", "company"].map($);
  var picker = $("tone"), message = $("message"), signer = $("signer"), role = $("role");
  var pen = $("pen"), letter = $("letter"), reply = $("reply"), status = $("status"), keep = $("keep");
  var kinds = [].slice.call(document.querySelectorAll(".kinds button"));
  var picks = [].slice.call(document.querySelectorAll(".tones button"));
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var seed = boot.seed, kind = "json", current = boot.signature, shown = boot.tone;
  var pending = null, timer = 0, writing = 0, running = [];

  function newSeed() { return Math.random().toString(36).slice(2, 8); }

  function buildUrl(withSeed) {
    var query = new URLSearchParams();
    if (fields[1].value.trim()) query.set("title", fields[1].value.trim());
    if (fields[2].value.trim()) query.set("company", fields[2].value.trim());
    if (kind === "text" || kind === "html") query.set("format", kind);
    if (withSeed) query.set("seed", seed);
    var text = query.toString().replace(/\\+/g, "%20");
    return "/" + picker.value + "/" + encodeURIComponent(fields[0].value.trim() || "Ada") + (text ? "?" + text : "");
  }

  function inkQuery() { return ink() === "black" ? "&ink=black" : ""; }
  function ink() { return document.querySelector("[name=ink]:checked").value; }
  /** The permanent address of the sign-off on show, drawn in the chosen ink. */
  function imageUrl(signature) { return location.origin + signature.image + inkQuery(); }

  function curl() {
    if (kind === "image") return imageUrl(current).replace(/'/g, "%27");
    return "curl '" + location.origin + buildUrl(keep.checked).replace(/'/g, "%27") + "'";
  }

  /** Each word is its own box, so it can be uncovered as the pen crosses it. */
  function setWords(element, lines) {
    element.textContent = "";
    lines.forEach(function (line) {
      var row = document.createElement("div");
      line.split(" ").forEach(function (word, index) {
        if (index) row.appendChild(document.createTextNode(" "));
        var box = document.createElement("span");
        box.textContent = word;
        row.appendChild(box);
      });
      element.appendChild(row);
    });
  }

  function boxes() {
    var frame = letter.getBoundingClientRect();
    return [].slice.call(letter.querySelectorAll("#message span, #signer span")).map(function (element) {
      var box = element.getBoundingClientRect();
      return {
        element: element, width: box.width, left: box.left - frame.left,
        right: box.right - frame.left, base: box.top - frame.top + box.height * 0.74
      };
    });
  }

  function at(x, y) { return "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; }

  /** Past the last thing written, so the pen never lies across the words. */
  function restingPlace() {
    var last = boxes().pop();
    if (!last) return at(0, 0);
    if (!role.textContent) return at(last.right + 8, last.base);
    var frame = letter.getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(role);
    var box = range.getBoundingClientRect();
    return at(Math.min(Math.max(box.right - frame.left, last.right) + 10, frame.width - 24), box.bottom - frame.top);
  }

  function restPen() { pen.style.transform = restingPlace(); }

  function stopWriting() {
    running.forEach(function (animation) { animation.cancel(); });
    running = [];
  }

  function animate() {
    restPen();
    if (still.matches || !pen.animate) return;
    var words = boxes(), inked = 0, clock = 0, steps = [], timed = [];
    words.forEach(function (word) { inked += word.width; });
    var pace = Math.min(1.5, 1900 / (inked || 1));
    words.forEach(function (word, index) {
      var before = words[index - 1];
      if (before) clock += word.base - before.base > 12 ? 110 : 25;
      var time = Math.max(30, word.width * pace);
      timed.push({ word: word, from: clock, time: time });
      var strokes = Math.max(2, Math.round(word.width / 16));
      for (var i = 0; i <= strokes; i++) {
        var lift = i === 0 || i === strokes ? 0 : i % 2 ? -11 : 3;
        steps.push({ time: clock + time * i / strokes, transform: at(word.left + word.width * i / strokes, word.base + lift) });
      }
      clock += time;
    });
    timed.forEach(function (entry) {
      running.push(entry.word.element.animate(
        [{ clipPath: "inset(-60% 112% -60% -12%)" }, { clipPath: "inset(-60% -12% -60% -12%)" }],
        { duration: entry.time, delay: entry.from, fill: "backwards" }));
    });
    var total = clock + 240;
    steps.push({ time: total, transform: restingPlace() });
    running.push(pen.animate(
      steps.map(function (step) { return { transform: step.transform, offset: step.time / total }; }),
      { duration: total }));
  }

  /** Loads the lettering for a tone, but never holds the letter up for long. */
  function loadHand(tone, text) {
    var id = "hand-" + tone.slug;
    var sheet = $(id);
    var ready = sheet ? Promise.resolve() : new Promise(function (done) {
      var link = document.createElement("link");
      link.rel = "stylesheet"; link.id = id; link.href = tone.font;
      link.onload = link.onerror = done;
      document.head.appendChild(link);
    });
    var loaded = ready.then(function () {
      return document.fonts.load('40px "' + tone.family + '"', text);
    }).catch(function () { /* the fallback lettering will do */ });
    return Promise.race([loaded, new Promise(function (done) { setTimeout(done, 1800); })]);
  }

  function write(signature, slug, moving) {
    var tone = tones[slug], turn = ++writing;
    return loadHand(tone, signature.message + signature.signer).then(function () {
      if (turn !== writing) return;
      stopWriting();
      [message, signer].forEach(function (element) {
        element.style.setProperty("--hand", '"' + tone.family + '"');
        element.style.setProperty("--scale", tone.scale);
      });
      var length = signature.message.length;
      message.className = "hand" + (length > 58 ? " long" : length > 30 ? " mid" : "");
      setWords(message, slug === "haiku" ? signature.message.split(" / ") : [signature.message]);
      setWords(signer, [signature.signer]);
      role.textContent = signature.role;
      current = signature; shown = slug;
      if (moving) animate(); else restPen();
    });
  }

  /** Reads the sign-off back out of whichever format was asked for. */
  function parse(body) {
    var lines;
    if (kind === "html") {
      var parts = new DOMParser().parseFromString(body, "text/html").querySelectorAll("p");
      lines = [parts[0].textContent, ""];
      var by = parts[1];
      return {
        message: lines[0],
        signer: by ? by.querySelector("strong").textContent : "",
        role: by ? [].slice.call(by.childNodes, 1).map(function (n) { return n.textContent; }).filter(Boolean).join(", ") : ""
      };
    }
    if (kind === "json" || kind === "image") { var data = JSON.parse(body); lines = [data.message, data.subtitle]; }
    else lines = body.trim().split("\\n");
    var signed = (lines[1] || "").replace(/^\\u2014 /, "");
    var extra = [fields[1], fields[2]].map(function (f) { return f.value.trim().replace(/\\s+/g, " "); }).filter(Boolean).join(", ");
    var split = extra && signed.slice(-extra.length - 2) === ", " + extra;
    return {
      message: lines[0],
      signer: split ? signed.slice(0, -extra.length - 2) : signed,
      role: split ? extra : ""
    };
  }

  /** The drawn signature, and the HTML that puts it in an email. */
  function showImage() {
    var signature = current, src = imageUrl(signature);
    mark();
    reply.textContent = "Drawing\u2026";
    drawn(src).then(function (image) {
      if (kind !== "image" || src !== imageUrl(current)) return;
      var size = displaySize(image);
      image.width = size.width; image.height = size.height; image.alt = altText(signature);
      reply.textContent = imageTag(src, signature, size);
      reply.insertBefore(image, reply.firstChild);
    }, function () {
      if (kind === "image" && src === imageUrl(current)) reply.textContent = "This one could not be drawn. Copy for email will use plain text instead.";
    });
  }

  function mark() {
    $("call").textContent = curl();
    keep.parentNode.hidden = kind === "image"; // an image always keeps its line
    picks.forEach(function (pick) { pick.setAttribute("aria-pressed", String(pick.value === picker.value)); });
    kinds.forEach(function (button) { button.setAttribute("aria-pressed", String(button.value === kind)); });
  }

  function request(moving) {
    clearTimeout(timer);
    if (pending) pending.abort();
    var control = pending = new AbortController();
    var slug = picker.value;
    mark();
    fetch(buildUrl(true), { signal: control.signal }).then(function (response) {
      return response.text().then(function (body) {
        if (control !== pending) return;
        if (kind !== "image" || !response.ok) reply.textContent = body.trim();
        if (!response.ok) {
          status.textContent = response.status === 429
            ? "That was the last free request this hour. Try again a little later."
            : "The API answered " + response.status + ". The reason is in the reply.";
          return;
        }
        status.textContent = "";
        setTimeout(tally, 500);
        var signature = parse(body);
        var drawing = new URL(response.headers.get("X-Signaas-Image"));
        signature.image = drawing.pathname + drawing.search;
        return write(signature, slug, moving).then(function () {
          if (control === pending && kind === "image") showImage();
        });
      });
    }).catch(function (error) {
      if (error.name === "AbortError") return;
      status.textContent = "The request did not get through. Check your connection and try again.";
    });
  }

  function tally() {
    var served = $("served");
    if (!served) return;
    fetch("/health").then(function (r) { return r.json(); }).then(function (health) {
      if (typeof health.served === "number") served.textContent = health.served.toLocaleString("en-US");
    }).catch(function () { /* the stamp is decoration */ });
  }

  function said(button, text) {
    var was = button.dataset.label || (button.dataset.label = button.textContent);
    button.textContent = text;
    clearTimeout(button.timer);
    button.timer = setTimeout(function () { button.textContent = was; }, 1600);
  }

  function copied(button, promise) {
    promise.then(function () { said(button, "Copied"); }, function () { said(button, "Couldn't copy"); });
  }

  function escaped(text) {
    var box = document.createElement("div");
    box.textContent = text;
    return box.innerHTML;
  }

  /** Loads the drawn signature, to learn its size and that it can be drawn at all. */
  function drawn(src) {
    return new Promise(function (done, fail) {
      var image = new Image();
      image.onload = function () { done(image); };
      image.onerror = fail;
      image.src = src;
      setTimeout(fail, 6000);
    });
  }

  /**
   * Mail clients drop web fonts, so the lettering travels as a picture. If it
   * cannot be drawn, the same words are copied as text instead.
   */
  function richSignature(signature) {
    var by = [signature.signer, signature.role].filter(Boolean);
    var src = imageUrl(signature);
    return drawn(src).then(function (image) {
      return "<p>" + imageTag(src, signature, displaySize(image)) + "</p>"
        + (signature.role ? "<p>" + escaped(signature.role) + "</p>" : "");
    }).catch(function () {
      return "<p>" + escaped(signature.message) + "</p><p>" + by.map(escaped).join("<br>") + "</p>";
    }).then(function (html) { return new Blob([html], { type: "text/html" }); });
  }

  /** Drawn at double size to stay sharp. */
  function displaySize(image) {
    return { width: Math.round(image.naturalWidth / 2), height: Math.round(image.naturalHeight / 2) };
  }

  function altText(signature) { return (signature.message + " " + signature.signer).trim(); }

  function imageTag(src, signature, size) {
    return '<img src="' + quoted(src) + '" alt="' + quoted(altText(signature)) + '" width="' + size.width
      + '" height="' + size.height + '" style="border:0;max-width:100%;height:auto">';
  }

  function quoted(text) { return escaped(text).replace(/"/g, "&quot;"); }

  function copySignature() {
    var plain = [current.message, current.signer, current.role].filter(Boolean).join("\\n");
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      return navigator.clipboard.write([new ClipboardItem({
        "text/plain": new Blob([plain], { type: "text/plain" }),
        // A promise, because Safari only allows a copy that starts within the click.
        "text/html": richSignature(current)
      })]);
    }
    return copyText(plain);
  }

  function copyText(text) {
    return navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("no clipboard"));
  }

  function choose(slug) {
    picker.value = slug;
    seed = newSeed();
    request(true);
  }

  $("form").addEventListener("submit", function (event) {
    event.preventDefault();
    choose(picker.value);
  });
  $("surprise").addEventListener("click", function () {
    var others = boot.tones.filter(function (tone) { return tone.slug !== picker.value; });
    choose(others[Math.floor(Math.random() * others.length)].slug);
  });
  picker.addEventListener("change", function () { choose(picker.value); });
  picks.forEach(function (pick) {
    pick.addEventListener("click", function () {
      choose(pick.value);
      letter.scrollIntoView({ block: "center" });
    });
  });
  fields.forEach(function (field) {
    field.addEventListener("input", function () {
      try { localStorage.setItem("signaas-" + field.id, field.value); } catch (error) { /* private mode */ }
      clearTimeout(timer);
      mark();
      timer = setTimeout(function () { request(false); }, 350);
    });
  });
  kinds.forEach(function (button) {
    button.addEventListener("click", function () { kind = button.value; request(false); });
  });
  function dip() { letter.classList.toggle("black", ink() === "black"); }
  [].forEach.call(document.querySelectorAll("[name=ink]"), function (choice) {
    choice.addEventListener("change", function () { dip(); if (kind === "image") showImage(); });
  });
  dip();
  keep.addEventListener("change", mark);
  $("copy").addEventListener("click", function () { copied(this, copySignature()); });
  $("copy-call").addEventListener("click", function () { copied(this, copyText(curl())); });
  addEventListener("resize", function () { stopWriting(); restPen(); });

  var returning = false;
  fields.forEach(function (field) {
    try {
      var saved = localStorage.getItem("signaas-" + field.id);
      if (saved !== null && saved !== field.defaultValue) { field.value = saved; returning = true; }
    } catch (error) { /* private mode */ }
  });
  picker.value = boot.tone;
  mark();
  if (returning) request(true); else write(current, shown, true);
})();
`;

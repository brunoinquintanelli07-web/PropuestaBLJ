(function () {
  var PLANS = {
    estandar: { name: "Estándar", price: 15 },
    pro: { name: "Pro", price: 22 },
    premium: { name: "Premium", price: 28 },
    ultra: { name: "Ultra", price: 42 }
  };
  var LAST = 4;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ORDER = ["estandar", "pro", "premium", "ultra"];
  function emptyQty() { return { estandar: 0, pro: 0, premium: 0, ultra: 0 }; }
  var state = { step: 1, qty: emptyQty(), format: null, files: {} };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var back = $("#back"), next = $("#next"), bar = $("#bar"), toastEl = $("#toast");
  var bcount = $("#bcount"), bnum = $("#bnum");
  var toastTimer, rafId, shown = 0;

  // Los videos de todos los planes elegidos comparten el mismo material
  function total() { return ORDER.reduce(function (t, k) { return t + PLANS[k].price * state.qty[k]; }, 0); }
  function videos() { return ORDER.reduce(function (t, k) { return t + state.qty[k]; }, 0); }
  function has() {
    for (var i = 0; i < arguments.length; i++) if (state.qty[arguments[i]] > 0) return true;
    return false;
  }
  function needsPerson() { return has("pro", "premium", "ultra"); }
  function needsAudio() { return has("premium", "ultra"); }
  function retrigger(el, cls) {
    if (reduced) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 2800);
  }

  // Número que cuenta hasta el nuevo total
  function setNum(to) {
    cancelAnimationFrame(rafId);
    if (reduced || to === shown) { shown = to; bnum.textContent = "USD " + to; return; }
    var from = shown, t0 = performance.now(), dur = 450;
    retrigger(bnum, "bump");
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur);
      k = 1 - Math.pow(1 - k, 3);
      shown = Math.round(from + (to - from) * k);
      bnum.textContent = "USD " + shown;
      if (k < 1) rafId = requestAnimationFrame(step);
    })(t0);
  }

  function refresh() {
    var n = videos();
    if (n > 0) {
      bcount.textContent = n + (n === 1 ? " video ·" : " videos ·");
      bnum.hidden = false;
      setNum(total());
    } else {
      bcount.textContent = "Elige un plan para empezar";
      bnum.hidden = true;
      shown = 0;
    }
  }

  function show(n) {
    var prev = state.step;
    state.step = n;
    $$(".step").forEach(function (s) {
      var on = Number(s.dataset.step) === n;
      s.hidden = !on;
      if (on) {
        s.style.setProperty("--dir", n >= prev ? 1 : -1);
        retrigger(s, "enter");
      } else {
        s.classList.remove("enter");
      }
    });
    $$(".progress li").forEach(function (li) {
      var p = Number(li.dataset.p);
      li.classList.toggle("is-now", p === n);
      li.classList.toggle("is-done", p < n);
    });
    if (n === 3) { applyPlanFields(); updateFields(); }
    if (n === 4) renderSummary();
    if (n > LAST) burst();
    $(".progress").hidden = n > LAST;
    bar.hidden = n > LAST;
    back.style.visibility = n === 1 ? "hidden" : "visible";
    $("#nexttext").textContent = n === LAST ? "Enviar pedido" : "Siguiente";
    refresh();
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    var h = $('.step[data-step="' + n + '"] h2');
    if (h) h.focus({ preventScroll: true });
  }

  // Campos según plan
  function applyPlanFields() {
    var i = 0;
    $$(".field").forEach(function (f) {
      var plans = f.dataset.plans;
      f.hidden = plans ? !has.apply(null, plans.split(" ")) : false;
      if (!f.hidden) f.style.setProperty("--i", i++);
    });
    // Aviso cuando un campo no aplica a todos los planes elegidos
    $$('[data-note="person"]').forEach(function (n) { n.hidden = !has("estandar"); });
    $$('[data-note="audio"]').forEach(function (n) { n.hidden = !has("estandar", "pro"); });
  }

  // Estado de cada requisito
  function reqs() {
    var list = [
      { key: "producto", label: "fotos de productos", ok: (state.files.producto || 0) > 0 }
    ];
    if (needsPerson()) {
      list.push({ key: "persona", label: "fotos de la persona", ok: (state.files.persona || 0) > 0 });
      list.push({ key: "altura", label: "altura", ok: !!$("#altura").value });
    }
    if (needsAudio()) {
      list.push({ key: "audio", label: "audio de voz", ok: (state.files.audio || 0) > 0 });
    }
    list.push({ key: "guion", label: "guion", ok: $("#guion").value.trim().length > 0 });
    return list;
  }

  function updateFields() {
    if (!videos()) return;
    var r = reqs(), done = 0;
    r.forEach(function (q) {
      if (q.ok) done++;
      var f = $('.field[data-need="' + q.key + '"]');
      if (f) f.classList.toggle("is-done", q.ok);
    });
    var lf = $('.field[data-need="local"]');
    lf.classList.toggle("is-done", (state.files.local || 0) > 0 || $("#nolocal").checked);
    var fill = $("#meterfill"), all = done === r.length;
    fill.style.transform = "scaleX(" + (done / r.length) + ")";
    fill.classList.toggle("full", all);
    $("#metertext").textContent = all
      ? "¡Todo listo! Puedes continuar."
      : "Listo " + done + " de " + r.length + " datos obligatorios";
  }

  function row(label, value, ok, i) {
    var cls = ok === true ? "okk" : ok === false ? "pend" : "";
    var ck = ok === true ? '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' : "";
    return '<div style="--i:' + i + '"><dt>' + label + '</dt><dd class="' + cls + '">' + ck + value + "</dd></div>";
  }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function files(key, one, many) {
    var n = state.files[key] || 0;
    return n ? n + " " + (n === 1 ? one : many) : "Falta enviar";
  }

  function renderSummary() {
    var h = "", i = 0;
    ORDER.forEach(function (k) {
      var q = state.qty[k];
      if (q > 0) h += row(PLANS[k].name, q + (q === 1 ? " video" : " videos") + " · USD " + PLANS[k].price * q, null, i++);
    });
    h += row("Entrega", "Hasta 7 u 8 días como máximo", null, i++);
    h += row("Formato", esc(state.format), null, i++);
    h += row("Fotos de productos", files("producto", "foto", "fotos"), (state.files.producto || 0) > 0, i++);
    var local = $("#nolocal").checked ? "No aparece el local" : (state.files.local ? "1 foto" : "Sin foto de local");
    h += row("Local", local, null, i++);
    if (needsPerson()) {
      h += row("Fotos de la persona", files("persona", "foto", "fotos"), (state.files.persona || 0) > 0, i++);
      var alt = $("#altura").value;
      h += row("Altura", alt ? esc(alt) + " cm" : "Falta indicar", !!alt, i++);
    }
    if (needsAudio()) {
      h += row("Audio de voz", files("audio", "archivo", "archivos"), (state.files.audio || 0) > 0, i++);
    }
    var g = $("#guion").value.trim();
    h += row("Guion y aclaraciones", g ? esc(g.length > 140 ? g.slice(0, 140) + "…" : g) : "Falta escribirlo", g.length > 0, i++);
    $("#summary").innerHTML = h;
    $("#sumtotal").textContent = "USD " + total();
    var pend = reqs().filter(function (q) { return !q.ok; }).map(function (q) { return q.label; });
    $("#warn").textContent = pend.length ? "Todavía falta: " + pend.join(", ") + "." : "";
  }

  // Confeti breve al enviar
  function burst() {
    var box = $("#burst");
    box.innerHTML = "";
    if (reduced) return;
    for (var i = 0; i < 28; i++) {
      var s = document.createElement("i"), a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 90;
      s.style.setProperty("--x", Math.cos(a) * d + "px");
      s.style.setProperty("--y", Math.sin(a) * d + "px");
      s.style.setProperty("--r", (Math.random() * 540 - 270) + "deg");
      s.style.animationDelay = 0.55 + Math.random() * 0.15 + "s";
      box.appendChild(s);
    }
  }

  // Planes combinables: cada tarjeta tiene su cantidad
  function renderPlans() {
    $$(".plans .card").forEach(function (c) {
      var box = $('input[name="plan"]', c), k = box.value, q = state.qty[k];
      box.checked = q > 0;
      $("output", c).textContent = q > 0 ? q : 1;
    });
    refresh();
  }
  $$('input[name="plan"]').forEach(function (box) {
    box.addEventListener("change", function () {
      state.qty[box.value] = box.checked ? 1 : 0;
      renderPlans();
    });
  });
  $$(".plans .buy button").forEach(function (b) {
    b.addEventListener("click", function () {
      var card = b.closest(".card"), k = $('input[name="plan"]', card).value, q = state.qty[k];
      if (b.dataset.act === "plus") q = Math.min(99, q + 1);
      else q = Math.max(1, q - 1);
      state.qty[k] = q;
      renderPlans();
      retrigger($("output", card), "tick");
    });
  });
  $$('input[name="formato"]').forEach(function (r) {
    r.addEventListener("change", function () { state.format = r.value; });
  });

  // Archivos con vista previa
  function clearThumbs(inp) {
    (inp._urls || []).forEach(function (u) { URL.revokeObjectURL(u); });
    inp._urls = [];
    var t = inp.closest(".field").querySelector(".thumbs");
    t.innerHTML = "";
    return t;
  }
  $$('input[type="file"]').forEach(function (inp) {
    inp.addEventListener("change", function () {
      var n = inp.files.length, label = inp.parentNode.querySelector(".file__name");
      var thumbs = clearThumbs(inp);
      state.files[inp.dataset.key] = n;
      if (n === 0) {
        label.textContent = inp.dataset.key === "audio" ? "Ningún audio elegido" : "Ninguna foto elegida";
        label.classList.remove("ok");
      } else {
        label.textContent = n === 1 ? inp.files[0].name : n + " archivos elegidos";
        label.classList.add("ok");
        if (inp.dataset.key === "audio") {
          var a = document.createElement("div");
          a.className = "audio";
          a.innerHTML = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
          var nm = document.createElement("span");
          nm.textContent = inp.files[0].name;
          a.appendChild(nm);
          thumbs.appendChild(a);
        } else {
          Array.prototype.slice.call(inp.files, 0, 6).forEach(function (f, i) {
            var u = URL.createObjectURL(f);
            inp._urls.push(u);
            var img = document.createElement("img");
            img.src = u;
            img.alt = "Foto elegida " + (i + 1);
            img.style.animationDelay = i * 60 + "ms";
            thumbs.appendChild(img);
          });
          if (n > 6) {
            var m = document.createElement("span");
            m.className = "more";
            m.textContent = "+" + (n - 6);
            thumbs.appendChild(m);
          }
        }
      }
      updateFields();
    });
  });
  ["#altura", "#guion", "#nolocal"].forEach(function (s) {
    $(s).addEventListener("input", updateFields);
    $(s).addEventListener("change", updateFields);
  });

  // Navegación
  next.addEventListener("click", function () {
    if (state.step === 1 && videos() === 0) {
      toast("Toca uno de los planes para continuar.");
      retrigger($(".plans"), "shake");
      return;
    }
    if (state.step === 2 && !state.format) {
      toast("Toca un formato para continuar.");
      retrigger($(".formats"), "shake");
      return;
    }
    show(state.step < LAST ? state.step + 1 : 5);
  });
  back.addEventListener("click", function () { if (state.step > 1) show(state.step - 1); });

  $("#restart").addEventListener("click", function () {
    state = { step: 1, qty: emptyQty(), format: null, files: {} };
    $$("input[type=radio], input[type=checkbox]").forEach(function (i) { i.checked = false; });
    $$("input[type=file]").forEach(function (i) {
      clearThumbs(i);
      i.value = "";
      var l = i.parentNode.querySelector(".file__name");
      l.textContent = i.dataset.key === "audio" ? "Ningún audio elegido" : "Ninguna foto elegida";
      l.classList.remove("ok");
    });
    $("#altura").value = "";
    $("#guion").value = "";
    $$(".field").forEach(function (f) { f.classList.remove("is-done"); });
    renderPlans();
    show(1);
  });

  // Escalonado de tarjetas
  $$(".cards").forEach(function (c) {
    $$(".card", c).forEach(function (el, i) { el.style.setProperty("--i", i); });
  });

  // Inclinación suave y brillo que sigue al puntero
  if (!reduced && window.matchMedia("(hover: hover)").matches) {
    $$(".card").forEach(function (c) {
      var inner = $(".card__in", c);
      c.addEventListener("mousemove", function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        inner.style.setProperty("--ry", ((x - 0.5) * 8).toFixed(2) + "deg");
        inner.style.setProperty("--rx", ((0.5 - y) * 8).toFixed(2) + "deg");
        inner.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        inner.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      });
      c.addEventListener("mouseleave", function () {
        inner.style.setProperty("--rx", "0deg");
        inner.style.setProperty("--ry", "0deg");
      });
    });
  }

  show(1);
  window.scrollTo(0, 0);
})();

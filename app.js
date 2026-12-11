(function () {
  var PLANS = {
    estandar: { name: "Estándar", price: 15, person: false, audio: false },
    pro: { name: "Pro", price: 22, person: true, audio: false },
    premium: { name: "Premium", price: 28, person: true, audio: true },
    ultra: { name: "Ultra", price: 42, person: true, audio: true }
  };
  var LAST = 3;
  var MAXQ = 99;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // cart = lista de grupos. Cada grupo es un producto con N videos de un plan.
  var state = { step: 1, cart: [], seq: 0, pick: { estandar: 1, pro: 1, premium: 1, ultra: 1 }, justAdded: null };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var back = $("#back"), next = $("#next"), bar = $("#bar"), toastEl = $("#toast");
  var bcount = $("#bcount"), bnum = $("#bnum");
  var groupsBox = $("#groups");
  var toastTimer, rafId, shown = 0;

  function lineTotal(l) { return PLANS[l.plan].price * l.qty; }
  function totals() {
    var v = 0, t = 0;
    state.cart.forEach(function (l) { v += l.qty; t += lineTotal(l); });
    return { videos: v, total: t };
  }
  function lineById(id) {
    for (var i = 0; i < state.cart.length; i++) if (String(state.cart[i].id) === String(id)) return state.cart[i];
    return null;
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }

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

  // Total de la barra: cuenta hasta el nuevo valor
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
    var t = totals();
    if (t.videos > 0) {
      bcount.textContent = plural(t.videos, "video", "videos") + " ·";
      bnum.hidden = false;
      setNum(t.total);
    } else {
      bcount.textContent = "Agrega videos para empezar";
      bnum.hidden = true;
      shown = 0;
    }
  }

  /* ---------- Paso 1: planes y carrito ---------- */
  function renderPlans() {
    $$(".plans .card").forEach(function (c) {
      var plan = c.dataset.plan, n = 0;
      state.cart.forEach(function (l) { if (l.plan === plan) n += l.qty; });
      c.classList.toggle("is-in", n > 0);
      $(".chosen", c).textContent = n > 0 ? n + " en el carrito" : "";
      var q = state.pick[plan];
      $("output", c).textContent = q;
      var btn = $(".add", c);
      if (!btn.classList.contains("ok")) btn.textContent = "Agregar · USD " + PLANS[plan].price * q;
    });
  }

  var X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function renderCart() {
    var ul = $("#cart"), h = "";
    state.cart.forEach(function (l, i) {
      var cls = "line" + (l.id === state.justAdded ? " new" : "");
      h += '<li class="' + cls + '" data-id="' + l.id + '">' +
        '<span class="line__name">' + PLANS[l.plan].name + "<small>Producto " + (i + 1) + "</small></span>" +
        '<div class="qty qty--sm" role="group" aria-label="Cantidad de videos">' +
        '<button type="button" data-act="minus" aria-label="Quitar un video">&minus;</button>' +
        "<output>" + l.qty + "</output>" +
        '<button type="button" data-act="plus" aria-label="Agregar un video">+</button></div>' +
        '<span class="line__sub">USD ' + lineTotal(l) + "</span>" +
        '<button type="button" class="line__x" data-act="remove" aria-label="Quitar del carrito">' + X_ICON + "</button></li>";
    });
    ul.innerHTML = h;
    $("#cartempty").hidden = state.cart.length > 0;
    state.justAdded = null;
  }

  function cartChanged() {
    renderPlans();
    renderCart();
    refresh();
  }

  $(".plans").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-act]");
    if (!b) return;
    var card = b.closest(".card"), plan = card.dataset.plan;
    if (b.dataset.act === "minus") state.pick[plan] = Math.max(1, state.pick[plan] - 1);
    if (b.dataset.act === "plus") state.pick[plan] = Math.min(MAXQ, state.pick[plan] + 1);
    if (b.dataset.act === "add") {
      var id = ++state.seq;
      state.cart.push({ id: id, plan: plan, qty: state.pick[plan], name: "", format: null, files: {}, altura: "", guion: "", nolocal: false });
      state.justAdded = id;
      state.pick[plan] = 1;
      b.classList.add("ok");
      b.textContent = "Agregado";
      setTimeout(function () { b.classList.remove("ok"); renderPlans(); }, 1100);
      cartChanged();
      return;
    }
    renderPlans();
  });

  $("#cart").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-act]");
    if (!b) return;
    var li = b.closest(".line"), l = lineById(li.dataset.id);
    if (!l) return;
    if (b.dataset.act === "remove") {
      state.cart.splice(state.cart.indexOf(l), 1);
    } else if (b.dataset.act === "minus") {
      if (l.qty > 1) l.qty--;
    } else if (b.dataset.act === "plus") {
      if (l.qty < MAXQ) l.qty++;
    }
    cartChanged();
  });

  /* ---------- Paso 2: material por grupo ---------- */
  function buildGroup(l) {
    var g = $("#tpl-group").content.firstElementChild.cloneNode(true);
    g.dataset.id = l.id;
    var p = PLANS[l.plan];
    if (!p.person) $$('[data-req="person"]', g).forEach(function (n) { n.remove(); });
    if (!p.audio) $$('[data-req="audio"]', g).forEach(function (n) { n.remove(); });
    $$('input[data-f="format"]', g).forEach(function (r) { r.name = "fmt-" + l.id; });
    return g;
  }

  function revokeUrls(g) {
    $$('input[type="file"]', g).forEach(function (i) {
      (i._urls || []).forEach(function (u) { URL.revokeObjectURL(u); });
      i._urls = [];
    });
  }

  function syncGroups() {
    $$(".group", groupsBox).forEach(function (g) {
      if (!lineById(g.dataset.id)) { revokeUrls(g); g.remove(); }
    });
    state.cart.forEach(function (l, i) {
      var g = $('.group[data-id="' + l.id + '"]', groupsBox);
      if (!g) { g = buildGroup(l); groupsBox.appendChild(g); }
      $(".group__title", g).textContent = "Producto " + (i + 1);
      $(".group__meta", g).textContent = plural(l.qty, "video", "videos") + " " + PLANS[l.plan].name + " · USD " + lineTotal(l);
      var k = 0;
      $$(".field", g).forEach(function (f) { f.style.setProperty("--i", k++); });
    });
  }

  function reqs(l) {
    var p = PLANS[l.plan];
    var r = [
      { key: "nombre", label: "nombre del producto", ok: l.name.trim().length > 0 },
      { key: "formato", label: "formato", ok: !!l.format },
      { key: "producto", label: "fotos del producto", ok: (l.files.producto || 0) > 0 }
    ];
    if (p.person) {
      r.push({ key: "persona", label: "fotos de la persona", ok: (l.files.persona || 0) > 0 });
      r.push({ key: "altura", label: "altura", ok: !!l.altura });
    }
    if (p.audio) r.push({ key: "audio", label: "audio de voz", ok: (l.files.audio || 0) > 0 });
    r.push({ key: "guion", label: "guion", ok: l.guion.trim().length > 0 });
    return r;
  }

  function updateFields() {
    var done = 0, all = 0;
    state.cart.forEach(function (l) {
      var g = $('.group[data-id="' + l.id + '"]', groupsBox);
      if (!g) return;
      reqs(l).forEach(function (q) {
        all++;
        if (q.ok) done++;
        var f = $('.field[data-need="' + q.key + '"]', g);
        if (f) f.classList.toggle("is-done", q.ok);
      });
      var lf = $('.field[data-need="local"]', g);
      if (lf) lf.classList.toggle("is-done", (l.files.local || 0) > 0 || l.nolocal);
    });
    var fill = $("#meterfill"), full = all > 0 && done === all;
    fill.style.transform = "scaleX(" + (all ? done / all : 0) + ")";
    fill.classList.toggle("full", full);
    $("#metertext").textContent = full ? "¡Todo listo! Puedes continuar." : "Listo " + done + " de " + all + " datos obligatorios";
  }

  function handleFile(inp, l) {
    var key = inp.dataset.f, n = inp.files.length;
    var field = inp.closest(".field"), label = $(".file__name", field), thumbs = $(".thumbs", field);
    (inp._urls || []).forEach(function (u) { URL.revokeObjectURL(u); });
    inp._urls = [];
    thumbs.innerHTML = "";
    l.files[key] = n;
    if (n === 0) {
      label.textContent = key === "audio" ? "Ningún audio elegido" : "Ninguna foto elegida";
      label.classList.remove("ok");
      return;
    }
    label.textContent = n === 1 ? inp.files[0].name : n + " archivos elegidos";
    label.classList.add("ok");
    if (key === "audio") {
      var a = document.createElement("div");
      a.className = "audio";
      a.innerHTML = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
      var nm = document.createElement("span");
      nm.textContent = inp.files[0].name;
      a.appendChild(nm);
      thumbs.appendChild(a);
      return;
    }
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

  function onField(e) {
    var t = e.target, f = t.dataset && t.dataset.f;
    if (!f) return;
    var g = t.closest(".group"), l = g && lineById(g.dataset.id);
    if (!l) return;
    if (t.type === "file") { if (e.type === "change") handleFile(t, l); }
    else if (f === "name") l.name = t.value;
    else if (f === "altura") l.altura = t.value;
    else if (f === "guion") l.guion = t.value;
    else if (f === "format") l.format = t.value;
    else if (f === "nolocal") l.nolocal = t.checked;
    updateFields();
  }
  groupsBox.addEventListener("input", onField);
  groupsBox.addEventListener("change", onField);

  /* ---------- Paso 3: resumen ---------- */
  function row(label, value, ok) {
    var cls = ok === true ? "okk" : ok === false ? "pend" : "";
    var ck = ok === true ? '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' : "";
    return "<div><dt>" + label + '</dt><dd class="' + cls + '">' + ck + value + "</dd></div>";
  }
  function filesText(l, key, one, many) {
    var n = l.files[key] || 0;
    return n ? n + " " + (n === 1 ? one : many) : "Falta enviar";
  }

  function renderSummary() {
    var h = "", warn = [];
    state.cart.forEach(function (l, i) {
      var p = PLANS[l.plan], name = l.name.trim();
      h += '<section class="sumgroup" style="--i:' + i + '"><h3>Producto ' + (i + 1) + (name ? ": " + esc(name) : "") + "</h3>" +
        '<p class="sumgroup__meta">' + plural(l.qty, "video", "videos") + " " + p.name + " · USD " + lineTotal(l) + "</p><dl class=\"summary\">";
      h += row("Formato", l.format ? esc(l.format) : "Falta elegirlo", !!l.format);
      h += row("Fotos del producto", filesText(l, "producto", "foto", "fotos"), (l.files.producto || 0) > 0);
      h += row("Local", l.nolocal ? "No aparece el local" : (l.files.local ? "1 foto" : "Sin foto de local"));
      if (p.person) {
        h += row("Fotos de la persona", filesText(l, "persona", "foto", "fotos"), (l.files.persona || 0) > 0);
        h += row("Altura", l.altura ? esc(l.altura) + " cm" : "Falta indicar", !!l.altura);
      }
      if (p.audio) h += row("Audio de voz", filesText(l, "audio", "archivo", "archivos"), (l.files.audio || 0) > 0);
      var g = l.guion.trim();
      h += row("Guion", g ? esc(g.length > 140 ? g.slice(0, 140) + "…" : g) : "Falta escribirlo", g.length > 0);
      h += "</dl></section>";
      var pend = reqs(l).filter(function (q) { return !q.ok; }).map(function (q) { return q.label; });
      if (pend.length) warn.push("Producto " + (i + 1) + ": " + pend.join(", "));
    });
    $("#sumgroups").innerHTML = h;
    $("#sumtotal").textContent = "USD " + totals().total;
    $("#warn").textContent = warn.length ? "Todavía falta: " + warn.join(". ") + "." : "";
  }

  /* ---------- Navegación ---------- */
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
    if (n === 2) { syncGroups(); updateFields(); }
    if (n === 3) renderSummary();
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

  next.addEventListener("click", function () {
    if (state.step === 1 && state.cart.length === 0) {
      toast("Agrega al menos un video al carrito.");
      retrigger($(".plans"), "shake");
      return;
    }
    show(state.step < LAST ? state.step + 1 : 4);
  });
  back.addEventListener("click", function () { if (state.step > 1) show(state.step - 1); });

  $("#restart").addEventListener("click", function () {
    $$(".group", groupsBox).forEach(function (g) { revokeUrls(g); });
    groupsBox.innerHTML = "";
    state.cart = [];
    state.seq = 0;
    state.pick = { estandar: 1, pro: 1, premium: 1, ultra: 1 };
    state.justAdded = null;
    cartChanged();
    show(1);
  });

  // Inclinación suave y brillo que sigue al puntero
  if (!reduced && window.matchMedia("(hover: hover)").matches) {
    $$(".plans .card").forEach(function (c) {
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

  // Escalonado de tarjetas
  $$(".plans .card").forEach(function (el, i) { el.style.setProperty("--i", i); });

  cartChanged();
  show(1);
  window.scrollTo(0, 0);
})();

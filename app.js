(function () {
  var PLANS = {
    estandar: { name: "Estándar", price: 15 },
    pro: { name: "Pro", price: 22 },
    premium: { name: "Premium", price: 28 },
    ultra: { name: "Ultra", price: 42 }
  };
  var LAST = 4;
  var state = { step: 1, plan: null, qty: 1, format: null, files: {} };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var back = $("#back"), next = $("#next"), bar = $("#bar"), bartotal = $("#bartotal");
  var qval = $("#qval");

  function total() { return state.plan ? PLANS[state.plan].price * state.qty : 0; }

  function show(n) {
    state.step = n;
    $$(".step").forEach(function (s) { s.hidden = Number(s.dataset.step) !== n; });
    $$(".progress li").forEach(function (li) {
      var p = Number(li.dataset.p);
      li.classList.toggle("is-now", p === n);
      li.classList.toggle("is-done", p < n);
    });
    if (n === 3) applyPlanFields();
    if (n === 4) renderSummary();
    $(".progress").hidden = n > LAST;
    bar.hidden = n > LAST;
    back.style.visibility = n === 1 ? "hidden" : "visible";
    next.textContent = n === LAST ? "Enviar pedido" : "Siguiente";
    refresh();
    window.scrollTo({ top: 0, behavior: "auto" });
    var h = $('.step[data-step="' + n + '"] h2');
    if (h) h.focus();
  }

  function refresh() {
    var ok = (state.step === 1 && state.plan) || (state.step === 2 && state.format) || state.step >= 3;
    next.disabled = !ok;
    bartotal.innerHTML = state.plan
      ? state.qty + (state.qty === 1 ? " video" : " videos") + " · <b>USD " + total() + "</b>"
      : "Elige un plan para empezar";
  }

  function applyPlanFields() {
    $$(".field").forEach(function (f) {
      var plans = f.dataset.plans;
      f.hidden = plans ? plans.split(" ").indexOf(state.plan) === -1 : false;
    });
    $("#s3hint").textContent = "Para tu video " + PLANS[state.plan].name + " necesitamos esto:";
  }

  function pending() {
    var list = [];
    function need(key, label, has) { if (!has) list.push(label); }
    need("producto", "fotos de productos", (state.files.producto || 0) > 0);
    if (state.plan !== "estandar") {
      need("persona", "fotos de la persona", (state.files.persona || 0) > 0);
      need("altura", "altura", !!$("#altura").value);
    }
    if (state.plan === "premium" || state.plan === "ultra") need("audio", "audio de voz", (state.files.audio || 0) > 0);
    need("guion", "guion", $("#guion").value.trim().length > 0);
    return list;
  }

  function row(label, value, ok) {
    var cls = ok === true ? "okk" : ok === false ? "pend" : "";
    return "<div><dt>" + label + "</dt><dd class=\"" + cls + "\">" + value + "</dd></div>";
  }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function files(key, one, many) {
    var n = state.files[key] || 0;
    return n ? n + " " + (n === 1 ? one : many) : "Falta enviar";
  }

  function renderSummary() {
    var p = PLANS[state.plan], h = "";
    h += row("Plan", p.name + " · USD " + p.price + " por video");
    h += row("Entrega", "Hasta 7 u 8 días como máximo");
    h += row("Cantidad", state.qty + (state.qty === 1 ? " video" : " videos"));
    h += row("Formato", esc(state.format));
    h += row("Fotos de productos", files("producto", "foto", "fotos"), (state.files.producto || 0) > 0);
    var local = $("#nolocal").checked ? "No aparece el local" : (state.files.local ? "1 foto" : "Sin foto de local");
    h += row("Local", local);
    if (state.plan !== "estandar") {
      h += row("Fotos de la persona", files("persona", "foto", "fotos"), (state.files.persona || 0) > 0);
      var alt = $("#altura").value;
      h += row("Altura", alt ? esc(alt) + " cm" : "Falta indicar", !!alt);
    }
    if (state.plan === "premium" || state.plan === "ultra") h += row("Audio de voz", files("audio", "archivo", "archivos"), (state.files.audio || 0) > 0);
    var g = $("#guion").value.trim();
    h += row("Guion y aclaraciones", g ? esc(g.length > 140 ? g.slice(0, 140) + "…" : g) : "Falta escribirlo", g.length > 0);
    $("#summary").innerHTML = h;
    $("#sumtotal").textContent = "USD " + total();
    var pend = pending();
    $("#warn").textContent = pend.length ? "Todavía falta: " + pend.join(", ") + "." : "";
  }

  // Plan + formato
  $$('input[name="plan"]').forEach(function (r) {
    r.addEventListener("change", function () { state.plan = r.value; refresh(); });
  });
  $$('input[name="formato"]').forEach(function (r) {
    r.addEventListener("change", function () { state.format = r.value; refresh(); });
  });

  // Cantidad
  $("#qminus").addEventListener("click", function () { state.qty = Math.max(1, state.qty - 1); qval.textContent = state.qty; refresh(); });
  $("#qplus").addEventListener("click", function () { state.qty = Math.min(99, state.qty + 1); qval.textContent = state.qty; refresh(); });

  // Archivos
  $$('input[type="file"]').forEach(function (inp) {
    inp.addEventListener("change", function () {
      var n = inp.files.length, label = inp.parentNode.querySelector(".file__name");
      state.files[inp.dataset.key] = n;
      if (n === 0) {
        label.textContent = inp.dataset.key === "audio" ? "Ningún audio elegido" : "Ninguna foto elegida";
        label.classList.remove("ok");
      } else {
        label.textContent = n === 1 ? inp.files[0].name : n + " archivos elegidos";
        label.classList.add("ok");
      }
    });
  });

  // Navegación
  next.addEventListener("click", function () {
    if (state.step < LAST) show(state.step + 1);
    else show(5);
  });
  back.addEventListener("click", function () { if (state.step > 1) show(state.step - 1); });
  $("#restart").addEventListener("click", function () {
    state = { step: 1, plan: null, qty: 1, format: null, files: {} };
    qval.textContent = "1";
    $$("input[type=radio], input[type=checkbox]").forEach(function (i) { i.checked = false; });
    $$("input[type=file]").forEach(function (i) {
      i.value = "";
      var l = i.parentNode.querySelector(".file__name");
      l.textContent = i.dataset.key === "audio" ? "Ningún audio elegido" : "Ninguna foto elegida";
      l.classList.remove("ok");
    });
    $("#altura").value = "";
    $("#guion").value = "";
    show(1);
  });

  show(1);
})();

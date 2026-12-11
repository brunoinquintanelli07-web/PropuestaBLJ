(function () {
  var rows = Array.prototype.slice.call(document.querySelectorAll(".row"));
  var totalEl = document.getElementById("total");
  var countEl = document.getElementById("count");
  var copyBtn = document.getElementById("copy");
  var copiedEl = document.getElementById("copied");
  var MAX = 99;

  function usd(n) { return "USD " + n; }

  function summary() {
    var lines = [], total = 0, videos = 0;
    rows.forEach(function (row) {
      var q = Number(row.querySelector("output").textContent);
      var price = Number(row.dataset.price);
      if (q > 0) {
        lines.push(q + " × " + row.dataset.name + " (" + usd(price) + " c/u) = " + usd(q * price));
        total += q * price;
        videos += q;
      }
    });
    return { lines: lines, total: total, videos: videos };
  }

  function render() {
    rows.forEach(function (row) {
      var q = Number(row.querySelector("output").textContent);
      row.querySelector(".row__sub").textContent = usd(q * Number(row.dataset.price));
    });
    var s = summary();
    totalEl.textContent = usd(s.total);
    totalEl.classList.toggle("on", s.total > 0);
    countEl.textContent = s.videos === 0
      ? "Aún no elegiste videos."
      : s.videos + (s.videos === 1 ? " video" : " videos");
    copyBtn.disabled = s.videos === 0;
    copiedEl.textContent = "";
  }

  rows.forEach(function (row) {
    var out = row.querySelector("output");
    row.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-act]");
      if (!btn) return;
      var q = Number(out.textContent);
      q = btn.dataset.act === "plus" ? Math.min(MAX, q + 1) : Math.max(0, q - 1);
      out.textContent = q;
      render();
    });
  });

  copyBtn.addEventListener("click", function () {
    var s = summary();
    var text = "Pedido de videos con IA\n" + s.lines.join("\n") + "\nTotal: " + usd(s.total);
    function done(msg) { copiedEl.textContent = msg; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { done("Resumen copiado."); },
        function () { done("No se pudo copiar. Selecciona el texto y cópialo a mano."); }
      );
    } else {
      done("No se pudo copiar. Selecciona el texto y cópialo a mano.");
    }
  });

  render();
})();

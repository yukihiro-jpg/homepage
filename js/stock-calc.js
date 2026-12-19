/* =========================================================================
   上場株式の相続税評価額 計算ツール（inheritance-stock.html）
   4つの価格（①亡くなった日の終値 ②その月の月平均 ③前月の月平均 ④前々月の月平均）
   のうち最も低いものに株数を掛ける（財産評価基本通達169）。
   入力値は送信・保存しない。結果欄には初期値での計算例を最初からHTMLに書いてある。
   ========================================================================= */
(function () {
  "use strict";
  var form = document.getElementById("stock-calc-form");
  if (!form) return;
  var LABELS = ["① 亡くなった日の終値", "② 亡くなった月の月平均", "③ 前月の月平均", "④ 前々月の月平均"];
  function num(id) {
    var v = parseFloat(document.getElementById(id).value);
    return isFinite(v) && v >= 0 ? v : NaN;
  }
  function yen(v) {
    var r = Math.round(v);
    return (r < 0 ? "−" : "") + Math.abs(r).toLocaleString("ja-JP") + "円";
  }
  function price(v) {
    return v.toLocaleString("ja-JP", { maximumFractionDigits: 2 }) + "円";
  }
  function calc() {
    var shares = num("sc-shares");
    var p = ["sc-p1", "sc-p2", "sc-p3", "sc-p4"].map(num);
    var out = function (id, t) { document.getElementById(id).textContent = t; };
    var valid = p.filter(function (v) { return isFinite(v) && v > 0; });
    if (!isFinite(shares) || !valid.length) {
      out("sc-out-price", "株数と価格を入力してください");
      out("sc-out-value", "−");
      out("sc-out-diff", "−");
      return;
    }
    var min = Math.min.apply(null, valid);
    var which = [];
    p.forEach(function (v, i) { if (v === min) which.push(LABELS[i]); });
    out("sc-out-price", price(min) + "（" + which.join("・") + "）");
    out("sc-out-value", yen(min * shares));
    out("sc-out-diff", isFinite(p[0]) && p[0] > 0 ? yen((min - p[0]) * shares) : "①が未入力のため計算できません");
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); calc(); });
  form.addEventListener("input", calc);
})();

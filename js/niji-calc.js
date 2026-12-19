/* =========================================================================
   一次相続・二次相続の合計税額 比較ツール（inheritance-niji.html）
   配偶者の取得割合を0%〜100%まで10%刻みで変えて、
   一次相続（配偶者の税額軽減あり）と二次相続（配偶者の相続）の相続税を計算し、合計を比べる。
   ・相続税の総額：課税遺産総額を法定相続分で分けたものとして速算表で計算（相法16）
   ・配偶者の税額軽減：1億6,000万円と法定相続分のいずれか多い額まで（相法19の2）
   ・相次相続控除：一次で配偶者が納めた相続税 × min(C/(B−A),1) × (10−E)/10（相法20）
   ・二次相続の財産＝配偶者の固有財産＋一次で取得した額−一次で納めた税−二次までに使う額
   単位は万円。端数処理（1,000円未満切捨てなど）は省略した概算。
   ========================================================================= */
var NijiCalc = (function () {
  "use strict";
  var TABLE = [[1000, .10, 0], [3000, .15, 50], [5000, .20, 200], [10000, .30, 700],
               [20000, .40, 1700], [30000, .45, 2700], [60000, .50, 4200], [Infinity, .55, 7200]];
  function rate(x) {
    if (x <= 0) return 0;
    for (var i = 0; i < TABLE.length; i++) if (x <= TABLE[i][0]) return x * TABLE[i][1] - TABLE[i][2];
  }
  // 相続税の総額（万円）。shares は法定相続分の配列
  function total(estate, heirs, shares) {
    var taxable = estate - (3000 + 600 * heirs);
    if (taxable <= 0) return 0;
    return shares.reduce(function (s, r) { return s + rate(taxable * r); }, 0);
  }
  // p: { estate, spouseOwn, children, years, spend }  ratio: 配偶者の取得割合(0〜1)
  function scenario(p, ratio) {
    var n = p.children, E = p.estate;
    var sh1 = [0.5]; for (var i = 0; i < n; i++) sh1.push(0.5 / n);
    var t1 = total(E, n + 1, sh1);
    var sAcq = E * ratio;
    var sBurden = t1 * ratio;
    var relief = E > 0 ? t1 * Math.min(sAcq, Math.max(16000, E / 2)) / E : 0;
    var sTax = Math.max(0, sBurden - relief);
    var cTax = t1 * (1 - ratio);
    var first = sTax + cTax;
    var E2 = Math.max(0, p.spouseOwn + sAcq - sTax - p.spend);
    var sh2 = []; for (var j = 0; j < n; j++) sh2.push(1 / n);
    var t2 = total(E2, n, sh2);
    var soji = 0;
    if (sTax > 0 && p.years < 10 && sAcq - sTax > 0) {
      soji = sTax * Math.min(E2 / (sAcq - sTax), 1) * (10 - p.years) / 10;
    }
    var second = Math.max(0, t2 - soji);
    return { ratio: ratio, acquire: sAcq, first: first, spouseTax1: sTax, estate2: E2, soji: soji, second: second, sum: first + second };
  }
  function run(p) {
    var rows = [];
    for (var k = 0; k <= 10; k++) rows.push(scenario(p, k / 10));
    return rows;
  }
  return { run: run, scenario: scenario, rate: rate };
})();

(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var form = document.getElementById("niji-calc-form");
  if (!form) return;
  function val(id, def) {
    var v = parseFloat(document.getElementById(id).value);
    return isFinite(v) && v >= 0 ? v : def;
  }
  function man(v) { return Math.round(v).toLocaleString("ja-JP") + "万円"; }
  function draw() {
    var p = {
      estate: val("nc-estate", 0), spouseOwn: val("nc-own", 0),
      children: Math.max(1, Math.min(10, Math.round(val("nc-children", 2)))),
      years: Math.floor(val("nc-years", 10)), spend: val("nc-spend", 0)
    };
    var rows = NijiCalc.run(p);
    var best = rows.reduce(function (a, r) { return Math.round(r.sum) < Math.round(a.sum) ? r : a; }, rows[0]);
    var max = rows.reduce(function (a, r) { return Math.max(a, r.sum); }, 0) || 1;
    var body = document.getElementById("nc-rows");
    body.innerHTML = "";
    rows.forEach(function (r) {
      var tr = document.createElement("tr");
      if (r === best) tr.className = "is-best";
      var w1 = (r.first / max * 100).toFixed(1), w2 = (r.second / max * 100).toFixed(1);
      tr.innerHTML =
        "<th>" + Math.round(r.ratio * 100) + "%<small>" + man(r.acquire) + "</small></th>" +
        '<td class="num">' + man(r.first) + "</td>" +
        '<td class="num">' + man(r.second) + "</td>" +
        '<td class="num nc-sum">' + man(r.sum) +
        '<span class="nc-bar" aria-hidden="true"><i class="b1" style="width:' + w1 + '%"></i><i class="b2" style="width:' + w2 + '%"></i></span></td>';
      body.appendChild(tr);
    });
    var worst = rows.reduce(function (a, r) { return r.sum > a.sum ? r : a; }, rows[0]);
    document.getElementById("nc-summary").textContent =
      "この条件では、配偶者の取得割合が" + Math.round(best.ratio * 100) + "%（" + man(best.acquire) + "）のとき、一次相続と二次相続の合計が最も少なく" +
      man(best.sum) + "です。最も多くなる" + Math.round(worst.ratio * 100) + "%のときとの差は" + man(worst.sum - best.sum) + "です。";
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); draw(); });
  form.addEventListener("input", draw);
})();

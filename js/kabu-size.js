/* =========================================================================
   取引相場のない株式（非上場株式）の会社規模の判定ツール（inheritance-jishakabu.html）
   財産評価基本通達178（大会社・中会社・小会社の区分）と179（中会社のL）による。
   ・従業員数70人以上 → 大会社
   ・それ以外は「総資産価額（帳簿価額）と従業員数」と「取引金額」の区分のうち、上位のほうで判定
   金額の単位は万円。入力値は送信・保存しない。結果欄には初期値での判定を最初からHTMLに書いてある。
   ========================================================================= */
(function () {
  "use strict";
  var form = document.getElementById("kabu-size-form");
  if (!form) return;

  // 区分の段階：4＝大会社、3＝中会社L0.90、2＝L0.75、1＝L0.60、0＝小会社
  // 総資産価額の基準 [段階, 金額（万円以上）, 従業員数（この人数を超えること）]
  var ASSET = {
    oroshi: [[4, 200000, 35], [3, 40000, 35], [2, 20000, 20], [1, 7000, 5]],
    kouri:  [[4, 150000, 35], [3, 50000, 35], [2, 25000, 20], [1, 4000, 5]],
    other:  [[4, 150000, 35], [3, 50000, 35], [2, 25000, 20], [1, 5000, 5]]
  };
  // 取引金額の基準 [段階, 金額（万円以上）]
  var SALES = {
    oroshi: [[4, 300000], [3, 70000], [2, 35000], [1, 20000]],
    kouri:  [[4, 200000], [3, 50000], [2, 25000], [1, 6000]],
    other:  [[4, 150000], [3, 40000], [2, 20000], [1, 8000]]
  };
  var NAME = ["小会社", "中会社（L＝0.60）", "中会社（L＝0.75）", "中会社（L＝0.90）", "大会社"];
  var METHOD = [
    "純資産価額（類似業種比準価額×0.50＋純資産価額×0.50 のほうが低ければ、そちらを選べます）",
    "類似業種比準価額×0.60＋純資産価額×0.40",
    "類似業種比準価額×0.75＋純資産価額×0.25",
    "類似業種比準価額×0.90＋純資産価額×0.10",
    "類似業種比準価額（純資産価額のほうが低ければ、純資産価額を選べます）"
  ];

  function num(id) {
    var v = parseFloat(document.getElementById(id).value);
    return isFinite(v) && v >= 0 ? v : NaN;
  }
  function industry() {
    var c = form.querySelector('input[name="ks-ind"]:checked');
    return c ? c.value : "other";
  }

  function judge(ind, emp, asset, sales) {
    var a = 0, s = 0;
    ASSET[ind].some(function (r) { if (asset >= r[1] && emp > r[2]) { a = r[0]; return true; } return false; });
    SALES[ind].some(function (r) { if (sales >= r[1]) { s = r[0]; return true; } return false; });
    if (emp >= 70) return { grade: 4, by: "emp", a: a, s: s };
    return { grade: Math.max(a, s), by: a > s ? "asset" : (s > a ? "sales" : "both"), a: a, s: s };
  }

  function out(id, t) { document.getElementById(id).textContent = t; }

  function calc() {
    var emp = num("ks-emp"), asset = num("ks-asset"), sales = num("ks-sales");
    if (!isFinite(emp) || !isFinite(asset) || !isFinite(sales)) {
      out("ks-out-size", "すべての項目を入力してください");
      out("ks-out-basis", "−");
      out("ks-out-method", "−");
      return;
    }
    var r = judge(industry(), emp, asset, sales);
    out("ks-out-size", NAME[r.grade]);
    var basis;
    if (r.by === "emp") basis = "従業員数が70人以上のため大会社";
    else if (r.by === "both") basis = "総資産価額・従業員数と取引金額のどちらでも同じ区分";
    else if (r.by === "asset") basis = "総資産価額・従業員数で判定（取引金額だけなら" + NAME[r.s] + "）";
    else basis = "取引金額で判定（総資産価額・従業員数だけなら" + NAME[r.a] + "）";
    out("ks-out-basis", basis);
    out("ks-out-method", METHOD[r.grade]);
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); calc(); });
  form.addEventListener("input", calc);
  form.addEventListener("change", calc);
  window.KabuSize = { judge: judge, NAME: NAME };
})();

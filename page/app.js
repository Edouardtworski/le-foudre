var STORE = "chartreuse-v2",
  OSTORE = "chartreuse-orders",
  orders = {},
  own = {},
  sel = {},
  open = {},
  st = { view: "cave", tab: "miss", f: "", q: "" };
var VAR = {};
P.forEach(function (p) {
  p[7].forEach(function (v) {
    VAR[v[0]] = { p: p, v: v };
  });
});
var BELL =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1F4D2C" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
function loadOwn() {
  var o = {},
    saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORE) || "null");
  } catch (e) {}
  P.forEach(function (p) {
    p[7].forEach(function (v) {
      o[v[0]] = saved && v[0] in saved ? saved[v[0]] : v[2];
    });
  });
  return o;
}
function loadOrders() {
  var o = {};
  try {
    o = JSON.parse(localStorage.getItem(OSTORE) || "{}") || {};
  } catch (e) {}
  return o && typeof o === "object" ? o : {};
}
function today() {
  var d = new Date();
  return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
}
function ordOf(p) {
  return p[7].filter(function (v) {
    return orders[v[0]];
  });
}
function euro(n) {
  return (n % 1 && n < 100 ? n.toFixed(2).replace(".", ",") : Math.round(n).toLocaleString("fr-FR")) + " €";
}
function rng(a, b) {
  return a === b ? euro(a) : euro(a).replace(" €", "") + " à " + euro(b);
}
function norm(s) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}
function fdate(d) {
  var a = d.split("-");
  return a[2] + "/" + a[1];
}
function med(a) {
  a = a.slice().sort(function (x, y) {
    return x - y;
  });
  var n = a.length;
  return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null;
}
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
}
function qOf(p) {
  var q = 0;
  p[7].forEach(function (v) {
    q += own[v[0]] || 0;
  });
  return q;
}
function ci(p) {
  return CATS.findIndex(function (c) {
    return c[0] === p[2];
  });
}
function lastPrice(s) {
  return s.priced.length
    ? "dernier prix " +
        rng(
          Math.min.apply(
            0,
            s.priced.map(function (o) {
              return o[1];
            }),
          ),
          Math.max.apply(
            0,
            s.priced.map(function (o) {
              return o[1];
            }),
          ),
        )
    : "";
}
var _UM = null,
  _UA = null;
function vprice(vid) {
  var s = stat(vid),
    u = (usedMap()[vid] || [])[0],
    e = VAR[vid].v[4];
  return s.min != null ? s.min : s.market != null ? s.market : u ? u.land : e ? (typeof e[3] === "number" ? e[3] : (e[0] + e[1]) / 2) : cote(vid) ? cote(vid).med : null;
}
function shopUrl(n) {
  return "https://www.ebay.fr/sch/i.html?_ssn=" + encodeURIComponent(n) + "&_nkw=chartreuse&_sop=15";
}
document.addEventListener("input", function (e) {
  if (e.target.id === "q") {
    st.q = e.target.value;
    st.n = 0;
    if (st.view === "home" && st.q) {
      st.view = "list";
      st.fam = "";
      st.f = "";
      syncHash();
    }
    render();
  }
});
var BSTORE = "chartreuse-bottles",
  WSTORE = "chartreuse-wish",
  B = {},
  W = {},
  SC = null,
  SW = null;
var SHIP0 = { wfr: { f: 130 }, apv: { f: 150 }, ath: { f: 35 } };
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function isD(x) {
  return typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
}
function actv(k) {
  return (B[k] || []).filter(function (b) {
    return !b.d;
  });
}
function blank(b) {
  return !b.y && b.p == null && !b.c && !b.r && !b.s;
}
function persistAll() {
  try {
    localStorage.setItem(BSTORE, JSON.stringify(B));
    localStorage.setItem(WSTORE, JSON.stringify(W));
    localStorage.setItem(STORE, JSON.stringify(own));
    localStorage.setItem(OSTORE, JSON.stringify(orders));
  } catch (e) {}
}
function saveOwn() {
  persistAll();
  if (SC) SC.diff();
  if (SW) SW.diff();
}
function saveOrders() {
  saveOwn();
}
function cleanB(a) {
  return (Array.isArray(a) ? a : []).slice(0, 200).map(function (b) {
    b = b || {};
    var p = +b.p;
    return {
      i:
        String(b.i || uid())
          .replace(/[^a-z0-9]/gi, "")
          .slice(0, 24) || uid(),
      y: String(b.y || "")
        .replace(/[^0-9]/g, "")
        .slice(0, 4),
      p: b.p != null && b.p !== "" && isFinite(p) && p >= 0 ? Math.round(p * 100) / 100 : null,
      s: b.s ? 1 : 0,
      r: Math.max(0, Math.min(5, Math.round(+b.r || 0))),
      c: String(b.c || "").slice(0, 500),
      d: isD(b.d) ? b.d : null,
      a: isD(b.a) ? b.a : null,
    };
  });
}
function fitB(k, q) {
  var a = B[k] || [],
    n = a.filter(function (b) {
      return !b.d;
    }).length;
  while (n < q) {
    a.push({ i: uid(), y: "", p: null, s: 0, r: 0, c: "", d: null, a: null });
    n++;
  }
  while (n > q) {
    var j = -1,
      x;
    for (x = a.length - 1; x >= 0; x--) {
      if (!a[x].d && blank(a[x])) {
        j = x;
        break;
      }
    }
    if (j < 0)
      for (x = a.length - 1; x >= 0; x--) {
        if (!a[x].d) {
          j = x;
          break;
        }
      }
    a.splice(j, 1);
    n--;
  }
  if (a.length) B[k] = a;
  else delete B[k];
  own[k] = q;
}
function loadB() {
  var s = null,
    w = null;
  try {
    s = JSON.parse(localStorage.getItem(BSTORE) || "null");
    w = JSON.parse(localStorage.getItem(WSTORE) || "null");
  } catch (e) {}
  if (s && typeof s === "object")
    Object.keys(s).forEach(function (k) {
      if (VAR[k]) B[k] = cleanB(s[k]);
    });
  if (w && typeof w === "object")
    Object.keys(w).forEach(function (k) {
      if (
        P.some(function (p) {
          return p[0] === k;
        })
      )
        W[k] = cleanW(w[k]);
    });
  Object.keys(VAR).forEach(function (k) {
    fitB(k, own[k] || 0);
  });
}
function addBottle(k, seed) {
  B[k] = B[k] || [];
  var b = { i: uid(), y: "", p: null, s: 0, r: 0, c: "", d: null, a: today() };
  if (seed) {
    if (seed.y) b.y = seed.y;
    if (seed.p != null) b.p = seed.p;
  }
  B[k].push(b);
  own[k] = actv(k).length;
}
function findB(k, i) {
  return (B[k] || []).filter(function (x) {
    return x.i === i;
  })[0];
}
function lastActive(k) {
  var a = actv(k);
  if (!a.length) return null;
  var bl = a.filter(blank);
  return (bl.length ? bl[bl.length - 1] : a[a.length - 1]).i;
}
function readForm(f, b) {
  var g = function (n) {
    var el = f.querySelector("[name=" + n + "]");
    return el ? el.value : "";
  };
  b.y = String(g("y"))
    .replace(/[^0-9]/g, "")
    .slice(0, 4);
  var pp = parseFloat(String(g("p")).replace(",", "."));
  b.p = g("p") !== "" && isFinite(pp) && pp >= 0 ? Math.round(pp * 100) / 100 : null;
  b.s = g("s") === "1" ? 1 : 0;
  b.r = Math.max(0, Math.min(5, parseInt(g("r"), 10) || 0));
  b.c = String(g("c")).slice(0, 500);
}
function shipOf(k) {
  var d = (DATA.ship || {})[k],
    s = SHIP0[k];
  if (!d && !s) return null;
  d = d || {};
  s = s || {};
  return { h: d.h != null ? d.h : s.h, r: d.r != null ? d.r : s.r, f: d.f != null ? d.f : s.f };
}
function shipCost(k, sub) {
  var s = shipOf(k);
  if (!s) return null;
  if (s.f != null && sub >= s.f) return 0;
  var c = [s.h, s.r].filter(function (x) {
    return typeof x === "number";
  });
  return c.length ? Math.min.apply(0, c) : null;
}
function shipTxt(k, price) {
  var c = shipCost(k, price);
  return c == null ? "port non relevé" : c === 0 ? "port offert" : "+ " + euro(c) + " de port";
}
function bestLanded(vid) {
  var s = stat(vid),
    best = null;
  s.av.forEach(function (o) {
    if (o[1] == null) return;
    var c = shipCost(o[0], o[1]);
    if (c == null) return;
    var l = o[1] + c;
    if (!best || l < best.l) best = { l: l, s: o[0] };
  });
  return best;
}
var _HX = {};
function histOf(vid) {
  var k = window.WKV && WKV[vid];
  if (!k) return (DATA.hist || {})[vid] || [];
  if (_HX[vid]) return _HX[vid];
  var src = (window.WKH || {})[k] || [],
    out = [],
    end = (window.WK && WK.date) || DATA.date;
  src.forEach(function (r, i) {
    var stop = i + 1 < src.length ? src[i + 1][0] : null,
      day = r[0],
      n = 0;
    while (n < 400 && (stop ? day < stop : day <= end)) {
      out.push([day, r[1], r[2], r[3], null, null]);
      var t = new Date(day + "T12:00:00");
      t.setDate(t.getDate() + 1);
      day = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2);
      n++;
    }
  });
  return (_HX[vid] = out.slice(-200));
}
function sparkHtml(vid) {
  var h = histOf(vid).slice(-90);
  if (h.length < 2) return '<div class="mute" style="font-size:12px;margin-top:6px">Courbe de prix : visible dès deux jours de relevés.</div>';
  var W_ = 300,
    H_ = 70,
    ser = [
      [1, "#1F5A2E", "Neuf"],
      [4, "#A3271A", "Seconde main"],
      [5, "#1C2B4A", "Enchères"],
    ],
    vals = [];
  ser.forEach(function (s) {
    h.forEach(function (r) {
      if (typeof r[s[0]] === "number") vals.push(r[s[0]]);
    });
  });
  if (!vals.length) return "";
  var mn0 = Math.min.apply(0, vals),
    mx0 = Math.max.apply(0, vals),
    mn = mn0,
    mx = mx0;
  if (mx === mn) {
    mx += 1;
    mn -= 1;
  }
  var X = function (i) {
      return 4 + (i * (W_ - 8)) / (h.length - 1);
    },
    Y = function (v) {
      return H_ - 6 - ((v - mn) * (H_ - 14)) / (mx - mn);
    },
    g = "";
  ser.forEach(function (s) {
    var pts = [];
    h.forEach(function (r, i) {
      if (typeof r[s[0]] === "number") pts.push(X(i).toFixed(1) + "," + Y(r[s[0]]).toFixed(1));
    });
    if (pts.length > 1) g += '<polyline fill="none" stroke="' + s[1] + '" stroke-width="2" stroke-linejoin="round" points="' + pts.join(" ") + '"/>';
    else if (pts.length === 1) {
      var q = pts[0].split(",");
      g += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3" fill="' + s[1] + '"/>';
    }
  });
  var leg = ser
    .filter(function (s) {
      return h.some(function (r) {
        return typeof r[s[0]] === "number";
      });
    })
    .map(function (s) {
      return '<span style="color:' + s[1] + ';margin-right:10px">● ' + s[2] + "</span>";
    })
    .join("");
  return (
    '<div style="margin-top:10px"><div class="mute" style="font-size:12px">Prix le plus bas du ' +
    fdate(h[0][0]) +
    " au " +
    fdate(h[h.length - 1][0]) +
    " : de " +
    euro(mn0) +
    " à " +
    euro(mx0) +
    '</div><svg viewBox="0 0 ' +
    W_ +
    " " +
    H_ +
    '" width="100%" height="' +
    H_ +
    '" role="img" aria-label="Évolution du prix le plus bas">' +
    g +
    '</svg><div style="font-size:12px">' +
    leg +
    "</div></div>"
  );
}
function baskets() {
  var ws = P.filter(function (p) {
    return W[p[0]] && qOf(p) === 0 && !ordOf(p).length;
  });
  if (ws.length) {
    var r = basketsOf(ws);
    if (r.length) return { w: true, list: r };
  }
  return {
    w: false,
    list: basketsOf(
      P.filter(function (p) {
        return qOf(p) === 0 && !ordOf(p).length && p[2] !== "ancien" && p[3] < 3;
      }),
    ),
  };
}
function basketsHtml() {
  var b = baskets();
  if (!b.list.length) return "";
  var k0 = "bk|all",
    x0 = b.list[0];
  var h =
    '<button class="dl" style="width:100%;background:#EEF2EA;border:1px solid #8FA5BD;border-radius:16px;padding:10px 14px" data-dt="' +
    k0 +
    '" aria-expanded="' +
    !!open[k0] +
    '"><span><b>Panier groupé' +
    (b.w ? " (références suivies)" : "") +
    "</b> · " +
    esc(SITES[x0.k][0]) +
    " : " +
    x0.its.length +
    " références pour " +
    euro(x0.tot != null ? x0.tot : x0.sub) +
    (x0.port == null ? " + port" : " port compris") +
    "</span><i>" +
    (open[k0] ? "▾" : "›") +
    "</i></button>";
  if (!open[k0]) return h;
  h +=
    '<div class="mute" style="font-size:13px">' +
    (b.w ? "Pour vos alertes" : "Pour ce qui vous manque") +
    ", format principal en stock : les boutiques où vous pouvez en acheter le plus en une seule commande.</div>";
  return (
    h +
    b.list
      .map(function (x) {
        var S = SITES[x.k];
        return (
          '<article class="card"><div class="row"><h2 style="font-size:18px">' +
          esc(S[0]) +
          '</h2><b class="serif" style="font-size:20px">' +
          euro(x.tot != null ? x.tot : x.sub) +
          '</b></div><div class="mute" style="font-size:13px">' +
          x.its.length +
          " références · " +
          (x.port == null ? "port non relevé, à ajouter" : x.port === 0 ? "port offert" : "dont " + euro(x.port) + " de port") +
          '</div><div class="det">' +
          x.its
            .slice()
            .sort(function (a, c) {
              return a.price - c.price;
            })
            .map(function (it) {
              return (
                '<div class="of"><span>' +
                (W[it.p[0]] ? "★ " : "") +
                esc(it.p[1]) +
                ' <small class="mute">' +
                esc(it.v[1]) +
                "</small></span><b>" +
                euro(it.price) +
                "</b></div>"
              );
            })
            .join("") +
          '</div><a class="go" href="' +
          S[1] +
          '" target="_blank" rel="noopener">Ouvrir la boutique</a></article>'
        );
      })
      .join("")
  );
}
function stars(r) {
  var s = "";
  for (var i = 1; i <= 5; i++) s += i <= r ? "★" : "☆";
  return s;
}
function bottleRow(k, b) {
  var ed = open["be|" + b.i],
    v = vprice(k),
    wk = uni(VAR[k].p) === "w",
    bits = (b.y ? ["Mise " + esc(b.y)] : wk ? [] : ["Mise ?"]).concat([b.s ? "entamée" : "pleine"]);
  if (b.p != null) bits.push("payée " + euro(b.p) + (v != null ? " · vaut ≈ " + euro(v) + " (" + (v >= b.p ? "+" : "−") + euro(Math.abs(v - b.p)) + ")" : ""));
  if (b.r) bits.push('<span style="color:#A3271A">' + stars(b.r) + "</span>");
  var h =
    '<div class="btl"><div class="row"><span style="font-size:14px">' +
    bits.join(" · ") +
    '</span><button class="link" data-dt="be|' +
    b.i +
    '">' +
    (ed ? "Fermer" : "Modifier") +
    "</button></div>" +
    (b.c && !ed ? '<div class="mute" style="font-size:13px">« ' + esc(b.c) + " »</div>" : "");
  if (ed)
    h +=
      '<div class="bform"><label>' +
      (wk ? "Année de mise" : "Mise") +
      '<input name="y" inputmode="numeric" maxlength="4" value="' +
      esc(b.y) +
      '" placeholder="2024"></label><label>Prix payé (€)<input name="p" type="number" inputmode="decimal" min="0" step="0.01" value="' +
      (b.p != null ? b.p : "") +
      '"></label><label>État<select name="s"><option value="0"' +
      (b.s ? "" : " selected") +
      '>Pleine</option><option value="1"' +
      (b.s ? " selected" : "") +
      '>Entamée</option></select></label><label>Note<select name="r">' +
      [0, 1, 2, 3, 4, 5]
        .map(function (n) {
          return '<option value="' + n + '"' + (b.r === n ? " selected" : "") + ">" + (n ? stars(n) : "Pas de note") + "</option>";
        })
        .join("") +
      '</select></label><label class="full">Commentaire de dégustation<textarea name="c" rows="2" maxlength="500">' +
      esc(b.c) +
      '</textarea></label><div class="btns full"><button class="have" style="flex:1;background:#1F5A2E;color:#fff" data-bsave="' +
      k +
      "|" +
      b.i +
      '">Enregistrer</button><button class="have" data-bdone="' +
      k +
      "|" +
      b.i +
      '">Terminée</button></div><button class="link full" data-bdel="' +
      k +
      "|" +
      b.i +
      '" style="color:#A3271A">Supprimer (ajoutée par erreur)</button></div>';
  return h + "</div>";
}
_UM = null;
_UA = null;
function yearOf(s) {
  s = String(s || "");
  if (/(1[89]\d\d|20[0-2]\d)\s*[-–\/à]\s*(1[89]\d\d|20[0-2]\d)/.test(s) || /\b(1[89]\d\d)-\d\d\b/.test(s) || /ann[ée]es? \d/i.test(s)) return null;
  var m = s.match(/\b(18[4-9]\d|19\d\d|20[0-2]\d)\b/);
  return m ? m[1] : null;
}
function vidOf(name) {
  var s = norm(String(name || "")),
    m = s.match(/\b(18[4-9]\d|19\d\d|20[0-2]\d)\b/),
    y = m ? +m[1] : 0,
    big = /jeroboam|\b3 ?l\b|300 ?cl|3 litres/.test(s),
    one = /\b1 ?l\b|100 ?cl|1 litre|1[.,]0 ?l/.test(s),
    mini = /mignon|\b3 ?cl\b|miniature/.test(s),
    ja = /jaune|yellow/.test(s),
    ve = /verte|green/.test(s);
  if (isWhiskyName(s)) return null;
  function c(a, b) {
    return ja ? a : b;
  }
  if (/une chartreuse/.test(s)) return /duo/.test(s) ? "uneduo" : c("unej", "unev");
  if (/tarragone du siecle/.test(s)) return "tarrsiecle";
  if (/1903.{0,3}2003|100 ?ans de tarragone/.test(s)) return "comm1903";
  if (/episcopale/.test(s)) return /2003|chrom|argent/.test(s) ? "epi2003" : /1990|50 ans/.test(s) ? "epi1990" : "epi2000";
  if (/pontificale/.test(s)) return "pont1992";
  if (/tecla/.test(s)) return /700/.test(s) ? (ve ? "st700v" : "st700j") : /vieillie/.test(s) ? "st2004" : "st1";
  if (/vieillie a tarragone/.test(s)) return "st2004";
  if (/reine des liqueurs|\breine\b/.test(s)) return "reine70";
  if (/foudre/.test(s)) return "foudre70";
  if (/\btau\b/.test(s)) return /\bset\b|t-shirt/.test(s) ? "tauset" : y === 2020 ? "tau20" : "tau70";
  if (/fous de chartreuse|\bfous\b/.test(s)) return "fous70";
  if (/fetes? de la chartreuse/.test(s)) return /\blot\b|2 bout/.test(s) ? "fetes2" : c("fetesj", "fetesv");
  if (/marseille/.test(s)) return /2021|anniversaire|cuvee/.test(s) ? "mars21" : "tarrmars";
  if (/250 ?e|250 ans|1764/.test(s) && !/elixir/.test(s)) return "v250";
  if (/bicentenaire/.test(s)) return "vbicent";
  if (/premiere pierre/.test(s)) return "vpierre";
  if (/carbone/.test(s)) return "vcarbone";
  if (/connect/.test(s)) return "vconnect";
  if (/batisseur|grand avenir/.test(s)) return "vbatis";
  if (/la grave/.test(s)) return "vgrave";
  if (/cuivr|copper/.test(s)) return /aiguenoire|2018|inaugur/.test(s) ? "jaig" : "jcuivre";
  if (/velier/.test(s)) return "jvelier";
  if (/jeux mediterr/.test(s)) return "jjeux";
  if (/malleval/.test(s)) return "malleval150";
  if (/saint bruno/.test(s)) return "stbruno";
  if (/chartreuse art/.test(s)) return "cofart";
  if (/\bv\.?e\.?p\b/.test(s)) {
    if (/olympi/.test(s)) return "vepjo68";
    if (/retour des chartreux/.test(s)) return "vepretour";
    if (/couronnement/.test(s)) return "vepreine";
    if (/mas de 20|tarragon/.test(s)) return "veptarr";
    if (/cruche/.test(s)) return "vepcruche";
    if (/400 ans/.test(s)) return "vep400";
    if (/siecle/.test(s)) return "vepxx";
    if (big) return "vep300";
    if (y && y <= 1975) return "vepanc6475";
    if (y && y < 1990) return "vepancx";
    if (y === 1994 && !ja) return "vepanc94";
    if ((y && y <= 2016) || /50 ?cl/.test(s)) return "vepanc9016";
    return c("vepj", "vepv");
  }
  if (/elixir vegetal/.test(s))
    return /revol/.test(s) ? "evrevol" : /400/.test(s) ? "ev400" : /aiguenoire/.test(s) ? "evaig" : /coffret|tisane/.test(s) ? "evcof" : "ev10";
  if (/1605|liqueur d.?elixir/.test(s)) return big ? "e300" : mini ? "e3" : "e70";
  if (/centenaire|centenary/.test(s)) return big ? "c300" : mini ? "c3" : y === 2020 ? "c70_2020" : "c70";
  if (/\bmof\b|sommelier|meilleurs ouvriers/.test(s)) return big ? "mof300" : mini ? "mof3" : "mof70";
  if (/genepi/.test(s))
    return /abrupt/.test(s) ? "ga70" : /intense/.test(s) ? (big ? "gi300" : "gi70") : big ? "gp300" : /35 ?cl/.test(s) ? "gp35" : mini ? "gp3" : "gp70";
  if (/gentiane/.test(s)) return one ? "gen100" : "gen70";
  if (/liqueur de noix|\bnoix\b/.test(s)) return "noix70";
  if (/cassis/.test(s)) return "cassis50";
  if (/mure/.test(s)) return "mure50";
  if (/anisette/.test(s)) return "anisette";
  if (/eau.de.vie/.test(s)) return "eaudevie";
  if (/blanche/.test(s)) return "blanche";
  if (/liquidatreuse/.test(s)) return "liquid";
  if (/\borange\b/.test(s)) return "orange";
  if (/myrtille/.test(s)) return "myrtille";
  if (/framboise/.test(s)) return "framboise";
  if (/cumbre/.test(s)) return c("cumbrej", "cumbrev");
  if (/seisenta/.test(s)) return c("seisj", "seisv");
  if (/grun/.test(s)) return "grunov";
  if (/fabiola/.test(s)) return c("tarrjaune", "tarrfabv");
  if (/cabochon/.test(s)) return "cabochon";
  if (/une tarragone/.test(s)) return y >= 1936 ? c("voi3641j", "voi3641v") : "tarranc";
  if (/fourvoirie/.test(s)) return y >= 1932 ? "fourv32" : y >= 1904 ? "liquid" : !y || y >= 1878 ? "fourv7803" : y >= 1869 ? "fourv6978" : "fourv4069";
  var d70 = /annees? ?(19)?[78]0/.test(s);
  if (/tarragon/.test(s)) {
    if (!y && !d70) return null;
    if (d70 || (y >= 1973 && y <= 1985)) return /mignon/.test(s) ? "tarr7385m" : c("tarr7385j", "tarrverte");
    if (y <= 1930) return "tarranc";
    if (y <= 1944) return "tarr3045";
    if (y <= 1950) return "tarr4551";
    if (y <= 1959) return c("cumbrej", "cumbrev");
    if (y <= 1964) return c("seisj", "seisv");
    if (y === 1965) return "grunov";
    if (y <= 1972) return c("tarrjaune", "tarrfabv");
    if (y <= 1989) return "verte8289";
    return null;
  }
  if (y && y < 1990 && (ja || ve)) {
    if (y < 1904) return y >= 1878 ? "fourv7803" : y >= 1869 ? "fourv6978" : "fourv4069";
    if (y < 1936) return null;
    if (y <= 1940) return c("voi3641j", "voi3641v");
    if (y <= 1950) return c("voi4151j", "voi4151v");
    if (y <= 1955) return c("voi5156j", "voi5156v");
    if (y <= 1963) return /flasque/.test(s) ? "voi5664f" : c("voi5664j", "voi5664v");
    if (y <= 1965) return "cabochon";
    if (y <= 1981) return c("voi6682j", "voi6682v");
    return "verte8289";
  }
  if (/coffret|6 ?x ?3/.test(s)) return /6 ?x ?3|miniature/.test(s) ? "cofmini" : /verre/.test(s) ? "cofverres" : ja && ve ? "cof2" : null;
  if (one) return null;
  if (ja) return big ? "jaune300" : /35 ?cl/.test(s) ? "jaune35" : /20 ?cl/.test(s) ? "jaune20" : mini ? "jaune3" : "jaune70";
  if (ve) return big ? "verte300" : /35 ?cl/.test(s) ? "verte35" : /20 ?cl/.test(s) ? "verte20" : mini ? "verte3" : "verte70";
  return null;
}
var LOTOK = { fetes2: 1, uneduo: 1, cofmini: 1, cof2: 1, cofverres: 1, cofart: 1, evcof: 1, tauset: 1, tarr7385m: 1, vconnect: 1 };
function yearHtml(p) {
  var Y = {},
    um = usedMap(),
    am = aucMap(),
    n = 0;
  function put(y, k, price, url) {
    if (!y) return;
    var o = (Y[y] = Y[y] || {});
    if (o[k] == null || price < o[k]) {
      o[k] = price;
      o[k + "u"] = url;
    }
    n++;
  }
  p[7].forEach(function (x) {
    var vid = x[0];
    (um[vid] || []).forEach(function (d) {
      put(d.y, "u", d.land, d.url);
    });
    (am[vid] || []).forEach(function (d) {
      put(d.y, "a", d.land, d.url);
    });
    ((DATA.offers || {})[vid] || []).forEach(function (o) {
      if (o[2] === "out" || typeof o[1] !== "number") return;
      put(yearOf(o[3]), "n", o[1], offerUrl(o));
    });
  });
  var ys = Object.keys(Y).sort().reverse();
  if (!ys.length) return "";
  function cell(o, k, lab) {
    return o[k] == null
      ? ""
      : (o[k + "u"] ? '<a href="' + o[k + "u"] + '" target="_blank" rel="noopener">' : "") + lab + " <b>" + euro(o[k]) + "</b>" + (o[k + "u"] ? "</a>" : "");
  }
  return (
    '<p style="margin:0 0 4px"><b>Prix relevés par année :</b></p>' +
    ys
      .slice(0, 16)
      .map(function (y) {
        var o = Y[y];
        return (
          '<div style="display:flex;gap:10px;flex-wrap:wrap;padding:3px 0;border-top:1px solid #8FA5BD"><span style="min-width:38px;font-weight:600">' +
          y +
          "</span>" +
          [cell(o, "n", "boutique"), cell(o, "u", "seconde main"), cell(o, "a", "enchère")].filter(Boolean).join("<span> · </span>") +
          "</div>"
        );
      })
      .join("") +
    (ys.length > 16 ? '<div class="mute">+ ' + (ys.length - 16) + " années plus anciennes</div>" : "") +
    '<p class="mute" style="margin:4px 0 6px">Prix le plus bas vu par année. Enchère : offre en cours, hors frais.</p>'
  );
}
var ORD = [
  "verte",
  "jaune",
  "coffrets",
  "elixirveg",
  "e1605",
  "vepverte",
  "vepjaune",
  "vepanc",
  "vepspec",
  "mof",
  "cent9",
  "foudre",
  "reine",
  "latau",
  "santatecla",
  "unechartreuse",
  "episcopale",
  "marseille",
  "tarrsiecle",
  "comm1903",
  "fous",
  "fetes",
  "edverte",
  "edjaune",
  "autrescomm",
  "gentiane",
  "creme",
  "noix",
  "genepitrad",
  "genepiintense",
  "genepiabrupt",
  "fourv",
  "liquid",
  "tarranc",
  "tarrmars",
  "fourv32",
  "voi3641",
  "voi4151",
  "tarrcumbre",
  "voi5156",
  "voi5664",
  "tarrseis",
  "cabochon",
  "tarrgruno",
  "tarrjaune",
  "voi6682",
  "tarrverte",
  "verte8289",
  "blanche",
  "fruits",
];
var MISES = {
  verte: [
    "Depuis 1840. L'année se lit sur le code de la capsule (voir « Dater une bouteille de Chartreuse » à l'accueil).",
    "2006, 2017, 2020, 2021, 2022, 2023, 2024, 2025, 2026",
  ],
  jaune: ["Depuis 1840. L'année se lit sur le code de la capsule.", "2019, 2020, 2021, 2023, 2024, 2025, 2026"],
  elixirveg: ["Depuis 1764.", "2010 (à 71 %)"],
  e1605: ["Depuis 2005.", "2005, 2022, 2024, 2025, 2026"],
  vepverte: ["Une mise par an depuis 1963, année imprimée au dos.", "1964, 1967, 1968, 1975, 1994, 2017, 2019 (3 L), 2020, 2022, 2023, 2024, 2025, 2026"],
  vepjaune: ["Une mise par an depuis 1963, année imprimée au dos.", "1966, 2011 (50 cl), 2016 (3 L), 2021, 2022, 2023, 2024, 2026"],
  mof: ["Depuis 2008, année imprimée au dos.", "2008, 2012, 2023, 2024, 2026"],
  cent9: ["Depuis 1984.", "1984, années 1990, 2020, 2021, 2023, 2024, 2025, 2026"],
  foudre: ["Depuis 2019.", "2019, 2023, 2026"],
  reine: ["Une édition par an depuis 2010.", "2010 à 2022 (verticale complète vendue aux enchères), 2024, 2025, 2026"],
  latau: ["Depuis 2017.", "2020, 2022, 2025, 2026"],
  santatecla: ["Une édition par an depuis 1999 ou 2000, en Verte et en Jaune.", "2004, 2012, 2013, 2016, 2017, 2018, 2019, 2021, 2022, 2026"],
  unechartreuse: ["Une édition par an depuis 2015.", "2015, 2017"],
  fous: ["Une cuvée par an depuis 2005.", ""],
  fetes: ["Chaque année en mai depuis 2015.", ""],
  marseille: ["Édition unique, 2021.", ""],
  genepitrad: ["Depuis les années 2000.", ""],
};
function ownYears(p) {
  var m = {};
  p[7].forEach(function (x) {
    actv(x[0]).forEach(function (b) {
      if (b.y) m[b.y] = 1;
    });
  });
  return Object.keys(m).sort();
}
function infoHtml(p) {
  var m = MISES[p[0]],
    oy = ownYears(p),
    t = "";
  if (p[5]) t += '<p style="margin:0 0 6px">' + esc(p[5]) + "</p>";
  if (m && m[0]) t += '<p style="margin:0 0 6px"><b>Mises :</b> ' + esc(m[0]) + "</p>";
  if (m && m[1]) t += '<p style="margin:0 0 6px"><b>Années vues en vente :</b> ' + esc(m[1]) + "</p>";
  if (oy.length) t += '<p style="margin:0 0 6px"><b>Dans ma cave :</b> ' + oy.join(", ") + "</p>";
  t += yearHtml(p);
  return t ? '<details class="info"><summary>Années et repères</summary>' + t + "</details>" : "";
}
function datingHtml() {
  return (
    "<details><summary>Dater une bouteille de Chartreuse</summary>" +
    "<p><b>Code de la capsule (depuis le début des années 1990) :</b> la lettre L suivie de six chiffres. Les trois premiers, ajoutés à 1084, donnent l'année de mise. Les trois derniers donnent le jour de l'année. Exemple : L940004, soit 940 + 1084 = 2024.</p>" +
    "<p><b>VEP, MOF et cuvées annuelles :</b> l'année de mise est imprimée au dos.</p>" +
    "<p><b>Fourvoirie (avant 1903, puis 1932-1935) :</b> mention Fourvoirie, verre soufflé, bouchon sous cire.</p>" +
    "<p><b>Tarragone (1903-1989) :</b> mention Tarragone et timbre fiscal espagnol. Étiquettes par période : El Licor Cumbre (1951-1959), La Seisenta (1960-1965), El Gruño (1965-1966), La Fabiola (1966-1973). Capsule à vis sur les mises 1973-1989.</p>" +
    "<p><b>Marseille (1921-1929) :</b> période courte et rare.</p>" +
    "<p><b>Voiron (1936-2017) :</b> relief moulé à partir des années 1950, bouteilles de 70 cl après 1975, capsule argentée jusqu'en 1980 puis noire.</p>" +
    "<p><b>Aiguenoire (depuis 2018) :</b> distillerie actuelle.</p>" +
    "<p>Sources : VinePair, Tales of the Cocktail, Estimation Cave, Pleasure Wine. Une bouteille ancienne se fait authentifier avant achat.</p></details>"
  );
}
var MSTORE = "chartreuse-magasin",
  M = [],
  MD = { vid: "", p: "", m: "", c: "", photo: null, blob: null, busy: false, msg: "" },
  SMP = null,
  SMPIMG = false;
function cleanM(x) {
  if (!x || !VAR[x.v]) return null;
  var p = +x.p;
  if (!isFinite(p) || p <= 0) return null;
  return {
    i:
      String(x.i || uid())
        .replace(/[^a-z0-9]/gi, "")
        .slice(0, 24) || uid(),
    v: x.v,
    p: Math.round(p * 100) / 100,
    m: String(x.m || "").slice(0, 80),
    c: String(x.c || "").slice(0, 500),
    d: isD(x.d) ? x.d : today(),
    ph: typeof x.ph === "string" && x.ph.length < 200000 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x.ph) ? x.ph : null,
    u: x.u ? 1 : 0,
  };
}
function loadM() {
  try {
    var a = JSON.parse(localStorage.getItem(MSTORE) || "[]");
    if (Array.isArray(a)) M = a.map(cleanM).filter(Boolean);
  } catch (e) {}
}
function saveM() {
  try {
    localStorage.setItem(MSTORE, JSON.stringify(M));
  } catch (e) {
    try {
      localStorage.setItem(
        MSTORE,
        JSON.stringify(
          M.map(function (x) {
            return { i: x.i, v: x.v, p: x.p, m: x.m, c: x.c, d: x.d, u: x.u };
          }),
        ),
      );
    } catch (e2) {}
  }
}
function pushM(x) {
  x.u = 1;
  if (!DBH) return;
  DBH.doc("magasin/" + x.i)
    .set({ v: x.v, p: x.p, m: x.m, c: x.c, d: x.d, ph: x.ph || null })
    .then(function () {
      x.u = 0;
      saveM();
    })
    .catch(function () {
      setMsg("Relevé en magasin non synchronisé (gardé sur cet appareil).");
    });
}
function magSnap(snap) {
  if (snap.metadata.fromCache) return;
  var R = {};
  snap.docs.forEach(function (d) {
    var b = d.data() || {},
      x = cleanM({ i: d.id, v: b.v, p: b.p, m: b.m, c: b.c, d: b.d, ph: b.ph });
    if (x) {
      x.u = 0;
      R[x.i] = x;
    }
  });
  var out = [];
  M.forEach(function (x) {
    if (R[x.i]) {
      out.push(R[x.i]);
      delete R[x.i];
    } else if (x.u) {
      out.push(x);
      pushM(x);
    }
  });
  Object.keys(R).forEach(function (k) {
    out.push(R[k]);
  });
  out.sort(function (a, b) {
    return a.d < b.d ? 1 : a.d > b.d ? -1 : 0;
  });
  M = out;
  saveM();
  var el = document.getElementById("mlist");
  if (el) el.innerHTML = magListHtml();
  var hd = document.getElementById("mcount");
  if (hd) hd.textContent = String(M.length);
}
function magPrice() {
  var p = parseFloat(String(MD.p).replace(",", "."));
  return isFinite(p) && p > 0 ? Math.round(p * 100) / 100 : null;
}
function magVerdict(vid, p) {
  var s = stat(vid),
    v = VAR[vid],
    us = (usedMap()[vid] || [])[0],
    au = (aucMap()[vid] || [])[0],
    bl = bestLanded(vid),
    est = v.v[4],
    L = [],
    cls = "ok",
    t = "",
    n = own[vid] || 0;
  if (s.min != null) {
    var d = p - s.min,
      shop = minShop(s);
    if (p <= s.min) {
      cls = "good";
      t = "Très bon prix";
      L.push("Moins cher que toutes les boutiques en ligne suivies (dès " + euro(s.min) + " chez " + shop + ", port en plus).");
    } else if (bl && p <= bl.l) {
      cls = "good";
      t = "Bon prix";
      L.push("En ligne dès " + euro(s.min) + " chez " + shop + ", mais " + euro(bl.l) + " une fois livré : ici c'est moins cher.");
    } else if (s.market != null && p <= s.market * 0.95) {
      cls = "good";
      t = "Bon prix";
      L.push("Sous le prix médian en ligne (" + euro(s.market) + "). La moins chère en ligne : " + euro(s.min) + " chez " + shop + ", port en plus.");
    } else if (s.market != null && p <= s.market * 1.08) {
      cls = "ok";
      t = "Prix normal";
      L.push("En ligne dès " + euro(s.min) + " chez " + shop + ", port en plus : " + euro(d) + " de plus ici." + (bl ? " Livré dès " + euro(bl.l) + "." : ""));
    } else {
      cls = "high";
      t = "Cher";
      L.push(
        "En ligne dès " +
          euro(s.min) +
          " chez " +
          shop +
          ", port en plus : " +
          euro(d) +
          " de plus ici (+" +
          Math.round((p / s.min - 1) * 100) +
          " %)." +
          (bl ? " Livré dès " + euro(bl.l) + "." : ""),
      );
    }
    if (s.market != null) L.push("Prix médian des boutiques en ligne : " + euro(s.market) + ".");
  } else if (s.market != null) {
    var k = p / s.market;
    if (k <= 1.08) {
      cls = "good";
      t = "À saisir";
      L.push("Épuisée dans toutes les boutiques en ligne suivies. Dernier prix neuf médian : " + euro(s.market) + ".");
    } else {
      cls = k <= 1.3 ? "ok" : "high";
      t = k <= 1.3 ? "Un peu au-dessus" : "Cher";
      L.push("Épuisée en ligne. Dernier prix neuf médian : " + euro(s.market) + ", soit +" + Math.round((k - 1) * 100) + " % ici.");
    }
  } else if (est) {
    if (p <= est[0]) {
      cls = "good";
      t = "Bon prix";
    } else if (p <= est[1]) {
      cls = "ok";
      t = "Dans l'estimation";
    } else {
      cls = "high";
      t = "Au-dessus de l'estimation";
    }
    L.push("Aucun prix neuf relevé en ligne. Estimation : " + rng(est[0], est[1]) + ".");
  } else {
    cls = "none";
    t = "Pas de repère";
    L.push("Aucun prix relevé pour cette bouteille : impossible de juger.");
  }
  if (us) L.push("Seconde main dès " + euro(us.land) + " (" + us.src + ")" + (us.land < p ? ", moins cher qu'ici." : "."));
  if (au) L.push("Enchères Catawiki dès " + euro(au.land) + " (offre en cours, frais acheteur compris).");
  if (orders[vid]) L.push("Attention : vous en avez déjà une en route.");
  else if (n) L.push("Vous en avez déjà " + n + " dans votre cave.");
  var w = W[v.p[0]];
  if (w) L.push("Vous avez une alerte sur cette bouteille" + (w.t != null ? " : cible " + euro(w.t) + (p <= w.t ? " atteinte" : " pas atteinte") : "") + ".");
  return { cls: cls, t: t, L: L };
}
var VCOL = { good: ["#D3DDCF", "#1C2B4A"], ok: ["#D3DDCF", "#1C2B4A"], high: ["#D3DDCF", "#A3271A"], none: ["#D3DDCF", "#46536B"] };
function verdictHtml() {
  var p = magPrice();
  if (!MD.vid || !VAR[MD.vid] || p == null)
    return '<div class="calm">Choisissez la bouteille et saisissez le prix affiché : le verdict s\'affiche aussitôt.</div>';
  var r = magVerdict(MD.vid, p),
    c = VCOL[r.cls];
  return (
    '<div role="status" style="background:' +
    c[0] +
    ";color:" +
    c[1] +
    ';border-radius:14px;padding:12px 14px"><div class="serif" style="font-size:24px">' +
    esc(r.t) +
    " · " +
    euro(p) +
    '</div><ul style="margin:6px 0 0;padding-left:18px;font-size:14px;color:#1C2B4A">' +
    r.L.map(function (l) {
      return "<li>" + esc(l) + "</li>";
    }).join("") +
    "</ul></div>"
  );
}
function magOptions() {
  var h = '<option value="">Choisir la bouteille…</option>';
  CATS.forEach(function (c) {
    var ps = P.filter(function (p) {
      return p[2] === c[0] && (!wf(p).wk || qOf(p) > 0 || !!W[p[0]] || (VAR[MD.vid] && VAR[MD.vid].p === p));
    });
    if (!ps.length) return;
    h +=
      '<optgroup label="' +
      esc(c[1]) +
      '">' +
      ps
        .map(function (p) {
          return p[7]
            .map(function (v) {
              return '<option value="' + v[0] + '"' + (MD.vid === v[0] ? " selected" : "") + ">" + esc(p[1]) + (v[1] ? " · " + esc(v[1]) : "") + "</option>";
            })
            .join("");
        })
        .join("") +
      "</optgroup>";
  });
  return h;
}
function magListHtml() {
  if (!M.length) return '<div class="calm">Aucun relevé pour l\'instant.</div>';
  return M.map(function (x) {
    var v = VAR[x.v],
      r = magVerdict(x.v, x.p),
      c = VCOL[r.cls];
    return (
      '<div class="btl" style="display:flex;gap:10px;align-items:flex-start;margin-bottom:6px">' +
      (x.ph ? '<img src="' + x.ph + '" alt="Photo du relevé" style="width:64px;height:64px;object-fit:cover;border-radius:10px;flex:none">' : "") +
      '<div style="flex:1;min-width:0"><div class="row"><b style="font-size:14px">' +
      esc(v.p[1]) +
      ' <span class="mute" style="font-weight:400">' +
      esc(v.v[1]) +
      '</span></b><b class="serif" style="font-size:18px">' +
      euro(x.p) +
      '</b></div><div class="row" style="justify-content:flex-start;flex-wrap:wrap"><span class="pill" style="background:' +
      c[0] +
      ";color:" +
      c[1] +
      '">' +
      esc(r.t) +
      ' aujourd\'hui</span><span class="mute" style="font-size:13px">' +
      (x.m ? esc(x.m) + " · " : "") +
      fdate(x.d) +
      "/" +
      x.d.slice(0, 4) +
      "</span></div>" +
      (x.c ? '<div style="font-size:13px">« ' + esc(x.c) + " »</div>" : "") +
      '<button class="link" data-mdel="' +
      x.i +
      '" style="color:#A3271A">Supprimer</button></div></div>'
    );
  }).join("");
}
function viewMag() {
  var h = '<div class="sub">Vérifiez un prix vu en rayon avant d\'acheter : photo de l\'étiquette, ou saisie à la main.</div><article class="card">';
  if (MD.photo)
    h +=
      '<img src="' +
      MD.photo +
      '" alt="Photo prise en magasin" style="width:100%;max-height:280px;object-fit:cover;border-radius:12px"><div class="btns"><label class="have" for="mphoto" style="flex:1;text-align:center;cursor:pointer">Reprendre la photo</label><button class="have" data-mclear="1">Retirer</button></div>';
  else h += '<label class="go" for="mphoto" style="cursor:pointer">Prendre une photo</label>';
  h +=
    '<input id="mphoto" type="file" accept="image/*" capture="environment" aria-label="Prendre une photo" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden">';
  if (MD.photo && SMP && SMPIMG)
    h +=
      '<button class="have" style="width:100%" data-mread="1"' +
      (MD.busy ? " disabled" : "") +
      ">" +
      (MD.busy ? "Reconnaissance en cours…" : "Relire la photo") +
      "</button>";
  h += '<div id="mmsg" class="mute" style="font-size:13px" role="status">' + esc(MD.msg) + "</div>";
  h +=
    '<div class="bform"><label class="full">Bouteille<select id="mref">' +
    magOptions() +
    '</select></label><label>Prix affiché (€)<input id="mprice" type="number" inputmode="decimal" min="0" step="0.01" value="' +
    esc(MD.p) +
    '"></label><label>Magasin<input id="mstore" maxlength="80" value="' +
    esc(MD.m) +
    '" placeholder="Enseigne, ville"></label><label class="full">Commentaire<textarea id="mcom" rows="2" maxlength="500" placeholder="Mise, état, promo…">' +
    esc(MD.c) +
    "</textarea></label></div>";
  h += '<div id="mverdict">' + verdictHtml() + "</div>";
  h +=
    '<div class="btns"><button class="have" style="flex:1" data-msave="1">Enregistrer le relevé</button><button class="have" style="flex:1;background:#1F5A2E;color:#fff" data-mbuy="1">Je l\'achète</button></div></article>';
  h += '<div class="sechead"><h2>Mes relevés en magasin · <span id="mcount">' + M.length + '</span></h2></div><div id="mlist">' + magListHtml() + "</div>";
  return h;
}
function loadPhoto(file) {
  var url = URL.createObjectURL(file),
    img = new Image();
  img.onload = function () {
    try {
      var sc = function (max) {
        var k = Math.min(1, max / Math.max(img.width, img.height)),
          c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        return c;
      };
      MD.photo = sc(560).toDataURL("image/jpeg", 0.6);
      MD.msg = "";
      sc(1280).toBlob(
        function (b) {
          MD.blob = b;
          URL.revokeObjectURL(url);
          if (SMP && SMPIMG && b) readPhoto();
          else {
            MD.msg = "Lecture automatique indisponible ici : choisissez la bouteille et saisissez le prix.";
            render();
          }
        },
        "image/jpeg",
        0.8,
      );
    } catch (e) {
      URL.revokeObjectURL(url);
      MD.msg = "Photo illisible : réessayez.";
      render();
    }
  };
  img.onerror = function () {
    URL.revokeObjectURL(url);
    MD.msg = "Photo illisible : réessayez.";
    render();
  };
  img.src = url;
}
function readPhoto() {
  if (!SMP || !MD.blob || MD.busy) return;
  MD.busy = true;
  MD.msg = "";
  render();
  var refs = [];
  P.forEach(function (p) {
    p[7].forEach(function (v) {
      refs.push(v[0] + " = " + p[1] + (v[1] ? ", " + v[1] : ""));
    });
  });
  var q =
    'Photo prise en magasin d\'une bouteille ou d\'une étiquette de prix. Identifie la bouteille (liqueur Chartreuse ou des Pères Chartreux, ou whisky), son format, et le prix affiché en euros. Réponds uniquement par un objet JSON, sans autre texte : {"vid": la clé qui correspond dans la liste ou null, "prix": nombre ou null, "magasin": nom de l\'enseigne si visible sinon null, "lu": texte court de ce que tu lis (nom, format, prix)}. N\'invente rien : mets null si ce n\'est pas lisible. Clés possibles :\n' +
    refs.join("\n");
  SMP(q, { images: [MD.blob], cache: false })
    .then(function (r) {
      var t = String((r && r.text) || ""),
        a = t.indexOf("{"),
        b = t.lastIndexOf("}"),
        o = null;
      try {
        o = JSON.parse(t.slice(a, b + 1));
      } catch (e) {}
      MD.busy = false;
      if (!o) {
        MD.msg = "Je n'ai pas réussi à lire la photo : saisissez la bouteille et le prix.";
        render();
        return;
      }
      if (o.vid && VAR[o.vid]) MD.vid = String(o.vid);
      var pr = parseFloat(String(o.prix).replace(",", "."));
      if (isFinite(pr) && pr > 0) MD.p = String(Math.round(pr * 100) / 100);
      if (o.magasin && !MD.m) MD.m = String(o.magasin).slice(0, 80);
      var okv = !!(o.vid && VAR[o.vid]),
        okp = isFinite(pr) && pr > 0;
      MD.msg =
        "Lu sur la photo : " +
        String(o.lu || "rien de lisible").slice(0, 160) +
        ". " +
        (okv && okp
          ? "Bouteille et prix reconnus : vérifiez-les avant de vous fier au verdict."
          : okv
            ? "Bouteille reconnue, prix illisible : saisissez le prix."
            : okp
              ? "Prix lu, bouteille non reconnue : choisis-la dans la liste."
              : "Rien de reconnu : choisissez la bouteille et saisissez le prix.");
      render();
    })
    .catch(function (e) {
      MD.busy = false;
      MD.msg =
        e && e.code === "rate_limited"
          ? "Trop de lectures d'affilée : réessayez dans un moment ou saisissez à la main."
          : "Lecture de la photo indisponible : saisissez la bouteille et le prix.";
      render();
    });
}
function magSave(buy) {
  var p = magPrice();
  if (!MD.vid || !VAR[MD.vid] || p == null) {
    MD.msg = "Choisissez la bouteille et saisissez le prix avant d'enregistrer.";
    render();
    return;
  }
  var x = { i: uid(), v: MD.vid, p: p, m: String(MD.m).slice(0, 80), c: String(MD.c).slice(0, 500), d: today(), ph: MD.photo, u: 1 };
  M.unshift(x);
  saveM();
  pushM(x);
  if (buy) {
    addBottle(x.v, { p: p });
    saveOwn();
  }
  MD = {
    vid: "",
    p: "",
    m: MD.m,
    c: "",
    photo: null,
    blob: null,
    busy: false,
    msg: buy ? "Relevé enregistré et bouteille ajoutée à votre cave avec son prix payé." : "Relevé enregistré.",
  };
  render();
}
document.addEventListener("input", function (e) {
  var id = e.target.id;
  if (id === "mref") MD.vid = e.target.value;
  else if (id === "mprice") MD.p = e.target.value;
  else if (id === "mstore") {
    MD.m = e.target.value;
    return;
  } else if (id === "mcom") {
    MD.c = e.target.value;
    return;
  } else return;
  var el = document.getElementById("mverdict");
  if (el) el.innerHTML = verdictHtml();
});
document.addEventListener("change", function (e) {
  if (e.target.id === "mphoto" && e.target.files && e.target.files[0]) loadPhoto(e.target.files[0]);
  else if (e.target.id === "mref") {
    MD.vid = e.target.value;
    var el = document.getElementById("mverdict");
    if (el) el.innerHTML = verdictHtml();
  }
});
document.addEventListener("click", function (e) {
  var t;
  if ((t = e.target.closest("[data-mread]"))) {
    readPhoto();
    return;
  }
  if ((t = e.target.closest("[data-mclear]"))) {
    MD.photo = null;
    MD.blob = null;
    MD.msg = "";
    render();
    return;
  }
  if ((t = e.target.closest("[data-msave]"))) {
    magSave(false);
    return;
  }
  if ((t = e.target.closest("[data-mbuy]"))) {
    magSave(true);
    return;
  }
  if ((t = e.target.closest("[data-mdel]"))) {
    var mi = t.dataset.mdel;
    M = M.filter(function (x) {
      return x.i !== mi;
    });
    saveM();
    if (DBH)
      DBH.doc("magasin/" + mi)
        .delete()
        .catch(function () {});
    render();
    return;
  }
  if ((t = e.target.closest("[data-wish]"))) {
    var wk = t.dataset.wish;
    if (W[wk]) delete W[wk];
    else W[wk] = { t: null };
    saveOwn();
    render();
    return;
  }
  if ((t = e.target.closest("[data-wt]"))) {
    wishSave(t.dataset.wt);
    return;
  }
  if ((t = e.target.closest("[data-jump]"))) {
    go("cave", "envies");
    return;
  }
  if ((t = e.target.closest("[data-bsave]"))) {
    var a2 = t.dataset.bsave.split("|"),
      b2 = findB(a2[0], a2[1]),
      f2 = t.closest(".bform");
    if (b2 && f2) {
      readForm(f2, b2);
      open["be|" + b2.i] = false;
      saveOwn();
    }
    render();
    return;
  }
  if ((t = e.target.closest("[data-bdone]"))) {
    var a3 = t.dataset.bdone.split("|"),
      b3 = findB(a3[0], a3[1]),
      f3 = t.closest(".bform");
    if (b3) {
      if (f3) readForm(f3, b3);
      b3.d = today();
      own[a3[0]] = actv(a3[0]).length;
      open["be|" + b3.i] = false;
      saveOwn();
    }
    render();
    return;
  }
  if ((t = e.target.closest("[data-bdel]"))) {
    var a4 = t.dataset.bdel.split("|");
    if (B[a4[0]]) {
      B[a4[0]] = B[a4[0]].filter(function (x) {
        return x.i !== a4[1];
      });
      if (!B[a4[0]].length) delete B[a4[0]];
      own[a4[0]] = actv(a4[0]).length;
      saveOwn();
    }
    render();
    return;
  }
  if ((t = e.target.closest("[data-bundo]"))) {
    var a5 = t.dataset.bundo.split("|"),
      b5 = findB(a5[0], a5[1]);
    if (b5) {
      b5.d = null;
      own[a5[0]] = actv(a5[0]).length;
      saveOwn();
    }
    render();
    return;
  }
  if ((t = e.target.closest("[data-recv]"))) {
    var rv = t.dataset.recv;
    delete orders[rv];
    addBottle(rv);
    saveOwn();
    render();
    return;
  }
  if ((t = e.target.closest("[data-act]"))) {
    var id = t.dataset.id;
    if (t.dataset.act === "plus") addBottle(id);
    else {
      var li = lastActive(id);
      if (li) {
        findB(id, li).d = today();
        own[id] = actv(id).length;
      }
    }
    saveOwn();
    render();
  }
});
own = loadOwn();
orders = loadOrders();
loadB();
loadM();
var DBH = null,
  syncMsg = "Sauvegarde sur cet appareil.";
function setMsg(m) {
  syncMsg = m;
  var e = document.getElementById("syncmsg");
  if (e) e.textContent = m;
}
function mkSync(col, o, flag) {
  var S = { last: {}, dirty: {}, ready: false, pq: Promise.resolve() };
  o.keys().forEach(function (k) {
    S.last[k] = o.sig(k);
  });
  S.push = function (k) {
    var b = o.body(k),
      ref = DBH.doc(col + "/" + k);
    S.pq = S.pq
      .then(function () {
        return b ? ref.set(b) : ref.delete();
      })
      .catch(function () {
        setMsg("Dernière modification non synchronisée (gardée sur cet appareil).");
      });
  };
  S.diff = function () {
    o.keys().forEach(function (k) {
      var c = o.sig(k);
      if (c === S.last[k]) return;
      S.last[k] = c;
      if (DBH && S.ready) S.push(k);
      else S.dirty[k] = 1;
    });
  };
  S.snap = function (snap) {
    var ch = false,
      later = [];
    snap.docs.forEach(function (d) {
      var k = d.id;
      if (!S.ready && S.dirty[k]) return;
      var r = o.apply(k, d.data()) || {};
      if (r.ch) ch = true;
      if (r.push) later.push(k);
      S.last[k] = o.sig(k);
    });
    if (S.ready && o.remove)
      snap.docChanges().forEach(function (c) {
        if (c.type === "removed") {
          if (o.remove(c.doc.id)) ch = true;
          S.last[c.doc.id] = o.sig(c.doc.id);
        }
      });
    if (ch) {
      persistAll();
      softRender();
    }
    if (snap.metadata.fromCache) return;
    if (!S.ready) {
      var inDb = {},
        merged = false;
      snap.docs.forEach(function (d) {
        inDb[d.id] = 1;
      });
      try {
        merged = !!localStorage.getItem(flag);
      } catch (e) {}
      var push = Object.keys(S.dirty);
      if (!merged)
        o.keys().forEach(function (k) {
          if (!inDb[k] && !S.dirty[k] && o.has(k)) push.push(k);
        });
      try {
        localStorage.setItem(flag, "1");
      } catch (e) {}
      S.dirty = {};
      S.ready = true;
      push.concat(later).forEach(function (k) {
        S.last[k] = o.sig(k);
        S.push(k);
      });
      syncReady();
    } else
      later.forEach(function (k) {
        S.push(k);
      });
  };
  return S;
}
function caveSig(k) {
  return (own[k] || 0) + "|" + (orders[k] || "") + "|" + JSON.stringify(B[k] || []);
}
SC = mkSync(
  "cave",
  {
    keys: function () {
      return Object.keys(VAR);
    },
    sig: caveSig,
    body: function (k) {
      return { q: own[k] || 0, o: orders[k] || null, b: B[k] || [] };
    },
    has: function (k) {
      return (own[k] || 0) > 0 || !!orders[k] || !!(B[k] && B[k].length);
    },
    apply: function (k, b) {
      if (!VAR[k] || !b) return {};
      var before = caveSig(k),
        need = false,
        q = Math.max(0, Math.round(+b.q || 0)),
        o = isD(b.o) ? b.o : null;
      if (Array.isArray(b.b)) {
        var nb = cleanB(b.b);
        if (nb.length) B[k] = nb;
        else delete B[k];
        own[k] = actv(k).length;
      } else {
        fitB(k, q);
        need = !!(B[k] && B[k].length);
      }
      if (o) orders[k] = o;
      else delete orders[k];
      return { ch: caveSig(k) !== before, push: need };
    },
  },
  "chartreuse-dbmerge1",
);
function wishSig(k) {
  return JSON.stringify(W[k] || null);
}
SW = mkSync(
  "envies",
  {
    keys: function () {
      return P.map(function (p) {
        return p[0];
      });
    },
    sig: wishSig,
    body: function (k) {
      return W[k] ? { t: W[k].t, v: W[k].v || null, m: W[k].m || null } : null;
    },
    has: function (k) {
      return !!W[k];
    },
    apply: function (k, b) {
      if (
        !P.some(function (p) {
          return p[0] === k;
        }) ||
        !b
      )
        return {};
      var before = wishSig(k);
      W[k] = cleanW(b);
      return { ch: wishSig(k) !== before };
    },
    remove: function (k) {
      if (!W[k]) return false;
      delete W[k];
      return true;
    },
  },
  "chartreuse-dbmergeW",
);
function syncReady() {
  if (SC.ready && SW.ready) setMsg("Cave et alertes sauvegardées et synchronisées sur tous vos appareils.");
}
function startSync(db) {
  DBH = db;
  var timer = setTimeout(function () {
    if (!(SC.ready && SW.ready)) setMsg("Synchronisation pas encore joignable : sauvegarde sur cet appareil pour l'instant.");
  }, 10000);
  var fail = function () {
    clearTimeout(timer);
    DBH = null;
    SC.ready = false;
    SW.ready = false;
    setMsg("Synchronisation indisponible : sauvegarde sur cet appareil seulement.");
  };
  db.collection("cave").onSnapshot(function (s) {
    SC.snap(s);
    if (SC.ready && SW.ready) clearTimeout(timer);
  }, fail);
  db.collection("envies").onSnapshot(function (s) {
    SW.snap(s);
    if (SC.ready && SW.ready) clearTimeout(timer);
  }, fail);
  db.collection("magasin").onSnapshot(magSnap, function () {});
}
try {
  if (window.claude && window.claude.use)
    window.claude
      .use("sample")
      .then(function (s) {
        if (!s) return;
        SMP = s;
        return s.limits().then(function (l) {
          SMPIMG = !!(l && l.images);
          if (st.view === "cave" && st.seg === "mag") softRender();
        });
      })
      .catch(function () {});
} catch (e) {}
try {
  if (window.claude && window.claude.use)
    window.claude
      .use("db")
      .then(function (db) {
        if (db) startSync(db);
      })
      .catch(function () {});
} catch (e) {}
var STALE_DAYS = 2,
  _ST = {},
  _SO = null,
  DL = null,
  XMSG = "",
  WL = typeof WATCH === "string" ? WATCH.split(" ") : [];
(function () {
  var ix = {};
  P.forEach(function (p, i) {
    ix[p[0]] = i;
  });
  P.sort(function (a, b) {
    var ca = ci(a),
      cb = ci(b);
    if (ca !== cb) return (ca < 0 ? 99 : ca) - (cb < 0 ? 99 : cb);
    var x = ORD.indexOf(a[0]),
      y = ORD.indexOf(b[0]);
    if (x < 0 && y < 0) return ix[a[0]] - ix[b[0]];
    return (x < 0 ? 999 : x) - (y < 0 ? 999 : y);
  });
})();
function att(s) {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}
function safeUrl(u) {
  return typeof u === "string" && /^https:\/\/[^\s"'<>\\]+$/.test(u) ? u : null;
}
function dayDiff(a, b) {
  return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
}
function siteDate(k) {
  var s = (DATA.sites || {})[k];
  return s && s.last ? s.last : null;
}
function siteAge(k) {
  var s = (DATA.sites || {})[k];
  if (!s) return 0;
  if (!s.last) return 999;
  return Math.max(0, dayDiff(s.last, DATA.date));
}
function offerUrl(o) {
  return safeUrl(o[4]) || (SITES[o[0]] ? SITES[o[0]][1] : "#");
}
function isNew(vid) {
  var d = (DATA.newrefs || {})[vid];
  return !!d && dayDiff(d, DATA.date) <= 14;
}
function isNewLabel(p) {
  return p[7].some(function (v) {
    return isNew(v[0]);
  });
}
function stat(vid) {
  if (_ST[vid]) return _ST[vid];
  var X = (DATA.offers[vid] || [])
    .filter(function (o) {
      return SITES[o[0]];
    })
    .map(function (o) {
      var age = siteAge(o[0]),
        pn = typeof o[1] === "number" ? o[1] : null,
        sc = pn != null ? shipCost(o[0], pn) : null;
      return {
        o: o,
        k: o[0],
        p: pn,
        st: o[2],
        note: o[3] || "",
        u: offerUrl(o),
        age: age,
        old: age > STALE_DAYS,
        ind: /prix indicatif/i.test(o[3] || ""),
        inS: (o[2] === "in" || o[2] === "low") && pn != null,
        ship: sc,
        land: sc != null ? Math.round((pn + sc) * 100) / 100 : null,
      };
    });
  var leg = function (x) {
      return x.o;
    },
    pr = X.filter(function (x) {
      return !x.old && x.p != null;
    }),
    av = pr.filter(function (x) {
      return x.inS;
    }),
    real = av.filter(function (x) {
      return !x.ind;
    });
  if (real.length) av = real;
  var r = {
    X: X,
    of: X.map(leg),
    n: X.length,
    av: av.map(leg),
    priced: pr.map(leg),
    min: null,
    max: null,
    best: null,
    bo: null,
    verdict: null,
    market: med(
      pr.map(function (x) {
        return x.p;
      }),
    ),
    marketL: null,
  };
  if (av.length) {
    var ps = av.map(function (x) {
      return x.p;
    });
    r.min = Math.min.apply(0, ps);
    r.max = Math.max.apply(0, ps);
    var kn = av
        .filter(function (x) {
          return x.land != null;
        })
        .sort(function (a, b) {
          return a.land - b.land;
        }),
      un = av
        .filter(function (x) {
          return x.land == null;
        })
        .sort(function (a, b) {
          return a.p - b.p;
        });
    /* une offre au port inconnu ne passe devant que si elle garde 5 € d'avance */
    r.bo = kn.length && !(un.length && un[0].p + 5 < kn[0].land) ? kn[0] : un[0] || kn[0];
    r.best = r.bo.o;
    var cmp = pr
      .filter(function (x) {
        return x.land != null && !x.ind;
      })
      .map(function (x) {
        return x.land;
      });
    r.marketL = cmp.length >= 2 ? med(cmp) : null;
    if (r.bo.land == null) r.verdict = ["none", kn.length ? "Port à vérifier" : "Port inconnu"];
    else if (r.marketL == null) r.verdict = ["none", "Un seul prix livré"];
    else {
      var k = r.bo.land / r.marketL;
      r.verdict = k <= 0.95 ? ["good", "Bon prix"] : k <= 1.08 ? ["ok", "Prix normal"] : ["high", "Cher"];
    }
  } else r.verdict = ["none", pr.length ? "Indisponible" : "Pas de relevé"];
  return (_ST[vid] = r);
}
function minShop(s) {
  var o = s.av.filter(function (x) {
    return x[1] === s.min;
  })[0];
  return o && SITES[o[0]] ? SITES[o[0]][0] : "en ligne";
}
function pillHtml(s) {
  if (s.min == null) return "";
  var v = s.verdict;
  if (v[0] === "none" && !/^Port/.test(v[1])) return "";
  return '<span class="pill' + (v[0] === "good" ? "" : " " + v[0]) + '">' + v[1] + "</span>";
}
function vendNew(vid, max) {
  var key = function (x) {
    return x.land != null ? x.land : x.p != null ? x.p + 8 : 1e9;
  };
  var X = stat(vid)
    .X.slice()
    .sort(function (a, b) {
      var ra = a.old ? 3 : !a.inS ? 2 : a.ind ? 1 : 0,
        rb = b.old ? 3 : !b.inS ? 2 : b.ind ? 1 : 0;
      return ra - rb || key(a) - key(b);
    });
  if (!X.length) return '<div class="mute" style="font-size:13px">Aucune boutique suivie ne vend cette bouteille.</div>';
  return (max ? X.slice(0, max) : X)
    .map(function (x) {
      var sub = [],
        d = siteDate(x.k);
      if (x.inS) sub.push(x.land != null ? (x.ship === 0 ? "port offert" : euro(x.p) + " + " + euro(x.ship) + " de port") : "port non indiqué, à ajouter");
      if (x.age > 0) sub.push((x.old ? "ancien relevé" : "relevé") + (d ? " du " + fdate(d) : "") + (x.old ? ", à revérifier" : ""));
      return (
        '<div class="of' +
        (x.old ? " old" : "") +
        '"><a href="' +
        att(x.u) +
        '" target="_blank" rel="noopener">' +
        esc(SITES[x.k][0]) +
        (x.note && norm(SITES[x.k][0]).indexOf(norm(x.note)) < 0 ? " · " + esc(x.note) : "") +
        (sub.length ? '<br><small class="mute">' + sub.join(" · ") + "</small>" : "") +
        "</a><span><b>" +
        (x.p != null ? euro(x.inS && x.land != null ? x.land : x.p) : "prix non affiché") +
        "</b>" +
        (x.st === "in" ? "" : ' <span class="st ' + esc(x.st) + '">' + esc(SL[x.st] || x.st) + "</span>") +
        "</span></div>"
      );
    })
    .join("");
}
function aucEnd(a) {
  if (a.end) {
    var t = Date.parse(a.end);
    if (isFinite(t)) return t;
  }
  var base = Date.parse(((DATA.used || {}).date || DATA.date) + "T07:00:00"),
    m;
  if (!a.left || !isFinite(base)) return null;
  if ((m = /(\d+)\s*j/.exec(a.left))) return base + (+m[1] + 1) * 864e5;
  if ((m = /(\d+)\s*h/.exec(a.left))) return base + (+m[1] + 1) * 36e5;
  return null;
}
function leftTxt(d) {
  if (d.end == null) return "fin non relevée";
  var ms = d.end - Date.now(),
    pre = d.approx ? "environ " : "";
  if (ms <= 0) return "terminée";
  if (ms >= 2 * 864e5) return pre + Math.floor(ms / 864e5) + " jours";
  if (ms >= 36e5) return pre + Math.floor(ms / 36e5) + " h " + ("0" + Math.floor((ms % 36e5) / 6e4)).slice(-2);
  return Math.max(1, Math.floor(ms / 6e4)) + " min";
}
function cd(d) {
  return '<span class="cd" data-end="' + (d.end == null ? "" : d.end) + '"' + (d.approx ? ' data-approx="1"' : "") + ">" + leftTxt(d) + "</span>";
}
setInterval(function () {
  document.querySelectorAll(".cd").forEach(function (e) {
    var t = +e.getAttribute("data-end");
    if (t) e.textContent = leftTxt({ end: t, approx: !!e.getAttribute("data-approx") });
  });
}, 30000);
function endTxt(d) {
  if (d.end == null || d.approx) return "";
  var x = new Date(d.end);
  return (
    " (" +
    x.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "numeric" }) +
    " à " +
    x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) +
    ")"
  );
}
function usedMap() {
  if (_UM) return _UM;
  var U = DATA.used || {},
    D = [],
    M = {},
    A = {},
    SN = {},
    seen = {};
  function vv(x, n) {
    if (x && VAR[x]) return x;
    if (/rapha[eë]lle/i.test(n)) return null;
    return vidOf(n);
  }
  (U.sellers || []).forEach(function (s) {
    SN[s.s] = s;
  });
  (U.ads || []).forEach(function (b) {
    if (!/^\d+$/.test(String(b.id))) return;
    var sn = SN[b.s],
      named = b.s && b.s !== "eBay";
    D.push({
      vid: vv(b.vid, b.n),
      name: b.n,
      price: b.p,
      ship: typeof b.sh === "number" ? b.sh : null,
      rl: !!b.rl,
      seller: named ? b.s : null,
      src: named ? (sn && sn.name ? sn.name : b.s) + " (eBay)" : "eBay.fr",
      url: "https://www.ebay.fr/itm/" + b.id,
    });
  });
  (U.auctions || []).forEach(function (a) {
    var e = aucEnd(a),
      u = safeUrl(a.u) || (/^[\w-]+$/.test(String(a.id)) ? "https://www.catawiki.com/fr/l/" + a.id : null);
    if (!u || (e != null && e < Date.now())) return;
    D.push({ vid: vv(a.vid, a.name), name: a.name, price: a.bid, auc: 1, end: e, approx: !a.end, src: a.src || "Catawiki", url: u });
  });
  D.forEach(function (d) {
    if (!d.vid || !VAR[d.vid] || seen[d.url] || typeof d.price !== "number") return;
    if (!LOTOK[d.vid] && /\blot\b|coffret(?! bois)|3 ?bot|collection|negrit|1\/2|\+ jaune/i.test(d.name)) return;
    if (d.vid === "tau20" && !/2020/.test(d.name)) d.vid = "tau70";
    seen[d.url] = 1;
    d.y = yearOf(d.name);
    if (d.auc) {
      d.fee = Math.round((d.price * 0.09 + 3) * 100) / 100;
      d.land = Math.round((d.price + d.fee) * 100) / 100;
    } else d.land = Math.round((d.price + (d.ship || 0)) * 100) / 100;
    (d.auc ? (A[d.vid] = A[d.vid] || []) : (M[d.vid] = M[d.vid] || [])).push(d);
  });
  Object.keys(M).forEach(function (k) {
    M[k].sort(function (a, b) {
      return a.land - b.land;
    });
  });
  Object.keys(A).forEach(function (k) {
    A[k].sort(function (a, b) {
      return (a.end == null ? 9e15 : a.end) - (b.end == null ? 9e15 : b.end) || a.land - b.land;
    });
  });
  _UA = A;
  return (_UM = M);
}
function aucMap() {
  usedMap();
  return _UA;
}
function aucMin(vid) {
  var a = aucMap()[vid] || [];
  return a.length
    ? Math.min.apply(
        0,
        a.map(function (x) {
          return x.land;
        }),
      )
    : null;
}
function soonAuc(vid) {
  var now = Date.now();
  return (
    (aucMap()[vid] || [])
      .filter(function (x) {
        return x.end != null && !x.approx && x.end - now <= 864e5;
      })
      .sort(function (a, b) {
        return a.land - b.land;
      })[0] || null
  );
}
function soldMap() {
  if (_SO) return _SO;
  _SO = {};
  (DATA.sold || []).forEach(function (x) {
    if (!x || typeof x.p !== "number") return;
    var k = withYear(x.vid && VAR[x.vid] ? x.vid : vidOf(x.n || ""), x.n || "");
    if (!k || !VAR[k]) return;
    (_SO[k] = _SO[k] || []).push(x);
  });
  Object.keys(_SO).forEach(function (k) {
    _SO[k].sort(function (a, b) {
      return a.d < b.d ? 1 : -1;
    });
  });
  return _SO;
}
function vendUsed(vid) {
  var us = usedMap()[vid] || [];
  return (
    us
      .slice(0, 8)
      .map(function (u) {
        return (
          '<div class="of"><a href="' +
          att(u.url) +
          '" target="_blank" rel="noopener">' +
          esc(u.name) +
          '<br><small class="mute">' +
          esc(u.src) +
          " · " +
          (u.ship == null ? "port à voir" : u.ship === 0 ? "livraison gratuite" : "dont " + euro(u.ship) + " de port") +
          (u.rl ? " · point relais" : "") +
          "</small></a><span><b>" +
          euro(u.land) +
          "</b>" +
          "</span></div>"
        );
      })
      .join("") + (us.length > 8 ? '<div class="mute" style="font-size:12px">+ ' + (us.length - 8) + " autres annonces plus chères</div>" : "")
  );
}
function vendAuc(vid) {
  var au = aucMap()[vid] || [],
    so = soldMap()[vid] || [],
    h = "";
  h += au
    .map(function (u) {
      return (
        '<div class="of"><a href="' +
        att(u.url) +
        '" target="_blank" rel="noopener">' +
        esc(u.name) +
        '<br><small class="mute">' +
        esc(u.src) +
        " · se termine dans " +
        cd(u) +
        endTxt(u) +
        "</small></a><span><b>" +
        euro(u.price) +
        '</b><br><small class="mute">≈ ' +
        euro(u.land) +
        " avec frais</small></span></div>"
      );
    })
    .join("");
  if (au.length)
    h += '<div class="mute" style="font-size:12px">Offre en cours, pas le prix final. Frais acheteur Catawiki (9 % + 3 €) ajoutés, port en plus.</div>';
  if (so.length) {
    /* médiane des huit ventes les plus récentes, comme la cote */
    var m = med(
        so.slice(0, 8).map(function (x) {
          return x.p;
        }),
      ),
      anyEst = so.slice(0, 6).some(function (x) {
        return x.est;
      });
    h +=
      '<div style="margin-top:6px;font-size:13px"><b>Dernières adjudications</b>' +
      (so.length >= 2 ? " · médiane " + (so.length > 8 ? "des 8 dernières " : "") + euro(m) : "") +
      ' <span class="mute">(hors frais)</span></div>' +
      so
        .slice(0, 6)
        .map(function (x) {
          var u = safeUrl(x.u) || (/^[\w-]+$/.test(String(x.id || "")) ? "https://www.catawiki.com/fr/l/" + x.id : null);
          return (
            '<div class="of">' +
            (u ? '<a href="' + att(u) + '" target="_blank" rel="noopener">' : "<span>") +
            esc(x.n || "") +
            '<br><small class="mute">' +
            esc(x.src || "Catawiki") +
            (x.d ? " · le " + fdate(x.d) + "/" + x.d.slice(0, 4) : "") +
            "</small>" +
            (u ? "</a>" : "</span>") +
            "<b>" +
            (x.est ? "≈ " : "") +
            euro(x.p) +
            "</b></div>"
          );
        })
        .join("") +
      (anyEst
        ? '<div class="mute" style="font-size:12px;padding-top:4px">≈ : prix hors frais estimé, car la maison de ventes n\'affiche que le prix frais compris.</div>'
        : "");
  }
  return h;
}
function bestOf(vid) {
  var s = stat(vid),
    us = usedMap()[vid] || [],
    c = [];
  if (s.bo)
    c.push({
      kind: "n",
      price: s.bo.land != null ? s.bo.land : s.bo.p,
      known: s.bo.land != null,
      ship: s.bo.ship,
      src: SITES[s.bo.k][0],
      k: s.bo.k,
      url: s.bo.u,
      when: s.bo.age > 0 ? siteDate(s.bo.k) : null,
    });
  var uk = us.filter(function (u) {
      return u.ship != null;
    })[0],
    uu = us.filter(function (u) {
      return u.ship == null;
    })[0],
    u = uk && !(uu && uu.price + 5 < uk.land) ? uk : uu || uk;
  if (u) c.push({ kind: "u", price: u.land, known: u.ship != null, ship: u.ship, src: u.src, url: u.url, rl: u.rl });
  if (!c.length) return null;
  c.sort(function (a, b) {
    return a.price + (a.known ? 0 : 5) - (b.price + (b.known ? 0 : 5));
  });
  return c[0];
}
function trendOf(vid) {
  var h = histOf(vid);
  if (h.length < 2) return null;
  var c = h[h.length - 1],
    b = h[h.length - 2];
  if (c[0] !== DATA.date && !(window.WKV && WKV[vid] && window.WK && c[0] === WK.date)) return null;
  var i = typeof c[1] === "number" && typeof b[1] === "number" ? 1 : typeof c[4] === "number" && typeof b[4] === "number" ? 4 : 0;
  if (!i || !b[i]) return null;
  return { pct: Math.round((c[i] / b[i] - 1) * 100), kind: i === 1 ? "neuf" : "seconde main", from: b[i], to: c[i], d: b[0] };
}
function cleanW(w) {
  w = w || {};
  var t = +w.t;
  return {
    t: w.t != null && isFinite(t) && t > 0 ? Math.round(t * 100) / 100 : null,
    v: typeof w.v === "string" && VAR[w.v] ? w.v : null,
    m: w.m === "stock" ? "stock" : null,
  };
}
function wishVars(p) {
  var w = W[p[0]] || {};
  return w.v && VAR[w.v] && VAR[w.v].p === p ? [VAR[w.v].v] : p[7];
}
function wishHit(p) {
  var w = W[p[0]],
    r = null;
  if (!w) return null;
  wishVars(p).forEach(function (v) {
    if (r) return;
    var k = v[0],
      s = stat(k);
    if (w.m === "stock") {
      if (s.bo) r = "En stock : " + v[1] + " à " + euro(s.bo.p) + " chez " + SITES[s.bo.k][0];
      return;
    }
    if (s.verdict && s.verdict[0] === "good") {
      r = "Bon prix neuf : " + v[1] + " à " + euro(s.bo.land) + " livré chez " + SITES[s.bo.k][0];
      return;
    }
    if (w.t) {
      var c = [];
      if (s.bo) c.push([s.bo.land != null ? s.bo.land : s.bo.p, "neuf"]);
      var u = (usedMap()[k] || [])[0];
      if (u) c.push([u.land, "seconde main"]);
      var a = soonAuc(k);
      if (a) c.push([a.land, "enchère qui se termine, frais compris"]);
      c.sort(function (x, y) {
        return x[0] - y[0];
      });
      if (c.length && c[0][0] <= w.t) r = v[1] + " en " + c[0][1] + " à " + euro(c[0][0]) + " (votre prix cible : " + euro(w.t) + ")";
    }
  });
  return r;
}
function wishUI(p) {
  var w = W[p[0]];
  if (!w) return "";
  var k = p[0],
    ko = "w|" + k,
    one = w.v && VAR[w.v] && VAR[w.v].p === p ? VAR[w.v].v : null,
    sum =
      (one ? one[1] : "tous les formats") + " · " + (w.m === "stock" ? "dès qu'elle est en stock" : "bon prix" + (w.t != null ? " ou sous " + euro(w.t) : ""));
  var h =
    '<div class="wishbox"><div class="row"><span style="font-size:13px"><b>Alerte</b> · ' +
    esc(sum) +
    '</span><button class="link" data-dt="' +
    ko +
    '">' +
    (open[ko] ? "Fermer" : "Régler") +
    "</button></div>";
  if (open[ko])
    h +=
      '<div class="bform"><label class="full">Format<select id="wv-' +
      k +
      '"><option value="">Tous les formats</option>' +
      p[7]
        .map(function (x) {
          return '<option value="' + x[0] + '"' + (one && one[0] === x[0] ? " selected" : "") + ">" + esc(x[1]) + "</option>";
        })
        .join("") +
      '</select></label><label class="full">M\'alerter<select id="wm-' +
      k +
      '"><option value="">Bon prix ou prix cible</option><option value="stock"' +
      (w.m === "stock" ? " selected" : "") +
      '>Dès qu\'elle est en stock</option></select></label><label class="full">Prix cible, port compris (€, facultatif)<input id="wt-' +
      k +
      '" type="number" inputmode="decimal" min="0" step="1" value="' +
      (w.t != null ? w.t : "") +
      '"></label><div class="btns full"><button class="have" style="flex:1;background:#1F5A2E;color:#fff" data-wt="' +
      k +
      '">Enregistrer</button><button class="have" data-wish="' +
      k +
      '">Supprimer l\'alerte</button></div><div class="mute full" style="font-size:12px">Notification le matin quand la condition est remplie.</div></div>';
  return h + "</div>";
}
function wishSave(k) {
  var g = function (id) {
      return document.getElementById(id + "-" + k);
    },
    ti = g("wt"),
    vi = g("wv"),
    mi = g("wm"),
    tv = ti ? parseFloat(String(ti.value).replace(",", ".")) : NaN;
  W[k] = {
    t: ti && ti.value !== "" && isFinite(tv) && tv > 0 ? Math.round(tv * 100) / 100 : null,
    v: vi && VAR[vi.value] ? vi.value : null,
    m: mi && mi.value === "stock" ? "stock" : null,
  };
  open["w|" + k] = false;
  saveOwn();
  render();
}
function basketsOf(T) {
  var by = {};
  T.forEach(function (p) {
    var v = VAR[p[6]].v;
    stat(p[6]).X.forEach(function (x) {
      if (!x.inS || x.old || x.ind) return;
      var S = (by[x.k] = by[x.k] || {}),
        cur = S[p[0]];
      if (!cur || x.p < cur.price) S[p[0]] = { p: p, v: v, price: x.p };
    });
  });
  var out = Object.keys(by)
    .map(function (k) {
      var its = Object.keys(by[k]).map(function (x) {
          return by[k][x];
        }),
        sub = its.reduce(function (a, b) {
          return a + b.price;
        }, 0),
        pt = shipCost(k, sub);
      return { k: k, its: its, sub: sub, port: pt, tot: pt != null ? sub + pt : null };
    })
    .filter(function (b) {
      return b.its.length >= 2;
    });
  out.sort(function (a, b) {
    return b.its.length - a.its.length || (a.tot != null ? a.tot : a.sub) - (b.tot != null ? b.tot : b.sub);
  });
  return out.slice(0, 3);
}
function allDeals() {
  var um = usedMap(),
    am = aucMap(),
    out = [];
  Object.keys(VAR).forEach(function (vid) {
    var p = VAR[vid].p;
    if (qOf(p) > 0 || ordOf(p).length) return;
    var s = stat(vid),
      us = um[vid] || [],
      ref = s.bo ? (s.bo.land != null ? s.bo.land : s.bo.p) : null,
      uk = us.filter(function (u) {
        return u.ship != null;
      })[0],
      a = soonAuc(vid);
    if (ref != null) {
      if (uk && uk.land < ref * 0.98) out.push({ kind: "A", d: uk, ref: ref, pct: Math.round((uk.land / ref - 1) * 100) });
      if (a && a.land < ref * 0.98) out.push({ kind: "E", d: a, ref: ref, pct: Math.round((a.land / ref - 1) * 100) });
    } else {
      if (us.length) out.push({ kind: "B", d: us[0], ref: s.market, pct: s.market ? Math.round((us[0].land / s.market - 1) * 100) : null });
      if (a) out.push({ kind: "E", d: a, ref: s.market, pct: s.market ? Math.round((a.land / s.market - 1) * 100) : null });
    }
  });
  out.sort(function (x, y) {
    return (x.pct == null ? 999 : x.pct) - (y.pct == null ? 999 : y.pct);
  });
  return out;
}
function dealRow(x) {
  var d = x.d,
    rf =
      x.ref != null
        ? (x.kind === "B" ? "dernier prix neuf " : "neuf livré dès ") + euro(x.ref) + (x.pct != null ? " (" + (x.pct > 0 ? "+" : "") + x.pct + " %)" : "")
        : "pas de prix neuf";
  return (
    '<a class="mini" style="text-decoration:none" href="' +
    att(d.url) +
    '" target="_blank" rel="noopener"><div class="t"><h3>' +
    esc(d.name) +
    '</h3><div class="s">' +
    esc(d.src) +
    " · " +
    rf +
    " · " +
    (d.auc
      ? "se termine dans " + cd(d) + ", frais compris, port en plus"
      : d.ship == null
        ? "port à voir"
        : d.ship === 0
          ? "livraison gratuite"
          : "port " + euro(d.ship) + " compris") +
    (d.rl ? " · point relais" : "") +
    '</div></div><b class="serif" style="font-size:20px">' +
    euro(d.land) +
    "</b></a>"
  );
}
function dealsBlock(n, title) {
  var l = allDeals(),
    A = l.filter(function (d) {
      return d.kind === "A";
    }),
    B_ = l.filter(function (d) {
      return d.kind === "B";
    }),
    E = l.filter(function (d) {
      return d.kind === "E";
    });
  var h = '<div class="sechead"><h2>' + title + "</h2></div>";
  if (!A.length && !B_.length && !E.length) return h + '<div class="calm">Rien de mieux que le neuf pour l\'instant parmi ce qui vous manque.</div>';
  var note = function (t) {
    return '<p style="margin:6px 0 0;font-size:13px;color:#46536B">' + t + "</p>";
  };
  if (E.length) h += note("Enchères qui se terminent dans les 24 h, frais compris") + E.slice(0, n).map(dealRow).join("");
  if (A.length) h += note("Seconde main moins chère que le neuf, port compris des deux côtés") + A.slice(0, n).map(dealRow).join("");
  if (B_.length) h += note("Introuvables en boutique, disponibles en seconde main") + B_.slice(0, n).map(dealRow).join("");
  return h;
}
function alertsHtml() {
  var al = (DATA.alerts || []).filter(function (a) {
    return a && a.d === DATA.date && a.m;
  });
  if (!al.length) return "";
  var G = {},
    order = [];
  al.forEach(function (a) {
    var x = VAR[a.v],
      k = x ? x.p[0] : "_",
      n = x ? x.p[1] : "Divers";
    if (!G[k]) {
      G[k] = { n: n, l: [] };
      order.push(k);
    }
    G[k].l.push(a);
  });
  var show = open.al ? order : order.slice(0, 3);
  return (
    '<div class="alert"><div class="h">' +
    BELL +
    "Nouveautés du " +
    fdate(DATA.date) +
    " · " +
    order.length +
    " bouteille" +
    (order.length > 1 ? "s" : "") +
    "</div>" +
    show
      .map(function (k) {
        var g = G[k];
        return (
          '<div class="grp"><b>' +
          esc(g.n) +
          "</b>" +
          g.l
            .map(function (a) {
              var u = safeUrl(a.u) || (SITES[a.s] ? SITES[a.s][1] : null);
              return '<div class="gl">' + esc(a.m) + (u ? ' <a href="' + att(u) + '" target="_blank" rel="noopener">Ouvrir</a>' : "") + "</div>";
            })
            .join("") +
          "</div>"
        );
      })
      .join("") +
    (order.length > 3 ? '<button class="seenbtn" data-dt="al">' + (open.al ? "Réduire" : "Voir les " + (order.length - 3) + " autres") + "</button>" : "") +
    "</div>"
  );
}
function lbcHtml() {
  var l = ((DATA.used || {}).lbc || []).filter(function (x) {
    return x && /^\d+$/.test(String(x.id)) && typeof x.price === "number";
  });
  if (!l.length) return "";
  return (
    '<div class="sechead"><h2>Pistes Leboncoin</h2></div><div class="mute" style="font-size:13px">Annonces de particuliers, souvent des bouteilles vides ou entamées : à vérifier avant tout.</div>' +
    l
      .slice(0, 6)
      .map(function (x) {
        return (
          '<a class="mini" style="text-decoration:none" href="https://www.leboncoin.fr/ad/collection/' +
          x.id +
          '" target="_blank" rel="noopener"><div class="t"><h3>' +
          esc(x.name || "") +
          '</h3><div class="s">' +
          esc(x.note || "") +
          '</div></div><b class="serif" style="font-size:20px">' +
          euro(x.price) +
          "</b></a>"
        );
      })
      .join("")
  );
}
function koHtml(ko) {
  return (
    '<div class="det">' +
    ko
      .map(function (k) {
        var s = (DATA.sites || {})[k] || {};
        return (
          '<div class="of"><a href="' +
          att(SITES[k][1]) +
          '" target="_blank" rel="noopener">' +
          esc(SITES[k][0]) +
          '<br><small class="mute">' +
          esc(s.why || "non relevée ce jour") +
          " · " +
          (s.last ? "dernier relevé le " + fdate(s.last) : "jamais relevée") +
          "</small></a></div>"
        );
      })
      .join("") +
    "</div>"
  );
}
function shopsHtml() {
  var pro = WL.filter(function (k) {
      return SITES[k];
    }),
    sl = (DATA.used || {}).sellers || [];
  var h =
    '<div class="sechead"><h2>Boutiques et vendeurs</h2></div><div class="mute" style="font-size:13px">Boutiques suivies (neuf)</div><div class="links">' +
    pro
      .map(function (k) {
        return '<a href="' + att(SITES[k][1]) + '" target="_blank" rel="noopener">' + esc(SITES[k][0]) + "</a>";
      })
      .join("") +
    "</div>";
  h +=
    '<div class="mute" style="font-size:13px;margin-top:6px">Seconde main</div><div class="links">' +
    sl
      .map(function (x) {
        return '<a href="' + att(shopUrl(x.s)) + '" target="_blank" rel="noopener">' + esc(x.name || x.s) + (x.pro ? " · pro" : "") + "</a>";
      })
      .join("") +
    '<a href="https://www.catawiki.com/fr/s?q=chartreuse" target="_blank" rel="noopener">Catawiki</a><a href="https://www.ebay.fr/sch/i.html?_nkw=chartreuse&LH_BIN=1" target="_blank" rel="noopener">eBay.fr</a></div>';
  return h;
}
function priceAt(k, date) {
  var h = histOf(k),
    v = null;
  for (var i = 0; i < h.length; i++) {
    if (h[i][0] > date) break;
    var r = h[i],
      x = typeof r[1] === "number" ? r[1] : typeof r[4] === "number" ? r[4] : null;
    if (x != null) v = x;
  }
  return v != null ? v : vprice(k);
}
function caveSeries(u) {
  var ds = {},
    ks = Object.keys(B).filter(function (k) {
      return VAR[k] && inUni(VAR[k].p, u);
    });
  ks.forEach(function (k) {
    histOf(k).forEach(function (r) {
      ds[r[0]] = 1;
    });
  });
  return Object.keys(ds)
    .sort()
    .slice(-120)
    .map(function (d) {
      var t = 0;
      ks.forEach(function (k) {
        (B[k] || []).forEach(function (b) {
          if ((b.a && b.a > d) || (b.d && b.d <= d)) return;
          var x = priceAt(k, d);
          if (x != null) t += x;
        });
      });
      return [d, Math.round(t)];
    });
}
function caveChartHtml(u) {
  var s = caveSeries(u);
  if (!s.length) return "";
  if (s.length < 2) return '<div class="mute" style="font-size:12px">Courbe de la valeur de la cave : visible dès deux jours de relevés.</div>';
  var W_ = 300,
    H_ = 70,
    vals = s.map(function (r) {
      return r[1];
    }),
    mn = Math.min.apply(0, vals),
    mx = Math.max.apply(0, vals),
    lo = mn,
    hi = mx;
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  var pts = s
    .map(function (r, i) {
      return (4 + (i * (W_ - 8)) / (s.length - 1)).toFixed(1) + "," + (H_ - 6 - ((r[1] - lo) * (H_ - 14)) / (hi - lo)).toFixed(1);
    })
    .join(" ");
  var d = s[s.length - 1][1] - s[0][1];
  return (
    '<div class="calm" style="color:#1C2B4A"><div style="font-size:13px">' +
    (u ? "Valeur (" + uniLabel(u) + ") du " : "Valeur de la cave du ") +
    fdate(s[0][0]) +
    " au " +
    fdate(s[s.length - 1][0]) +
    " : <b>" +
    euro(s[0][1]) +
    " → " +
    euro(s[s.length - 1][1]) +
    "</b> (" +
    (d >= 0 ? "+" : "−") +
    euro(Math.abs(d)) +
    ')</div><svg viewBox="0 0 ' +
    W_ +
    " " +
    H_ +
    '" width="100%" height="' +
    H_ +
    '" role="img" aria-label="Évolution de la valeur de la cave"><polyline fill="none" stroke="#1F5A2E" stroke-width="2" stroke-linejoin="round" points="' +
    pts +
    '"/></svg><div class="mute" style="font-size:12px">Au prix le plus bas du jour pour chaque bouteille présente ce jour-là.</div></div>'
  );
}
function caveCsv() {
  var num = function (n) {
      return String(Math.round(n * 100) / 100).replace(".", ",");
    },
    rows = [
      ["Catégorie", "Référence", "Format", "Mise", "État", "Prix payé (€)", "Valeur du jour (€)", "Ajoutée le", "Note sur 5", "Commentaire"].concat(
        HASW ? ["Distillerie", "Pays", "Région", "Type", "Âge", "Degré", "N° de fût"] : [],
      ),
    ];
  P.forEach(function (p) {
    var f = wf(p);
    p[7].forEach(function (x) {
      actv(x[0]).forEach(function (b) {
        var v = vprice(x[0]);
        rows.push(
          [
            uniName(p),
            p[1],
            x[1],
            b.y || "",
            b.s ? "Entamée" : "Pleine",
            b.p != null ? num(b.p) : "",
            v != null ? num(v) : "",
            b.a || "",
            b.r || "",
            b.c || "",
          ].concat(HASW ? [f.dist || "", f.pays || "", f.region || "", f.type || "", f.age || "", p[4] || "", f.fut || ""] : []),
        );
      });
    });
  });
  return (
    "\ufeff" +
    rows
      .map(function (r) {
        return r
          .map(function (c) {
            c = String(c);
            if (/^[=+\-@\t]/.test(c)) c = "'" + c;
            return /[";\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
          })
          .join(";");
      })
      .join("\r\n")
  );
}
function exportCave() {
  var csv = caveCsv(),
    name = "cave-foudre-et-flacons-" + today() + ".csv";
  function say(m) {
    XMSG = m;
    var e = document.getElementById("xmsg");
    if (e) e.textContent = m;
  }
  function copy() {
    try {
      navigator.clipboard.writeText(csv).then(
        function () {
          say("Inventaire copié : collez-le dans un tableur.");
        },
        function () {
          say("Copie refusée par le navigateur : réessayez depuis Claude sur ordinateur.");
        },
      );
    } catch (x) {
      say("Copie refusée par le navigateur : réessayez depuis Claude sur ordinateur.");
    }
  }
  if (!DL) return copy();
  DL.save({ filename: name, data: csv })
    .then(function () {
      say("Inventaire enregistré : " + name);
    })
    .catch(function (e) {
      var c = e && e.code;
      if (c === "declined") say("Export annulé.");
      else if (c === "rate_limited") say("Un export est déjà en cours : réessayez dans un instant.");
      else say("Export indisponible sur cet appareil.");
    });
}
function caveExtraHtml() {
  var n = 0;
  Object.keys(B).forEach(function (k) {
    n += actv(k).length;
  });
  if (!n) return "";
  return (
    '<div class="btns"><button class="have" style="flex:1" data-export="1">' +
    (DL ? "Exporter l'inventaire (fichier pour tableur)" : "Copier l'inventaire (à coller dans un tableur)") +
    '</button></div><div class="mute" id="xmsg" role="status" style="font-size:13px">' +
    esc(XMSG) +
    "</div>"
  );
}
function softRender() {
  var a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id !== "q" && a.id !== "sort") return;
  render();
}
document.addEventListener("change", function (e) {
  if (e.target.id === "sort") {
    st.s = e.target.value;
    st.n = 0;
    render();
  } else if (e.target.dataset && e.target.dataset.selv) {
    sel[e.target.dataset.selv] = e.target.value;
    render();
  }
});
/* ===== Écrans (version 18) : accueil, liste d'une famille, fiche d'une bouteille, Ma cave =====
   Une question à l'accueil, des listes en lignes courtes, une bouteille par écran,
   et les outils personnels (cave, alertes, relevés en magasin) réunis dans un seul onglet. */
var FAMS = [
    ["gamme", "La gamme", "Verte, Jaune, coffrets"],
    ["elixir", "Élixirs", "Élixir Végétal, 1605"],
    ["vep", "VEP", "Verte, Jaune, anciennes"],
    ["cuvee", "Cuvées spéciales", "MOF, 9e Centenaire, Reine"],
    ["genepi", "Génépis, liqueurs", "Génépi, Gentiane, Noix"],
    ["ancien", "De collection", "Tarragone, Voiron anciens"],
    ["whisky", "Whiskies", "Écosse, Japon"],
  ],
  FAMT = { gamme: "La gamme", elixir: "Élixirs", vep: "VEP", cuvee: "Cuvées spéciales", genepi: "Génépis et liqueurs", ancien: "Bouteilles de collection", whisky: "Whiskies" },
  LAB = {},
  SY = 0,
  HN = 0,
  I_BACK =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  I_CAM =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
P.forEach(function (p) {
  LAB[p[0]] = p;
});
st.view = "home";
st.fam = "";
st.f = "";
st.s = "prix";
st.lab = "";
st.seg = "btl";
st.from = "home";
st.u = "";
st.cu = "";
st.wp = "";
st.wr = "";
st.n = 0;

function longDate(d) {
  return new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}
function chev(openNow) {
  return (
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    (openNow ? "M5 9l7 7 7-7" : "M9 5l7 7-7 7") +
    '"/></svg>'
  );
}
function brandHtml() {
  var wl = WL.filter(function (k) {
      return SITES[k];
    }),
    ok = wl.filter(function (k) {
      return siteDate(k) === DATA.date;
    }).length;
  return (
    '<div class="brand" aria-label="Foudre &amp; Flacons"><span class="bw">Foudre &amp; Flacons</span><span class="bs">Prix relevés le ' +
    longDate(DATA.date) +
    " dans " +
    ok +
    " boutiques</span></div>"
  );
}
function searchHtml(ph) {
  return '<input id="q" class="search" type="search" placeholder="' + att(ph) + '" value="' + att(st.q || "") + '" aria-label="Rechercher une bouteille">';
}

/* la variante montrée dans une liste : celle de référence si elle se trouve, sinon la moins chère qui se trouve */
function rowVid(p) {
  if (bestOf(p[6])) return p[6];
  var c = p[7]
    .map(function (v) {
      return { id: v[0], b: bestOf(v[0]), a: (aucMap()[v[0]] || []).length };
    })
    .filter(function (x) {
      return x.b || x.a;
    })
    .sort(function (x, y) {
      return (x.b ? x.b.price : 1e12) - (y.b ? y.b.price : 1e12);
    });
  return c.length ? c[0].id : p[6];
}
function newLabel(p) {
  return p[7].every(function (v) {
    return isNew(v[0]);
  });
}
/* une ligne de liste : nom, format, un mot, un prix */
function rowData(p, vid0) {
  var vid = vid0 || rowVid(p),
    v = VAR[vid].v,
    s = stat(vid),
    b = bestOf(vid),
    au = aucMap()[vid] || [],
    est = v[4],
    tag,
    good = false,
    right,
    price = null;
  if (b) {
    price = b.price;
    if (b.kind === "n") {
      if (s.verdict[0] === "good") {
        tag = '<span class="tag good" style="padding:2px 8px">Bon prix</span>';
        good = true;
      } else if (s.verdict[0] === "high") tag = '<span class="tag high" style="padding:2px 8px">Cher</span>';
      else tag = b.k === "pw" ? "caviste spécialisé" : "neuve";
    } else {
      var ref = s.bo && s.bo.land != null ? s.bo.land : null;
      if (b.known && ref && b.price < ref * 0.98) {
        tag = "seconde main, " + Math.round((1 - b.price / ref) * 100) + " % sous le neuf";
        good = true;
      } else tag = "seconde main";
    }
    right = '<span class="rp">' + euro(b.price) + (b.known ? "" : "<small>+ port</small>") + "</span>";
  } else if (au.length) {
    var a = au.slice().sort(function (x, y) {
      return x.land - y.land;
    })[0];
    price = a.land;
    tag = "enchère en cours";
    right = '<span class="rp">' + euro(a.price) + "<small>+ frais</small></span>";
  } else if (pending(p, vid)) {
    tag = est ? "estimée " + rng(est[0], est[1]) : "prix à relever";
    right = '<span class="rn wait">À relever</span>';
  } else {
    var ct = cote(vid);
    tag = est
      ? "estimée " + rng(est[0], est[1])
      : ct
        ? "adjugée " + euro(ct.med) + " aux enchères"
        : s.priced.length
          ? "épuisée partout"
          : "aucune offre relevée";
    right = '<span class="rn">Introuvable</span>';
  }
  var mark = ordOf(p).length ? " · en route" : qOf(p) ? " · dans ma cave" : "";
  return {
    p: p,
    vid: vid,
    price: price,
    html:
      '<button class="rw" data-go="fiche" data-arg="' +
      p[0] +
      '" data-vid="' +
      vid +
      '"><span class="rt"><b>' +
      (W[p[0]] ? '<span class="star" aria-label="alerte active">★</span> ' : "") +
      esc(p[1]) +
      (newLabel(p) ? '<i class="nw">nouveau</i>' : "") +
      "</b><small" +
      (good ? ' class="good"' : "") +
      ">" +
      rowLead(p, v) +
      tag +
      mark +
      "</small></span>" +
      right +
      "</button>",
  };
}
function listRows() {
  var qq = norm(st.q || "");
  var other = 0;
  var l = P.filter(function (p) {
    if (st.fam && p[2] !== st.fam) return false;
    if (qq && hay(p).indexOf(qq) < 0) return false;
    if (!st.fam && !inUni(p, st.u)) {
      other++;
      return false;
    }
    if (st.fam === "whisky" && st.wp && !wpIn(p)) return false;
    return true;
  }).map(function (p, i) {
    var r = rowData(p),
      t = trendOf(r.vid);
    r.i = i;
    r.pct = t ? t.pct : null;
    return r;
  });
  var all = l.length,
    anyNew = l.some(function (x) {
      return isNewLabel(x.p);
    });
  if (st.f === "vente")
    l = l.filter(function (x) {
      return x.price != null;
    });
  if (st.f === "miss")
    l = l.filter(function (x) {
      return qOf(x.p) === 0 && !ordOf(x.p).length;
    });
  if (st.f === "new")
    l = l.filter(function (x) {
      return isNewLabel(x.p);
    });
  var nl = function (x) {
    return x == null ? 1e12 : x;
  };
  l.sort(function (x, y) {
    if (st.s === "cher") return nl(x.price == null ? null : -x.price) - nl(y.price == null ? null : -y.price) || x.i - y.i;
    if (st.s === "baisse") return nl(x.pct) - nl(y.pct) || x.i - y.i;
    if (st.s === "rare") return y.p[3] - x.p[3] || x.i - y.i;
    if (st.s === "cat") return x.i - y.i;
    return nl(x.price) - nl(y.price) || x.i - y.i;
  });
  return { rows: l, all: all, anyNew: anyNew, other: other };
}

/* accueil */
function topDeals(u) {
  var out = [];
  P.forEach(function (p) {
    if (p[2] === "ancien" || !inUni(p, u)) return;
    p[7].forEach(function (v) {
      var s = stat(v[0]);
      if (own[v[0]] > 0 || orders[v[0]]) return;
      if (s.verdict[0] === "good" && s.bo && s.marketL)
        out.push({ p: p, vid: v[0], price: s.bo.land, pct: Math.round((s.bo.land / s.marketL - 1) * 100), sub: "Neuve, %P % sous le prix médian" });
    });
  });
  allDeals().forEach(function (d) {
    if ((d.kind !== "A" && d.kind !== "E") || d.pct == null) return;
    var x = VAR[d.d.vid];
    if (!x || !inUni(x.p, u)) return;
    out.push({
      p: x.p,
      vid: d.d.vid,
      price: d.d.land,
      pct: d.pct,
      sub: d.kind === "A" ? "Seconde main, %P % sous le neuf" : "Enchère qui finit bientôt, %P % sous le neuf",
    });
  });
  out.sort(function (a, b) {
    return a.pct - b.pct;
  });
  var seen = {};
  return out
    .filter(function (d) {
      if (seen[d.p[0]] || d.pct >= 0) return false;
      seen[d.p[0]] = 1;
      return true;
    })
    .slice(0, 3);
}
function dealRowsHtml(u) {
  var l = topDeals(u);
  if (!l.length) return '<div class="calm">Rien de particulier aujourd\'hui : les prix sont dans leur moyenne.</div>';
  return (
    '<div class="rows">' +
    l
      .map(function (d) {
        var v = VAR[d.vid].v;
        return (
          '<button class="rw" data-go="fiche" data-arg="' +
          d.p[0] +
          '" data-vid="' +
          d.vid +
          '"><span class="rt"><b>' +
          esc(d.p[1]) +
          (d.p[7].length > 1 ? ", " + esc(v[1]) : "") +
          '</b><small class="good">' +
          d.sub.replace("%P", String(-d.pct)) +
          '</small></span><span class="rp">' +
          euro(d.price) +
          "</span></button>"
        );
      })
      .join("") +
    "</div>"
  );
}
/* alertes déclenchées : les bouteilles que l'on attendait */
function wishAlerts(u) {
  var l = P.filter(function (p) {
    return W[p[0]] && inUni(p, u) && qOf(p) === 0 && !ordOf(p).length;
  })
    .map(function (p) {
      return [p, wishHit(p)];
    })
    .filter(function (x) {
      return x[1];
    });
  if (!l.length) return "";
  return (
    '<div class="alert"><div class="h">' +
    BELL +
    (l.length > 1 ? l.length + " bouteilles que vous attendiez" : "Une bouteille que vous attendiez") +
    "</div>" +
    l
      .map(function (x) {
        return (
          '<button class="rw" data-go="fiche" data-arg="' +
          x[0][0] +
          '"><span class="rt"><b>' +
          esc(x[0][1]) +
          "</b><small>" +
          esc(x[1]) +
          "</small></span>" +
          chev(false) +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function methodHtml() {
  var wl = WL.filter(function (k) {
      return SITES[k];
    });
  return (
    "<details><summary>Comment les prix sont relevés</summary><p>Chaque matin, les prix et les stocks sont relevés dans " +
    wl.length +
    " boutiques en ligne, sur eBay et aux enchères Catawiki.</p><p>Le prix livré est le prix affiché plus le port vers la France pour une bouteille. Quand la boutique n'indique pas son port, le prix est donné « + port ».</p><p>« Bon prix » : le meilleur prix livré est au moins 5 % sous le prix médian, c'est-à-dire le prix du milieu entre les boutiques relevées le même jour.</p><p>Seconde main : annonces eBay à prix fixe, port compris quand il est connu. Enchères : offre en cours plus les frais d'achat de Catawiki (9 % + 3 €), port en plus.</p></details>" +
    "<details><summary>Boutiques et vendeurs suivis</summary>" +
    shopsHtml() +
    "</details>"
  );
}
function nf(n) {
  return n.toLocaleString("fr-FR") + " référence" + (n > 1 ? "s" : "");
}
function secHtml(t, n) {
  return '<h2 class="sec"><span>' + t + "</span><small>" + nf(n) + "</small></h2>";
}
/* les affaires du jour d'un seul rayon */
function grabHtml(u) {
  return '<h3 class="lbl">À saisir aujourd\'hui</h3>' + wishAlerts(u) + dealRowsHtml(u);
}
function viewHome() {
  var h = brandHtml();
  h += '<h1 class="ask">Quelle bouteille cherchez-vous ?</h1>' + searchHtml(PH[st.u] || PH[""]) + uniHtml("u", st.u, "seg");
  h += '<button class="textlink" data-go="cave" data-arg="mag">' + I_CAM + "En magasin ? Vérifier un prix vu en rayon</button>";
  if (st.u === "w") {
    var wl = P.filter(function (p) {
        return uni(p) === "w";
      }),
      wc = wCount(wl),
      mine = wl.filter(function (p) {
        return qOf(p) > 0 || ordOf(p).length || !!W[p[0]];
      });
    if (wl.length <= 24)
      h +=
        '<h2 class="lbl">Whiskies · ' +
        wl.length +
        "</h2>" +
        (wl.length
          ? '<div class="rows">' +
            wl
              .map(function (p) {
                return rowData(p).html;
              })
              .join("") +
            '</div><button class="textlink" data-go="list" data-arg="whisky">Trier ou filtrer les whiskies</button>'
          : '<div class="empty">Aucun whisky au catalogue.</div>');
    else {
      h +=
        '<h2 class="lbl">' +
        wl.length +
        ' whiskies, par pays</h2><div class="fams">' +
        WTOP.concat(["*"])
          .filter(function (c) {
            return wc[c];
          })
          .map(function (c) {
            return (
              '<button class="fam" data-go="list" data-arg="whisky" data-wp="' +
              esc(c) +
              '"><b>' +
              esc(wpLabel(c)) +
              "</b><small>" +
              wc[c] +
              " référence" +
              (wc[c] > 1 ? "s" : "") +
              "</small></button>"
            );
          })
          .join("") +
        '</div><button class="textlink" data-go="list" data-arg="whisky">Tous les whiskies</button>';
      if (mine.length)
        h +=
          '<h2 class="lbl">Dans ma cave ou suivis · ' +
          mine.length +
          '</h2><div class="rows">' +
          mine
            .slice(0, 12)
            .map(function (p) {
              return rowData(p).html;
            })
            .join("") +
          "</div>";
    }
  } else {
    /* deux rayons bien séparés, chacun avec son titre et son nombre de bouteilles */
    var nc = P.filter(function (p) {
      return uni(p) !== "w";
    }).length;
    h +=
      secHtml("Chartreuse", nc) +
      '<div class="fams">' +
      FAMS.filter(function (f) {
        return f[0] !== "whisky";
      })
        .map(function (f) {
          return '<button class="fam" data-go="list" data-arg="' + f[0] + '"><b>' + f[1] + "</b><small>" + f[2] + "</small></button>";
        })
        .join("") +
      "</div>" +
      grabHtml("c") +
      datingHtml();
    if (HASW && st.u !== "c") {
      var wa = P.filter(function (p) {
          return uni(p) === "w";
        }),
        wn = wCount(wa);
      h +=
        secHtml("Whisky", wa.length) +
        '<div class="fams">' +
        WTOP.filter(function (c) {
          return wn[c];
        })
          .slice(0, 3)
          .map(function (c) {
            return '<button class="fam" data-go="list" data-arg="whisky" data-wp="' + esc(c) + '"><b>' + esc(wpLabel(c)) + "</b><small>" + nf(wn[c]) + "</small></button>";
          })
          .join("") +
        '<button class="fam" data-go="list" data-arg="whisky"><b>Tous les whiskies</b><small>Tous pays</small></button></div>' +
        grabHtml("w");
    }
  }
  if (st.u === "w") h += grabHtml("w");
  h += '<div class="sub">Tous les prix sont donnés livrés chez vous, port compris, quand le port est connu.</div>';
  h += '<button class="textlink" data-go="deals">Toutes les affaires et nouveautés du jour</button>';
  return h + methodHtml();
}
function viewDeals() {
  var h = '<button class="back" data-go="home">' + I_BACK + "Accueil</button><h1>Affaires du jour</h1>";
  h += alertsHtml();
  h += dealsBlock(10, "Seconde main et enchères");
  h += basketsHtml();
  h += lbcHtml();
  return h;
}

/* liste d'une famille ou résultat d'une recherche */
function viewList() {
  var r = listRows(),
    title = st.fam === "whisky" && st.wp ? "Whiskies · " + wpLabel(st.wp) : st.fam ? FAMT[st.fam] : st.q ? "Recherche" : st.u === "w" ? "Tous les whiskies" : st.u === "c" ? "Toutes les Chartreuses" : "Toutes les bouteilles";
  var h = '<button class="back" data-go="home">' + I_BACK + "Accueil</button><h1>" + title + "</h1>";
  h += searchHtml(st.fam ? "Chercher dans cette famille" : PH[st.u] || PH[""]);
  if (!st.fam) h += uniHtml("u", st.u, "seg");
  if (st.fam === "whisky" && HASWK) h += wpChips();
  var ch = [
    ["", "Toutes"],
    ["vente", "En vente"],
    ["miss", "Je ne l'ai pas"],
  ].concat(r.anyNew ? [["new", "Nouveautés"]] : []);
  h +=
    '<div class="chips">' +
    ch
      .map(function (c) {
        return '<button class="chip" data-f="' + c[0] + '" aria-pressed="' + (st.f === c[0]) + '">' + c[1] + "</button>";
      })
      .join("") +
    "</div>";
  var so = [
    ["prix", "Prix croissant"],
    ["cher", "Prix décroissant"],
    ["baisse", "Baisse récente"],
    ["rare", "Rareté"],
    ["cat", "Ordre du catalogue"],
  ];
  h +=
    '<div class="sortrow"><span class="sub">' +
    r.rows.length +
    " bouteille" +
    (r.rows.length > 1 ? "s" : "") +
    (r.rows.length < r.all ? " sur " + r.all : "") +
    '</span><label for="sort">Trier <select id="sort">' +
    so
      .map(function (o) {
        return '<option value="' + o[0] + '"' + (st.s === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
      })
      .join("") +
    "</select></label></div>";
  var lim = st.n > PAGE ? st.n : PAGE;
  h += r.rows.length
    ? '<div class="rows">' +
      r.rows
        .slice(0, lim)
        .map(function (x) {
          return x.html;
        })
        .join("") +
      "</div>" +
      (r.rows.length > lim
        ? '<button class="textlink more" data-more="1">Afficher les ' +
          Math.min(PAGE, r.rows.length - lim) +
          " suivantes (il en reste " +
          (r.rows.length - lim) +
          ")</button>"
        : "")
    : '<div class="empty">Aucune bouteille ne correspond' +
      (!st.fam && st.u ? " dans « " + uniLabel(st.u) + " »" : "") +
      "." +
      (!r.all && r.other
        ? '<br><button class="link" data-uni="u|">Voir ' +
          (r.other > 1 ? "les " + r.other + " résultats" : "le résultat") +
          " dans tout le catalogue</button>"
        : "") +
      "</div>";
  return h;
}

/* fiche d'une bouteille */
function ficheVid(p) {
  var s0 = sel[p[0]];
  return s0 && VAR[s0] && VAR[s0].p === p ? s0 : rowVid(p);
}
function priceCard(p, vid) {
  var s = stat(vid),
    b = bestOf(vid),
    au = aucMap()[vid] || [],
    est = VAR[vid].v[4],
    t = trendOf(vid),
    h;
  if (b) {
    var raw = b.known ? Math.round((b.price - b.ship) * 100) / 100 : b.price,
      tag =
        b.kind === "n" && s.verdict[0] === "good"
          ? '<span class="tag good">Bon prix</span>'
          : b.kind === "n" && s.verdict[0] === "high"
            ? '<span class="tag high">Cher</span>'
            : "",
      who = b.kind === "n" ? (b.k === "pw" ? "Bouteille ancienne chez " : "Bouteille neuve chez ") + b.src : "Annonce de seconde main, " + b.src,
      port = b.known
        ? b.ship === 0
          ? ", port offert."
          : " : " + euro(raw) + " et " + euro(b.ship) + " de port."
        : ". Le port n'est pas indiqué : il s'ajoute au prix.",
      cmp = "";
    if (b.kind === "n" && b.known && s.marketL) {
      var pc = Math.round((b.price / s.marketL - 1) * 100);
      cmp =
        pc <= -1
          ? '<p class="good">' + -pc + " % sous le prix médian des boutiques : " + euro(s.marketL) + ".</p>"
          : pc >= 8
            ? '<p class="bad">' + pc + " % au-dessus du prix médian des boutiques : " + euro(s.marketL) + ".</p>"
            : "<p>Proche du prix médian des boutiques : " + euro(s.marketL) + ".</p>";
    } else if (b.kind === "u") {
      var ref = s.bo ? (s.bo.land != null ? s.bo.land : s.bo.p) : null;
      if (ref && b.price < ref)
        cmp =
          '<p class="good">' +
          Math.round((1 - b.price / ref) * 100) +
          " % sous le neuf, à " +
          euro(ref) +
          (s.bo.land != null ? " livré" : " hors port") +
          ".</p>";
      else if (!ref) cmp = "<p>Introuvable neuve en boutique aujourd'hui.</p>";
    }
    h =
      '<div class="pcard"><div class="ph"><span class="lbl">Meilleur prix du jour</span>' +
      tag +
      '</div><div class="pp"><b>' +
      euro(b.price) +
      "</b><span>" +
      (b.known ? "livrée chez vous" : "port en plus") +
      "</span></div><p>" +
      esc(who) +
      port +
      (b.rl ? " Livraison en point relais possible." : "") +
      (b.when ? " Prix relevé le " + fdate(b.when) + "." : "") +
      "</p>" +
      cmp +
      '<a class="go" href="' +
      att(b.url) +
      '" target="_blank" rel="noopener">Voir l\'offre</a></div>';
  } else if (au.length) {
    var a = au.slice().sort(function (x, y) {
      return x.land - y.land;
    })[0];
    h =
      '<div class="pcard"><div class="ph"><span class="lbl">Seulement aux enchères</span></div><div class="pp"><b>' +
      euro(a.price) +
      "</b><span>offre en cours</span></div><p>Environ " +
      euro(a.land) +
      " avec les frais d'achat, port en plus. L'enchère se termine dans " +
      cd(a) +
      endTxt(a) +
      '.</p><a class="go sec" href="' +
      att(a.url) +
      '" target="_blank" rel="noopener">Voir le lot</a></div>';
  } else if (pending(p, vid))
    h =
      '<div class="pcard none"><div class="pp"><b>Prix pas encore relevés</b></div><p>' +
      (est ? "Estimée " + rng(est[0], est[1]) + ". " : "") +
      "Ajoutée au catalogue après le dernier relevé : ses prix en boutique, en seconde main et aux enchères seront cherchés au prochain relevé du matin.</p></div>";
  else
    h =
      '<div class="pcard none"><div class="pp"><b>Introuvable aujourd\'hui</b></div><p>' +
      (est ? "Estimée " + rng(est[0], est[1]) + ". " : "") +
      (cote(vid) ? "Cote aux enchères : " + euro(cote(vid).med) + " (" + coteTxt(cote(vid)) + ", hors frais). " : "") +
      (s.priced.length ? "Épuisée dans toutes les boutiques suivies, " + lastPrice(s) + ". " : "Aucune offre relevée. ") +
      "Touchez « Me prévenir » pour être averti quand elle se trouve.</p></div>";
  if (t && Math.abs(t.pct) >= 3)
    h +=
      '<div class="trend ' +
      (t.pct < 0 ? "down" : "up") +
      '">' +
      (t.pct < 0 ? "En baisse de " + -t.pct : "En hausse de " + t.pct) +
      " % depuis le " +
      fdate(t.d) +
      " (" +
      t.kind +
      " : " +
      euro(t.from) +
      " → " +
      euro(t.to) +
      ")</div>";
  return h;
}
function accRow(key, title, meta, body) {
  if (!body) return '<div class="acc off"><span><b>' + title + "</b> <span>· " + meta + "</span></span></div>";
  return (
    '<button class="acc" data-dt="' +
    key +
    '" aria-expanded="' +
    !!open[key] +
    '"><span><b>' +
    title +
    "</b> <span>· " +
    meta +
    "</span></span>" +
    chev(open[key]) +
    "</button>" +
    (open[key] ? '<div class="accb">' + body + "</div>" : "")
  );
}
function offersHtml(p, vid) {
  var s = stat(vid),
    us = usedMap()[vid] || [],
    au = aucMap()[vid] || [],
    so = soldMap()[vid] || [],
    v = VAR[vid].v,
    kn = "fo|n|" + vid,
    km = "fo|m|" + vid,
    nb = "";
  if (s.X.length) {
    var more = s.X.length - 3;
    nb =
      vendNew(vid, open[km] ? 0 : 3) +
      (more > 0
        ? '<button class="textlink" data-dt="' + km + '">' + (open[km] ? "Réduire la liste" : "Voir les " + more + " autres boutiques") + "</button>"
        : "");
  } else {
    var w = (v[3] || []).filter(function (k) {
      return SITES[k];
    });
    if (w.length)
      nb =
        '<div class="sub" style="padding:6px 0">Absente des boutiques suivies. Où chercher : ' +
        w
          .map(function (k) {
            return '<a href="' + att(SITES[k][1]) + '" target="_blank" rel="noopener">' + esc(SITES[k][0]) + "</a>";
          })
          .join(", ") +
        ".</div>";
  }
  var bo = s.bo ? (s.bo.land != null ? s.bo.land : s.bo.p) : null;
  var h = '<div class="accs">';
  h += accRow(kn, "Boutiques", s.av.length ? s.av.length + " en stock, dès " + euro(bo) : s.X.length ? "épuisée partout" : "aucune", nb);
  h += accRow(
    "fo|u|" + vid,
    "Seconde main",
    us.length ? us.length + " annonce" + (us.length > 1 ? "s" : "") + ", dès " + euro(us[0].land) : "aucune annonce",
    us.length ? vendUsed(vid) + '<div class="sub" style="padding:6px 0">Demandez des photos du dos, du bouchon et du niveau avant d\'acheter.</div>' : "",
  );
  h += accRow(
    "fo|a|" + vid,
    "Enchères",
    au.length
      ? au.length + " en cours, fin dans " + cd(au[0])
      : so.length
        ? "aucune en cours, " + so.length + " vente" + (so.length > 1 ? "s" : "") + " passée" + (so.length > 1 ? "s" : "")
        : "aucune en cours",
    au.length || so.length ? vendAuc(vid) : "",
  );
  h += coteHtml(p, vid);
  return h + "</div>";
}
function myBottleHtml(p, vid) {
  var q = own[vid] || 0,
    o = orders[vid],
    wh = W[p[0]],
    h = '<h2 class="lbl">Dans ma cave</h2>';
  if (o)
    h +=
      '<div class="ordbox"><div><b>En route, commandée le ' +
      fdate(o) +
      '</b><div style="font-size:13px">En attente de réception : ne la rachetez pas.</div></div><div class="btns"><button class="have" data-recv="' +
      vid +
      '">Reçue</button><button class="link" data-cancel="' +
      vid +
      '">Annuler la commande</button></div></div>';
  if (q)
    h +=
      '<div class="btls">' +
      actv(vid)
        .map(function (b) {
          return bottleRow(vid, b);
        })
        .join("") +
      '</div><div class="row"><div class="step"><button data-act="minus" data-id="' +
      vid +
      '" aria-label="Terminer une bouteille">−</button><span>×' +
      q +
      '</span><button data-act="plus" data-id="' +
      vid +
      '" aria-label="Ajouter une bouteille">+</button></div><span class="sub" style="text-align:right">+ ajoute une bouteille<br>− en termine une</span></div>';
  h +=
    '<div class="acts">' +
    (q ? "" : '<button class="have" data-act="plus" data-id="' + vid + "\">Je l'ai</button>") +
    (o ? "" : '<button class="have" data-order="' + vid + '">' + (q ? "Une autre commandée" : "Commandée") + "</button>") +
    (wh
      ? '<button class="have" data-dt="w|' + p[0] + '" aria-pressed="true">Alerte active</button>'
      : '<button class="have" data-wish="' + p[0] + '">Me prévenir</button>') +
    "</div>";
  if (wh) h += wishUI(p);
  return h;
}
/* courbe de prix, toujours visible sous le meilleur prix ; puis les ventes aux enchères passées, sur plusieurs années */
function longHtml(vid) {
  var so = (soldMap()[vid] || [])
    .filter(function (x) {
      return typeof x.p === "number" && /^\d{4}-\d\d-\d\d/.test(x.d || "");
    })
    .slice()
    .sort(function (a, b) {
      return a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
    });
  if (so.length < 3) return "";
  var T = function (d) {
      return new Date(d.slice(0, 10) + "T12:00:00").getTime();
    },
    t0 = T(so[0].d),
    t1 = T(so[so.length - 1].d);
  if (t1 - t0 < 60 * 864e5) return "";
  var ps = so.map(function (x) {
      return x.p;
    }),
    mn = Math.min.apply(0, ps),
    mx = Math.max.apply(0, ps),
    X = function (t) {
      return 6 + ((t - t0) * 288) / (t1 - t0);
    },
    Y = function (v) {
      return mx === mn ? 42 : 76 - ((v - mn) * 68) / (mx - mn);
    },
    by = {},
    g = "";
  so.forEach(function (x) {
    var y = x.d.slice(0, 4);
    (by[y] = by[y] || []).push(x);
    g += '<circle cx="' + X(T(x.d)).toFixed(1) + '" cy="' + Y(x.p).toFixed(1) + '" r="2.5" fill="#1C2B4A" fill-opacity=".35"/>';
  });
  /* une année à une seule vente ne fait pas une tendance : point seul, hors de la ligne */
  var ys = Object.keys(by)
      .filter(function (y) {
        return by[y].length > 1;
      })
      .sort(),
    pts = ys.map(function (y) {
      var l = by[y],
        m = l.reduce(function (a, x) {
          return a + T(x.d);
        }, 0);
      return (
        X(m / l.length).toFixed(1) +
        "," +
        Y(
          med(
            l.map(function (x) {
              return x.p;
            }),
          ),
        ).toFixed(1)
      );
    });
  if (pts.length > 1) g += '<polyline fill="none" stroke="#1C2B4A" stroke-width="2" stroke-linejoin="round" points="' + pts.join(" ") + '"/>';
  var mo = function (d) {
    return d.slice(5, 7) + "/" + d.slice(0, 4);
  };
  return (
    '<div style="margin-top:14px;border-top:1px solid #DDE3EA;padding-top:10px"><div class="mute" style="font-size:12px">' +
    so.length +
    " ventes aux enchères passées, de " +
    euro(mn) +
    " à " +
    euro(mx) +
    '</div><svg viewBox="0 0 300 84" width="100%" role="img" aria-label="Prix des ventes aux enchères passées">' +
    g +
    '</svg><div style="display:flex;justify-content:space-between;font-size:12px"><span>' +
    mo(so[0].d) +
    "</span><span>" +
    mo(so[so.length - 1].d) +
    '</span></div><div class="mute" style="font-size:12px;margin-top:4px">Un point = une vente, hors frais d\'acheteur.' +
    (pts.length > 1 ? " La ligne suit le prix médian des années qui ont au moins deux ventes." : "") +
    "</div></div>"
  );
}
function curveCard(vid) {
  var c = sparkHtml(vid),
    l = longHtml(vid);
  return c || l
    ? '<section style="background:#fff;border:1px solid #C9D2DC;border-radius:10px;padding:12px 16px"><h2 class="lbl" style="margin:0">Évolution du prix</h2>' + c + l + "</section>"
    : "";
}
function viewFiche() {
  var p = LAB[st.lab];
  if (!p) {
    st.view = "home";
    return viewHome();
  }
  var vid = ficheVid(p),
    v = VAR[vid].v,
    kx = "fx|" + vid,
    from = st.from === "list" ? "Retour à la liste" : st.from === "cave" ? "Ma cave" : st.from === "deals" ? "Affaires du jour" : "Accueil";
  var h = '<button class="back" data-go="back">' + I_BACK + from + "</button>";
  var wk = uni(p) === "w",
    subs = [uniName(p)];
  if (wk && ageIn(p)) subs.push(wf(p).age);
  if (p[7].length < 2 && v[1]) subs.push(v[1]);
  if (p[4]) subs.push(p[4]);
  if (p[3] > 1) subs.push(RAR[p[3]].toLowerCase());
  h +=
    "<div><h1>" +
    (W[p[0]] ? '<span class="star">★</span> ' : "") +
    esc(p[1]) +
    '</h1><div class="sub">' +
    subs.map(esc).join(" · ") +
    "</div></div>";
  h += formatsHtml(p, vid);
  h += priceCard(p, vid);
  h += curveCard(vid);
  h += '<h2 class="lbl">Toutes les offres</h2>' + offersHtml(p, vid);
  h += specsHtml(p);
  h += myBottleHtml(p, vid);
  var inf = wk ? "" : (p[5] ? "<p>" + esc(p[5]) + "</p>" : "") + infoHtml(p);
  if (inf) {
    h += '<button class="textlink" data-dt="' + kx + '">' + (open[kx] ? "Masquer" : "Repères pour dater la bouteille") + "</button>";
    if (open[kx]) h += '<div class="det">' + inf + "</div>";
  }
  return h;
}

/* Ma cave : bouteilles, alertes, relevés en magasin */
function caveRowHtml(k) {
  var x = VAR[k],
    bs = actv(k),
    n = bs.length,
    v = vprice(k),
    ys = {},
    paid = 0,
    np = 0,
    diff = 0;
  bs.forEach(function (b) {
    if (b.y) ys[b.y] = 1;
    if (b.p != null) {
      paid += b.p;
      np++;
      if (v != null) diff += v - b.p;
    }
  });
  var yl = Object.keys(ys).sort(),
    wk = uni(x.p) === "w",
    sub = [
      wk ? ageIn(x.p) : "",
      yl.length ? (yl.length > 1 ? "Mises " : "Mise ") + yl.join(", ") : wk ? "" : "Mise à saisir",
      np ? (np > 1 ? "payées " : "payée ") + euro(paid) + (np < n ? " (" + np + " sur " + n + ")" : "") : "prix payé à saisir",
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    '<button class="rw" data-go="fiche" data-arg="' +
    x.p[0] +
    '" data-vid="' +
    k +
    '"><span class="rt"><b>' +
    esc(x.p[1]) +
    (x.p[7].length > 1 ? ", " + esc(x.v[1]) : "") +
    (n > 1 ? " × " + n : "") +
    "</b><small>" +
    sub +
    "</small></span>" +
    (v != null
      ? '<span class="rp">' +
        euro(v * n) +
        (np === n && Math.abs(diff) >= 0.5
          ? '<small class="' + (diff >= 0 ? "good" : "bad") + '">' + (diff >= 0 ? "+" : "−") + euro(Math.abs(diff)) + "</small>"
          : "") +
        "</span>"
      : "") +
    "</button>"
  );
}
function caveBottlesHtml() {
  var paid = 0,
    pv = 0,
    np = 0,
    nb = 0,
    val = 0,
    keys = [],
    u = HASW ? st.cu : "";
  P.forEach(function (p) {
    if (!inUni(p, u)) return;
    p[7].forEach(function (x) {
      if (!(own[x[0]] > 0)) return;
      keys.push(x[0]);
      var pr = vprice(x[0]);
      nb += own[x[0]];
      if (pr != null) val += pr * own[x[0]];
      actv(x[0]).forEach(function (b) {
        if (b.p != null && pr != null) {
          paid += b.p;
          pv += pr;
          np++;
        }
      });
    });
  });
  var rt = Object.keys(orders).filter(function (k) {
      return VAR[k] && inUni(VAR[k].p, u);
    }),
    h = uniHtml("cu", u, "chips");
  if (u && nb)
    h +=
      '<div class="sub">' +
      nb +
      " bouteille" +
      (nb > 1 ? "s" : "") +
      (val ? ", qui valent environ <b>" + euro(val) + "</b> aujourd'hui" : "") +
      "</div>";
  if (rt.length)
    h +=
      '<h2 class="lbl" style="color:#A3271A">En route · ' +
      rt.length +
      '</h2><div class="rows">' +
      rt
        .map(function (k) {
          var x = VAR[k];
          return (
            '<div class="rw"><span class="rt"><b>' +
            esc(x.p[1]) +
            (x.p[7].length > 1 ? ", " + esc(x.v[1]) : "") +
            "</b><small>Commandée le " +
            fdate(orders[k]) +
            ' · <button class="link" style="min-height:0;font-size:13px" data-cancel="' +
            k +
            '">annuler</button></small></span><button class="have" data-recv="' +
            k +
            '">Reçue</button></div>'
          );
        })
        .join("") +
      "</div>";
  h += '<h2 class="lbl">Dans la cave</h2>';
  h += keys.length
    ? '<div class="rows">' + keys.map(caveRowHtml).join("") + "</div>"
    : '<div class="empty">' +
      (u ? "Aucune bouteille dans « " + uniLabel(u) + " » pour l'instant." : "Aucune bouteille pour l'instant.") +
      " Ouvrez la fiche d'une bouteille et touchez « Je l'ai ».</div>";
  if (np) {
    var d = Math.round((pv / paid - 1) * 100);
    h +=
      '<div class="calm" style="color:#1C2B4A">Payé <b>' +
      euro(paid) +
      "</b> pour " +
      np +
      " bouteille" +
      (np > 1 ? "s" : "") +
      ", qui valent environ <b>" +
      euro(pv) +
      "</b> aujourd'hui <span class=\"tag " +
      (d >= 0 ? "good" : "high") +
      '">' +
      (d >= 0 ? "+" : "") +
      d +
      " %</span></div>";
  } else if (keys.length) h += '<div class="calm">Ouvrez une bouteille et saisissez le prix payé pour comparer avec sa valeur du jour.</div>';
  h += caveChartHtml(u);
  var done = [];
  Object.keys(B).forEach(function (k) {
    (B[k] || []).forEach(function (b) {
      if (b.d && VAR[k] && inUni(VAR[k].p, u)) done.push([k, b]);
    });
  });
  done.sort(function (a, b) {
    return a[1].d < b[1].d ? 1 : -1;
  });
  if (done.length)
    h +=
      "<details><summary>Bouteilles terminées · " +
      done.length +
      "</summary>" +
      done
        .map(function (x) {
          var v = VAR[x[0]],
            b = x[1];
          return (
            '<div class="btl" style="margin-bottom:6px"><div class="row"><span style="font-size:14px"><b>' +
            esc(v.p[1]) +
            "</b> " +
            esc(v.v[1]) +
            (b.y ? " · mise " + esc(b.y) : "") +
            '</span><button class="link" data-bundo="' +
            x[0] +
            "|" +
            b.i +
            '">Remettre</button></div><div class="sub">Terminée le ' +
            fdate(b.d) +
            "/" +
            b.d.slice(0, 4) +
            (b.r ? ' · <span style="color:#A3271A">' + stars(b.r) + "</span>" : "") +
            (b.p != null ? " · payée " + euro(b.p) : "") +
            "</div>" +
            (b.c ? '<div style="font-size:13px">« ' + esc(b.c) + " »</div>" : "") +
            "</div>"
          );
        })
        .join("") +
      "</details>";
  return h + caveExtraHtml();
}
function caveWishesHtml() {
  var l = P.filter(function (p) {
    return W[p[0]];
  });
  if (!l.length)
    return "<div class=\"empty\">Aucune alerte pour l'instant.<br>Sur la fiche d'une bouteille, touchez « Me prévenir » : vous recevez une notification quand son prix devient intéressant ou qu'elle revient en stock.</div>";
  return (
    wishAlerts() +
    '<div class="rows">' +
    l
      .map(function (p) {
        var w = W[p[0]],
          one = w.v && VAR[w.v] && VAR[w.v].p === p ? w.v : null,
          vid = one || rowVid(p),
          b = bestOf(vid),
          hit = qOf(p) === 0 && !ordOf(p).length ? wishHit(p) : null,
          sum =
            (one ? VAR[one].v[1] : "tous les formats") +
            " · " +
            (w.m === "stock" ? "dès qu'elle est en stock" : "bon prix" + (w.t != null ? " ou sous " + euro(w.t) : ""));
        return (
          '<button class="rw" data-go="fiche" data-arg="' +
          p[0] +
          '" data-vid="' +
          vid +
          '"><span class="rt"><b>' +
          esc(p[1]) +
          "</b><small" +
          (hit ? ' class="good"' : "") +
          ">" +
          esc(hit || sum) +
          "</small></span>" +
          (b ? '<span class="rp">' + euro(b.price) + (b.known ? "" : "<small>+ port</small>") + "</span>" : '<span class="rn">Introuvable</span>') +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function viewCave() {
  var btl = 0,
    val = 0,
    nw = P.filter(function (p) {
      return W[p[0]];
    }).length;
  P.forEach(function (p) {
    p[7].forEach(function (x) {
      var q = own[x[0]] || 0;
      btl += q;
      if (q) {
        var pr = vprice(x[0]);
        if (pr != null) val += pr * q;
      }
    });
  });
  var seg = [
    ["btl", "Bouteilles"],
    ["envies", "Alertes" + (nw ? " · " + nw : "")],
    ["mag", "En magasin"],
  ];
  var h =
    '<div><h1>Ma cave</h1><div class="sub">' +
    (btl
      ? btl + " bouteille" + (btl > 1 ? "s" : "") + (val ? ", qui valent environ <b>" + euro(val) + "</b> aujourd'hui" : "")
      : "Vos bouteilles, vos alertes et vos relevés en magasin") +
    "</div></div>";
  h +=
    '<div class="seg">' +
    seg
      .map(function (s) {
        return '<button data-go="cave" data-arg="' + s[0] + '" aria-pressed="' + (st.seg === s[0]) + '">' + s[1] + "</button>";
      })
      .join("") +
    "</div>";
  return h + (st.seg === "mag" ? viewMag() : st.seg === "envies" ? caveWishesHtml() : caveBottlesHtml());
}

/* navigation : chaque écran a son adresse (#famille-vep, #bouteille-verte, #cave…) */
function hashOf() {
  return st.view === "list"
    ? st.fam
      ? "famille-" + st.fam
      : "recherche"
    : st.view === "fiche" && /^[a-z0-9-]+$/.test(st.lab)
      ? "bouteille-" + st.lab
      : st.view === "deals"
        ? "affaires"
        : st.view === "cave"
          ? st.seg === "envies"
            ? "alertes"
            : st.seg === "mag"
              ? "magasin"
              : "cave"
          : "";
}
function applyHash() {
  var h = (location.hash || "").slice(1),
    m;
  if ((m = /^famille-([a-z]+)$/.exec(h)) && FAMT[m[1]]) {
    st.view = "list";
    st.fam = m[1];
  } else if (h === "recherche") {
    st.view = "list";
    st.fam = "";
  } else if ((m = /^bouteille-([a-z0-9-]+)$/.exec(h)) && LAB[m[1]]) {
    if (st.view !== "fiche") st.from = st.view;
    st.view = "fiche";
    st.lab = m[1];
  } else if (h === "affaires") st.view = "deals";
  else if (h === "cave" || h === "alertes" || h === "magasin") {
    st.view = "cave";
    st.seg = h === "alertes" ? "envies" : h === "magasin" ? "mag" : "btl";
  } else st.view = "home";
}
function syncHash() {
  try {
    var h = hashOf();
    if ((location.hash || "").slice(1) !== h) {
      location.hash = h;
      HN++;
    }
  } catch (e) {}
}
function go(view, arg, vid) {
  if (view === "fiche") {
    if (!LAB[arg]) return;
    if (st.view !== "fiche") st.from = st.view;
    st.lab = arg;
    if (vid && VAR[vid] && VAR[vid].p === LAB[arg]) sel[arg] = vid;
    else delete sel[arg];
  } else if (view === "list") {
    st.fam = FAMT[arg] ? arg : "";
    st.q = "";
    st.f = "";
  } else if (view === "cave") st.seg = arg === "envies" || arg === "mag" ? arg : "btl";
  else if (view === "home") {
    st.q = "";
    st.fam = "";
    st.f = "";
  } else if (view !== "deals") view = "home";
  st.view = view;
  syncHash();
  render();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", function () {
  if ((location.hash || "").slice(1) === hashOf()) return;
  applyHash();
  render();
  window.scrollTo(0, st.view === "list" ? SY : 0);
});

/* affichage */
function navSync() {
  document.querySelectorAll("nav button").forEach(function (b) {
    b.setAttribute("aria-current", String((b.dataset.go === "cave") === (st.view === "cave")));
  });
}
function render() {
  var h =
    st.view === "list" ? viewList() : st.view === "fiche" ? viewFiche() : st.view === "cave" ? viewCave() : st.view === "deals" ? viewDeals() : viewHome();
  var q = document.getElementById("q"),
    foc = q && document.activeElement === q,
    pos = foc ? q.selectionStart : 0;
  document.getElementById("app").innerHTML = h + '<div class="sub" id="syncmsg" style="font-size:12px;text-align:center">' + esc(syncMsg) + "</div>";
  navSync();
  if (foc) {
    var n = document.getElementById("q");
    if (n) {
      n.focus();
      try {
        n.setSelectionRange(pos, pos);
      } catch (e) {}
    }
  }
}
document.addEventListener("click", function (e) {
  var t;
  if ((t = e.target.closest("[data-go]"))) {
    if (st.view === "list") SY = window.scrollY;
    if (t.dataset.go === "back") {
      var manual = function () {
        st.view = st.from && st.from !== "fiche" ? st.from : "home";
        syncHash();
        render();
        window.scrollTo(0, st.view === "list" ? SY : 0);
      };
      if (HN > 0 && (location.hash || "").slice(1) === hashOf()) {
        /* la fiche a été ouverte d'ici : on recule d'un cran, et si rien ne bouge on revient à la main */
        var was = location.hash;
        HN--;
        try {
          history.back();
          setTimeout(function () {
            if (location.hash === was && st.view === "fiche") manual();
          }, 300);
          return;
        } catch (x) {}
      }
      manual();
      return;
    }
    if (t.dataset.go === "list" || t.dataset.go === "home") {
      st.wp = t.dataset.go === "list" && t.dataset.arg === "whisky" ? t.dataset.wp || "" : "";
      st.wr = "";
      st.n = 0;
    }
    go(t.dataset.go, t.dataset.arg, t.dataset.vid);
    return;
  }
  if ((t = e.target.closest("[data-wp]"))) {
    st.wp = t.dataset.wp;
    st.wr = "";
    st.n = 0;
    render();
    return;
  }
  if ((t = e.target.closest("[data-wr]"))) {
    st.wr = t.dataset.wr;
    st.n = 0;
    render();
    return;
  }
  if ((t = e.target.closest("[data-more]"))) {
    st.n = (st.n > PAGE ? st.n : PAGE) + PAGE;
    render();
    return;
  }
  if ((t = e.target.closest("[data-uni]"))) {
    var un = t.dataset.uni.split("|");
    if (un[0] === "u" || un[0] === "cu") st[un[0]] = un[1] === "c" || un[1] === "w" ? un[1] : "";
    st.n = 0;
    render();
    return;
  }
  if ((t = e.target.closest("[data-f]"))) {
    st.f = t.dataset.f;
    st.n = 0;
    render();
    return;
  }
  if ((t = e.target.closest("[data-sel]"))) {
    var a = t.dataset.sel.split("|");
    sel[a[0]] = a[1];
    render();
    return;
  }
  if ((t = e.target.closest("[data-dt]"))) {
    open[t.dataset.dt] = !open[t.dataset.dt];
    render();
    return;
  }
  if ((t = e.target.closest("[data-order]"))) {
    orders[t.dataset.order] = today();
    saveOrders();
    render();
    return;
  }
  if ((t = e.target.closest("[data-cancel]"))) {
    delete orders[t.dataset.cancel];
    saveOrders();
    render();
    return;
  }
  if ((t = e.target.closest("[data-export]"))) {
    exportCave();
    return;
  }
});
try {
  if (window.claude && window.claude.use)
    window.claude
      .use("downloads")
      .then(function (d) {
        DL = d || null;
      })
      .catch(function () {});
} catch (e) {}
/* une nouvelle version recharge la page : on garde l'écran, les filtres et ce qui était déplié */
function hotState() {
  return { st: st, open: open, sel: sel, md: { vid: MD.vid, p: MD.p, m: MD.m, c: MD.c } };
}
function boot(d) {
  try {
    if (d && d.st) {
      ["view", "fam", "q", "f", "s", "lab", "seg", "from", "u", "cu", "wp", "wr"].forEach(function (k) {
        if (typeof d.st[k] === "string") st[k] = d.st[k];
      });
      if (typeof d.st.n === "number" && d.st.n > 0 && d.st.n < 5000) st.n = d.st.n;
      ["u", "cu"].forEach(function (k) {
        if (st[k] !== "c" && st[k] !== "w") st[k] = "";
      });
      if (["home", "list", "fiche", "cave", "deals"].indexOf(st.view) < 0) st.view = "home";
      if (st.view === "fiche" && !LAB[st.lab]) st.view = "home";
      if (d.open && typeof d.open === "object")
        Object.keys(d.open).forEach(function (k) {
          open[k] = !!d.open[k];
        });
      if (d.sel && typeof d.sel === "object")
        Object.keys(d.sel).forEach(function (k) {
          if (VAR[d.sel[k]]) sel[k] = d.sel[k];
        });
      if (d.md) {
        if (VAR[d.md.vid]) MD.vid = d.md.vid;
        ["p", "m", "c"].forEach(function (k) {
          if (typeof d.md[k] === "string") MD[k] = d.md[k];
        });
      }
    } else if (location.hash) applyHash();
  } catch (e) {}
  syncHash();
  render();
}

/* ===== Mises par année (version 19) =====
   Une variante « <format>_<année> » est une mise de ce format : elle n'a pas de bouton à elle,
   on la choisit dans la liste « Mise » sous les formats. */
var YALIAS = { tau20: ["tau70", 2020], tau21: ["tau70", 2021], c70_2019: ["c70", 2019], c70_2020: ["c70", 2020] };
function yearKid(p, x) {
  var a = YALIAS[x[0]];
  if (a) return { b: a[0], y: a[1] };
  var m = /^(.+)_(\d{4})$/.exec(x[0]);
  if (m && p[7].some(function (z) { return z[0] === m[1]; })) return { b: m[1], y: +m[2] };
  return null;
}
function baseOf(p, vid) {
  var x = VAR[vid] && VAR[vid].v,
    k = x ? yearKid(p, x) : null;
  return k ? k.b : vid;
}
function fmtLabel(t) {
  return String(t).replace(/,\s*mise (courante|récente)$/i, "").replace(/\s*\(mise \d{4}\)$/i, "");
}
function fmtBadge(id) {
  var n = own[id] || 0;
  return orders[id] ? "<i>en route</i>" : n ? "<i>×" + n + "</i>" : isNew(id) ? "<i>nouveau</i>" : "";
}
function miseSuffix(id) {
  var n = own[id] || 0,
    b = bestOf(id);
  var ct = b ? null : cote(id);
  return (b ? " · " + euro(b.price) : ct ? " · adjugée " + euro(ct.med) : "") + (orders[id] ? " · en route" : n ? " · ×" + n + " en cave" : "");
}
function formatsHtml(p, vid) {
  var kids = {},
    bases = p[7].filter(function (x) {
      var k = yearKid(p, x);
      if (k) {
        (kids[k.b] = kids[k.b] || []).push({ x: x, y: k.y });
        return false;
      }
      return true;
    }),
    cur = baseOf(p, vid),
    h = "";
  if (bases.length > 1) {
    var k = "fm|" + p[0],
      all = bases.length <= 6 || open[k],
      shown = all
        ? bases
        : bases.filter(function (x, i) {
            return i < 4 || x[0] === cur;
          });
    h +=
      '<div class="fmts">' +
      shown
        .map(function (x) {
          var ks = kids[x[0]] || [],
            sub = ks.filter(function (z) { return own[z.x[0]] || orders[z.x[0]]; }).length;
          return (
            '<button class="fmt" data-sel="' + p[0] + "|" + x[0] + '" aria-pressed="' + (x[0] === cur) + '">' +
            esc(ks.length ? fmtLabel(x[1]) : x[1]) +
            (fmtBadge(x[0]) || (sub ? "<i>en cave</i>" : "")) +
            "</button>"
          );
        })
        .join("") +
      (bases.length > 6 ? '<button class="fmt more" data-dt="' + k + '">' + (open[k] ? "Réduire" : "+ " + (bases.length - shown.length)) + "</button>" : "") +
      "</div>";
  }
  var ks = (kids[cur] || []).slice().sort(function (a, b) { return b.y - a.y; });
  if (ks.length) {
    var m = /mise (\d{4}|courante|récente)/i.exec(VAR[cur].v[1]),
      bl = m ? "Mise " + m[1] : "Année non précisée";
    h +=
      '<label class="mises">Mise <select data-selv="' + p[0] + '" aria-label="Année de mise">' +
      '<option value="' + cur + '"' + (vid === cur ? " selected" : "") + ">" + esc(bl) + miseSuffix(cur) + "</option>" +
      ks
        .map(function (z) {
          return '<option value="' + z.x[0] + '"' + (z.x[0] === vid ? " selected" : "") + ">" + z.y + miseSuffix(z.x[0]) + "</option>";
        })
        .join("") +
      "</select></label>";
  }
  return h;
}

/* ===== Whiskies (version 20) =====
   Une étiquette de catégorie « whisky » porte sa fiche en 9e position de sa ligne du catalogue :
   {dist, pays, region, type, age, fut}. La catégorie affichée, Chartreuse ou Whisky, se déduit de là.
   Le filtre Tout / Chartreuse / Whisky vaut pour l'accueil et la recherche (st.u) et pour la cave (st.cu).
   Une estimation peut porter en 4e position le prix retenu pour la valeur de la bouteille. */
var UNIS = [
    ["", "Tout"],
    ["c", "Chartreuse"],
    ["w", "Whisky"],
  ],
  HASW = P.some(function (p) {
    return p[2] === "whisky";
  }),
  PH = {
    "": HASW ? "Verte, VEP, Tarragone, Lagavulin…" : "Verte, VEP, génépi, Tarragone…",
    c: "Verte, VEP, génépi, Tarragone…",
    w: "Lagavulin, Yamazaki, Nikka…",
  },
  _WK = null;
function uni(p) {
  return p[2] === "whisky" ? "w" : "c";
}
/* grand catalogue de whiskies : pays mis en avant, pages de 60 lignes */
var PAGE = 60,
  WTOP = ["Écosse", "Irlande", "Japon", "États-Unis", "France"],
  WREG = ["Islay", "Speyside", "Highlands", "Îles", "Lowlands", "Campbeltown"],
  HASWK = P.some(function (p) {
    return p[8] && p[8].wk;
  });
function wpLabel(c) {
  return c === "*" ? "Reste du monde" : c;
}
function wpOf(p) {
  var c = wf(p).pays || "";
  return WTOP.indexOf(c) >= 0 ? c : "*";
}
function wCount(l) {
  var n = {};
  l.forEach(function (p) {
    var c = wpOf(p);
    n[c] = (n[c] || 0) + 1;
  });
  return n;
}
function wpIn(p) {
  if (wpOf(p) !== st.wp) return false;
  return !(st.wp === "Écosse" && st.wr) || wf(p).region === st.wr;
}
function wpChips() {
  var h =
    '<div class="chips" role="group" aria-label="Pays">' +
    [""]
      .concat(WTOP, ["*"])
      .map(function (c) {
        return '<button class="chip" data-wp="' + esc(c) + '" aria-pressed="' + (st.wp === c) + '">' + (c ? esc(wpLabel(c)) : "Tous pays") + "</button>";
      })
      .join("") +
    "</div>";
  if (st.wp === "Écosse")
    h +=
      '<div class="chips" role="group" aria-label="Région">' +
      [""]
        .concat(WREG)
        .map(function (c) {
          return '<button class="chip" data-wr="' + esc(c) + '" aria-pressed="' + (st.wr === c) + '">' + (c || "Toutes régions") + "</button>";
        })
        .join("") +
      "</div>";
  return h;
}
function uniName(p) {
  return uni(p) === "w" ? "Whisky" : "Chartreuse";
}
function uniLabel(u) {
  return u === "w" ? "Whisky" : u === "c" ? "Chartreuse" : "Tout";
}
function inUni(p, u) {
  return !u || uni(p) === u;
}
function wf(p) {
  return p[8] && typeof p[8] === "object" ? p[8] : {};
}
/* l'âge, quand le nom ne le donne pas déjà */
function ageIn(p) {
  var age = String(wf(p).age || ""),
    m = /\d+/.exec(age);
  return m && norm(p[1]).indexOf(m[0]) < 0 ? age : "";
}
function rowLead(p, v) {
  var a = [];
  /* le pays d'un whisky, sauf dans la liste d'un seul pays où il est déjà dans le titre */
  if (uni(p) === "w" && wf(p).pays && !(st.view === "list" && st.wp && st.wp !== "*")) a.push(wf(p).pays);
  if (uni(p) === "w" && ageIn(p)) a.push(ageIn(p));
  if (v[1]) a.push(v[1]);
  return a.length ? esc(a.join(" · ")) + " · " : "";
}
/* le texte dans lequel on cherche une bouteille */
function hay(p) {
  var f = wf(p);
  return norm(
    [p[1], p[5]]
      .concat(
        p[7].map(function (v) {
          return v[1];
        }),
      )
      .concat(uni(p) === "w" ? ["whisky", f.dist, f.pays, f.region, f.type, f.age] : [])
      .join(" "),
  );
}
/* mots qui signalent un whisky dans l'intitulé d'une annonce : le nom des distilleries du catalogue */
function wkeys() {
  if (_WK) return _WK;
  var l = [];
  P.forEach(function (p) {
    if (uni(p) !== "w" || wf(p).wk) return;
    [wf(p).dist, p[1]].forEach(function (t) {
      var k = norm(String(t || "")).split(/[^a-z0-9]+/)[0];
      if (k && k.length >= 5 && l.indexOf(k) < 0) l.push(k);
    });
  });
  return (_WK = l);
}
function isWhiskyName(s) {
  if (/whisk|single malt|scotch|bourbon/.test(s)) return true;
  return wkeys().some(function (k) {
    return s.indexOf(k) >= 0;
  });
}
/* entrée au catalogue depuis le dernier relevé, et encore sans aucune offre : ses prix n'ont pas été cherchés */
function pending(p, vid) {
  var a = wf(p).add;
  if (typeof a !== "string" || a < DATA.date) return false;
  return !stat(vid).X.length && !(usedMap()[vid] || []).length && !(aucMap()[vid] || []).length;
}
function uniHtml(key, cur, kind) {
  if (!HASW) return "";
  return (
    '<div class="' +
    (kind === "seg" ? "seg" : "chips") +
    '" role="group" aria-label="Catégorie">' +
    UNIS.map(function (u) {
      return (
        "<button" + (kind === "seg" ? "" : ' class="chip"') + ' data-uni="' + key + "|" + u[0] + '" aria-pressed="' + (cur === u[0]) + '">' + u[1] + "</button>"
      );
    }).join("") +
    "</div>"
  );
}
function specsHtml(p) {
  if (uni(p) !== "w") return "";
  var f = wf(p),
    rows = [
      ["Catégorie", "Whisky"],
      ["Distillerie", f.dist],
      ["Pays, région", [f.pays, f.region].filter(Boolean).join(", ")],
      ["Type", f.type],
      ["Âge", f.age],
      ["Degré", p[4]],
      ["N° de fût", f.fut],
    ];
  return (
    '<h2 class="lbl">Fiche</h2><dl class="specs">' +
    rows
      .map(function (r) {
        return "<div><dt>" + r[0] + "</dt>" + (r[1] ? "<dd>" + esc(r[1]) + "</dd>" : '<dd class="na" aria-label="non renseigné">—</dd>') + "</div>";
      })
      .join("") +
    "</dl>" +
    (p[5] ? '<div class="sub">' + esc(p[5]) + "</div>" : "")
  );
}

/* ===== Cote aux enchères par année de mise (version 21) =====
   Les adjudications (relevé du jour et historique d'adj.js) donnent une cote par référence :
   la médiane des huit ventes les plus récentes, hors frais. */
function withYear(k, name) {
  if (!k || !VAR[k]) return k;
  var y = yearOf(name),
    c = y ? k + "_" + y : null;
  return c && VAR[c] && VAR[c].p === VAR[k].p ? c : k;
}
function cote(vid) {
  var so = soldMap()[vid] || [];
  if (!so.length) return null;
  var ps = so.map(function (x) {
    return x.p;
  });
  return { n: so.length, med: Math.round(med(ps.slice(0, 8))), lo: Math.min.apply(0, ps), hi: Math.max.apply(0, ps), last: so[0].d };
}
function coteTxt(c) {
  return c.n > 1 ? c.n + " ventes, de " + euro(c.lo) + " à " + euro(c.hi) : "une seule vente" + (c.last ? ", en " + c.last.slice(0, 4) : "");
}
function coteHtml(p, vid) {
  var cur = baseOf(p, vid),
    l = [],
    n = 0;
  p[7].forEach(function (x) {
    var k = yearKid(p, x),
      c = k && k.b === cur ? cote(x[0]) : null;
    if (!c) return;
    l.push({ id: x[0], y: k.y, c: c });
    n += c.n;
  });
  if (!l.length) return "";
  l.sort(function (a, b) {
    return b.y - a.y;
  });
  return accRow(
    "fo|c|" + cur,
    "Cote par année",
    l.length + " année" + (l.length > 1 ? "s" : "") + ", " + n + " vente" + (n > 1 ? "s" : "") + " aux enchères",
    l
      .map(function (r) {
        return (
          '<button class="of ofb" data-sel="' +
          p[0] +
          "|" +
          r.id +
          '" aria-pressed="' +
          (r.id === vid) +
          '"><span>Mise ' +
          r.y +
          '<br><small class="mute">' +
          coteTxt(r.c) +
          "</small></span><span><b>" +
          euro(r.c.med) +
          "</b></span></button>"
        );
      })
      .join("") + '<div class="mute" style="font-size:12px;padding-top:6px">Prix d\'adjudication médian par année de mise, hors frais. Touchez une année pour voir ses ventes.</div>',
  );
}

/* démarrage : en dernier, une fois tout le fichier lu */
(function () {
  var hot = window.claude && window.claude.hot;
  try {
    if (hot && hot.snapshot) hot.snapshot(hotState);
  } catch (e) {}
  if (hot && hot.ready) hot.ready(boot);
  else boot((hot && hot.data) || null);
})();

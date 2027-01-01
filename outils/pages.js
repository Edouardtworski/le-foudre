#!/usr/bin/env node
/* Fabrique les pages fixes du site (une par bouteille, une par famille, plan du site) à partir des relevés.
   Usage : node outils/pages.js <dossier page/>
   Lancé par .github/workflows/pages.yml à chaque publication : ces pages ne sont pas gardées dans le dépôt.
   outils/reglages.json : « adresse » du site, et « indexable » (false = aucune page n'est proposée à Google). */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const OUT = path.resolve(process.argv[2] || "page");
const R = JSON.parse(fs.readFileSync(path.join(__dirname, "reglages.json"), "utf8"));
const BASE = R.adresse.replace(/\/?$/, "/");
const STALE = 2;                                   // comme l'appli : au-delà, un prix trop ancien n'est pas montré

/* ---------- données : mêmes fichiers et même fusion que l'appli ---------- */
const ctx = { console, setTimeout() {}, document: { addEventListener() {} } };
ctx.window = ctx;
vm.createContext(ctx);
const read = f => fs.readFileSync(path.join(OUT, f), "utf8");
for (const f of ["catalogue.js", "data.js", "adj.js", "whisky.js", "whisky-hist.js"]) vm.runInContext(read(f), ctx, { filename: f });
for (const m of read("index.html").matchAll(/<script>([\s\S]*?)<\/script>/g))
  if (/var SITES=|WKV=/.test(m[1])) vm.runInContext(m[1], ctx, { filename: "index.html" });
const { P, DATA, ADJ, SITES, WKV = {}, WKH = {}, WK } = ctx;
if (!P || !DATA || !SITES || P.length < 1000) throw new Error("données incomplètes : " + (P && P.length));
const TODAY = DATA.date;

/* ---------- outils ---------- */
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const euro = n => (n % 1 && n < 100 ? n.toFixed(2).replace(".", ",") : Math.round(n).toLocaleString("fr-FR")) + "\u00a0€";
const slug = s => s.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const date = d => { const [y, m, j] = d.slice(0, 10).split("-").map(Number); return (j === 1 ? "1er" : j) + " " + MOIS[m - 1] + " " + y; };
const days = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);
const med = a => { a = [...a].sort((x, y) => x - y); const n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };
const safe = u => (typeof u === "string" && /^https:\/\/[^\s"'<>\\]+$/.test(u) ? u : null);
const pl = (n, s) => n + " " + s + (n > 1 ? "s" : "");
const SHIP0 = { wfr: { f: 130 }, apv: { f: 150 }, ath: { f: 35 } };
function ship(k, p) {
  const s = { ...(SHIP0[k] || {}) }, d = (DATA.ship || {})[k] || {};
  for (const x of ["h", "r", "f"]) if (d[x] != null) s[x] = d[x];
  if (s.f != null && p >= s.f) return 0;
  const c = [s.h, s.r].filter(x => typeof x === "number");
  return c.length ? Math.min(...c) : null;
}
function offers(vid) {
  return (DATA.offers[vid] || []).filter(o => SITES[o[0]] && typeof o[1] === "number").map(o => {
    const s = (DATA.sites || {})[o[0]], last = s && s.last, sh = ship(o[0], o[1]);
    return { k: o[0], shop: SITES[o[0]][0], p: o[1], in: o[2] === "in" || o[2] === "low", soon: o[2] === "soon", ship: sh, land: sh == null ? null : o[1] + sh, u: safe(o[4]),
      old: !!s && (!last || days(last, TODAY) > STALE), ind: /prix indicatif/i.test(o[3] || "") };
  }).filter((o, i, l) => !o.old && !o.ind && l.findIndex(x => x.k === o.k && x.p === o.p && x.in === o.in) === i).sort((a, b) => (b.in - a.in) || ((a.land ?? a.p + 15) - (b.land ?? b.p + 15)));
}
/* ventes aux enchères, sans doublon */
const SOLD = {}, seen = new Set();
for (const a of [...ADJ, ...(DATA.sold || [])]) {
  if (!a.vid || typeof a.p !== "number" || !/^\d{4}-\d\d-\d\d/.test(a.d || "")) continue;
  const k = a.src + "|" + (a.id || a.u || a.d + a.n + a.p);
  if (seen.has(k)) continue;
  seen.add(k);
  (SOLD[a.vid] = SOLD[a.vid] || []).push(a);
}
function hist(vid) { return WKV[vid] ? WKH[WKV[vid]] || [] : (DATA.hist || {})[vid] || []; }

/* ---------- références ---------- */
const FAM = {
  gamme: ["La gamme Chartreuse", "Chartreuse Verte, Chartreuse Jaune et coffrets : la gamme courante des Pères Chartreux."],
  elixir: ["Élixirs", "L'Élixir Végétal de la Grande-Chartreuse et la Liqueur d'Élixir 1605."],
  vep: ["Chartreuse VEP", "VEP signifie « Vieillissement Exceptionnellement Prolongé » : Verte et Jaune, avec une mise par an."],
  cuvee: ["Cuvées spéciales", "Cuvées MOF, 9e Centenaire, Reine des Liqueurs, Foudre 147, Santa Tecla et autres éditions."],
  genepi: ["Génépis et liqueurs", "Génépis, gentiane, noix et liqueurs de fruits des Pères Chartreux."],
  ancien: ["Chartreuses de collection", "Tarragone, Fourvoirie et anciennes mises de Voiron."],
};
const FSLUG = { gamme: "gamme", elixir: "elixirs", vep: "vep", cuvee: "cuvees-speciales", genepi: "genepis-liqueurs", ancien: "collection" };
const clean = s => String(s || "").split(/(?<=[.!?])\s+/).filter(x => !/Vault|À vérifier|Club Passionné|collectionneur/i.test(x)).join(" ");
const refs = [];
for (const p of P) {
  const w = p[2] === "whisky", f = p[8] || {};
  if (p[0] === "wkysh") continue;                   // bouteille non identifiée
  const vars = p[7].map(v => ({ vid: v[0], name: v[1], of: offers(v[0]), sold: SOLD[v[0]] || [] }));
  const r = { id: p[0], name: p[1], cat: p[2], w, f, deg: p[4], note: clean(p[5]), vars, ref: vars.find(v => v.vid === p[6]) || vars[0] };
  r.all = vars.flatMap(v => v.of);
  r.stock = r.all.filter(o => o.in);
  r.sold = vars.flatMap(v => v.sold.map(s => ({ ...s, v }))).sort((a, b) => (a.d < b.d ? 1 : -1));
  r.full = w && /\bans\b/.test(r.name) === false && f.age && new RegExp("\\b" + parseInt(f.age) + "$").test(r.name) ? r.name + " ans" : r.name;
  if (!w && /^(VEP|Tarragone|Voiron|Fourvoirie|Verte|Jaune)\b/.test(r.full)) r.full = "Chartreuse " + r.full;
  refs.push(r);
}
const bySlug = {};
for (const r of refs) { r.slug = slug(r.full); (bySlug[(r.w ? "w/" : "c/") + r.slug] = bySlug[(r.w ? "w/" : "c/") + r.slug] || []).push(r); }
for (const l of Object.values(bySlug)) if (l.length > 1) for (const r of l) { r.slug = slug(r.full + " " + r.ref.name + " " + r.deg); r.dup = " " + [r.ref.name, r.deg].filter(Boolean).join(", "); }
const used = new Set();
for (const r of [...refs].sort((a, b) => (a.id < b.id ? -1 : 1))) { if (used.has(r.w + r.slug)) r.slug += "-" + slug(r.id).slice(-8); used.add(r.w + r.slug); }
const WREG = { Islay: 1, Speyside: 1, Highlands: 1, Lowlands: 1, Campbeltown: 1 };
for (const r of refs) {
  r.url = (r.w ? "whisky/" : "chartreuse/") + r.slug + "/";
  /* une page trop pauvre existe, mais n'est pas proposée à Google : il sanctionne les pages en série sans contenu */
  r.rich = r.w ? !!r.note || new Set(r.all.map(o => o.k)).size >= 2 : r.all.length > 0 || r.sold.length >= 3;
}

/* ---------- gabarit ---------- */
const files = [];
function write(url, html, index, mod) {
  const d = path.join(OUT, url);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, "index.html"), html);
  files.push({ url, index, mod });
}
function page({ url, title, desc, crumbs, body, index, ld = [] }) {
  const up = "../".repeat(url.split("/").length - 1);
  const list = [["Foudre & Flacons", ""], ...crumbs];
  ld = [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: list.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: BASE + u })) }, ...ld];
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${R.indexable && index ? "index,follow" : "noindex,follow"}">
<link rel="canonical" href="${BASE + url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:image" content="${BASE}logo.png">
<meta name="theme-color" content="#EEF1EA">
<link rel="icon" href="${up}marque.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}fiche.css">
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head>
<body>
<header><a href="${up}" aria-label="Foudre &amp; Flacons, accueil"><img src="${up}bandeau.svg" alt="Foudre &amp; Flacons" width="232" height="36"></a>
<nav aria-label="Rubriques"><a href="${up}chartreuse/">Chartreuse</a><a href="${up}whisky/">Whisky</a><a href="${up}#cave">Ma cave</a></nav></header>
<main>
<p class="fil">${list.slice(0, -1).map(([n, u]) => `<a href="${up + u}">${esc(u ? n : "Accueil")}</a> › `).join("")}${esc(list[list.length - 1][0])}</p>
${body}
</main>
<footer><p>L'abus d'alcool est dangereux pour la santé. À consommer avec modération.</p>
<p>Foudre &amp; Flacons ne vend rien : les prix sont relevés chez les marchands et peuvent changer après le relevé. <a href="${up}legal.html">Mentions légales</a></p></footer>
<script src="${up}fiche.js"></script>
</body>
</html>
`;
}
function offerRows(l) {
  return `<table><thead><tr><th>Boutique</th><th>Prix</th><th>Livré</th></tr></thead><tbody>${l.map(o =>
    `<tr${o.in ? "" : ' class="out"'}><td>${o.u ? `<a href="${esc(o.u)}" rel="nofollow noopener" target="_blank">${esc(o.shop)}</a>` : esc(o.shop)}${o.in ? "" : `<small>${o.soon ? "bientôt" : "épuisé"}</small>`}</td><td>${euro(o.p)}</td><td>${o.land == null ? "<small>port non relevé</small>" : euro(o.land)}</td></tr>`).join("")}</tbody></table>`;
}
function curve(h) {
  const pts = h.filter(r => typeof r[1] === "number").map(r => [new Date(r[0] + "T12:00:00Z").getTime(), r[1]]);
  if (pts.length < 5) return "";
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0], v = pts.map(x => x[1]), a = Math.min(...v), b = Math.max(...v);
  const X = t => (4 + (t - t0) * 312 / (t1 - t0 || 1)).toFixed(1), Y = p => (b === a ? 45 : 82 - (p - a) * 74 / (b - a)).toFixed(1);
  return `<figure><svg viewBox="0 0 320 90" role="img" aria-label="Prix le plus bas, de ${euro(a)} à ${euro(b)}"><polyline points="${pts.map(x => X(x[0]) + "," + Y(x[1])).join(" ")}" fill="none" stroke="#17351F" stroke-width="2" stroke-linejoin="round"/></svg>
<figcaption>Prix le plus bas relevé, hors port, du ${date(h[0][0])} au ${date(h[h.length - 1][0])} : entre ${euro(a)} et ${euro(b)}.</figcaption></figure>`;
}
const card = (r, up) => {
  const st = r.stock[0], n = new Set(r.stock.map(o => o.k)).size;
  const low = r.stock.length ? Math.min(...r.stock.map(o => o.p)) : null;
  return `<li><a href="${up}${r.url}"><b>${esc(r.full)}</b><span>${st ? `dès ${euro(low)}, ${pl(n, "boutique")}` : r.sold.length ? pl(r.sold.length, "vente") + " aux enchères" : "pas en stock"}</span></a></li>`;
};

/* ---------- fiches ---------- */
for (const r of refs) {
  const fam = r.w ? null : FAM[r.cat], up = "../../";
  const wv = r.vars.filter(v => v.of.length), lows = r.stock.map(o => o.p), shops = new Set(r.stock.map(o => o.k)).size;
  const top = v => { const o = v.of.find(x => x.in); return o.land ?? o.p + 15; };
  const dispo = wv.filter(v => v.of.some(o => o.in)).sort((x, y) => top(x) - top(y));
  const first = dispo.find(v => v.name.startsWith(r.ref.name)) || dispo[0];   // même format que la référence, la mise la moins chère
  const best = first && first.of.find(o => o.in);
  const year = r.sold.filter(s => days(s.d.slice(0, 10), TODAY) <= 365);
  let b = `<h1>${esc(r.full)} : prix et disponibilité</h1>`;
  const facts = r.w ? [["Distillerie", r.f.dist], ["Origine", [r.f.region, r.f.pays].filter(Boolean).join(", ")], ["Type", r.f.type], ["Âge", r.f.age], ["Degré", r.deg], ["Embouteilleur", r.f.emb], ["Format", r.ref.name]] : [["Famille", fam[0]], ["Degré", r.deg], ["Formats et mises suivis", String(r.vars.length)]];
  if (best) b += `<p class="chapo"><b>${esc(r.full)}</b>, ${esc(first.name)} : ${best.land == null ? `${euro(best.p)} chez ${esc(best.shop)}, hors port` : `${euro(best.land)} livré chez ${esc(best.shop)}`}, selon notre relevé du ${date(TODAY)}.${shops > 1 ? ` ${shops} boutiques en ont en stock, tous formats confondus.` : ""}</p>`.replace(", tous formats confondus", r.vars.length > 1 ? ", tous formats confondus" : "");
  else b += `<p class="chapo">Aucune des boutiques suivies n'avait <b>${esc(r.full)}</b> en stock lors de notre relevé du ${date(TODAY)}.${r.sold.length ? " La bouteille passe en revanche aux enchères : les derniers prix sont plus bas." : ""}</p>`;
  if (r.note) b += `<p>${esc(r.note)}</p>`;
  b += `<dl>${facts.filter(x => x[1]).map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>`;
  b += `<p><a class="cta" href="${up}#bouteille-${r.id}">Suivre le prix et l'ajouter à ma cave</a></p>`;
  if (wv.length) {
    b += `<h2>Où acheter ${esc(r.full)}</h2>`;
    for (const v of wv.sort((x, y) => (y === r.ref) - (x === r.ref) || y.of.filter(o => o.in).length - x.of.filter(o => o.in).length)) b += `${r.vars.length > 1 ? `<h3>${esc(v.name)}</h3>` : ""}${offerRows(v.of)}`;
    b += `<p class="note">« Livré » : prix avec le port le moins cher relevé (domicile ou point relais). Classé du moins cher au plus cher, stock d'abord.</p>`;
  }
  const c = curve(hist(r.ref.vid));
  if (c) b += `<h2>Évolution du prix${r.vars.length > 1 ? " : " + esc(r.ref.name) : ""}</h2>${c}`;
  if (r.sold.length) {
    b += `<h2>Prix aux enchères</h2><p>${r.sold.length > 1 ? `${r.sold.length} ventes suivies` : "1 vente suivie"}, la dernière le ${date(r.sold[0].d)}.${year.length >= 3 ? ` Sur les douze derniers mois : ${pl(year.length, "vente")}, de ${euro(Math.min(...year.map(s => s.p)))} à ${euro(Math.max(...year.map(s => s.p)))} selon la mise et le format.` : ""}</p>`;
    const rows = r.vars.filter(v => v.sold.length >= 3).map(v => { const l = [...v.sold].sort((x, y) => (x.d < y.d ? 1 : -1)).slice(0, 8); return [v, l]; });
    if (rows.length) b += `<table><thead><tr><th>Mise et format</th><th>Ventes</th><th>Prix médian</th></tr></thead><tbody>${rows.map(([v, l]) => `<tr><td>${esc(v.name)}</td><td>${v.sold.length}</td><td>${euro(med(l.map(x => x.p)))}</td></tr>`).join("")}</tbody></table><p class="note">Médiane des 8 dernières ventes au plus.</p>`;
    b += `<h3>Dernières ventes</h3><table class="lots"><thead><tr><th>Date</th><th>Lot</th><th>Prix</th></tr></thead><tbody>${r.sold.slice(0, 8).map(s => `<tr><td>${s.d.slice(8, 10)}/${s.d.slice(5, 7)}/${s.d.slice(0, 4)}</td><td>${esc(s.v.name)}<small>${safe(s.u) ? `<a href="${esc(s.u)}" rel="nofollow noopener" target="_blank">${esc(s.src)}</a>` : esc(s.src)}</small></td><td>${s.est ? "≈ " : ""}${euro(s.p)}</td></tr>`).join("")}</tbody></table><p class="note">Prix au marteau, hors frais d'acheteur. « ≈ » : estimé à partir du prix frais compris.</p>`;
  }
  const sib = refs.filter(x => x !== r && x.w === r.w && (r.w ? r.f.dist && x.f.dist === r.f.dist : x.cat === r.cat)).sort((x, y) => y.stock.length - x.stock.length).slice(0, 8);
  if (sib.length) b += `<h2>${r.w ? "Autres bouteilles " + esc(r.f.dist) : "Dans la même famille"}</h2><ul class="liste">${sib.map(x => card(x, up)).join("")}</ul>`;
  const crumbs = r.w ? [["Whisky", "whisky/"], ...(r.f.pays ? [[r.f.pays, "whisky/pays-" + slug(r.f.pays) + "/"]] : []), [r.full, r.url]] : [["Chartreuse", "chartreuse/"], [fam[0], "chartreuse/famille-" + FSLUG[r.cat] + "/"], [r.full, r.url]];
  const ld = lows.length ? [{ "@context": "https://schema.org", "@type": "Product", name: r.full, image: BASE + "logo.png", ...(r.note ? { description: r.note } : {}), ...(r.w && !r.f.dist ? {} : { brand: { "@type": "Brand", name: r.w ? r.f.dist : "Chartreuse" } }), offers: { "@type": "AggregateOffer", priceCurrency: "EUR", lowPrice: Math.min(...lows).toFixed(2), highPrice: Math.max(...lows).toFixed(2), offerCount: lows.length, availability: "https://schema.org/InStock" } }] : [];
  const desc = best ? `${r.full} (${first.name}) : dès ${euro(Math.min(...first.of.filter(o => o.in).map(o => o.p)))}. ${shops > 1 ? shops + " boutiques comparées" : "Prix relevé"}, port compris quand il est connu${r.sold.length ? `, et ${pl(r.sold.length, "vente")} aux enchères` : ""}.` : `${r.full} : suivi du stock dans les boutiques en ligne${r.sold.length ? ` et ${pl(r.sold.length, "vente")} aux enchères` : ""}.`;
  write(r.url, page({ url: r.url, title: `${r.full}${r.dup || ""} : prix et où l'acheter | Foudre & Flacons`, desc, crumbs, body: b, index: r.rich, ld }), r.rich, TODAY);
}

/* ---------- familles ---------- */
function listPage(url, title, h1, intro, groups, crumbs, links = "") {
  const up = "../".repeat(url.split("/").length - 1);
  const sort = l => [...l].sort((a, b) => b.stock.length - a.stock.length || a.full.localeCompare(b.full, "fr"));
  const body = `<h1>${esc(h1)}</h1><p class="chapo">${esc(intro)}</p>${links}${groups.map(([t, l, u]) => `${t ? `<h2>${u ? `<a href="${up}${u}">${esc(t)}</a>` : esc(t)}</h2>` : ""}<ul class="liste">${sort(l).map(r => card(r, up)).join("")}</ul>`).join("")}`;
  write(url, page({ url, title: title + " | Foudre & Flacons", desc: intro, crumbs, body, index: true }), true, TODAY);
}
const ch = refs.filter(r => !r.w), wh = refs.filter(r => r.w);
const fams = Object.keys(FAM).filter(c => ch.some(r => r.cat === c));
listPage("chartreuse/", "Prix des Chartreuses : toutes les bouteilles suivies", "Prix des Chartreuses", `${ch.length} Chartreuses suivies, de la Verte aux Tarragone : prix en boutique, stock et ventes aux enchères, relevés le ${date(TODAY)}.`,
  fams.map(c => [FAM[c][0], ch.filter(r => r.cat === c), "chartreuse/famille-" + FSLUG[c] + "/"]), [["Chartreuse", "chartreuse/"]]);
for (const c of fams) listPage("chartreuse/famille-" + FSLUG[c] + "/", FAM[c][0] + " : prix et disponibilité", FAM[c][0], `${FAM[c][1]} Prix relevés le ${date(TODAY)}.`, [["", ch.filter(r => r.cat === c)]], [["Chartreuse", "chartreuse/"], [FAM[c][0], "chartreuse/famille-" + FSLUG[c] + "/"]]);
const group = (l, f) => { const m = {}; for (const r of l) if (f(r)) (m[f(r)] = m[f(r)] || []).push(r); return Object.entries(m).sort((a, b) => b[1].length - a[1].length); };
const pays = group(wh, r => r.f.pays), regs = group(wh.filter(r => r.f.pays === "Écosse"), r => (WREG[r.f.region] ? r.f.region : ""));
const multi = wh.filter(r => new Set(r.stock.map(o => o.k)).size >= 3);
const nav = l => `<ul class="puces">${l.join("")}</ul>`;
listPage("whisky/", "Prix des whiskies : Écosse, Japon, France, Irlande", "Prix des whiskies", `${wh.length} whiskies suivis, prix et stock relevés le ${date(WK.date)}. Ci-dessous, ceux que l'on trouve dans au moins trois boutiques.`, [["Les plus comparables", multi]], [["Whisky", "whisky/"]],
  nav([...pays.map(([n, l]) => `<li><a href="../whisky/pays-${slug(n)}/">${esc(n)} (${l.length})</a></li>`), ...regs.map(([n, l]) => `<li><a href="../whisky/region-${slug(n)}/">${esc(n)} (${l.length})</a></li>`)]));
for (const [n, l] of pays) listPage(`whisky/pays-${slug(n)}/`, `Whiskies, ${n} : prix et stock`, `Whiskies : ${n}`, `${pl(l.length, "whisky").replace("whiskys", "whiskies")} (${n}), prix et stock relevés le ${date(WK.date)}.`, [["", l]], [["Whisky", "whisky/"], [n, `whisky/pays-${slug(n)}/`]]);
for (const [n, l] of regs) listPage(`whisky/region-${slug(n)}/`, `Whiskies ${n} (Écosse) : prix et stock`, `Whiskies ${n}`, `${pl(l.length, "whisky").replace("whiskys", "whiskies")} de la région ${n}, en Écosse. Prix et stock relevés le ${date(WK.date)}.`, [["", l]], [["Whisky", "whisky/"], ["Écosse", "whisky/pays-ecosse/"], [n, `whisky/region-${slug(n)}/`]]);

/* ---------- plan du site et réglage de l'accueil ---------- */
const idx = files.filter(f => f.index);
if (R.indexable) {
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[{ url: "", mod: TODAY }, ...idx].map(f => `<url><loc>${BASE + f.url}</loc><lastmod>${f.mod}</lastmod></url>`).join("\n")}\n</urlset>\n`);
  fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
  const h = read("index.html");
  fs.writeFileSync(path.join(OUT, "index.html"), h.replace('<meta name="robots" content="noindex">\n', ""));
}
console.log(`${files.length} pages : ${ch.length} Chartreuses, ${wh.length} whiskies, ${files.length - refs.length} familles ; ${idx.length} assez riches pour Google ; ${R.indexable ? "OUVERT à Google" : "fermé à Google (test)"}`);

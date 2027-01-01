/* Foudre & Flacons, site public : comptes et sauvegarde de la cave de chacun (Supabase).
   Chargé après app.js, dont il ne change rien : il lui fournit une « base » qui parle comme celle de la page Claude
   (collection(nom).onSnapshot, doc(chemin).set / delete) et appelle startSync() quand quelqu'un est connecté.
   Sans configuration ou sans connexion, l'appli marche comme avant : la cave reste sur l'appareil. */
(function () {
  "use strict";
  var CFG = window.FOUDRE_CONFIG || {},
    SB = null,
    USER = null,
    ROWS = { cave: {}, envies: {}, magasin: {} },
    LISTEN = {},
    started = false,
    writeSeq = 0,
    pending = 0,
    loading = false,
    TABLE = "cave_items",
    KEYS = ["chartreuse-v2", "chartreuse-bottles", "chartreuse-wish", "chartreuse-orders", "chartreuse-magasin", "chartreuse-dbmerge1", "chartreuse-dbmergeW"],
    OWNER = "foudre-compte",
    KNOWN = "foudre-deja",
    ADULT = "foudre-majeur",
    MODE = "up";
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function say(m) { try { if (typeof setMsg === "function") setMsg(m); } catch (e) {} }

  /* ---------- enregistrer l'inventaire : un vrai téléchargement ---------- */
  try {
    DL = {
      save: function (o) {
        var a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + o.data], { type: "text/csv;charset=utf-8" })), download: o.filename });
        document.body.appendChild(a); a.click(); a.remove();
        return Promise.resolve();
      },
    };
  } catch (e) {}

  /* ---------- 18 ans ---------- */
  function ageGate() {
    if (lsGet(ADULT) === "1") return;
    var g = el("div", { id: "agegate", role: "dialog", "aria-modal": "true", "aria-labelledby": "ageh" },
      '<div class="agebox"><img class="agelogo" src="logo.svg" alt="Foudre &amp; Flacons, le juste prix des spiritueux" width="230" height="219"><h2 id="ageh">Avez-vous 18 ans ou plus ?</h2>' +
      "<p>Ce site parle de spiritueux. Il est réservé aux adultes.</p>" +
      '<button class="cta" id="ageyes">Oui, j\'ai 18 ans ou plus</button><button class="textlink" id="ageno">Non</button>' +
      '<p class="evin">L\'abus d\'alcool est dangereux pour la santé. À consommer avec modération.</p></div>');
    document.body.appendChild(g);
    $("ageyes").addEventListener("click", function () { lsSet(ADULT, "1"); g.remove(); });
    $("ageno").addEventListener("click", function () { g.querySelector(".agebox").innerHTML = '<img class="agelogo" src="logo.svg" alt="Foudre &amp; Flacons, le juste prix des spiritueux" width="230" height="219"><h2>Ce site est réservé aux adultes.</h2><p>Merci de votre visite.</p>'; });
  }

  /* ---------- pied de page ---------- */
  function footer() {
    var f = el("footer", { id: "sitefoot" }, "L'abus d'alcool est dangereux pour la santé. À consommer avec modération.<br>" +
      '<a href="chartreuse/">Toutes les Chartreuses</a> · <a href="whisky/">Tous les whiskies</a><br>' +
      '<a href="legal.html">Mentions légales, confidentialité, conditions</a>');
    var nav = document.querySelector("nav");
    if (nav && nav.parentNode) nav.parentNode.insertBefore(f, nav); else document.body.appendChild(f);
  }

  /* ---------- la base de chacun ---------- */
  function check(r) { if (r && r.error) throw r.error; return r; }
  function emit(name) {
    var L = LISTEN[name];
    if (!L) return;
    var now = ROWS[name] || {}, ids = Object.keys(now), gone = (L.ids || []).filter(function (id) { return !(id in now); });
    L.ids = ids;
    try {
      L.cb({
        docs: ids.map(function (id) { return { id: id, data: function () { return JSON.parse(JSON.stringify(now[id])); } }; }),
        docChanges: function () { return gone.map(function (id) { return { type: "removed", doc: { id: id } }; }); },
        metadata: { fromCache: false },
      });
    } catch (e) {}
  }
  function fail() { Object.keys(LISTEN).forEach(function (n) { try { if (LISTEN[n].err) LISTEN[n].err(); } catch (e) {} }); }
  /* lit toutes les lignes du compte ; rien n'est appliqué si une écriture est partie entre-temps */
  function load(first) {
    if (!SB || !USER || loading || pending) return Promise.resolve();
    loading = true;
    var seq = writeSeq, out = { cave: {}, envies: {}, magasin: {} };
    function page(from) {
      return SB.from(TABLE).select("col,id,body").eq("user_id", USER.id).order("col").order("id").range(from, from + 999).then(check).then(function (r) {
        (r.data || []).forEach(function (x) { if (out[x.col]) out[x.col][x.id] = x.body; });
        return (r.data || []).length === 1000 ? page(from + 1000) : null;
      });
    }
    return page(0).then(function () {
      loading = false;
      if (seq !== writeSeq || pending) return;
      ROWS = out;
      Object.keys(LISTEN).forEach(emit);
    }, function () {
      loading = false;
      if (first) fail();
    });
  }
  /* ce que l'appli sait déjà avoir dans le compte : sert à repérer ce qui a été retiré depuis un autre appareil */
  function known(col, id, here) {
    var L = LISTEN[col];
    if (!L || !L.ids) return;
    var i = L.ids.indexOf(id);
    if (here && i < 0) L.ids.push(id);
    if (!here && i >= 0) L.ids.splice(i, 1);
  }
  function base() {
    return {
      collection: function (name) {
        return { onSnapshot: function (cb, err) { LISTEN[name] = { cb: cb, err: err, ids: null }; } };
      },
      doc: function (path) {
        var i = path.indexOf("/"), col = path.slice(0, i), id = path.slice(i + 1);
        function run(q, after) {
          writeSeq++; pending++;
          after();
          return q().then(check).then(function () { pending--; }, function (e) { pending--; throw e; });
        }
        return {
          set: function (body) {
            return run(function () {
              return SB.from(TABLE).upsert({ user_id: USER.id, col: col, id: id, body: body, updated_at: new Date().toISOString() }, { onConflict: "user_id,col,id" });
            }, function () { (ROWS[col] = ROWS[col] || {})[id] = body; known(col, id, true); });
          },
          delete: function () {
            return run(function () {
              return SB.from(TABLE).delete().eq("user_id", USER.id).eq("col", col).eq("id", id);
            }, function () { if (ROWS[col]) delete ROWS[col][id]; known(col, id, false); });
          },
        };
      },
    };
  }
  function wipeLocal() { KEYS.forEach(lsDel); }
  function begin(user) {
    USER = user;
    var prev = lsGet(OWNER);
    if (prev && prev !== user.id) {
      /* un autre compte a servi sur cet appareil : on ne mélange pas les caves */
      wipeLocal(); lsSet(OWNER, user.id); location.reload();
      return;
    }
    lsSet(OWNER, user.id);
    lsSet(KNOWN, "1");
    bar();
    if (started) return;
    started = true;
    try { startSync(base()); } catch (e) { started = false; return; }
    load(true);
  }
  function refresh() { if (started && document.visibilityState !== "hidden") load(false); }

  /* ---------- barre et fenêtre du compte ---------- */
  function bar() {
    var b = $("acct");
    if (!b) return;
    b.innerHTML = USER
      ? '<span class="who">' + esc(USER.email || "Mon compte") + '</span><button class="textlink" type="button" data-acct="open">Mon compte</button>'
      : '<span class="who">Ma cave reste sur cet appareil.</span><button class="textlink" type="button" data-acct="open">' + (lsGet(KNOWN) === "1" ? "Se connecter" : "Créer un compte") + "</button>";
  }
  function dlg() {
    var d = $("acctdlg");
    if (d) return d;
    d = el("dialog", { id: "acctdlg", "aria-labelledby": "accth" });
    document.body.appendChild(d);
    d.addEventListener("click", function (e) { if (e.target === d) close(); });
    return d;
  }
  function close() { var d = dlg(); try { d.close(); } catch (e) { d.removeAttribute("open"); } }
  function show(html) {
    var d = dlg();
    d.innerHTML = '<button class="x" type="button" data-acct="close" aria-label="Fermer">×</button>' + html + '<p class="amsg" id="amsg" role="status"></p>';
    if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute("open", ""); } }
  }
  function amsg(m, bad) { var e = $("amsg"); if (e) { e.textContent = m; e.className = "amsg" + (bad ? " bad" : ""); } }
  function formIn(mode) {
    var m0 = ($("amail") || {}).value || "", p0 = ($("apass") || {}).value || "";
    MODE = mode || (lsGet(KNOWN) === "1" ? "in" : "up");
    var up = MODE === "up";
    show('<h2 id="accth">Mon compte</h2>' +
      '<div class="tabs"><button type="button" class="tab' + (up ? " on" : "") + '" data-acct="tab-up" aria-pressed="' + up + '">Créer un compte</button>' +
      '<button type="button" class="tab' + (up ? "" : " on") + '" data-acct="tab-in" aria-pressed="' + !up + '">Se connecter</button></div>' +
      '<p class="sub">' + (up ? "Un compte garde votre cave et vos alertes, et les retrouve sur tous vos appareils." : "Retrouvez votre cave et vos alertes sur cet appareil.") + "</p>" +
      '<form id="aform" novalidate><div class="field"><label for="amail">Adresse e-mail</label>' +
      '<input id="amail" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false"></div>' +
      '<div class="field"><label for="apass">Mot de passe' + (up ? " <small>(8 caractères ou plus)</small>" : "") + "</label>" +
      '<span class="pw"><input id="apass" type="password" autocomplete="' + (up ? "new-password" : "current-password") + '">' +
      '<button class="textlink" type="button" data-acct="eye">Afficher</button></span></div>' +
      (up ? '<label class="chk"><input id="a18" type="checkbox"><span>J\'ai 18 ans ou plus et j\'accepte les <a href="legal.html#conditions" target="_blank" rel="noopener">conditions d\'utilisation</a></span></label>' : "") +
      '<button class="cta" type="submit" data-acct="' + (up ? "up" : "in") + '">' + (up ? "Créer mon compte" : "Se connecter") + "</button>" +
      (up ? "" : '<button class="textlink" type="button" data-acct="forgot">Mot de passe oublié</button>') + "</form>");
    if (m0) $("amail").value = m0;
    if (p0) $("apass").value = p0;
  }
  function formMe() {
    show('<h2 id="accth">Mon compte</h2><p class="sub">Connecté : <b>' + esc(USER.email || "") + "</b>. Votre cave et vos alertes sont sauvegardées.</p>" +
      '<button class="cta" type="button" data-acct="out">Se déconnecter</button>' +
      '<button class="textlink danger" type="button" data-acct="del">Supprimer mon compte et mes données</button>');
  }
  function formNew() {
    show('<h2 id="accth">Nouveau mot de passe</h2><form id="aform" novalidate><label>Nouveau mot de passe (8 caractères ou plus)<input id="apass" type="password" autocomplete="new-password" minlength="8" required></label>' +
      '<button class="cta" type="submit" data-acct="newpass">Enregistrer</button></form>');
  }
  function creds(up) {
    var em = $("amail"), pw = $("apass");
    var m = ((em || {}).value || "").trim(), p = (pw || {}).value || "";
    function bad(t, f) { amsg(t, 1); try { if (f) f.focus(); } catch (e) {} return null; }
    if (!m) return bad("Écrivez votre adresse e-mail dans la première case.", em);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) return bad("Cette adresse e-mail est incomplète.", em);
    if (!p) return bad(up ? "Choisissez un mot de passe (8 caractères ou plus)." : "Écrivez votre mot de passe.", pw);
    if (up && p.length < 8) return bad("Mot de passe trop court : 8 caractères ou plus.", pw);
    if (up && !($("a18") || {}).checked) return bad("Cochez la case : le site est réservé aux adultes.", null);
    return { email: m, password: p };
  }
  function here() { return location.origin + location.pathname; }
  function why(e) {
    var m = String((e && e.message) || e || "");
    if (/invalid login/i.test(m)) return "E-mail ou mot de passe incorrect.";
    if (/not authorized/i.test(m)) return "Pendant le test, seule l'adresse e-mail du propriétaire du site peut créer un compte.";
    if (/signups? not allowed|signup is disabled/i.test(m)) return "La création de compte est fermée pour l'instant.";
    if (/security purposes|only request this after/i.test(m)) return "Patientez une minute avant de réessayer.";
    if (/failed to fetch|networkerror|load failed/i.test(m)) return "Pas de connexion : réessayez dans un instant.";
    if (/email/i.test(m) && /invalid/i.test(m)) return "Adresse e-mail refusée : vérifiez-la.";
    if (/already registered|already exists/i.test(m)) return "Un compte existe déjà avec cette adresse : connectez-vous.";
    if (/not confirmed/i.test(m)) return "Adresse pas encore confirmée : ouvrez le lien reçu par e-mail.";
    if (/rate limit|too many/i.test(m)) return "Trop d'essais : réessayez dans quelques minutes.";
    if (/password/i.test(m)) return "Mot de passe refusé : choisissez-en un plus long.";
    return "Cela n'a pas marché" + (m ? " (" + m.slice(0, 90) + ")" : "") + ". Réessayez dans un instant.";
  }
  function act(a) {
    var c;
    if (a === "open") return USER ? formMe() : formIn();
    if (a === "tab-up" || a === "tab-in") return formIn(a === "tab-up" ? "up" : "in");
    if (a === "eye") {
      var f = $("apass"), b = document.querySelector('[data-acct="eye"]');
      if (f) { f.type = f.type === "password" ? "text" : "password"; if (b) b.textContent = f.type === "password" ? "Afficher" : "Masquer"; }
      return;
    }
    if (a === "close") return close();
    if (!SB) return;
    if (a === "in") {
      if (!(c = creds(false))) return;
      amsg("Connexion…");
      SB.auth.signInWithPassword(c).then(check).then(function () { close(); }, function (e) { amsg(why(e), 1); });
    } else if (a === "up") {
      if (!(c = creds(true))) return;
      amsg("Création du compte…");
      SB.auth.signUp({ email: c.email, password: c.password, options: { emailRedirectTo: here() } }).then(check).then(function (r) {
        var u = r.data && r.data.user;
        if (r.data && r.data.session) return close();
        if (u && u.identities && !u.identities.length) return amsg("Un compte existe déjà avec cette adresse : touchez « Se connecter ».", 1);
        lsSet(KNOWN, "1");
        amsg("Presque fini : ouvrez le lien envoyé à " + c.email + " pour confirmer votre compte. Regardez aussi dans les courriers indésirables.");
      }, function (e) { amsg(why(e), 1); });
    } else if (a === "forgot") {
      var m = (($("amail") || {}).value || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) return amsg("Écrivez d'abord votre adresse e-mail dans la première case.", 1);
      SB.auth.resetPasswordForEmail(m, { redirectTo: here() }).then(check).then(function () { amsg("Si un compte existe, un e-mail vient de partir pour choisir un nouveau mot de passe."); }, function (e) { amsg(why(e), 1); });
    } else if (a === "newpass") {
      var p = ($("apass") || {}).value || "";
      if (p.length < 8) return amsg("Mot de passe : 8 caractères ou plus.", 1);
      SB.auth.updateUser({ password: p }).then(check).then(function () { amsg("Mot de passe enregistré."); setTimeout(close, 900); }, function (e) { amsg(why(e), 1); });
    } else if (a === "out") {
      amsg("Déconnexion…");
      SB.auth.signOut().then(function () { wipeLocal(); lsDel(OWNER); location.reload(); }, function () { wipeLocal(); lsDel(OWNER); location.reload(); });
    } else if (a === "del") {
      if (!window.confirm("Supprimer définitivement votre compte, votre cave et vos alertes ?")) return;
      amsg("Suppression…");
      SB.rpc("supprimer_mon_compte").then(check).then(function () {
        return SB.auth.signOut().then(function () {}, function () {});
      }).then(function () { wipeLocal(); lsDel(OWNER); location.reload(); }, function () { amsg("La suppression n'a pas marché. Écrivez-nous (voir les mentions légales).", 1); });
    }
  }

  /* ---------- démarrage ---------- */
  function init() {
    footer();
    ageGate();
    var ok = CFG.url && CFG.cle && window.supabase && typeof window.supabase.createClient === "function" && typeof startSync === "function";
    if (!ok) return;
    var app = $("app");
    if (app && app.parentNode) app.parentNode.insertBefore(el("div", { id: "acct" }), app);
    document.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest("[data-acct]");
      if (!t) return;
      if (t.type !== "submit") e.preventDefault();
      if (t.type !== "submit") act(t.dataset.acct);
    });
    document.addEventListener("submit", function (e) {
      if (e.target.id !== "aform") return;
      e.preventDefault();
      var b = e.target.querySelector('[type="submit"]');
      act(b ? b.dataset.acct : "in");
    });
    try {
      SB = window.supabase.createClient(CFG.url, CFG.cle, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    } catch (e) { SB = null; return; }
    bar();
    SB.auth.onAuthStateChange(function (ev, session) {
      if (ev === "PASSWORD_RECOVERY") { formNew(); return; }
      if (session && session.user) begin(session.user);
      else if (USER && ev === "SIGNED_OUT") { USER = null; bar(); }
    });
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    setInterval(refresh, 5 * 60 * 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

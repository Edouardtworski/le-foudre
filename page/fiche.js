/* Pages fixes : question des 18 ans (même réponse gardée que dans l'appli). Le texte de la page reste lisible par Google. */
(function () {
  "use strict";
  var K = "foudre-majeur", me = document.currentScript, base = me ? me.src.replace(/fiche\.js.*$/, "") : "";
  try { if (localStorage.getItem(K) === "1") return; } catch (e) {}
  var g = document.createElement("div");
  g.id = "age";
  g.setAttribute("role", "dialog");
  g.setAttribute("aria-modal", "true");
  g.setAttribute("aria-labelledby", "ageh");
  g.innerHTML = '<div><img src="' + base + 'logo.svg" alt="Foudre &amp; Flacons"><h2 id="ageh">Avez-vous 18 ans ou plus ?</h2><p>Ce site parle de spiritueux. Il est réservé aux adultes.</p><button type="button">Oui, j\'ai 18 ans ou plus</button><button type="button">Non</button><small>L\'abus d\'alcool est dangereux pour la santé. À consommer avec modération.</small></div>';
  document.body.appendChild(g);
  document.body.style.overflow = "hidden";
  var b = g.querySelectorAll("button");
  b[0].addEventListener("click", function () { try { localStorage.setItem(K, "1"); } catch (e) {} g.remove(); document.body.style.overflow = ""; });
  b[1].addEventListener("click", function () { g.firstChild.innerHTML = "<h2>Ce site est réservé aux adultes.</h2><p>Merci de votre visite.</p>"; });
})();

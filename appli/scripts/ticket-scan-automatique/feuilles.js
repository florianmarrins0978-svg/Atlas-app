// Les feuilles de la prise d'un ticket, dans la planche du scan automatique
// (`appli/soignee/ticket-scan-automatique.html`), insérées par `composer.mjs`
// après le code de l'appli assemblé depuis `src/` (`window.CodeDeLAppli`).
//
// Les feuilles sont les VRAIES, figées dans l'appli par `figer.mjs` (« Les
// quatre coins », « Le ticket gardé », « Photo floue ») : ce fichier ne fait
// que les rendre vivantes. Ce qui s'y calcule passe par le code de l'appli
// (`lirePhotoDuTicket`, `ticketSurSesCoins`, `estUnPdf`).
//
// Recopié de `src/`, et qui en partira au codage : l'aiguillage d'`aiguiller`
// et `coinsParDefaut` (`PriseDuTicket.tsx`, non exportés), et les gestes des
// coins (`CoinsAuDoigt`, même fichier), redessinés ici sur la feuille figée.
// Au codage, le viseur appelle la vraie prise : rien de ceci n'y entre.
(() => {
  "use strict";
  const R = window.CodeDeLAppli;
  const $ = (s) => document.querySelector(s);

  const feuilles = {
    choix: $("#feuille-choix"),
    coins: $("#feuille-coins"),
    garde: $("#feuille-garde"),
    floue: $("#feuille-floue"),
  };
  const fichier = $("#prise-fichier");
  fichier.accept = R.ACCEPT_PHOTOS_OU_PDF;

  /** Où l'on revient par « Reprendre la photo » : le viseur, ou la prise d'avant. */
  let origine = "photo";
  /** La photo lue, ses coins, et ce que l'appli en a tiré. */
  let etat = null;

  const direPlanche = (t) => {
    const d = document.querySelector(".planche-dit");
    if (!d) return;
    d.textContent = t;
    d.classList.add("visible");
    clearTimeout(direPlanche.m);
    direPlanche.m = setTimeout(() => d.classList.remove("visible"), 3600);
  };

  function montrer(nom) {
    Object.entries(feuilles).forEach(([n, f]) => (f.hidden = n !== nom));
  }
  const fermer = () => montrer(null);

  /** Une image prête, à la largeur de la feuille : `Apercu`, dans l'appli. */
  function peindre(ici, toile) {
    if (!ici || !toile) return;
    const e = Math.min(1, 900 / Math.max(toile.width, toile.height));
    ici.width = Math.round(toile.width * e);
    ici.height = Math.round(toile.height * e);
    ici.getContext("2d").drawImage(toile, 0, 0, ici.width, ici.height);
  }

  function coinsParDefaut(l, h) {
    return [
      [l * 0.15, h * 0.12],
      [l * 0.85, h * 0.12],
      [l * 0.85, h * 0.88],
      [l * 0.15, h * 0.88],
    ];
  }

  /**
   * Ce que l'appli fait d'une photo de ticket, par ses propres fonctions :
   * sûr et net (« pris »), sûr mais flou ou trop loin, ou dans le doute.
   */
  async function aiguiller(f) {
    const lue = await R.lirePhotoDuTicket(f);
    if (!lue.image) return { genre: "illisible", lue };
    if (!lue.trouve || !lue.trouve.sur) {
      return { genre: "doute", lue, coins: lue.trouve ? lue.trouve.coins : coinsParDefaut(lue.image.largeur, lue.image.hauteur) };
    }
    const n = await R.ticketSurSesCoins(lue, lue.trouve.coins);
    return { genre: n.avis ? "floue" : "pris", lue, coins: lue.trouve.coins, n };
  }

  /**
   * La suite d'une photo. Après le scan (automatique ou au déclencheur), le
   * ticket gardé se montre toujours, avec « Reprendre les coins » : sa demande
   * du 21 décembre. Par « Photo ou fichier », rien ne change : sûr de lui, le
   * téléphone ne demande rien (son choix du 29 novembre).
   */
  function suite(issue, d) {
    origine = d;
    etat = issue;
    if (issue.genre === "illisible") return direPlanche("Dans l'appli : cette photo part entière, le serveur dit quoi faire.");
    if (issue.genre === "doute") return ouvrirCoins();
    if (issue.genre === "floue") return ouvrirFloue();
    if (d === "photo") return direPlanche("Dans l'appli : le téléphone est sûr, la feuille de l'achat s'ouvre, comme aujourd'hui.");
    ouvrirGarde();
  }

  function ouvrirGarde() {
    peindre(feuilles.garde.querySelector("canvas"), etat.n.apercu);
    montrer("garde");
  }

  function ouvrirFloue() {
    peindre(feuilles.floue.querySelector("canvas"), etat.lue.toile);
    montrer("floue");
  }

  function reprendreLaPhoto() {
    fermer();
    if (origine === "photo") fichier.click();
    else window.Viseur.ouvrir();
  }

  // ─── Les quatre coins, au doigt, avec la loupe ──────────────────────────
  const zone = feuilles.coins.querySelector("[data-atlas='feuille-coins-du-ticket'] .relative");
  const [toileCoins, loupe] = zone.querySelectorAll("canvas");
  const svg = zone.querySelector("svg");
  const polygone = svg.querySelector("polygon");
  const ronds = [...svg.querySelectorAll("g[data-atlas^='coin-']")];
  const NOMS = ["haut gauche", "haut droit", "bas droit", "bas gauche"];
  let tenu = -1;

  function ouvrirCoins() {
    const lue = etat.lue;
    peindre(toileCoins, lue.toile);
    svg.setAttribute("viewBox", `0 0 ${toileCoins.width} ${toileCoins.height}`);
    dessinerCoins();
    montrer("coins");
  }

  function dessinerCoins() {
    const L = etat.lue.image.largeur;
    const H = etat.lue.image.hauteur;
    const w = toileCoins.width;
    const r = Math.max(w, toileCoins.height) / 30;
    const ech = w / L;
    const p = etat.coins.map((c) => [c[0] * ech, c[1] * ech]);
    polygone.setAttribute("points", p.map((q) => q.join(",")).join(" "));
    polygone.setAttribute("stroke-width", String(r / 3.2));
    ronds.forEach((g, i) => {
      const [large, petit] = g.querySelectorAll("circle");
      for (const c of [large, petit]) {
        c.setAttribute("cx", String(p[i][0]));
        c.setAttribute("cy", String(p[i][1]));
      }
      large.setAttribute("r", String(r * 2));
      petit.setAttribute("r", String(r));
      petit.setAttribute("stroke-width", String(r / 3.4));
      g.setAttribute("aria-label", `Coin ${NOMS[i]}`);
      g.setAttribute("aria-valuetext", `${Math.round((etat.coins[i][0] / L) * 100)} %, ${Math.round((etat.coins[i][1] / H) * 100)} %`);
    });
  }

  function versPhoto(e) {
    const L = etat.lue.image.largeur;
    const H = etat.lue.image.hauteur;
    const b = toileCoins.getBoundingClientRect();
    return [Math.max(0, Math.min(L, ((e.clientX - b.left) / b.width) * L)), Math.max(0, Math.min(H, ((e.clientY - b.top) / b.height) * H))];
  }

  function dessinerLoupe(p) {
    const L = etat.lue.image.largeur;
    const H = etat.lue.image.hauteur;
    const b = toileCoins.getBoundingClientRect();
    const dx = toileCoins.offsetLeft;
    const x = dx + (p[0] / L) * b.width;
    const y = (p[1] / H) * b.height;
    loupe.style.left = `${x < dx + b.width / 2 ? x + 28 : x - 132}px`;
    loupe.style.top = `${Math.max(6, y - 132)}px`;
    loupe.style.opacity = "1";
    const cote = loupe.width;
    const champ = ((cote / 3) * (L / b.width)) / 2;
    const ctx = loupe.getContext("2d");
    ctx.clearRect(0, 0, cote, cote);
    ctx.drawImage(etat.lue.toile, p[0] - champ / 2, p[1] - champ / 2, champ, champ, 0, 0, cote, cote);
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--atlas-or").trim() || "#B98B47";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cote / 2 - 18, cote / 2);
    ctx.lineTo(cote / 2 + 18, cote / 2);
    ctx.moveTo(cote / 2, cote / 2 - 18);
    ctx.lineTo(cote / 2, cote / 2 + 18);
    ctx.stroke();
  }

  function deplacer(i, p) {
    etat.coins = etat.coins.map((c, k) => (k === i ? p : c));
    dessinerCoins();
    dessinerLoupe(p);
  }

  const lacher = () => {
    tenu = -1;
    loupe.style.opacity = "0";
  };
  ronds.forEach((g, i) => {
    g.addEventListener("pointerdown", (e) => {
      svg.setPointerCapture(e.pointerId);
      tenu = i;
      dessinerLoupe(etat.coins[i]);
      e.preventDefault();
    });
    g.addEventListener("keydown", (e) => {
      const L = etat.lue.image.largeur;
      const H = etat.lue.image.hauteur;
      const pas = (4 / toileCoins.width) * L;
      const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
      if (!d) return;
      e.preventDefault();
      const c = etat.coins[i];
      deplacer(i, [Math.max(0, Math.min(L, c[0] + d[0])), Math.max(0, Math.min(H, c[1] + d[1]))]);
    });
  });
  svg.addEventListener("pointermove", (e) => {
    if (tenu >= 0) deplacer(tenu, versPhoto(e));
  });
  svg.addEventListener("pointerup", lacher);
  svg.addEventListener("pointercancel", lacher);

  // ─── Les gestes ─────────────────────────────────────────────────────────
  const geste = (el, faire) =>
    el.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      faire(ev);
    });
  const dans = (f, repere) => f.querySelector(`[data-atlas="${repere}"]`);

  // Le fond et la poignée referment, comme `BottomSheet`.
  Object.values(feuilles).forEach((f) => {
    geste(f, (ev) => {
      if (ev.target === f) fermer();
    });
    geste(f.querySelector('button[aria-label="Refermer"]'), fermer);
    f.firstElementChild.addEventListener("click", (ev) => ev.stopPropagation());
  });

  geste(document.querySelector("[data-scan-auto]"), () => montrer("choix"));
  geste(dans(feuilles.choix, "scan-automatique"), () => {
    fermer();
    window.Viseur.ouvrir();
  });
  geste(dans(feuilles.choix, "photo-ou-fichier"), () => {
    fermer();
    fichier.click();
  });

  geste(dans(feuilles.garde, "continuer-le-ticket"), () => {
    if (etat.n && etat.n.avis) return ouvrirFloue();
    fermer();
    direPlanche("Dans l'appli : la feuille de l'achat s'ouvre, lue par l'IA, comme aujourd'hui.");
  });
  geste(dans(feuilles.garde, "reprendre-les-coins"), ouvrirCoins);

  geste(dans(feuilles.coins, "garder-ce-ticket"), async () => {
    etat.n = await R.ticketSurSesCoins(etat.lue, etat.coins);
    ouvrirGarde();
  });
  geste(dans(feuilles.coins, "garder-la-photo-entiere"), () => {
    fermer();
    direPlanche("Dans l'appli : seule la photo part, puis la feuille de l'achat s'ouvre.");
  });
  geste(dans(feuilles.coins, "reprendre-la-photo"), reprendreLaPhoto);

  geste(dans(feuilles.floue, "reprendre-la-photo-floue"), reprendreLaPhoto);
  geste(dans(feuilles.floue, "garder-quand-meme"), () => {
    fermer();
    direPlanche("Dans l'appli : la photo part telle quelle, puis la feuille de l'achat s'ouvre.");
  });

  fichier.addEventListener("click", (ev) => ev.stopPropagation());
  fichier.addEventListener("change", async () => {
    const f = fichier.files && fichier.files[0];
    fichier.value = "";
    if (!f) return;
    if (R.estUnPdf(f.type, f.name)) return direPlanche("Dans l'appli : la facture en PDF part telle quelle, comme aujourd'hui.");
    suite(await aiguiller(f), "photo");
  });

  window.Feuilles = { aiguiller, suite };
})();

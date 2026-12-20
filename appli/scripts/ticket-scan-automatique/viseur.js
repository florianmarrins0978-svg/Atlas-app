// Le viseur du scan automatique, tel qu'il tourne dans la planche
// (`appli/soignee/ticket-scan-automatique.html`). Inséré tel quel par
// `composer.mjs`, après le code de l'appli qu'il assemble depuis `src/`
// (`window.CodeDeLAppli`) : la recherche du ticket, la lecture de la photo, son
// redressement et le jugement « flou, trop loin » SONT ceux de l'appli. La photo
// prise par le viseur devient un fichier, et suit le chemin d'une photo prise
// aujourd'hui (`lirePhotoDuTicket`, `ticketSurSesCoins`).
//
// Ce qui est propre à ce fichier rejoindra `src/` une fois la planche choisie
// (`CLAUDE.md` §3 bis), et deux recopies partiront alors : `ANALYSE`, qui
// recopie `DETECTION` (`redresser-ticket.ts`, non exportée), et l'aiguillage
// d'`aiguiller`, qui recopie celui de `prendre` (`PriseDuTicket.tsx`, enfermé dans un
// crochet React). Au codage, l'aiguillage devient une fonction de
// `nettoyer-photo.ts` que les deux appellent.
(() => {
  "use strict";
  const R = window.CodeDeLAppli;
  const $ = (s) => document.querySelector(s);

  /** Le grand côté de l'image où se cherche le ticket : `DETECTION`, celui que la règle lit déjà. */
  const ANALYSE = 640;
  /** Le temps qu'il faut tenir le ticket immobile avant le déclic. */
  const TENIR_MS = 700;
  /** Un coin qui bouge de plus de 2 % de la diagonale entre deux images : le téléphone bouge. */
  const BOUGE = 0.02;
  const CLE_AUTO = "cause-scan-auto";

  const viseur = $("#viseur");
  const video = $("#viseur-video");
  const scene = $("#viseur-scene");
  const cadre = $("#viseur-cadre");
  const contour = $("#viseur-contour");
  const indice = $("#viseur-indice");
  const declencheur = $("#viseur-declencheur");
  const bascule = $("#viseur-auto");
  const fichier = $("#viseur-fichier");
  const sansCam = $("#viseur-sans-camera");
  const resultat = $("#viseur-resultat");
  const mesure = $("#planche-mesure");

  const toileA = document.createElement("canvas");
  const ctxA = toileA.getContext("2d", { willReadFrequently: true });

  let flux = null;
  let exemple = null;
  let tourne = false;
  let minuteur = 0;
  let precedent = null;
  let stableDepuis = 0;
  let pris = false;
  let lumiereJusqua = 0;
  let cibles = null;
  let affiches = null;
  let auto = localStorage.getItem(CLE_AUTO) !== "non";
  const durees = [];

  const direPlanche = (t) => {
    const d = document.querySelector(".planche-dit");
    if (!d) return;
    d.textContent = t;
    d.classList.add("visible");
    clearTimeout(direPlanche.m);
    direPlanche.m = setTimeout(() => d.classList.remove("visible"), 3600);
  };
  const montrerIndice = (t) => {
    indice.textContent = t;
    indice.hidden = !t;
  };
  const progres = (p) => declencheur.style.setProperty("--p", String(p));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  function poserBascule() {
    bascule.textContent = auto ? "Auto" : "Manuel";
    bascule.setAttribute("aria-pressed", String(auto));
  }

  // ─── Ouvrir, fermer ─────────────────────────────────────────────────────
  function ouvrir() {
    viseur.hidden = false;
    document.documentElement.style.overflow = "hidden";
    resultat.hidden = true;
    sansCam.hidden = true;
    poserBascule();
    void demarrer();
  }

  function fermer() {
    arreter();
    viseur.hidden = true;
    document.documentElement.style.overflow = "";
  }

  async function demarrer() {
    pris = false;
    precedent = null;
    stableDepuis = 0;
    progres(0);
    montrerIndice("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return sansCamera();
    try {
      // `ideal` ne refuse jamais : le téléphone donne ce qu'il a de plus fin
      // jusqu'à la 4K, et la planche dit ce qu'il a donné.
      flux = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      });
    } catch (e) {
      return sansCamera(e);
    }
    if (viseur.hidden) return arreter();
    brancher(flux);
  }

  function brancher(source) {
    sansCam.hidden = true;
    video.srcObject = source;
    video.muted = true;
    video.setAttribute("playsinline", "");
    const partir = () => {
      if (tourne) return;
      tourne = true;
      boucle();
      requestAnimationFrame(peindre);
    };
    video.onloadedmetadata = () => {
      video.play().catch(() => {});
      partir();
    };
    video.play().catch(() => {});
  }

  function arreter() {
    tourne = false;
    clearTimeout(minuteur);
    if (flux) flux.getTracks().forEach((t) => t.stop());
    flux = null;
    if (exemple) exemple.arreter();
    exemple = null;
    video.srcObject = null;
    cibles = null;
    affiches = null;
    contour.setAttribute("points", "");
  }

  function sansCamera(e) {
    arreter();
    sansCam.hidden = false;
    if (e && e.name === "NotAllowedError") direPlanche("Dans l'appli : l'appareil refusé, la prise d'aujourd'hui s'ouvre.");
  }

  // ─── Chercher le ticket, image après image ──────────────────────────────
  function boucle() {
    if (!tourne) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh || pris) {
      minuteur = setTimeout(boucle, 100);
      return;
    }
    const e = ANALYSE / Math.max(vw, vh);
    const aw = Math.round(vw * e);
    const ah = Math.round(vh * e);
    if (toileA.width !== aw) toileA.width = aw;
    if (toileA.height !== ah) toileA.height = ah;
    const t0 = performance.now();
    ctxA.drawImage(video, 0, 0, aw, ah);
    const px = ctxA.getImageData(0, 0, aw, ah);
    const trouve = R.trouverLeTicket({ data: px.data, largeur: aw, hauteur: ah });
    const duree = performance.now() - t0;
    noter(duree, vw, vh);
    juger(trouve, aw, ah, vw / aw);
    minuteur = setTimeout(boucle, Math.max(40, 120 - duree));
  }

  function noter(duree, vw, vh) {
    durees.push(duree);
    if (durees.length > 30) durees.shift();
    if (!mesure || durees.length < 3) return;
    const triees = [...durees].sort((a, b) => a - b);
    const mediane = Math.round(triees[Math.floor(triees.length / 2)]);
    const source = exemple ? "L'exemple" : "Ce téléphone";
    mesure.textContent = `${source} : image de ${vw} × ${vh}, ticket cherché en ${mediane} ms.`;
    mesure.hidden = false;
  }

  function juger(trouve, aw, ah, echelle) {
    const maintenant = performance.now();
    if (!trouve) {
      cibles = null;
      precedent = null;
      stableDepuis = 0;
      progres(0);
      montrerIndice("Montrez le ticket");
      return;
    }
    cibles = trouve.coins.map(([x, y]) => [x * echelle, y * echelle]);
    contour.classList.toggle("sur", trouve.sur);
    const diag = Math.hypot(aw, ah);
    const bouge = precedent ? Math.max(...trouve.coins.map((c, i) => dist(c, precedent[i]))) / diag : 1;
    precedent = trouve.coins;
    const c = trouve.coins;
    const largeur = Math.min(dist(c[0], c[1]), dist(c[3], c[2])) * echelle;
    const attendre = (mot) => {
      stableDepuis = 0;
      progres(0);
      montrerIndice(mot);
    };
    if (!trouve.sur) return attendre("Montrez le ticket");
    if (largeur < R.LARGEUR_MIN) return attendre("Plus près");
    if (!auto) return attendre("");
    if (bouge > BOUGE) return attendre("Ne bougez plus");
    if (!stableDepuis) stableDepuis = maintenant;
    const p = Math.min(1, (maintenant - stableDepuis) / TENIR_MS);
    progres(p);
    montrerIndice(maintenant < lumiereJusqua ? "Plus de lumière" : "Ne bougez plus");
    if (p >= 1) void declencher(true);
  }

  // Le contour suit le ticket en douceur : il glisse vers la dernière position
  // trouvée au lieu de sauter d'une image à l'autre.
  function peindre() {
    if (!tourne) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const W = scene.clientWidth;
    const H = scene.clientHeight;
    cadre.setAttribute("viewBox", `0 0 ${W} ${H}`);
    if (vw && vh && cibles && !pris) {
      const s = Math.max(W / vw, H / vh);
      const ox = (W - vw * s) / 2;
      const oy = (H - vh * s) / 2;
      const ecran = cibles.map(([x, y]) => [x * s + ox, y * s + oy]);
      affiches = affiches ? affiches.map((a, i) => [a[0] + (ecran[i][0] - a[0]) * 0.45, a[1] + (ecran[i][1] - a[1]) * 0.45]) : ecran;
      contour.setAttribute("points", affiches.map((p) => p.join(",")).join(" "));
    } else if (!cibles) {
      affiches = null;
      contour.setAttribute("points", "");
    }
    requestAnimationFrame(peindre);
  }

  // ─── Le déclic ──────────────────────────────────────────────────────────
  async function declencher(automatique) {
    if (pris) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;
    pris = true;
    // L'image entière de la caméra : `lirePhotoDuTicket` la borne lui-même.
    const t = document.createElement("canvas");
    t.width = vw;
    t.height = vh;
    t.getContext("2d").drawImage(video, 0, 0, vw, vh);
    viseur.classList.remove("eclair");
    void viseur.offsetWidth;
    viseur.classList.add("eclair");
    const fichier = await new Promise((ok) =>
      t.toBlob((b) => ok(b ? new File([b], "ticket.jpg", { type: "image/jpeg" }) : null), "image/jpeg", 0.92)
    );
    const issue = fichier ? await aiguiller(fichier) : { genre: "doute", photo: t };
    // Seul le déclic automatique se reprend sans rien demander : une image
    // floue n'est jamais montrée, il attend la suivante.
    if (automatique && issue.genre !== "pris") {
      if (issue.genre === "floue") lumiereJusqua = performance.now() + 2000;
      pris = false;
      stableDepuis = 0;
      progres(0);
      return;
    }
    montrerResultat(issue);
  }

  /**
   * Ce que l'appli fait d'une photo de ticket, par ses propres fonctions :
   * l'aiguillage est celui de `prendre` (`PriseDuTicket.tsx`), sûr et net,
   * sûr et flou ou trop loin, ou dans le doute.
   */
  async function aiguiller(fichier) {
    const lue = await R.lirePhotoDuTicket(fichier);
    if (!lue.image || !lue.trouve || !lue.trouve.sur) return { genre: "doute", photo: lue.toile };
    const n = await R.ticketSurSesCoins(lue, lue.trouve.coins);
    if (!n.avis) return { genre: "pris", net: n.apercu };
    return { genre: n.avis.startsWith("Photo floue") ? "floue" : "loin", avis: n.avis, photo: lue.toile };
  }

  function montrer(toile) {
    const ici = $("#viseur-apercu");
    // Une photo que le navigateur ne sait pas décoder n'a pas de toile : rien à
    // montrer, comme `Apercu` dans l'appli.
    ici.hidden = !toile;
    if (!toile) return;
    const e = Math.min(1, 900 / Math.max(toile.width, toile.height));
    ici.width = Math.round(toile.width * e);
    ici.height = Math.round(toile.height * e);
    ici.getContext("2d").drawImage(toile, 0, 0, ici.width, ici.height);
  }

  const TITRES = { pris: "Le ticket pris", floue: "Photo floue", loin: "Ticket trop loin", doute: "Le téléphone doute" };

  function montrerResultat(issue) {
    resultat.dataset.genre = issue.genre;
    $("#viseur-titre").textContent = TITRES[issue.genre];
    const avis = $("#viseur-avis");
    const phrase =
      issue.genre === "doute"
        ? "Dans l'appli, la feuille des quatre coins s'ouvre, comme aujourd'hui."
        : issue.avis
          ? issue.avis.replace(/^Photo floue : /, "").replace(/^Le ticket est petit dans la photo : /, "")
          : "";
    avis.textContent = phrase ? phrase.charAt(0).toUpperCase() + phrase.slice(1) : "";
    avis.hidden = !phrase;
    montrer(issue.genre === "pris" ? issue.net : issue.photo);
    $("#viseur-continuer").textContent = issue.genre === "pris" || issue.genre === "doute" ? "Continuer" : "Garder quand même";
    resultat.hidden = false;
  }

  function reprendre() {
    resultat.hidden = true;
    pris = false;
    precedent = null;
    stableDepuis = 0;
    progres(0);
    if (exemple) exemple.relancer();
    if (!tourne && sansCam.hidden) void demarrer();
  }

  // ─── Sans appareil photo : l'exemple, filmé comme par une main ──────────
  async function lancerExemple() {
    arreter();
    const img = new Image();
    img.src = "ticket-sur-le-genou.jpg";
    await img.decode();
    const L = 1080;
    const H = 1920;
    // Où est le ticket sur la photo : la caméra s'en approche.
    const lu = document.createElement("canvas");
    const el = Math.min(1, ANALYSE / Math.max(img.naturalWidth, img.naturalHeight));
    lu.width = Math.round(img.naturalWidth * el);
    lu.height = Math.round(img.naturalHeight * el);
    const cl = lu.getContext("2d", { willReadFrequently: true });
    cl.drawImage(img, 0, 0, lu.width, lu.height);
    const p = cl.getImageData(0, 0, lu.width, lu.height);
    const t = R.trouverLeTicket({ data: p.data, largeur: p.width, hauteur: p.height });
    const centre = t
      ? [t.coins.reduce((s, c) => s + c[0], 0) / 4 / el, t.coins.reduce((s, c) => s + c[1], 0) / 4 / el]
      : [img.naturalWidth / 2, img.naturalHeight / 2];
    const toile = document.createElement("canvas");
    toile.width = L;
    toile.height = H;
    const c = toile.getContext("2d");
    let debut = performance.now();
    let raf = 0;
    const tourner = () => {
      const s = (performance.now() - debut) / 1000;
      const approche = Math.min(1, s / 2.4);
      const tremble = s < 3 ? (3 - s) / 3 : 0;
      const zoom = (L / img.naturalWidth) * (1 + approche * 0.75);
      const dx = tremble * 55 * Math.sin(s * 6.1);
      const dy = tremble * 40 * Math.cos(s * 4.7);
      c.fillStyle = "#2a2522";
      c.fillRect(0, 0, L, H);
      c.save();
      c.translate(L / 2 + dx, H / 2 + dy);
      c.rotate(tremble * 0.05 * Math.sin(s * 3.3));
      c.scale(zoom, zoom);
      c.drawImage(img, -centre[0], -centre[1]);
      c.restore();
      raf = requestAnimationFrame(tourner);
    };
    tourner();
    const source = toile.captureStream(30);
    exemple = {
      arreter() {
        cancelAnimationFrame(raf);
        source.getTracks().forEach((x) => x.stop());
      },
      relancer() {
        debut = performance.now();
      },
    };
    brancher(source);
  }

  // ─── « Photos » : la prise d'aujourd'hui, photothèque et PDF ────────────
  async function lireLaPhoto(f) {
    if (R.estUnPdf(f.type, f.name)) {
      direPlanche("Dans l'appli : la facture en PDF part telle quelle, comme aujourd'hui.");
      return;
    }
    pris = true;
    montrerResultat(await aiguiller(f));
  }

  // ─── Les gestes ─────────────────────────────────────────────────────────
  const geste = (el, faire) =>
    el.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      faire(ev);
    });

  // L'éclair ne reste pas posé sur la scène une fois passé.
  viseur.addEventListener("animationend", () => viseur.classList.remove("eclair"));

  const scanner = document.querySelector("[data-scan-auto]");
  if (scanner) geste(scanner, ouvrir);
  geste($("#viseur-fermer"), fermer);
  geste(bascule, () => {
    auto = !auto;
    localStorage.setItem(CLE_AUTO, auto ? "oui" : "non");
    poserBascule();
    stableDepuis = 0;
    progres(0);
  });
  geste(declencheur, () => void declencher(false));
  geste($("#viseur-photos"), () => fichier.click());
  geste($("#viseur-exemple"), () => void lancerExemple());
  geste($("#viseur-photos-sans"), () => fichier.click());
  geste($("#viseur-reprendre"), reprendre);
  geste($("#viseur-continuer"), () => {
    const genre = resultat.dataset.genre;
    fermer();
    direPlanche(
      genre === "doute"
        ? "Dans l'appli : vous posez les quatre coins, puis la feuille de l'achat s'ouvre."
        : "Dans l'appli : la feuille de l'achat s'ouvre, lue par l'IA, comme aujourd'hui."
    );
  });
  fichier.addEventListener("click", (ev) => ev.stopPropagation());
  fichier.addEventListener("change", () => {
    const f = fichier.files && fichier.files[0];
    fichier.value = "";
    if (f) void lireLaPhoto(f);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !viseur.hidden && !exemple) arreter();
    else if (!document.hidden && !viseur.hidden && !tourne && sansCam.hidden && resultat.hidden) void demarrer();
  });
})();

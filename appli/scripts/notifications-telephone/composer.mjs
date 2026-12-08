// La planche « Les notifications sur le téléphone », posée sur les vrais écrans
// figés par `figer.mjs`. Seul le changement proposé s'y ajoute : une section
// « Sur ce téléphone » en tête de Réglages, Notifications, la demande de
// l'iPhone qu'elle déclenche, deux interrupteurs sous chaque type (sa demande
// du 8 décembre : « un bouton on-off pour les deux », notification et SMS), et
// ce qui arrive écran verrouillé, puis l'accueil tel qu'il est. Ce qui est dessiné à la main n'appartient
// pas à Cause (la demande d'autorisation, l'écran verrouillé) : c'est l'iPhone.
// Usage :
//   node appli/scripts/notifications-telephone/composer.mjs <dossier de figer.mjs> appli/soignee/notifications-telephone.html
// puis, pour la parcourir comme lui :
//   node scripts/planche-figee/parcourir.mjs <planche absolue> <dossier des images> …
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortieDonnee] = process.argv.slice(2);
if (!D || !sortieDonnee) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const sortie = resolve(sortieDonnee);
const etats = JSON.parse(readFileSync(`${D}/etats.json`, "utf8"));
const css = readFileSync(`${D}/css.txt`, "utf8");
// L'icône est celle que l'iPhone pose sur l'écran d'accueil (`public/manifest.json`).
const racineDepot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const icone = `data:image/png;base64,${readFileSync(`${racineDepot}/public/icones/icone-192.png`).toString("base64")}`;

// Ce qui pilote la planche : les interrupteurs des rappels se coupent pour de
// vrai (comme l'écran le fait : la pastille grise, le réglage replié, ses deux
// canaux avec), ceux des canaux basculent, celui des notifications reste grisé
// tant que ce téléphone n'est pas autorisé, et l'essai fait descendre une
// notification du haut de l'écran.
const PILOTE = `
(() => {
  const racine = document.documentElement;
  const mesurer = () => racine.style.setProperty("--haut-planche", document.querySelector(".planche-tete").offsetHeight + "px");
  mesurer();
  addEventListener("resize", mesurer);
  let minuteurEssai = null, minuteurDit = null;
  document.addEventListener("submit", (ev) => ev.preventDefault(), true);
  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const essai = t.closest("[data-essai]");
    if (essai) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const banniere = essai.closest("[data-planche]").querySelector("[data-banniere]");
      banniere.classList.remove("visible");
      void banniere.offsetWidth;
      banniere.classList.add("visible");
      clearTimeout(minuteurEssai);
      minuteurEssai = setTimeout(() => banniere.classList.remove("visible"), 4500);
      return;
    }
    const canal = t.closest("[data-canal]");
    if (canal) {
      if (canal.hasAttribute("data-grise")) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      const allume = canal.getAttribute("aria-checked") !== "true";
      canal.setAttribute("aria-checked", String(allume));
      canal.style.backgroundColor = allume ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
      canal.firstElementChild.style.left = allume ? "23px" : "3px";
      const d = document.querySelector(".planche-dit");
      if (allume && canal.dataset.canal === "SMS") { d.textContent = "Au portable de votre fiche."; d.classList.add("visible"); clearTimeout(minuteurDit); minuteurDit = setTimeout(() => d.classList.remove("visible"), 2600); }
      return;
    }
    const rappel = t.closest('button[role="switch"]:not([data-interrupteur-telephone])');
    if (!rappel) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const allume = rappel.getAttribute("aria-checked") !== "true";
    const ligne = rappel.parentElement;
    const [tuile, nom] = ligne.children;
    if (!tuile.dataset.styleAllume) tuile.dataset.styleAllume = tuile.getAttribute("style");
    rappel.setAttribute("aria-checked", String(allume));
    rappel.style.backgroundColor = allume ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
    rappel.firstElementChild.style.left = allume ? "23px" : "3px";
    tuile.setAttribute("style", allume ? tuile.dataset.styleAllume : "background-color: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 6%, transparent); color: var(--atlas-inkSoft, #4a4a44)");
    nom.style.color = allume ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-inkSoft, #4a4a44)";
    let suite = ligne.nextElementSibling;
    while (suite) { suite.hidden = !allume; suite = suite.nextElementSibling; }
  }, true);
})();
`;

function retouches(etat, d) {
  const style = document.createElement("style");
  style.textContent = `
    .planche-tete h1 { margin-top: 0; }
    .planche-tete p:empty { display: none; }
    .planche-tete { position: relative; z-index: 70; }
    .planche-etapes { flex-wrap: nowrap; }
    .iphone { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Helvetica Neue", sans-serif; -webkit-font-smoothing: antialiased; }
    .iphone-notif { display: flex; gap: 10px; align-items: flex-start; text-align: left; width: 100%; padding: 11px 13px 12px; border: 0; border-radius: 20px;
      background: rgba(250, 250, 247, 0.8); -webkit-backdrop-filter: blur(24px) saturate(1.6); backdrop-filter: blur(24px) saturate(1.6); color: #111; cursor: pointer; }
    .iphone-messages { flex: none; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 9px; background: linear-gradient(#67f07f, #1fbf3c); }
    .iphone-notif img { flex: none; width: 38px; height: 38px; border-radius: 9px; }
    .iphone-notif .haut { display: flex; align-items: baseline; gap: 8px; }
    .iphone-notif strong { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; line-height: 1.3; }
    .iphone-notif time { flex: none; font-size: 13px; color: rgba(60, 60, 67, 0.6); }
    .iphone-notif .corps { display: block; font-size: 15px; line-height: 1.3; }
    .iphone-petit .iphone-notif { padding: 9px 11px 10px; border-radius: 16px; gap: 9px; cursor: default; }
    .iphone-petit .iphone-notif img { width: 32px; height: 32px; border-radius: 8px; }
    .iphone-petit .iphone-notif strong, .iphone-petit .iphone-notif .corps { font-size: 13.5px; }
    .iphone-petit .iphone-notif time { font-size: 12px; }
    .iphone-fond { background: radial-gradient(120% 80% at 70% 15%, #3d4a37 0%, #1f2a1f 45%, #0c110d 100%); }
    .iphone-verrou { position: fixed; inset: var(--haut-planche, 118px) 0 0 0; z-index: 65; display: flex; flex-direction: column; align-items: center; padding: 34px 10px 10px; color: rgba(255, 255, 255, 0.92); }
    .iphone-verrou .date { font-size: 19px; font-weight: 600; letter-spacing: 0.01em; }
    .iphone-verrou .heure { font-size: 92px; font-weight: 700; line-height: 1; letter-spacing: -0.02em; margin-top: 2px; }
    .iphone-verrou .pile { width: 100%; max-width: 380px; margin-top: auto; margin-bottom: 26px; }
    .iphone-verrou .barre { width: 134px; height: 5px; border-radius: 3px; background: rgba(255, 255, 255, 0.85); }
    .iphone-voile { position: fixed; inset: var(--haut-planche, 118px) 0 0 0; z-index: 65; display: grid; place-items: center; background: rgba(0, 0, 0, 0.38); }
    .iphone-alerte { width: 270px; overflow: hidden; border-radius: 14px; background: rgba(242, 242, 247, 0.94); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); color: #000; text-align: center; }
    .iphone-alerte .texte { padding: 19px 16px 18px; }
    .iphone-alerte h3, .iphone-alerte p { font-family: inherit; letter-spacing: normal; }
    .iphone-alerte h3 { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.3; }
    .iphone-alerte p { margin: 4px 0 0; font-size: 13px; line-height: 1.35; }
    .iphone-alerte .choix { display: flex; border-top: 0.5px solid rgba(60, 60, 67, 0.36); }
    .iphone-alerte button { flex: 1; height: 44px; border: 0; background: none; font: inherit; font-size: 17px; color: #007aff; cursor: pointer; }
    .iphone-alerte button + button { border-left: 0.5px solid rgba(60, 60, 67, 0.36); font-weight: 600; }
    .iphone-banniere { position: fixed; left: 8px; right: 8px; top: calc(var(--haut-planche, 118px) + 8px); z-index: 66; max-width: 400px; margin: 0 auto;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.16); border-radius: 20px; opacity: 0; transform: translateY(-24px); pointer-events: none;
      transition: opacity 220ms ease, transform 420ms cubic-bezier(0.16, 1, 0.3, 1); }
    .iphone-banniere.visible { opacity: 1; transform: none; }
  `;
  document.head.appendChild(style);

  const fabriquer = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  const dire = (el, phrase) => el && !el.dataset.va && el.setAttribute("data-dit", phrase);
  const commeAujourdhui = (racine) =>
    racine.querySelectorAll("a, button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit && !b.hidden && !b.matches("[data-essai], [data-canal]")) b.setAttribute("data-dit", "Comme aujourd'hui.");
    });

  // Ce que l'iPhone affiche : discret sur l'écran verrouillé, le chantier et
  // le client, jamais le message du client, que n'importe qui lirait.
  const MESSAGES = '<span class="iphone-messages" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path d="M12 4.5c-4.7 0-8.5 3.1-8.5 7 0 2.2 1.2 4.1 3.1 5.4-.2 1.1-.8 2.1-1.6 2.9 1.7 0 3.2-.6 4.3-1.5.9.2 1.8.3 2.7.3 4.7 0 8.5-3.1 8.5-7s-3.8-7.1-8.5-7.1z"></path></svg></span>';
  const notif = ({ titre, corps, quand, bouton, sms }) => `
    <${bouton ? 'button type="button"' : "div"} class="iphone iphone-notif"${bouton ? ` ${bouton}` : ""}>
      ${sms ? MESSAGES : `<img src="${d.icone}" alt="">`}
      <span style="flex:1;min-width:0"><span class="haut"><strong>${titre}</strong><time>${quand}</time></span><span class="corps">${corps}</span></span>
    </${bouton ? "button" : "div"}>`;
  const REPONSE = { titre: "Correction demandée", corps: `${d.chantier}, ${d.client}.`, quand: "maintenant" };

  const CLOCHE = '<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"></path><path d="M10 20.5a2.2 2.2 0 0 0 4 0"></path></svg>';
  const CADENAS = '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><rect x="5" y="10.5" width="14" height="10" rx="2"></rect><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"></path></svg>';
  const TUILE = {
    eteinte: "background-color: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 6%, transparent); color: var(--atlas-inkSoft, #4a4a44)",
    allumee: "background-color: var(--atlas-carteVertFond, #e1e8da); color: var(--atlas-carteVertTexte, #506f44)",
  };

  // La section neuve reprend celle d'en dessous, classe pour classe : même
  // titre or, même carte, même ligne d'interrupteur, même « Sur l'accueil »
  // devenu « Sur l'écran verrouillé ».
  const sectionTelephone = (racine, { allume, ligne, interrupteur, essai, grise }) => {
    const titre = [...racine.querySelectorAll("h2")].find((h) => h.textContent.trim() === "Ce que vous réglez");
    const modele = titre.closest("section");
    const section = modele.cloneNode(false);
    const h2 = titre.cloneNode(false);
    h2.textContent = "Sur ce téléphone";
    const carte = modele.querySelector(":scope > div").cloneNode(false);
    carte.appendChild(
      fabriquer(`
      <div class="relative pb-4 pt-3" data-bloc-telephone>
        <div class="flex min-h-[48px] items-center gap-3.5">
          <span aria-hidden="true" class="grid h-10 w-10 flex-none place-items-center rounded-[12px]" style="${allume ? TUILE.allumee : TUILE.eteinte}">${CLOCHE}</span>
          <span class="min-w-0 flex-1" style="font-family:var(--font-display);font-size:18.5px;line-height:1.25;color:${allume ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-inkSoft, #4a4a44)"}">Notifications</span>
          <button type="button" role="switch" aria-checked="${allume}" aria-label="Notifications sur ce téléphone" data-interrupteur-telephone ${interrupteur}
            class="relative h-8 w-[52px] flex-none rounded-full transition-colors"
            style="background-color:${allume ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)"}${grise ? ";opacity:0.45" : ""}"><span aria-hidden="true" class="absolute top-[3px] h-[26px] w-[26px] rounded-full transition-all" style="background-color:var(--atlas-card, #faf9f5);left:${allume ? 23 : 3}px"></span></button>
        </div>
        <p data-ligne-telephone class="mt-2 text-[15px] leading-[1.4]" style="color:var(--atlas-inkSoft, #4a4a44)">${ligne}</p>
        ${essai ? `<button type="button" data-essai class="mt-3 h-11 cursor-pointer rounded-full px-5 text-[15px] font-semibold" style="color:var(--atlas-ink, #1c1c1a);box-shadow:inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12))">M'envoyer un essai</button>` : ""}
        <p class="mb-1.5 mt-3 flex items-center gap-1.5 text-[13.5px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)"><span class="flex" style="color:var(--atlas-or, #B98B47)">${CADENAS}</span>Sur l'écran verrouillé</p>
        <div class="iphone-fond iphone-petit rounded-[14px]" style="padding:10px">${notif(REPONSE)}</div>
      </div>`)
    );
    section.append(h2, carte);
    modele.before(section);
    return section;
  };

  // Sous chaque type, ses deux canaux, à la manière de « Sur l'accueil » :
  // le même interrupteur que la page, le même petit titre. Par défaut, seules
  // les réponses de clients font une notification ; aucun SMS (chacun coûte).
  const TELEPHONE = '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><rect x="7" y="3" width="10" height="18" rx="2.2"></rect><path d="M11 17.5h2"></path></svg>';
  const PAR_DEFAUT = { "Réponse à un devis": { Notification: true, SMS: false } };
  const interrupteurCanal = (canal, nom, allume, grise) =>
    `<button type="button" role="switch" aria-checked="${allume}" aria-label="${canal}, ${nom}" data-canal="${canal}"${grise ? ` data-grise data-dit="Autorisez d'abord ce téléphone, en haut."` : ""} class="relative h-8 w-[52px] flex-none rounded-full transition-colors" style="background-color:${allume ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)"}${grise ? ";opacity:0.45" : ""}"><span aria-hidden="true" class="absolute top-[3px] h-[26px] w-[26px] rounded-full transition-all" style="background-color:var(--atlas-card, #faf9f5);left:${allume ? 23 : 3}px"></span></button>`;
  const canaux = (nom, appareil, enLigne) => {
    const choix = PAR_DEFAUT[nom] ?? { Notification: false, SMS: false };
    return fabriquer(`
      <div data-canaux${enLigne ? ' class="basis-full"' : ""}>
        <p class="mb-1.5 ${enLigne ? "" : "mt-3 "}flex items-center gap-1.5 text-[13.5px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)"><span class="flex" style="color:var(--atlas-or, #B98B47)">${TELEPHONE}</span>Sur le téléphone</p>
        <div class="flex items-center text-[15px]" style="gap:26px;color:var(--atlas-inkSoft, #4a4a44)">
          <span class="flex items-center" style="gap:10px">Notification${interrupteurCanal("Notification", nom, choix.Notification, !appareil)}</span>
          <span class="flex items-center" style="gap:10px">SMS${interrupteurCanal("SMS", nom, choix.SMS, false)}</span>
        </div>
      </div>`);
  };
  const carteDe = (racine, titre) =>
    [...racine.querySelectorAll("h2")].find((h) => h.textContent.trim() === titre).closest("section").querySelector(":scope > div");
  const poserLesCanaux = (racine, appareil) => {
    for (const bloc of carteDe(racine, "Ce que vous réglez").children) {
      const nom = bloc.querySelector('[data-atlas="rappel-nom"]').textContent.trim();
      bloc.appendChild(canaux(nom, appareil, false));
    }
    for (const bloc of carteDe(racine, "Ce qui vous est toujours signalé").children) {
      const nom = bloc.querySelector("span.flex-1").textContent.trim();
      bloc.appendChild(canaux(nom, appareil, true));
    }
  };

  const reglages = (nom, options) => {
    const r = etat(nom);
    // Sa phrase disait « sur votre écran d'accueil » seulement : avec les
    // canaux, elle mentirait. Le mot change, la ligne reste à sa place.
    const chapo = [...r.querySelectorAll("p")].find((p) => p.textContent.trim().startsWith("Ces rappels s'affichent"));
    chapo.textContent = "Ces rappels s'affichent sur votre écran d'accueil, et sur votre téléphone si vous le choisissez.";
    poserLesCanaux(r, options.allume);
    sectionTelephone(r, options);
    return r;
  };

  reglages("reglages", {
    allume: false,
    ligne: "Elles arrivent même Cause fermé.",
    interrupteur: 'data-va="autoriser"',
  });

  const demande = reglages("autoriser", {
    allume: false,
    ligne: "Elles arrivent même Cause fermé.",
    interrupteur: 'data-dit="L\'iPhone attend votre réponse."',
  });
  demande.appendChild(
    fabriquer(`
    <div class="iphone iphone-voile">
      <div class="iphone-alerte" role="alertdialog" aria-label="Autorisation des notifications">
        <div class="texte"><h3>« Cause » souhaite vous envoyer des notifications</h3>
        <p>Les notifications peuvent inclure des alertes, des sons et des pastilles d'icônes. Vous pouvez les configurer dans Réglages.</p></div>
        <div class="choix"><button type="button" data-va="refuse">Refuser</button><button type="button" data-va="active" data-dit="Une seule fois par téléphone.">Autoriser</button></div>
      </div>
    </div>`)
  );

  const actif = reglages("active", {
    allume: true,
    ligne: "Activé sur ce téléphone.",
    interrupteur: `data-va="reglages" data-dit="Coupé sur ce téléphone. L'accueil garde tout."`,
    essai: true,
  });
  actif.appendChild(
    fabriquer(`<div class="iphone-banniere" data-banniere aria-live="polite">${notif({ titre: "Essai", corps: "Les réponses de vos clients arriveront ainsi.", quand: "maintenant" })}</div>`)
  );

  reglages("refuse", {
    allume: false,
    ligne: "Refusé sur ce téléphone. Pour le rétablir : Réglages de l'iPhone, Notifications, Cause.",
    interrupteur: `data-dit="L'iPhone ne redemande plus. Rétablissez-le dans ses Réglages."`,
  });

  reglages("safari", {
    allume: false,
    ligne: "Ajoutez d'abord Cause à l'écran d'accueil : dans Safari, Partager, puis Sur l'écran d'accueil.",
    interrupteur: `data-dit="Dans Safari, l'iPhone ne le permet pas."`,
    grise: true,
  });

  etat("verrouille").appendChild(
    fabriquer(`
    <div class="iphone iphone-fond iphone-verrou">
      <span class="date">${d.date}</span>
      <span class="heure">${d.heure}</span>
      <div class="pile" style="display:grid;gap:8px">${notif({ ...REPONSE, bouton: `data-va="accueil" data-dit="Cause s'ouvre sur sa réponse."` })}${notif({ titre: "Cause", corps: `Correction demandée par ${d.client}, ${d.chantier}. cause.fr`, quand: "maintenant", sms: true, bouton: `data-va="accueil" data-dit="Le SMS s'ouvre ; son lien mène à sa réponse."` })}</div>
      <span class="barre" aria-hidden="true"></span>
    </div>`)
  );

  for (const nom of ["reglages", "autoriser", "active", "refuse", "safari", "verrouille", "accueil"]) commeAujourdhui(etat(nom));

  // Les liens et les formulaires de l'appli ne mènent nulle part ici.
  document.querySelectorAll("a[href]").forEach((a) => a.removeAttribute("href"));
  document.querySelectorAll('button[type="submit"]').forEach((b) => b.setAttribute("type", "button"));
  document.querySelectorAll("form").forEach((f) => f.removeAttribute("action"));
  document.querySelectorAll('link[rel="preload"], link[rel="prefetch"]').forEach((l) => l.remove());
}

const taille = await composer({
  css,
  titre: "Les notifications sur le téléphone",
  surtitre: "",
  etapes: [
    { va: "reglages", mot: "Réglages" },
    { va: "verrouille", mot: "Écran verrouillé" },
    { va: "safari", mot: "Dans Safari" },
  ],
  etats: [
    { nom: "reglages", corps: etats.reglages },
    { nom: "autoriser", etape: "reglages", corps: etats.reglages },
    { nom: "active", etape: "reglages", corps: etats.reglages },
    { nom: "refuse", etape: "reglages", corps: etats.reglages },
    { nom: "verrouille", corps: etats.accueil },
    { nom: "accueil", etape: "verrouille", corps: etats.accueil },
    { nom: "safari", corps: etats.reglages },
  ],
  retouches,
  donnees: { icone, chantier: "Reprise de toiture", client: "M. Faucher", date: "mardi 8 décembre", heure: "21:42" },
  scriptEnPlus: PILOTE,
  sortie,
});
console.log("planche", taille, "octets");

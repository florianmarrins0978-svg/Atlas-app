// Compose la planche « La photo reprend le logo » (sa plainte du 16 décembre
// 2026, `TODO.md`) sur le VRAI écran « L'allure de mes devis », figé par
// `figer.mjs`, et sur la vraie première page du devis de la démo.
//
// Seul le changement proposé s'ajoute à l'écran figé : sous « Repris », le logo
// découpé de la photo, avec « Prendre ce logo » et « Garder le mien », recopiés
// de la ligne de « Mon logo » telle que l'appli la peint. Rien ne remplace son
// logo sans son geste ; « Prendre » pose le logo, sa place et le fond de page
// d'un coup, comme la photo les montre.
//
// Usage : node appli/scripts/photo-reprend-le-logo/composer.mjs <dossier> <sortie.html>
import { readFileSync, writeFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, SORTIE] = process.argv.slice(2);
const aujourdhui = JSON.parse(readFileSync(`${D}/aujourdhui.json`, "utf8"));
const pris = JSON.parse(readFileSync(`${D}/pris.json`, "utf8"));
const enDonnees = (f) => `data:image/png;base64,${readFileSync(`${D}/${f}`).toString("base64")}`;

const VUE = (image, legende) => `
<main class="planche-vue">
<figure><figcaption>${legende}</figcaption><img alt="${legende}" src="${image}"></figure>
</main>`;

const STYLE = `
<style>
.planche-vue { min-height: 100vh; padding: 22px 16px 40px; background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); }
.planche-vue figure { margin: 0; }
.planche-vue figcaption { margin: 0 6px 10px; font-size: 15px; color: var(--atlas-inkSoft, #4a4a44); }
.planche-vue img { display: block; width: 100%; height: auto; border-radius: 2px;
  box-shadow: 0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 12%, transparent), 0 8px 24px -12px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 30%, transparent); }
</style>`;

const taille = await composer({
  css: aujourdhui.css,
  titre: "La photo reprend le logo",
  surtitre: "L'allure de mes devis",
  etats: [
    { nom: "facture", corps: { html: VUE(enDonnees("facture-photo.png"), "La facture photographiée.") } },
    { nom: "aujourdhui", corps: aujourdhui.corps },
    { nom: "propose", corps: aujourdhui.corps },
    { nom: "garde", etape: "propose", corps: aujourdhui.corps },
    { nom: "pris", corps: pris.corps },
    { nom: "devis", corps: { html: VUE(enDonnees("devis-pris-1.png"), "Ton devis, page 1.") } },
  ],
  etapes: [
    { va: "facture", mot: "La photo" },
    { va: "aujourdhui", mot: "Aujourd'hui" },
    { va: "propose", mot: "Proposé" },
    { va: "pris", mot: "Logo pris" },
    { va: "devis", mot: "Ton devis" },
  ],
  donnees: { decoupe: enDonnees("logo-decoupe.png") },
  retouches: (etat, donnees) => {
    const POLICE = "La police n’a pas été reconnue parmi les cinq, à choisir à la main.";
    const QUOI = "Le logo, les couleurs, la police et les mentions. Ni les lignes, ni les prix.";

    // Les polices de l'écran vivent déjà dans la feuille, en ligne ; la copie
    // que l'écran pose dans son corps vise le serveur (`/api/polices/`), qui
    // n'existe pas sur la page publiée, et la dernière déclaration l'emporte.
    document.querySelectorAll("[data-planche] style").forEach((n) => {
      if (n.textContent.includes("/api/polices/")) n.remove();
    });

    // Ce qui existe déjà le dit, au lieu de se taire.
    for (const nom of ["aujourdhui", "propose", "garde", "pris"]) {
      etat(nom)
        .querySelectorAll('button, a, input[type="range"], [role="button"]')
        .forEach((n) => n.setAttribute("data-dit", "Déjà dans l'appli, la planche n'y touche pas."));
    }
    // Aujourd'hui : reprendre une photo mène à la proposition.
    etat("aujourdhui")
      .querySelectorAll('[data-atlas="photo-devis"], [data-atlas="photo-facture"]')
      .forEach((b) => {
        b.dataset.va = "propose";
        b.dataset.dit = "Avec la proposition.";
      });

    // Le message de la photo, réécrit à sa place.
    const repris = (ecran, haut, bas) => {
      const plaque = ecran.querySelector('[data-atlas="photo-repris"] > div');
      plaque.firstChild.textContent = haut;
      plaque.querySelector("span").textContent = bas;
    };
    const quoi = (ecran) => {
      const p = [...ecran.querySelectorAll("p")].find((n) => n.textContent.startsWith("Les couleurs, la police"));
      p.textContent = QUOI;
    };

    // PROPOSÉ : sous « Repris », le logo de la photo et les deux gestes.
    const propose = etat("propose");
    quoi(propose);
    repris(propose, "Repris : vos couleurs, vos mentions.", POLICE);
    const ligne = propose.querySelector('[data-atlas="logo-case"]').parentElement.cloneNode(true);
    ligne.className = "mx-[22px] mt-2.5 flex flex-wrap items-center gap-3";
    ligne.setAttribute("data-atlas", "photo-logo");
    const caseLogo = ligne.querySelector('[data-atlas="logo-case"]');
    caseLogo.setAttribute("data-atlas", "photo-logo-case");
    caseLogo.style.width = "128px";
    caseLogo.style.height = "80px";
    const img = caseLogo.querySelector("img");
    img.src = donnees.decoupe;
    img.alt = "Le logo de la photo";
    img.style.padding = "6px";
    const prendre = ligne.querySelector('[data-atlas="logo-choisir"]');
    prendre.textContent = "Prendre ce logo";
    prendre.setAttribute("data-atlas", "photo-logo-prendre");
    prendre.dataset.va = "pris";
    prendre.dataset.dit = "Ton logo, à sa place et en fond de page.";
    const garder = ligne.querySelector('[data-atlas="logo-retirer"]');
    garder.textContent = "Garder le mien";
    garder.setAttribute("data-atlas", "photo-logo-garder");
    garder.dataset.va = "garde";
    garder.dataset.dit = "Ton logo reste.";
    propose.querySelector('[data-atlas="photo-repris"]').after(ligne);

    // GARDER LE MIEN : rien ne bouge, et c'est dit.
    const garde = etat("garde");
    quoi(garde);
    repris(garde, "Repris : vos couleurs, vos mentions.", `Votre logo reste. ${POLICE}`);

    // LOGO PRIS : l'écran rechargé a perdu le message, il revient à sa place.
    const apres = etat("pris");
    quoi(apres);
    const message = etat("aujourdhui").querySelector('[data-atlas="photo-repris"]').cloneNode(true);
    [...apres.querySelectorAll("p")].find((n) => n.textContent === QUOI).after(message);
    repris(apres, "Repris : votre logo, sa place, le fond de page, vos couleurs, vos mentions.", POLICE);
  },
  sortie: SORTIE,
});

// La barre d'onglets garde la zone du bas de son iPhone (le défaut de sa
// capture du 16 décembre, `TODO.md`, « les planches figées cachent leurs
// boutons »), comme `fond-sur-quelles-pages`.
const html = readFileSync(SORTIE, "utf8")
  .replace("</head>", `${STYLE}</head>`)
  .replace(/--atlas-barre: (\d+(?:\.\d+)?)px;/, "--atlas-barre: calc($1px + env(safe-area-inset-bottom));");
writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${Math.round(html.length / 1024)} Ko (composé ${Math.round(taille / 1024)} Ko)`);

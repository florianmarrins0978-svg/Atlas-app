import assert from "node:assert/strict";
// Module JavaScript repris tel quel de `appli/` : `allowJs` le laisse passer,
// et `checkJs` étant coupé, il n'est pas typé. C'est voulu — le typer aurait
// été le réécrire, donc en faire une seconde implémentation.
import { calculerPlan, optionsCatalogue, quantiteEcrite } from "../src/lib/arrosage/calcul.js";
import { CATALOGUE } from "../src/lib/arrosage/catalogue.js";

// Le calcul d'arrosage, tel qu'il tourne dans l'application.
//
// **Ce fichier ne réécrit rien** : `src/lib/arrosage/calcul.js` est la copie du
// calcul que le patron éprouve sur son téléphone depuis le 17 août 2026. Ce que
// cette suite tient, c'est que la PORTE D'ENTRÉE serveur rend bien ce que le
// calcul rend — et que rien ne s'invente au passage.
//
// **LE CONTRÔLE QUI COMPTE EST LE DÉBIT.** Un réseau qui demande plus que ce que
// le compteur donne, c'est un arroseur qui ne monte pas — et le paysagiste le
// découvre chez le client, pas ici.

let echecs = 0;
const dire = (bon: boolean, quoi: string) => {
  console.log(`${bon ? "  ✓" : "  ✗"} ${quoi}`);
  if (!bon) echecs++;
};

// Le jardin de la maquette : 96 m² devant, 120 m² derrière, 34 m de haie.
const JARDIN = {
  seau: 10,
  temps: 20,
  pression: 3,
  compteur: "oui",
  zones: [
    { type: "gazon", nom: "Pelouse devant", L: 16, l: 6 },
    { type: "gazon", nom: "Pelouse derrière", L: 15, l: 8 },
    { type: "haie", nom: "Haie", ml: 22 },
    { type: "massif", nom: "Massifs", ml: 12 },
  ],
};

console.log("=== Le calcul d'arrosage, côté serveur ===\n");

const plan = calculerPlan(JARDIN);

// ── 1. Le débit au seau ─────────────────────────────────────────────────────
// 10 L en 20 s font 0,5 L/s, donc 1,80 m³/h. C'est le chiffre de sa capture.
dire(
  Math.abs(plan.debitDisponible - 1.8) < 0.001,
  `10 L en 20 s donnent ${plan.debitDisponible.toFixed(2)} m³/h`,
);

// ── 2. AUCUN RÉSEAU AU-DESSUS DU DÉBIT ──────────────────────────────────────
//
// C'est la raison d'être du découpage. Sans ce contrôle, la suite entière
// pourrait passer au vert sur un plan qui ne peut pas fonctionner.
const pire = Math.max(...plan.secteurs.map((s: { debit: number }) => s.debit));
dire(
  pire <= plan.limite + 1e-9,
  `le réseau le plus gourmand demande ${pire.toFixed(2)} m³/h pour ${plan.limite.toFixed(2)} admis`,
);
dire(plan.secteurs.length >= 2, `${plan.secteurs.length} réseaux — un jardin de cette taille en demande plusieurs`);

// **La demande totale doit dépasser le débit**, sinon un seul réseau aurait
// suffi et le découpage ne servirait à rien.
dire(
  plan.demande > plan.debitDisponible,
  `la demande totale (${plan.demande.toFixed(2)} m³/h) dépasse le disponible (${plan.debitDisponible.toFixed(2)})`,
);

// ── 3. Le programmateur a assez de voies ────────────────────────────────────
dire(
  plan.voies >= plan.secteurs.length,
  `programmateur ${plan.voies} voies pour ${plan.secteurs.length} réseaux`,
);

// ── 4. Le matériel sort du CATALOGUE, pas de nulle part ─────────────────────
dire(plan.materiel.length > 0, `${plan.materiel.length} lignes de matériel`);
const sansNom = plan.materiel.filter((l: { nom?: string }) => !l.nom || !l.nom.trim());
dire(sansNom.length === 0, `aucune ligne de matériel sans libellé (${sansNom.length} trouvée(s))`);
const quantitesFausses = plan.materiel.filter(
  (l: { q: number }) => !Number.isFinite(l.q) || l.q <= 0
);
dire(
  quantitesFausses.length === 0,
  `aucune quantité nulle ou absurde${quantitesFausses.length ? ` — ${JSON.stringify(quantitesFausses[0])}` : ""}`,
);

// ── 5. Un jardin vide ne rend pas un plan ───────────────────────────────────
const vide = calculerPlan({ seau: 10, temps: 20, zones: [] });
dire(vide.secteurs.length === 0, "aucune zone : aucun réseau, et non un réseau vide");

// ── 6. Une mesure EFFACÉE ne donne pas un débit inventé ─────────────────────
//
// **Ce que ce contrôle a appris.** Il exigeait d'abord qu'un appel SANS mesure
// rende zéro. Il rendait 1,80 — parce que le calcul repris part de valeurs par
// défaut (10 L en 20 s), comme le fait sa page depuis le 17 août : les champs
// y sont pré-remplis, et il les corrige sous les yeux.
//
// Ce n'est donc pas une invention tant que les cases sont VISIBLES et
// modifiables. Ce qui en serait une, c'est de rendre un débit quand il a effacé
// la mesure — et c'est cela qu'on tient ici.
const efface = calculerPlan({ seau: 0, temps: 0, zones: JARDIN.zones });
dire(
  efface.debitDisponible === 0,
  `mesure effacée : le débit vaut ${efface.debitDisponible} — il ne se devine pas`,
);
dire(
  efface.secteurs.every((s: { debit: number }) => s.debit > 0),
  "sans débit connu, le découpage ne rend pas de réseaux à zéro",
);

// ── 7. Deux appels de suite ne se contaminent pas ───────────────────────────
//
// Le calcul repris travaille sur un état global : sur un serveur, deux
// artisans calculent en même temps. La porte d'entrée le restaure en sortant,
// et c'est ce qu'on vérifie ici.
const encore = calculerPlan(JARDIN);
dire(
  encore.secteurs.length === plan.secteurs.length &&
    Math.abs(encore.debitDisponible - plan.debitDisponible) < 1e-9,
  `un second appel rend le même plan (${encore.secteurs.length} réseaux, ${encore.debitDisponible.toFixed(2)} m³/h)`,
);
const autre = calculerPlan({ seau: 5, temps: 20, zones: [{ type: "gazon", L: 10, l: 5 }] });
const apres = calculerPlan(JARDIN);
dire(
  apres.secteurs.length === plan.secteurs.length,
  `un appel intercalé (${autre.secteurs.length} réseaux) ne change pas le suivant`,
);

// ── 8. Le catalogue est là, et il se déclare ────────────────────────────────
const options = optionsCatalogue();
dire(options.marques.length >= 2, `${options.marques.length} marques proposées`);
dire(
  options.marques.some((m: { defaut?: boolean }) => m.defaut),
  "une marque est le défaut, comme il l'a demandé (Rain Bird)",
);

// ── 9. LE SEUIL Ø25 → Ø32, ET SON ACCORD AVEC LE VERDICT ────────────────────
//
// **Sa demande du 22 août 2026 :** *« passé un certain nombre de mètres
// linéaires, il faut passer du PEHD Ø25 à celui en Ø32 ; j'aimerais que mon
// outil arrosage puisse faire la même chose. »*
//
// **Le contrôle qui compte n'est pas la valeur du seuil, c'est son ACCORD avec
// le verdict.** Deux chiffres sortent maintenant du même calcul : « le Ø25
// tient jusqu'à 54 m » et, sur une longueur saisie, « le Ø25 suffit / ne suffit
// pas ». S'ils se contredisent — et une formule retournée de travers les
// contredirait sans rien casser d'autre —, c'est la liste entière qu'on cesse
// de croire (`CLAUDE.md` §4 bis). On éprouve donc les deux côtés du seuil.
{
  const auSeuil = calculerPlan({ ...JARDIN, amenee: 1 });
  const seuil = auSeuil.amenee.longueurMax25;
  // **`seuil > 0` NE PROUVAIT RIEN, et il a fallu le voir pour le croire.** En
  // retournant la formule de travers (multiplier au lieu de diviser), le seuil
  // tombe à quatre dix-millièmes de mètre : « supérieur à zéro », donc vert,
  // en annonçant « 0 m » à l'écran. C'est le contrôle qui mesure zéro du
  // `CLAUDE.md` §5, dans sa version la plus sournoise — il affichait le bon
  // chiffre et concluait le contraire.
  //
  // On exige donc une longueur PLAUSIBLE : sous 5 m, aucune amenée ne serait
  // jamais en Ø25 ; au-delà de 500 m, ce n'est plus un jardin.
  dire(
    seuil >= 5 && seuil <= 500,
    `le Ø25 tient jusqu'à ${seuil.toFixed(0)} m à ${auSeuil.amenee.debit.toFixed(2)} m³/h`,
  );

  // **LE SEUIL N'EST PLUS UNE CONSTANTE, et c'est le prix de l'auto-cohérence.**
  // Depuis que la pression retenue est celle du dernier arroseur (§12),
  // allonger l'amenée fait perdre davantage, donc baisse cette pression, donc
  // change la buse retenue et son débit — et le seuil avec. Vérifier la
  // bascule au mètre près n'a donc plus de sens : c'est un point fixe, pas une
  // frontière fixe.
  //
  // Ce qui reste vrai et qui compte : **il existe une bascule, et le Ø25 tient
  // du bon côté.** On l'éprouve aux deux bouts.
  const court = calculerPlan({ ...JARDIN, amenee: 5 });
  const long = calculerPlan({ ...JARDIN, amenee: 400 });
  dire(
    court.amenee.diametre === 25 && long.amenee.diametre === 32,
    `amenée de 5 m : Ø${court.amenee.diametre} · de 400 m : Ø${long.amenee.diametre}`,
  );

  // Le Ø32 tient forcément plus loin que le Ø25, à débit égal. Une inversion
  // des diamètres dans la formule se verrait ici, et nulle part ailleurs.
  //
  // **Et « plus loin » se mesure, sinon deux quasi-zéros le satisfont.** Le
  // rapport réel vaut 3,4 à section constante ; on exige au moins le double,
  // ce qu'aucune erreur de diamètre ne franchit par hasard.
  dire(
    auSeuil.amenee.longueurMax32 >= auSeuil.amenee.longueurMax25 * 2,
    `le Ø32 tient plus loin (${auSeuil.amenee.longueurMax32.toFixed(0)} m) que le Ø25 (${seuil.toFixed(0)} m)`,
  );

  // **LA VITESSE NE FAIT PLUS PASSER EN Ø32** (sa décision du 16 octobre 2026,
  // « je ne veux pas que tu brides les réseaux ») : seule la perte, donc la
  // longueur, décide. Une amenée courte reste en Ø25 même sous un gros débit.
  // 10 L en 8 s font 4,50 m³/h.
  const gros = calculerPlan({
    seau: 10, temps: 8, pression: 3, amenee: 5,
    zones: [{ type: "gazon", nom: "Grande pelouse", L: 40, l: 30 }],
  });
  dire(
    !("debitMax25" in gros.amenee) && gros.amenee.motif !== "debit",
    `plus aucun plafond de vitesse sur l'amenée (motif : ${gros.amenee.motif})`,
  );
  dire(
    gros.amenee.longueurMax25 > 0,
    `et le seuil du Ø25 reste calculable (${gros.amenee.longueurMax25.toFixed(0)} m) : ` +
      "aucune longueur n'est annoncée à zéro sans raison",
  );

  // Ce jardin-ci reste dans le Ø25 : le contrôle ci-dessus ne doit pas rougir
  // partout, sinon il ne dit plus rien.
  dire(
    plan.amenee.diametre === 25,
    `le jardin de la maquette reste en Ø25 (${plan.amenee.debit.toFixed(2)} m³/h sur ${plan.amenee.longueur} m)`,
  );
}

// ── 10. LA BUSE EST RAMENÉE À LA PRESSION DU CHANTIER ───────────────────────
//
// **Sa demande du 22 août 2026 : « oui code le ».** Le catalogue ne donne qu'une
// valeur par buse, à une pression de référence (2,5 bar pour ses turbines Rain
// Bird). Le calcul les prenait telles quelles : sur un robinet à 2 bar, cela
// mettait un arroseur de trop par réseau — la pression tombe, les turbines
// sortent à moitié, et le gazon jaunit en bout de ligne.
{
  const ZONE = [{ type: "gazon", nom: "Pelouse", L: 20, l: 12 }];
  const aLaReference = calculerPlan({ seau: 10, temps: 20, pression: 2.5, zones: ZONE });
  const quadruple = calculerPlan({ seau: 10, temps: 20, pression: 10, zones: ZONE });
  const moitie = calculerPlan({ seau: 10, temps: 20, pression: 2, zones: ZONE });

  // **LA LOI S'ÉPROUVE À BUSE CONSTANTE — et c'est le raffinement qui l'impose.**
  //
  // La première version comparait 2,5 bar à 10 bar et exigeait un rapport de
  // débit de exactement 2 (√4). Elle a cessé d'être juste le soir même, quand
  // la pression de dimensionnement est devenue celle du DERNIER ARROSEUR
  // (§12) : à 10 bar de source il n'en arrive plus 10 au bout, et à 2,5 la
  // portée réduite fait choisir une buse plus petite. Deux choses changeaient
  // à la fois, et le rapport ne prouvait plus rien.
  //
  // On compare donc deux pressions PROCHES, où la même buse est retenue, et
  // l'on exige alors l'égalité avec √(P₂/P₁) — les pressions étant celles qui
  // ont CHOISI les buses, pas celles de la source.
  //
  // **3,3 et 3,5 bar depuis le 16 octobre 2026.** La recherche de la pression
  // de choix (§467) a déplacé la bascule de buse sur cette pelouse : à 3 bar,
  // elle tient désormais sur deux vannes en buse 1,5, à 3,2 sur trois en buse
  // 3,0. Les deux pressions comparées doivent tomber du même côté.
  const bas = calculerPlan({ seau: 10, temps: 20, pression: 3.3, zones: ZONE });
  const haut = calculerPlan({ seau: 10, temps: 20, pression: 3.5, zones: ZONE });
  const buses = (p: { materiel: { nom: string; q: number }[] }) =>
    JSON.stringify(p.materiel.filter((m) => /buse/i.test(m.nom)));
  const attendu = Math.sqrt(haut.pressionDeChoix / bas.pressionDeChoix);
  const observe = haut.demande / bas.demande;
  dire(
    buses(bas) === buses(haut) && Math.abs(observe - attendu) < 0.005,
    `même buse à 3,3 et 3,5 bar : le débit suit √P (${observe.toFixed(4)} observé, ` +
      `${attendu.toFixed(4)} attendu)`,
  );

  // **La portée ne se GONFLE jamais.** L'exposant de la portée est une
  // estimation, pas un relevé de ses catalogues : l'appliquer vers le haut
  // ferait espacer les arroseurs sur un chiffre supposé, et un espacement trop
  // large est un trou d'arrosage qu'on ne découvre qu'en juillet. À très forte
  // pression, AUCUNE portée ne doit donc être corrigée : le calcul s'arrête à
  // celle du catalogue.
  dire(
    quadruple.porteeEstimee === false,
    "à 10 bar, aucune portée n'est gonflée au-delà de celle du catalogue",
  );

  // **En dessous, on réduit — et ça se voit.** Moins de portée, donc au moins
  // autant d'arroseurs ; moins de débit par tête, mais la pose se resserre.
  // Ce qui est tenu ici : le calcul n'est plus indifférent à la pression.
  dire(
    Math.abs(moitie.demande - aLaReference.demande) > 0.001,
    `à 2 bar la demande (${moitie.demande.toFixed(2)}) diffère de celle à 2,5 bar (${aLaReference.demande.toFixed(2)})`,
  );

  // **À la pression de référence, RIEN ne doit changer.** Une correction qui
  // s'applique même à rapport égal introduirait un écart d'arrondi partout, et
  // les plans d'hier ne seraient plus ceux d'aujourd'hui sans raison.
  const encore = calculerPlan({ seau: 10, temps: 20, pression: 2.5, zones: ZONE });
  dire(
    encore.demande === aLaReference.demande,
    `à la pression du catalogue, le plan est inchangé (${encore.demande.toFixed(3)} m³/h)`,
  );
}

// ── 11. LA PRESSION AU BOUT DÉCIDE, LE TUYAU NE PLAFONNE PLUS ───────────────
//
// ~~Aucun réseau ne dépasse ce que le tuyau passe~~ (sa déduction du 22 août
// 2026) : **barré le 16 octobre 2026**, sur sa décision : *« je ne veux pas que
// tu brides les réseaux, je veux que tu prennes le calcul de débit pression »*.
// Ce qui le remplace : quelle que soit la source, chaque tête se lève, et le
// calcul ajoute une vanne plutôt que de laisser le bout de ligne sans pression.
{
  for (const secondes of [20, 12, 8, 4]) {
    const p = calculerPlan({
      seau: 10, temps: secondes, pression: 3,
      zones: [
        { type: "gazon", nom: "Grande pelouse", L: 30, l: 20 },
        { type: "gazon", nom: "Autre pelouse", L: 24, l: 14 },
      ],
    });
    dire(
      !p.pressionTropBasse && !("limiteDuTuyau" in p),
      `source ${p.debitDisponible.toFixed(2)} m³/h : ${p.secteurs.length} réseaux, ${p.pressionAuxArroseurs.toFixed(2)} bar au dernier arroseur, rien de bridé par le tuyau`,
    );
  }
}

// ── LA PLUVIOMÉTRIE NE SÉPARE PLUS DEUX SECTEURS (23 août 2026) ─────────────
//
// **Sa décision, en trois mots :** *« ne prends pas en compte la
// pluviométrie »*. Elle était dans la clé de secteur depuis le 17 août, et
// c'est lui qui l'y avait mise — c'est donc lui qui l'en retire.
//
// **Ce que cette suite tient, c'est la BASCULE**, pas l'idée : deux pelouses de
// tailles très différentes reçoivent des buses différentes, donc des
// pluviométries différentes. Avant, elles ne pouvaient pas se retrouver sur la
// même vanne ; maintenant elles le peuvent. Si quelqu'un remettait la
// pluviométrie dans la clé, ce contrôle rougirait aussitôt.
//
// **Le jardin est choisi pour que la bascule se VOIE au niveau des têtes**, et
// pas seulement des groupes. Une petite pelouse et une grande reçoivent des
// buses différentes (0,75 et 1,0), et la coupe tombe au milieu : une vanne
// porte les deux. Sur d'autres jardins, les deux zones tombent bien dans le
// même groupe mais la coupe retombe sur leur limite — le contrôle passerait
// alors au vert sans rien avoir montré.
//
// **Le jardin est de 5 × 5 et 6 × 5 depuis le 23 novembre 2026**, et non plus
// de 6 × 5 et 20 × 7. Ses règles du même jour (chaque pelouse partagée en parts
// égales, une vanne de plus dès qu'elle donne 0,1 bar au dernier arroseur)
// séparent presque toujours deux pelouses de buses différentes : sur 6 × 5 et
// 20 × 7, plus rien ne se mêlait, et le contrôle aurait rougi sur un plan juste.
// Ici, les deux petites pelouses tiennent ensemble sur une seule vanne, une en
// 3504 buse 0,75, l'autre en 3504 buse 1,0 : la bascule se voit encore.
{
  const deuxBuses = calculerPlan({
    seau: 10, temps: 20, pression: 3, amenee: 30,
    zones: [
      { id: 1, type: "gazon", nom: "Petite", L: 5, l: 5 },
      { id: 2, type: "gazon", nom: "Grande", L: 6, l: 5 },
    ],
  });
  const busesParReseau = new Map<number, Set<string>>();
  for (const z of deuxBuses.dessin as { buse: string | null; points: { reseau?: number }[] }[]) {
    for (const pt of z.points) {
      if (pt.reseau === undefined) continue;
      if (!busesParReseau.has(pt.reseau)) busesParReseau.set(pt.reseau, new Set());
      busesParReseau.get(pt.reseau)!.add(z.buse ?? "?");
    }
  }
  const melange = [...busesParReseau.values()].some((b) => b.size > 1);
  dire(melange, "deux buses différentes peuvent partager une vanne — la pluviométrie ne coupe plus");

  // **Mais le MATÉRIEL sépare toujours.** Une turbine et une tuyère ne
  // s'ouvrent pas ensemble : l'une verse trois fois plus vite que l'autre, et
  // c'est une règle qu'il n'a pas retirée.
  const turbineEtTuyere = calculerPlan({
    seau: 10, temps: 12, pression: 3, compteur: "oui",
    zones: [
      { id: 1, type: "gazon", nom: "Grande", x: 0, y: 0, L: 14, l: 14 },
      { id: 2, type: "gazon", nom: "Couloir", x: 0, y: 14, L: 10, l: 3 },
    ],
  });
  const clesParReseau = new Map<number, Set<string>>();
  for (const z of turbineEtTuyere.dessin as { cle: string; points: { reseau?: number }[] }[]) {
    for (const pt of z.points) {
      if (pt.reseau === undefined) continue;
      if (!clesParReseau.has(pt.reseau)) clesParReseau.set(pt.reseau, new Set());
      clesParReseau.get(pt.reseau)!.add(z.cle);
    }
  }
  dire(
    [...clesParReseau.values()].every((c) => c.size === 1),
    "une turbine et une tuyère ne partagent JAMAIS une vanne — cette règle-là tient",
  );

  // ── UN SECTEUR NOMME LES ZONES QU'IL ARROSE ───────────────────────────────
  //
  // **Défaut révélé par le retrait de la pluviométrie, et par rien d'autre.**
  // Tant qu'elle coupait, un groupe ne portait qu'un modèle et retombait
  // presque toujours sur une seule zone : nommer le groupe entier revenait au
  // même. Depuis, deux pelouses de buses différentes tombent dans le même
  // groupe — et la coupe par points contigus peut retomber exactement sur leur
  // limite. L'écran annonçait « Devant + Derrière » pour une vanne qui n'arrose
  // que « Devant ». **Un plan qui nomme la mauvaise zone fait creuser au
  // mauvais endroit.**
  const surLaLimite = calculerPlan({
    seau: 10, temps: 20, pression: 3, amenee: 30,
    zones: [
      { id: 1, type: "gazon", nom: "Devant", L: 16, l: 6 },
      { id: 2, type: "gazon", nom: "Derrière", L: 15, l: 8 },
    ],
  });
  // **On éprouve la RÈGLE, pas la mise en page.** La première version figeait
  // « deux vannes nommées Devant et Derrière » : le 23 août, le choix de buse a
  // changé, la coupe est tombée à trois vannes, et le contrôle a rougi sur un
  // plan parfaitement juste. La seconde exigeait qu'aucune vanne ne porte deux
  // noms : le 16 octobre, la recherche de la pression de choix a ramené ce
  // jardin à deux vannes, dont une arrose VRAIMENT les deux pelouses. Ce qui
  // doit tenir, et rien d'autre : le nom d'une vanne est celui des zones de ses
  // têtes, ni plus ni moins.
  const zonesDeVanne = new Map<number, Set<string>>();
  for (const z of surLaLimite.dessin as { nom: string; points: { reseau?: number }[] }[]) {
    for (const pt of z.points) {
      if (pt.reseau === undefined) continue;
      if (!zonesDeVanne.has(pt.reseau)) zonesDeVanne.set(pt.reseau, new Set());
      zonesDeVanne.get(pt.reseau)!.add(z.nom);
    }
  }
  const noms = (surLaLimite.secteurs as { nom: string }[]).map((x) => x.nom);
  const fautes = noms.filter((nom, i) => {
    const vraies = [...(zonesDeVanne.get(i) ?? [])].sort().join(" + ");
    return nom.split(" + ").sort().join(" + ") !== vraies;
  });
  dire(
    noms.length >= 2 && zonesDeVanne.size === noms.length && fautes.length === 0,
    `chaque vanne nomme la zone qu'elle arrose, pas tout son groupe (${noms.join(", ")})`,
  );
}

// ── « 13x », ET NON « 13 u » (23 août 2026) ─────────────────────────────────
//
// Sa demande : *« pour le calcul des pièces, 13x et pas 13 u »*. **L'unité
// reste dans les données** — c'est elle qui distingue une pièce qu'on compte
// d'un tuyau qu'on mesure. Seul le mot affiché change, et il change des deux
// côtés à la fois : la page publiée et l'application appellent la même
// fonction.
dire(quantiteEcrite(13, "u") === "13x", `13 pièces s’écrivent « ${quantiteEcrite(13, "u")} »`);
dire(quantiteEcrite(1, "u") === "1x", `une pièce s’écrit « ${quantiteEcrite(1, "u")} »`);
dire(
  quantiteEcrite(80, "ml") === "80 ml",
  `80 mètres restent des mètres : « ${quantiteEcrite(80, "ml")} » — « 80x de PE Ø25 » ne se commande pas`,
);

// ── 12. CE QUI ARRIVE AU DERNIER ARROSEUR ───────────────────────────────────
//
// **Sa demande du 22 août 2026 : « oui corrige la 1 ».** Jusque-là, seule
// l'amenée était comptée ; ce qui restait au pied du dernier arroseur d'une
// ligne — après l'électrovanne, la ligne, ses raccords et l'antenne Ø16 —
// n'était calculé nulle part. Un arroseur qui ne reçoit pas la pression de sa
// buse porte moins loin que le plan ne le suppose, et le coin qu'il devait
// atteindre jaunit en juillet.
{
  const JARDIN_PRESSION = {
    seau: 10, temps: 20, pression: 3, amenee: 30,
    zones: [
      { type: "gazon", nom: "Pelouse devant", L: 16, l: 6 },
      { type: "gazon", nom: "Pelouse derrière", L: 15, l: 8 },
    ],
  };
  const p = calculerPlan(JARDIN_PRESSION);

  dire(
    p.pressionAuxArroseurs > 0 && p.pressionAuxArroseurs < 3,
    `3 bar à la source, ${p.pressionAuxArroseurs.toFixed(2)} au dernier arroseur`,
  );

  // **L'arithmétique doit se REFAIRE À LA MAIN** (`CLAUDE.md` §4 bis) : deux
  // chiffres d'un même écran qui ne se recomposent pas, c'est toute la liste
  // dont on cesse de douter à raison.
  dire(
    Math.abs(3 - p.perteAmenee - p.perteReseau - p.pressionAuxArroseurs) < 1e-9,
    `3 − ${p.perteAmenee.toFixed(3)} − ${p.perteReseau.toFixed(3)} = ${p.pressionAuxArroseurs.toFixed(3)}`,
  );

  // **Le réseau perd plus que l'amenée**, et c'est bien pour ça que l'ignorer
  // était le trou : l'électrovanne seule pèse plus que trente mètres de Ø25.
  dire(
    p.perteReseau > p.perteAmenee,
    `le réseau perd ${p.perteReseau.toFixed(2)} bar, l'amenée ${p.perteAmenee.toFixed(2)}`,
  );

  // ── LE DÉBIT DÉCROÎT LE LONG DE LA LIGNE : UNE VALEUR DE RÉFÉRENCE ────────
  //
  // Entre la vanne et la première tête passe le débit du réseau entier ; entre
  // la première et la deuxième, ce débit moins une tête. Compter le débit
  // total sur toute la longueur — le raccourci tentant — donne **0,77 bar au
  // lieu de 0,44** sur ce jardin : assez pour condamner des plans qui
  // tiennent, et un avertissement qui parle à tort s'apprend à être ignoré.
  //
  // **Une borne large ne prouvait rien.** La première version de ce contrôle
  // exigeait « moins du double du pire débit » : les deux versions du calcul,
  // la juste et la fausse, y passaient au vert. Il a fallu injecter le défaut
  // pour s'en apercevoir (`CLAUDE.md` §5 — un contrôle qui n'a jamais échoué
  // ne prouve rien).
  //
  // On fige donc la VALEUR, à cinq millièmes de bar près. C'est volontairement
  // sévère : ce chiffre décide du nombre d'arroseurs par ligne, et il n'a pas
  // le droit de bouger en silence (`CLAUDE.md` §4 ter). S'il change pour une
  // bonne raison — une constante relevée chez son fournisseur, une formule
  // corrigée — cette ligne se met à jour SCIEMMENT, avec la raison en commit.
  //
  // **ELLE A BOUGÉ LE 23 AOÛT 2026, DE 0,442 À 0,436**, et voici la raison —
  // sans elle, cette ligne serait un simple re-calage, exactement ce que le
  // commentaire ci-dessus interdit.
  //
  // Le patron a retiré la pluviométrie de la clé de secteur (*« ne prends pas
  // en compte la pluviométrie »*, `ARCHITECTURE.md` §151). Sur CE jardin, les
  // deux pelouses reçoivent des buses différentes — 0,75 devant, 1,5 derrière :
  //
  //   avant : « Devant » 0,96 · « Derrière » 1,50   → deux secteurs séparés
  //   après : « Devant + Derrière » 0,94 et 1,47    → les deux mêlées
  //
  // La coupe n'est plus au même endroit, donc la ligne la plus chargée ne porte
  // plus le même débit, donc elle ne perd plus la même chose. **Vérifié en
  // remettant la pluviométrie dans la clé : la valeur redevient 0,442.** Ce
  // n'est pas la formule qui a changé, c'est le jardin qu'on lui donne.
  //
  // **ELLE A REBOUGÉ LE 23 AOÛT AU SOIR, DE 0,436 À 0,386.** Même raison qu'une
  // heure plus tôt, autre cause : ce n'est plus le découpage qui a changé, c'est
  // LE CHOIX DE LA BUSE. Sa colère — *« cinq réseaux pour ça ??????? »* — a
  // retourné le critère : on ne prend plus la plus grande buse qui pave, mais
  // celle qui demande le moins de vannes. Sur ce jardin :
  //
  //   avant : « Devant » 3504 buse 1,5 · 4 têtes    → deux vannes
  //   après : « Devant » 3504 buse 0,75 · 8 têtes   → trois vannes, plus fines
  //
  // Des buses plus fines font des lignes qui portent moins de débit, donc qui
  // perdent moins. Ce n'est toujours pas la formule qui a changé : c'est le plan
  // qu'on lui donne.
  //
  // **ELLE A BOUGÉ LE 16 OCTOBRE 2026, DE 0,386 À 0,523**, et ce n'est toujours
  // pas la formule. Le plan d'avant choisissait ses buses à une pression qui
  // n'arrivait pas (§467) ; corrigé, le même jardin tient sur DEUX vannes au
  // lieu de trois (8 × 3504 buse 1,0 et 6 × 5000 Plus buse 1,0 u+). Une vanne
  // de moins, ce sont des lignes plus chargées, donc qui perdent plus.
  //
  // **ELLE A BOUGÉ LE 16 OCTOBRE 2026 AU SOIR, DE 0,523 À 0,606**, et cette fois
  // c'est bien le tuyau : son Ø25 relevé sur ses photos a 19,0 mm de passage, et
  // non 20,4 (§469). Le plan est le même (deux vannes, 8 × 3504 buse 0,75 et
  // 6 × 3504 buse 1,0) ; la ligne, plus étroite, perd davantage.
  //
  // **ELLE A BOUGÉ LE 17 OCTOBRE 2026, DE 0,606 À 0,618**, et c'est l'électrovanne :
  // le forfait de 0,25 bar cède la place à la fiche Rain Bird de sa 100-DV, lue
  // au débit de la vanne (Valves, p. 89). Le plan ne change pas.
  //
  // **ELLE A BOUGÉ LE 22 NOVEMBRE 2026, DE 0,618 À 0,641**, et c'est le plan :
  // sa décision de poser les turbines aux écartements de Rain Bird (« Non
  // prend les écartement de rainbird »). Toujours deux vannes, mais des buses
  // qui portent plus loin : « Pelouse devant » 8 × 3504 buse 1,0 au lieu de
  // 0,75, « Pelouse derrière » 6 × 5000 Plus buse 1,0 u+ au lieu de 3504 buse
  // 1,0. La formule n'a pas bougé.
  //
  // **ELLE A BOUGÉ LE 23 NOVEMBRE 2026, DE 0,641 À 0,445**, et c'est le plan :
  // ses trois règles du jour. Deux modèles de turbine ne partagent plus une vanne
  // (*« Non, jamais ensemble »*) : la seconde vanne portait une 3504 de la
  // pelouse devant avec les six 5000 Plus. Une pelouse partagée l'est en parts
  // égales. Et une vanne de plus dès qu'elle donne 0,1 bar au dernier arroseur
  // (*« dès 0,1 bar gagné »*) : la pelouse devant passe sur deux vannes de
  // 4 + 4 (0,80 m³/h chacune), les 5000 Plus sur la troisième (1,26), et le
  // dernier arroseur reçoit 2,27 bar au lieu de 2,03. La formule n'a pas bougé.
  const PERTE_RESEAU_ATTENDUE = 0.445;
  dire(
    Math.abs(p.perteReseau - PERTE_RESEAU_ATTENDUE) < 0.005,
    `la perte du réseau vaut ${p.perteReseau.toFixed(3)} bar (${PERTE_RESEAU_ATTENDUE} attendu — ` +
      "0,773 si le débit ne décroissait pas le long de la ligne)",
  );

  // **Une pression de source trop faible se DIT, et ne se rattrape pas.**
  const faible = calculerPlan({ ...JARDIN_PRESSION, pression: 1 });
  dire(
    faible.pressionTropBasse === true,
    `1 bar à la source : l'outil alerte (${faible.pressionAuxArroseurs.toFixed(2)} bar au bout)`,
  );
  dire(
    p.pressionTropBasse === false,
    "3 bar à la source : aucune alerte — un avertissement qui parle à tort s'apprend à être ignoré",
  );

  // **LA GLOBALE NE DOIT PAS SURVIVRE À L'APPEL** — et c'est gardé DEUX fois :
  // `decouper` repart de la source à chaque passe 1, et `calculerPlan` remet à
  // zéro dans son `finally`. Ce contrôle ne rougit donc que si les deux sautent
  // ensemble ; retirer l'une des deux ne le fait pas broncher, et il a fallu
  // l'essayer pour le savoir.
  //
  // **On le garde en le disant.** C'est une défense en profondeur, pas une
  // sentinelle : le prétendre serait pire que de l'avoir retiré. Ce qu'il tient
  // vraiment, c'est qu'aucun troisième chemin n'introduise la fuite plus tard —
  // sur un serveur, deux artisans calculent en même temps.
  calculerPlan({ seau: 10, temps: 20, pression: 1.2, zones: [{ type: "gazon", L: 30, l: 20 }] });
  const apresUnAutre = calculerPlan(JARDIN_PRESSION);
  dire(
    Math.abs(apresUnAutre.pressionAuxArroseurs - p.pressionAuxArroseurs) < 1e-9,
    `un jardin à 1,2 bar intercalé ne déteint pas sur le suivant ` +
      `(${apresUnAutre.pressionAuxArroseurs.toFixed(3)} bar)`,
  );
}

// ── 13. LE RÉDUCTEUR EST POUR LE GOUTTE-À-GOUTTE, ET POUR LUI SEUL ──────────
//
// **Sa règle du 22 août 2026 :** *« non, remets-le, il est utilisé pour le
// goutte-à-goutte seulement »*.
//
// **Deux erreurs de suite avant d'y arriver, et la seconde est instructive.**
// La pièce était d'abord facturée d'office, sans source. Sa notice Rain Bird
// m'a fait la conditionner à la pression — *« if pressure is greater than
// 80 psi (5,5 bar), install a pressure regulator »* — ce qui la retirait de
// tous ses chantiers à 3 bar. C'était encore faux : **une notice dit ce que le
// MATÉRIEL supporte, jamais ce que le CHANTIER exige.** Une gaine de goutteurs
// veut un réducteur quelle que soit la pression d'arrivée ; un réseau de
// turbines n'en veut pas, même à 6 bar.
{
  const arroseursSeuls = calculerPlan({
    seau: 10, temps: 20, pression: 3,
    zones: [{ type: "gazon", nom: "Pelouse", L: 16, l: 6 }],
  });
  const avecGoutteAGoutte = calculerPlan({
    seau: 10, temps: 20, pression: 3,
    zones: [{ type: "gazon", nom: "Pelouse", L: 16, l: 6 }, { type: "haie", nom: "Haie", ml: 22 }],
  });
  // **Et la pression n'y change rien** : c'est ce que la version d'avant avait
  // faux, et ce contrôle-ci l'empêche de revenir.
  const arroseursAHautePression = calculerPlan({
    seau: 10, temps: 20, pression: 6,
    zones: [{ type: "gazon", nom: "Pelouse", L: 16, l: 6 }],
  });
  // **C'est SON réducteur de pression depuis le 16 octobre 2026** (le
  // « Régulateur de pression FF 3/4" » d'alors, « Réducteur de pression PN15
  // 3/4" » depuis son nom du 30 novembre 2026), celui de sa fiche de nourrice, posé sur chaque voie de goutte-à-goutte. La
  // ligne générique « Réducteur de pression » le comptait une seconde fois :
  // retirée sur sa consigne (« garde celui-là ! »).
  const regulateurs = (p: { materiel: { ref?: string; q: number }[] }) =>
    p.materiel.filter((m) => m.ref === "regulateur-ff34").reduce((n, m) => n + m.q, 0);
  // Le générique est une ligne « Réducteur de pression » qui n'est pas la sienne :
  // depuis le 30 novembre 2026, la sienne porte ce nom aussi, sous sa clé.
  const generique = (p: { materiel: { nom: string; ref?: string }[] }) =>
    p.materiel.some((m) => m.ref !== "regulateur-ff34" && /Réducteur de pression/i.test(m.nom));

  dire(regulateurs(arroseursSeuls) === 0, "que des arroseurs : aucun régulateur facturé");
  dire(regulateurs(avecGoutteAGoutte) >= 1, "une voie de goutte-à-goutte : son réducteur PN15 3/4\" est facturé");
  dire(
    regulateurs(arroseursAHautePression) === 0,
    "à 6 bar sans goutte-à-goutte : toujours aucun régulateur, c'est l'emploi qui décide, pas la pression",
  );
  dire(!generique(avecGoutteAGoutte), "plus aucun « Réducteur de pression » générique dans la liste");
}

// ── LA PERTE DE SON ÉLECTROVANNE, LUE SUR LA FICHE RAIN BIRD ────────────────
// Son accord du 17 octobre 2026 : le forfait de 0,25 bar cède la place au
// tableau de la 100-DV 1" (catalogue Rain Bird, Valves, p. 89, métrique), lu au
// débit de la vanne. À 1,32 m³/h, le tableau donne 0,263 bar : le forfait
// comptait trop peu, du côté qui fait poser une tête de trop.
{
  const p = calculerPlan({
    seau: 10, temps: 20, pression: 3, compteur: "oui",
    zones: [
      { id: 1, type: "gazon", nom: "Pelouse arrière", x: 0, y: 0, L: 12, l: 12 },
      { id: 2, type: "gazon", nom: "Pelouse avant", x: 14, y: 0, L: 8, l: 8 },
    ],
  } as never) as { secteurs: { debit: number; debitUnitaire: number; points: { x: number; y: number; debit: number }[] }[]; perteReseau: number };
  const hw = (q: number, L: number, d: number) => (10.67 * L * Math.pow(q / 3600 / 150, 1.852)) / Math.pow(d / 1000, 4.87) / 10.2;
  const TABLE: [number, number][] = [[0.23, 0.23], [0.6, 0.24], [1.2, 0.26], [3.6, 0.32], [4.5, 0.35], [6, 0.41], [9, 0.59]];
  const vanne = (q: number) => {
    if (q <= TABLE[0][0]) return TABLE[0][1];
    for (let i = 1; i < TABLE.length; i++) {
      const [q0, p0] = TABLE[i - 1], [q1, p1] = TABLE[i];
      if (q <= q1) return p0 + ((p1 - p0) * (q - q0)) / (q1 - q0);
    }
    return NaN;
  };
  const pire = Math.max(...p.secteurs.map((s) => {
    let restant = s.points.reduce((n, x) => n + x.debit, 0), lin = 0;
    for (let i = 1; i < s.points.length; i++) {
      restant -= s.points[i - 1].debit;
      lin += hw(restant, Math.abs(s.points[i].x - s.points[i - 1].x) + Math.abs(s.points[i].y - s.points[i - 1].y), 19.0);
    }
    return lin * 1.15 + vanne(s.debit) + hw(s.debitUnitaire, 2, 12.4);
  }));
  dire(Math.abs(p.perteReseau - pire) < 0.002, `la perte du pire réseau suit la fiche de la 100-DV : ${p.perteReseau.toFixed(3)} bar, à la main ${pire.toFixed(3)}`);
  dire(Math.abs(vanne(1.32) - 0.263) < 0.001, "à 1,32 m³/h, la fiche donne 0,263 bar");
}

// ── CE QUI MANQUE AU CATALOGUE SE DIT, IL NE SE COMBLE PAS ──────────────────
// Sa consigne du 16 octobre 2026 : « supprime toutes les lignes provisoires ».
// Une « Tuyère » générique servait de repli quand une marque n'en avait pas,
// et elle posait des têtes inventées sans que l'écran le dise.
{
  const toro = calculerPlan({
    seau: 10, temps: 20, pression: 3, marque: "toro",
    zones: [{ type: "gazon", nom: "Couloir", L: 10, l: 2, materiel: "tuyere" }],
  } as never) as { materiel: { ref?: string; nom: string }[]; manquants: string[] };
  dire(
    toro.manquants.some((p) => /Couloir : aucune tuyère Toro au catalogue/.test(p)),
    `une zone en tuyères Toro : le plan le dit (${JSON.stringify(toro.manquants)})`,
  );
  dire(
    !toro.materiel.some((m) => /generique|Tuyères 12/.test(`${m.ref} ${m.nom}`)),
    "et aucune tuyère inventée n'entre dans la liste",
  );
  // **AUCUNE DURÉE, AUCUNE PÉRIODE** — sa décision du 18 octobre 2026 : « on ne
  // donne pas les durées d'arrosage ni les périodes à arroser ». Le calcul ne
  // rend plus ni minutes, ni passages, et le plan n'en parle pas.
  const jardin = calculerPlan(JARDIN) as { manquants: string[]; secteurs: Record<string, unknown>[] };
  dire(
    !jardin.manquants.some((p) => /durée/.test(p)) &&
      jardin.secteurs.every((s) => !("minutes" in s) && !("passages" in s)),
    `le calcul ne rend aucune durée d'arrosage (${JSON.stringify(jardin.manquants)})`,
  );
}

// ── LE GOUTTE-À-GOUTTE EST SON TUBE TORO ─────────────────────────────────────
// UGGCBL23050, 2 l/h tous les 33 cm (16 octobre 2026).
{
  const massif = calculerPlan({
    seau: 10, temps: 20, pression: 3,
    zones: [{ type: "massif", nom: "Massif", L: 10, l: 2.4 }],
  } as never) as { secteurs: { debit: number }[]; materiel: { ref?: string; nom: string; q: number }[]; manquants: string[] };
  const tube = massif.materiel.find((m) => m.ref === "UGGCBL23050");
  dire(Boolean(tube), `la liste porte son tube UGGCBL23050 (${JSON.stringify(massif.materiel.map((m) => m.ref))})`);
  // 4 lignes (2,4 m ÷ 0,80 + 1) de 10 m : 40 m à 6,06 l/h par mètre, donc une
  // couronne de 50 m (sa réponse du 17 octobre 2026 : « 50 m par 50 m »).
  dire(
    tube?.q === 1 && tube?.nom === "tube Ø16mm 2l/h esp.33cm autorégulé, couronne de 50 m",
    `40 m de tube pour 4 lignes de 10 m : une couronne de 50 m (lu : ${tube?.q}x ${tube?.nom})`,
  );
  dire(Math.abs(massif.secteurs[0].debit - 40 * 2 / 0.33 / 1000) < 1e-9, `le débit vient de ses goutteurs (${massif.secteurs[0].debit})`);
}

// ── LES SORTIES DU GOUTTE-À-GOUTTE, SES RÈGLES DU 16 OCTOBRE 2026 ───────────
// Une sortie tous les 100 m au plus. Par vanne : un coude taraudé 25×3/4" par
// sortie, un té égal pour chaque sortie qui n'est pas la dernière. Sur le
// coude : le té Palaplast MID6321 pour une boucle, aucun bouchon ; deux
// bouchons MID6371 quand le té laisse deux bouts ouverts. Jamais de filtre.
{
  type Plan = { secteurs: unknown[]; materiel: { ref?: string; nom: string; q: number }[]; manquants: string[] };
  const plan = (zones: unknown[]) => calculerPlan({ seau: 10, temps: 20, pression: 3, zones } as never) as Plan;
  const q = (p: Plan, ref: string) => p.materiel.find((m) => m.ref === ref)?.q ?? 0;
  const pieces = (p: Plan) => JSON.stringify(p.materiel.map((m) => `${m.ref}:${m.q}`));

  // 4 lignes de 10 m : 40 m, une sortie.
  const boucle = plan([{ type: "massif", nom: "Massif", L: 10, l: 2.4, sortieGoutte: "boucle" }]);
  dire(
    q(boucle, "coude-taraude-25-34") === 1 && q(boucle, "te-25-25-25") === 0 &&
      q(boucle, "MID6321") === 1 && q(boucle, "MID6371") === 0,
    `40 m en boucle : 1 coude taraudé, 1 té Palaplast, aucun bouchon (${pieces(boucle)})`,
  );
  dire(
    !boucle.manquants.some((p) => /raccords ne sont pas comptés/.test(p)) &&
      boucle.manquants.some((p) => /pression au bout des lignes n’est pas vérifiée/.test(p)),
    `sa réponse donnée, le plan ne dit plus que la pression non vérifiée (${JSON.stringify(boucle.manquants)})`,
  );
  dire(!boucle.materiel.some((m) => /filtre/i.test(m.nom)), "aucun filtre, jamais");

  // 5 lignes de 30 m : 150 m sur une vanne (0,91 m³/h), donc deux sorties.
  const deuxBouts = plan([{ type: "massif", nom: "Massif", L: 30, l: 3.2, sortieGoutte: "deux-bouts" }]);
  dire(
    deuxBouts.secteurs.length === 1 && q(deuxBouts, "coude-taraude-25-34") === 2 && q(deuxBouts, "te-25-25-25") === 1 &&
      q(deuxBouts, "MID6321") === 2 && q(deuxBouts, "MID6371") === 4,
    `150 m, deux bouts par té : 2 sorties, 1 té égal, 2 tés Palaplast, 4 bouchons (${pieces(deuxBouts)})`,
  );

  // 200 m pile : deux sorties, pas trois.
  const pile = plan([{ type: "haie", nom: "Haie", ml: 200, sortieGoutte: "boucle" }]);
  dire(q(pile, "coude-taraude-25-34") === 2, `200 m font deux sorties (${pieces(pile)})`);

  // 300 m : 1,82 m³/h pour 1,53 par vanne, deux vannes, trois sorties. Un té
  // égal seulement : chaque vanne ferme sa ligne sur sa dernière sortie.
  const deuxVannes = plan([{ type: "haie", nom: "Haie", ml: 300, sortieGoutte: "boucle" }]);
  dire(
    deuxVannes.secteurs.length === 2 && q(deuxVannes, "coude-taraude-25-34") === 3 && q(deuxVannes, "te-25-25-25") === 1,
    `300 m sur deux vannes : 3 coudes taraudés, 1 té égal (${pieces(deuxVannes)})`,
  );

  // Une ligne seule : le coude Palaplast MID6341 (sa réponse du 17 octobre
  // 2026, « le coude »), et le bouchon au bout.
  const ligne = plan([{ type: "massif", nom: "Massif", L: 10, l: 2.4, sortieGoutte: "ligne" }]);
  dire(
    q(ligne, "MID6341") === 1 && q(ligne, "MID6371") === 1 && q(ligne, "MID6321") === 0 &&
      !ligne.manquants.some((p) => /raccord/.test(p)),
    `une ligne seule : 1 coude Palaplast, 1 bouchon, plus rien à trancher (${pieces(ligne)})`,
  );

  // LES COURONNES DE 50 M, ET UNE JONCTION MID6301 À CHAQUE RACCORD — sa
  // réponse du 17 octobre 2026. Ses chiffres se recomposent à la main :
  // 150 m en deux sorties font deux lignes de 75 m. Chacune : une couronne
  // entière, 25 m d'une autre, une jonction. Les deux bouts de 25 m tiennent
  // dans une même couronne : 3 couronnes, 2 jonctions.
  dire(
    q(deuxBouts, "UGGCBL23050") === 3 && q(deuxBouts, "MID6301") === 2,
    `150 m en deux lignes de 75 m : 3 couronnes, 2 jonctions (${pieces(deuxBouts)})`,
  );
  // 200 m en deux lignes de 100 m : 4 couronnes, une jonction par ligne.
  dire(q(pile, "UGGCBL23050") === 4 && q(pile, "MID6301") === 2, `200 m : 4 couronnes, 2 jonctions (${pieces(pile)})`);
  // 50 m pile : une couronne, aucune jonction.
  const cinquante = plan([{ type: "haie", nom: "Haie", ml: 50, sortieGoutte: "boucle" }]);
  dire(
    q(cinquante, "UGGCBL23050") === 1 && q(cinquante, "MID6301") === 0,
    `50 m : une couronne, aucune jonction (${pieces(cinquante)})`,
  );
  // Deux massifs de 40 m : deux couronnes. Le bout de 10 m de l'une ne finit
  // pas l'autre, et il ne se recolle pas : une jonction manquerait.
  const deuxMassifs = plan([
    { type: "massif", nom: "Massif A", L: 10, l: 2.4, sortieGoutte: "boucle" },
    { type: "massif", nom: "Massif B", L: 10, l: 2.4, sortieGoutte: "boucle" },
  ]);
  dire(
    q(deuxMassifs, "UGGCBL23050") === 2 && q(deuxMassifs, "MID6301") === 0,
    `deux massifs de 40 m : 2 couronnes, aucune jonction (${pieces(deuxMassifs)})`,
  );
  // Une haie de 60 m et une de 30 m : la seconde se pose dans le bout de 40 m
  // laissé par la première. 2 couronnes, une jonction (celle des 60 m).
  const bout = plan([
    { type: "haie", nom: "Haie A", ml: 60, sortieGoutte: "boucle" },
    { type: "haie", nom: "Haie B", ml: 30, sortieGoutte: "boucle" },
  ]);
  dire(
    q(bout, "UGGCBL23050") === 2 && q(bout, "MID6301") === 1,
    `60 m et 30 m : 2 couronnes, 1 jonction (${pieces(bout)})`,
  );

  // Sans réponse : aucune pièce Palaplast inventée, et la question se pose.
  const muet = plan([{ type: "massif", nom: "Massif", L: 10, l: 2.4 }]);
  dire(
    !muet.materiel.some((m) => /^MID6/.test(m.ref ?? "")) && q(muet, "coude-taraude-25-34") === 1 &&
      muet.manquants.some((p) => /^Massif : une seule ligne de goutte-à-goutte ou une boucle \?/.test(p)),
    `sans sa réponse : le coude seul, aucune pièce Palaplast, et la question (${JSON.stringify(muet.manquants)})`,
  );

  // Avec des arroseurs : les coudes taraudés s'additionnent sur une seule ligne.
  const seul = plan([{ type: "gazon", nom: "Pelouse", L: 12, l: 12 }]);
  const mele = plan([
    { type: "gazon", nom: "Pelouse", L: 12, l: 12 },
    { type: "massif", nom: "Massif", L: 10, l: 2.4, sortieGoutte: "boucle" },
  ]);
  dire(
    q(mele, "coude-taraude-25-34") === q(seul, "coude-taraude-25-34") + 1 &&
      mele.materiel.filter((m) => m.ref === "coude-taraude-25-34").length === 1,
    `la sortie du massif ajoute son coude à ceux des arroseurs, sur une ligne (${q(seul, "coude-taraude-25-34")} puis ${q(mele, "coude-taraude-25-34")})`,
  );
  dire(
    mele.materiel.find((m) => m.ref === "MID6321")?.nom === "té Palaplast Ø16",
    "le té Palaplast porte le libellé d'Aqua Plus, mot pour mot",
  );
}

// ── LE MOINS DE VANNES D'ABORD, LE MOINS D'ARROSEURS ENSUITE ────────────────
//
// **Sa colère du 23 août 2026 : « cinq réseaux pour ça ??????? »** — sur un
// jardin de 12 × 12 et 8 × 8. Le critère était à l'envers : on prenait la plus
// GRANDE buse qui pave, donc le moins d'arroseurs. Mais une grosse buse boit,
// et son 12 × 12 partait en quatre 5000 Plus à 2,79 m³/h, soit trois vannes à
// lui seul quand une voie n'en passe que 1,53.
//
// **Neuf arroseurs se posent une fois ; une vanne coûte une électrovanne, une
// station de programmateur, sa tranchée et son créneau d'arrosage.**
{
  const sienDu23 = calculerPlan({
    seau: 10, temps: 20, pression: 3, compteur: "oui",
    zones: [
      { id: 1, type: "gazon", nom: "Haut", L: 12, l: 12 },
      { id: 2, type: "gazon", nom: "Bas", L: 8, l: 8 },
    ],
  });
  const zones = sienDu23.dessin as { nom: string; buse: string | null; points: unknown[] }[];
  // **TROIS RÉSEAUX DEPUIS LE 22 NOVEMBRE 2026, sur sa décision.** Aux
  // écartements de Rain Bird, une turbine alignée ne s'écarte plus qu'à
  // 1,1 × sa portée : le carré de douze garde ses neuf têtes, mais il lui faut
  // la buse 1,0 au lieu de la 0,75, et deux vannes à lui seul. Le patron l'a
  // lu avant de trancher (« Oui, Rain Bird »). Ce qui reste vrai, et que ce
  // contrôle tient : le moins de vannes passe avant le moins d'arroseurs, et
  // le carré ne repart pas en quatre grosses buses.
  dire(
    sienDu23.secteurs.length <= 3,
    `son jardin du 23 août tient sur ${sienDu23.secteurs.length} réseau(x) — ` +
      zones.map((z) => `${z.points.length}× ${z.buse}`).join(" + "),
  );
  // Neuf têtes sur le carré de douze, comme son plan à la main du 21 août ;
  // la buse est la 1,0 depuis Rain Bird.
  const haut = zones.find((z) => z.nom === "Haut");
  dire(
    haut?.points.length === 9 && /3504 buse 1,0/.test(haut?.buse ?? ""),
    `le carré de 12 m reçoit ${haut?.points.length} × ${haut?.buse} — neuf têtes comme sa pose du 21 août, en buse 1,0 depuis Rain Bird`,
  );
}

// ── LES BUSES SONT CHOISIES À UNE PRESSION QUI ARRIVE VRAIMENT ─────────────
//
// **Trouvé le 16 octobre 2026, en relevant le diamètre de ses tubes.** Les
// deux passes choisissaient les buses à la pression laissée par le plan de la
// passe 1, puis annonçaient celle du plan de la passe 2. Quand la passe 2
// changeait de plan, les buses étaient choisies jusqu'à 0,31 bar AU-DESSUS de
// ce qui arrive au dernier arroseur : une portée prêtée qu'il n'a pas, le
// réseau qui ne se lève pas (`.claude/rules/arrosage.md`, « se tromper vers le
// sûr »).
//
// **Plusieurs jardins et toute une plage de pressions**, parce que le défaut ne
// se montrait que là où la passe 2 change de plan : un seul cas aurait pu
// tomber à côté. Son jardin du 23 août en est, c'est sur lui qu'on l'a vu.
{
  const jardins = [
    [{ id: 1, type: "gazon", nom: "Haut", L: 12, l: 12 }, { id: 2, type: "gazon", nom: "Bas", L: 8, l: 8 }],
    [{ id: 1, type: "gazon", nom: "P", L: 20, l: 15 }],
    [{ id: 1, type: "gazon", nom: "P", L: 18, l: 12 }, { id: 2, type: "gazon", nom: "Q", L: 10, l: 2 }],
  ];
  let mesures = 0;
  let pire = 0;
  let cas = "";
  for (const zones of jardins) {
    for (let centiemes = 200; centiemes <= 400; centiemes += 5) {
      const pression = centiemes / 100;
      const p = calculerPlan({ seau: 10, temps: 20, pression, zones });
      // Sous le plancher, l'outil ALERTE au lieu de conclure : ce n'est pas le
      // cas que ce contrôle tient.
      if (p.pressionTropBasse) continue;
      // Une pression de choix absente n'est pas un vert : on refuse de conclure.
      if (typeof p.pressionDeChoix !== "number") { pire = Infinity; cas = "pression de choix absente"; continue; }
      mesures++;
      // **La portée se juge à la pression qui arrive, buse par buse.** Depuis le
      // bridage (16 octobre 2026), une tête se règle souvent sous sa portée :
      // quelques centièmes de bar de moins n'y enlèvent rien. La loi est écrite
      // ICI une seconde fois, exprès : un contrôle qui emprunterait la fonction
      // du calcul ne pourrait pas la prendre en défaut.
      let ecart = 0;
      for (const z of p.dessin as { buse: string | null; portee: number }[]) {
        const b = (CATALOGUE as unknown as { buses: { nom: string; rayon: number; pression: number }[] }).buses
          .find((x) => x.nom === z.buse);
        if (!b) continue;
        const rapport = Math.min(1, p.pressionAuxArroseurs / b.pression);
        const reelle = b.rayon * Math.pow(rapport, 1 / 3);
        ecart = Math.max(ecart, z.portee - reelle);
      }
      // Choisies au-dessous, les buses boivent plus que compté (√P) : chaque
      // vanne doit encore tenir sous la limite d'une voie à ce débit réel.
      const gonfle = p.pressionAuxArroseurs - p.pressionDeChoix > 0.01
        ? Math.sqrt(p.pressionAuxArroseurs / p.pressionDeChoix) : 1;
      for (const s of p.secteurs as { debit: number }[]) {
        if (s.debit * gonfle > p.limite + 1e-6) {
          pire = Infinity;
          cas = `${zones.map((z) => `${z.L}×${z.l}`).join(" + ")} à ${pression} bar : une vanne à ` +
            `${(s.debit * gonfle).toFixed(2)} m³/h réels pour ${p.limite.toFixed(2)} permis`;
        }
      }
      if (ecart > pire) {
        pire = ecart;
        cas = `${zones.map((z) => `${z.L}×${z.l}`).join(" + ")} à ${pression} bar : une portée réglée ` +
          `${ecart.toFixed(2)} m au-delà de ce que ${p.pressionAuxArroseurs.toFixed(2)} bar donnent`;
      }
    }
  }
  dire(mesures > 50, `${mesures} plans mesurés (un contrôle qui ne mesure rien ne prouve rien)`);
  dire(
    // Deux centimètres : le centimètre de tolérance du calcul, plus l'arrondi des
    // portées au centimètre. Sa propre tolérance est de dix (16 octobre 2026).
    pire <= 0.02,
    `aucune portée prêtée à la pression qui arrive, aucune vanne au-delà de sa limite (pire écart ${pire.toFixed(3)} m${cas ? ", " + cas : ""})`,
  );
}

console.log(echecs === 0 ? "\n✅ 0 échec." : `\n❌ ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
assert.equal(echecs, 0);

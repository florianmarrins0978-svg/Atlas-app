/* =======================================================================
   Hiverner l'arrosage : les règles (`src/lib/hivernage.ts`), sans base.

   **Sa demande du 5 novembre 2026** : une goutte à côté des clients qui ont
   un arrosage, dès le 1er novembre, « pour ne pas les oublier ». Puis, le 6 :
   « Atlas demande s'il y a un arrosage automatique et si on fait
   l'hivernage. » Ce que ce contrôle tient, c'est ce qui fait porter la goutte
   ou poser la question : une goutte sur le mauvais client, ou une question
   qui revient après un « non », s'apprennent à être ignorées.

   **Sa demande du 26 décembre 2026** : un devis accepté qui pose un arrosage
   automatique le dit sans qu'il ait à répondre, et l'hivernage se propose de
   lui-même en saison. Ce contrôle tient aussi que sa réponse donnée après la
   pièce garde le dernier mot, et que le seul mot « arrosage » ne décide rien.
   ======================================================================= */
import assert from "node:assert/strict";
import {
  aHiverner,
  ceQueLaFicheDit,
  ceQuiEstPose,
  cePlanningPorte,
  compteDesArrosages,
  debutDeLaSaison,
  finDeLaSaison,
  hivernagePrevu,
  jourChoisissable,
  moisDuPrevoir,
  momentDuChantierPose,
  ceQueDitLeTexte,
  phraseDuFait,
  phraseDuPrevu,
  ceQueSesReponsesEcrivent,
  porteDeLHivernage,
  sonArrosage,
  type FaitsDArrosage,
  type HivernagePose,
  type PieceQuiParle,
} from "../src/lib/hivernage";

let echecs = 0;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

const OUI_OUI: FaitsDArrosage = { arrosageAutomatique: true, arrosageReponduLe: null, hivernageParNous: true, hiverneLe: null };
const JAMAIS: FaitsDArrosage = { arrosageAutomatique: null, arrosageReponduLe: null, hivernageParNous: null, hiverneLe: null };
/** Ce que la base sait, sans aucune pièce qui parle d'arrosage. */
const su = (faits: FaitsDArrosage, pieces: PieceQuiParle[] = []) => ({ faits, pieces });
const DEVIS_AUTO: PieceQuiParle = { piece: "devis", jour: "2026-05-12", dit: "arrosage-automatique" };

console.log("La saison");
essai("du 1er novembre à la fin février, à cheval sur deux années", () => {
  assert.equal(debutDeLaSaison("2026-11-01"), "2026-11-01");
  assert.equal(debutDeLaSaison("2026-12-31"), "2026-11-01");
  assert.equal(debutDeLaSaison("2027-01-15"), "2026-11-01");
  assert.equal(debutDeLaSaison("2027-02-28"), "2026-11-01");
  assert.equal(debutDeLaSaison("2026-10-31"), null);
  assert.equal(debutDeLaSaison("2027-03-01"), null);
  assert.equal(debutDeLaSaison("2026-07-16"), null);
});
essai("la fin février suit les années bissextiles", () => {
  assert.equal(finDeLaSaison("2026-11-05"), "2027-02-28");
  assert.equal(finDeLaSaison("2027-11-05"), "2028-02-29");
  assert.equal(finDeLaSaison("2026-06-01"), null);
});

console.log("La goutte");
essai("deux « oui », en saison, rien de fait : à hiverner", () => {
  assert.equal(aHiverner(su(OUI_OUI), "2026-11-03"), true);
  assert.equal(aHiverner(su(OUI_OUI), "2027-02-20"), true);
});
essai("hors saison, jamais, même sans hivernage fait", () => {
  assert.equal(aHiverner(su(OUI_OUI), "2026-10-20"), false);
  assert.equal(aHiverner(su(OUI_OUI), "2026-07-16"), false);
});
essai("arrosage oui, hivernage non : pas de goutte", () => {
  assert.equal(aHiverner(su({ ...OUI_OUI, hivernageParNous: false }), "2026-11-03"), false);
});
// **Changé le 26 décembre 2026, sur sa demande** (« que l'application me le
// propose d'elle-même en temps et en heure ») : jusque-là, la goutte attendait
// le second « oui », et un client jamais ouvert à l'automne était oublié.
essai("arrosage oui, hivernage jamais demandé, en saison : la goutte le propose", () => {
  assert.equal(aHiverner(su({ ...OUI_OUI, hivernageParNous: null }), "2026-11-03"), true);
  assert.equal(aHiverner(su({ ...OUI_OUI, hivernageParNous: null }), "2026-10-20"), false, "pas avant la saison");
});
essai("arrosage jamais demandé, ou « non » : pas de goutte", () => {
  assert.equal(aHiverner(su(JAMAIS), "2026-11-03"), false);
  assert.equal(aHiverner(su({ ...OUI_OUI, arrosageAutomatique: false }), "2026-11-03"), false);
});
essai("fait cette saison : la goutte part, et ne revient pas en janvier", () => {
  const fait = su({ ...OUI_OUI, hiverneLe: "2026-11-12" });
  assert.equal(aHiverner(fait, "2026-11-12"), false);
  assert.equal(aHiverner(fait, "2027-01-10"), false);
});
essai("fait la saison d'avant : la goutte revient au 1er novembre", () => {
  assert.equal(aHiverner(su({ ...OUI_OUI, hiverneLe: "2025-11-20" }), "2026-11-01"), true);
});
essai("un devis accepté qui pose un arrosage automatique : la goutte au 1er novembre, sans une réponse", () => {
  assert.equal(aHiverner(su(JAMAIS, [DEVIS_AUTO]), "2026-11-01"), true);
  assert.equal(aHiverner(su(JAMAIS, [DEVIS_AUTO]), "2026-10-31"), false);
  assert.equal(aHiverner(su({ ...JAMAIS, hivernageParNous: false }, [DEVIS_AUTO]), "2026-11-03"), false, "« Non » à l'hivernage tient");
});
essai("le compte de la ligne qui les rassemble", () => {
  assert.equal(compteDesArrosages(1), "1 arrosage à hiverner");
  assert.equal(compteDesArrosages(2), "2 arrosages à hiverner");
});

console.log("Ce qu'une ligne dit de l'arrosage");
essai("« arrosage automatique » nomme le réseau : casse, accents, pluriel et tiret ignorés", () => {
  assert.equal(ceQueDitLeTexte("Fourniture et pose d'un arrosage automatique, 3 réseaux"), "arrosage-automatique");
  assert.equal(ceQueDitLeTexte("Création d'un ARROSAGE AUTOMATIQUE goutte à goutte"), "arrosage-automatique");
  assert.equal(ceQueDitLeTexte("Arrosages automatiques des massifs"), "arrosage-automatique");
  assert.equal(ceQueDitLeTexte("Arrosage-automatique"), "arrosage-automatique");
  assert.equal(ceQueDitLeTexte("Mise en route de l’arrôsage automatique"), "arrosage-automatique");
});
essai("le seul mot « arrosage » ne fait que poser la question", () => {
  assert.equal(ceQueDitLeTexte("Arrosage de reprise des plantations"), "arrosage");
  assert.equal(ceQueDitLeTexte("Réparation de l'ARROSAGE"), "arrosage");
});
essai("« turbines » ou « électrovannes » ne se devinent pas, et une taille de haie ne dit rien", () => {
  assert.equal(ceQueDitLeTexte("9 turbines et 2 électrovannes"), null);
  assert.equal(ceQueDitLeTexte("Taille de haie"), null);
});

console.log("A-t-il un arrosage : sa réponse et ses pièces");
essai("un devis accepté qui nomme l'arrosage automatique le dit, quand il n'a jamais répondu", () => {
  assert.equal(sonArrosage(JAMAIS, [DEVIS_AUTO]), true);
  assert.equal(sonArrosage(JAMAIS, [{ ...DEVIS_AUTO, dit: "arrosage" }]), null, "le seul mot ne décide rien");
  assert.equal(sonArrosage(JAMAIS, []), null);
});
essai("une facture qui nomme l'arrosage automatique ne fait que poser la question (sa « B » du 6 novembre)", () => {
  assert.equal(sonArrosage(JAMAIS, [{ ...DEVIS_AUTO, piece: "facture" }]), null);
  const dit = ceQueLaFicheDit(
    { faits: JAMAIS, pieces: [{ ...DEVIS_AUTO, piece: "facture" }], aUnContrat: false, poses: [] },
    "2026-11-03"
  );
  assert.equal(dit?.genre === "question-arrosage" && dit.pourquoi, "Sa facture du 12 mai parle d’arrosage.");
});
essai("son « Non » donné APRÈS le devis garde le dernier mot ; le même jour aussi", () => {
  assert.equal(sonArrosage({ ...JAMAIS, arrosageAutomatique: false, arrosageReponduLe: "2026-06-01" }, [DEVIS_AUTO]), false);
  assert.equal(sonArrosage({ ...JAMAIS, arrosageAutomatique: false, arrosageReponduLe: "2026-05-12" }, [DEVIS_AUTO]), false);
});
essai("un devis accepté APRÈS son « Non » passe devant : le réseau posé l'année d'après se voit", () => {
  assert.equal(sonArrosage({ ...JAMAIS, arrosageAutomatique: false, arrosageReponduLe: "2025-09-10" }, [DEVIS_AUTO]), true);
});
essai("une réponse d'avant, sans jour enregistré, garde le dernier mot", () => {
  assert.equal(sonArrosage({ ...JAMAIS, arrosageAutomatique: false }, [DEVIS_AUTO]), false);
});

console.log("Ce que dit la fiche");
const base = { faits: JAMAIS, pieces: [] as PieceQuiParle[], aUnContrat: false, poses: [] as HivernagePose[] };
const facture = (jour: string): PieceQuiParle => ({ piece: "facture", jour, dit: "arrosage" });
essai("une facture seule : la question, et d'où elle vient", () => {
  assert.deepEqual(ceQueLaFicheDit({ ...base, pieces: [facture("2026-10-10")] }, "2026-11-03"), {
    genre: "question-arrosage",
    pourquoi: "Sa facture du 10 octobre parle d’arrosage.",
  });
});
essai("une facture d'une autre année porte son année", () => {
  const dit = ceQueLaFicheDit({ ...base, pieces: [facture("2025-05-12")] }, "2026-11-03");
  assert.equal(dit?.genre === "question-arrosage" && dit.pourquoi, "Sa facture du 12 mai 2025 parle d’arrosage.");
});
essai("un devis accepté qui dit seulement « arrosage » : la question, au nom du devis", () => {
  const dit = ceQueLaFicheDit({ ...base, pieces: [{ piece: "devis", jour: "2026-09-02", dit: "arrosage" }] }, "2026-11-03");
  assert.equal(dit?.genre === "question-arrosage" && dit.pourquoi, "Son devis du 2 septembre parle d’arrosage.");
});
essai("plusieurs pièces : la plus récente dit d'où vient la question", () => {
  const dit = ceQueLaFicheDit({ ...base, pieces: [facture("2026-03-10"), { piece: "devis", jour: "2026-09-02", dit: "arrosage" }] }, "2026-11-03");
  assert.equal(dit?.genre === "question-arrosage" && dit.pourquoi, "Son devis du 2 septembre parle d’arrosage.");
});
essai("un contrat d'entretien seul : la question aussi", () => {
  assert.deepEqual(ceQueLaFicheDit({ ...base, aUnContrat: true }, "2026-11-03"), {
    genre: "question-arrosage",
    pourquoi: "Il a un contrat d’entretien.",
  });
});
essai("les deux : la facture passe d'abord", () => {
  const dit = ceQueLaFicheDit({ ...base, pieces: [facture("2026-10-10")], aUnContrat: true }, "2026-11-03");
  assert.equal(dit?.genre === "question-arrosage" && dit.pourquoi, "Sa facture du 10 octobre parle d’arrosage.");
});
essai("ni pièce ni contrat : aucune question", () => {
  assert.equal(ceQueLaFicheDit(base, "2026-11-03"), null);
});
essai("la question vit aussi hors saison : elle pose un fait pour l'hiver", () => {
  assert.equal(ceQueLaFicheDit({ ...base, aUnContrat: true }, "2026-06-10")?.genre, "question-arrosage");
});
essai("« non » à l'arrosage : plus rien, même avec une facture", () => {
  assert.equal(
    ceQueLaFicheDit({ ...base, faits: { ...JAMAIS, arrosageAutomatique: false }, pieces: [facture("2026-10-10")] }, "2026-11-03"),
    null
  );
});
essai("un devis accepté qui pose un arrosage automatique : la fiche ne demande plus l'arrosage, elle demande l'hivernage", () => {
  assert.deepEqual(ceQueLaFicheDit({ ...base, pieces: [DEVIS_AUTO] }, "2026-07-16"), { genre: "question-hivernage", arrosageSu: true });
});
essai("arrosage oui, hivernage jamais demandé : la seconde question", () => {
  assert.deepEqual(
    ceQueLaFicheDit({ ...base, faits: { ...OUI_OUI, hivernageParNous: null } }, "2026-11-03"),
    { genre: "question-hivernage", arrosageSu: true }
  );
});
essai("arrosage oui, hivernage non : plus rien", () => {
  assert.equal(ceQueLaFicheDit({ ...base, faits: { ...OUI_OUI, hivernageParNous: false } }, "2026-11-03"), null);
});
essai("deux « oui » en saison : à hiverner, sans rien de prévu", () => {
  assert.deepEqual(ceQueLaFicheDit({ ...base, faits: OUI_OUI }, "2026-11-03"), { genre: "a-hiverner", prevu: null });
});
essai("deux « oui » hors saison : rien", () => {
  assert.equal(ceQueLaFicheDit({ ...base, faits: OUI_OUI }, "2026-10-20"), null);
});
essai("fait cette saison : « Hiverné le 12 novembre »", () => {
  assert.deepEqual(ceQueLaFicheDit({ ...base, faits: { ...OUI_OUI, hiverneLe: "2026-11-12" } }, "2026-11-20"), {
    genre: "hiverne",
    le: "2026-11-12",
  });
  assert.equal(phraseDuFait("2026-11-12"), "Hiverné le 12 novembre");
  assert.equal(phraseDuFait("2026-12-01"), "Hiverné le 1ᵉʳ décembre");
});

console.log("La porte de son hivernage, sous son téléphone (« la B », 26 décembre 2026)");
// Sans métier choisi : les comptes d'avant le 27 décembre 2026, et qui passe la question.
const porte = (faits: FaitsDArrosage, pieces: PieceQuiParle[] = []) => {
  const p = porteDeLHivernage(su(faits, pieces), null);
  assert.ok(p, "sans métier choisi, la ligne reste");
  return p;
};
essai("rien ne dit son arrosage : « Ajouter son hivernage », et sa question ne prétend pas savoir", () => {
  assert.deepEqual(porte(JAMAIS), {
    mot: "Ajouter son hivernage",
    question: { genre: "question-hivernage", arrosageSu: false },
  });
});
essai("un devis accepté dit l'arrosage : la question le dit, la ligne propose encore", () => {
  assert.deepEqual(porte(JAMAIS, [DEVIS_AUTO]), {
    mot: "Ajouter son hivernage",
    question: { genre: "question-hivernage", arrosageSu: true },
  });
});
essai("les deux « oui » : « Vous faites son hivernage », en toute saison", () => {
  assert.equal(porte(OUI_OUI).mot, "Vous faites son hivernage");
});
essai("son hivernage dit oui, son arrosage dit non : la ligne propose, elle ne ment pas", () => {
  assert.equal(porte({ ...OUI_OUI, arrosageAutomatique: false }).mot, "Ajouter son hivernage");
});
essai("« Non » à son hivernage : la ligne propose de nouveau", () => {
  assert.equal(porte({ ...OUI_OUI, hivernageParNous: false }).mot, "Ajouter son hivernage");
});
essai("la ligne et la goutte disent la même chose en saison : « Vous faites » exactement quand la goutte peut paraître", () => {
  for (const arrosageAutomatique of [true, false, null])
    for (const hivernageParNous of [true, false, null])
      for (const pieces of [[], [DEVIS_AUTO]] as PieceQuiParle[][]) {
        const faits = { ...JAMAIS, arrosageAutomatique, hivernageParNous };
        const vousFaites = porte(faits, pieces).mot === "Vous faites son hivernage";
        // La goutte paraît aussi pour un hivernage jamais demandé : « Vous
        // faites » est la seule réponse oui, jamais une goutte sans réponse.
        if (vousFaites) assert.equal(aHiverner(su(faits, pieces), "2026-11-03"), true, JSON.stringify({ faits, pieces }));
      }
});

console.log("La ligne, réservée aux métiers du jardin (ses réponses du 27 décembre 2026)");
essai("paysagiste, élagueur, jardinier : la même ligne que sans métier choisi", () => {
  for (const metier of ["Paysagiste", "Élagueur", "Jardinier"]) {
    assert.deepEqual(porteDeLHivernage(su(JAMAIS), metier), porte(JAMAIS), metier);
    assert.deepEqual(porteDeLHivernage(su(JAMAIS, [DEVIS_AUTO]), metier), porte(JAMAIS, [DEVIS_AUTO]), metier);
    assert.equal(porteDeLHivernage(su(OUI_OUI), metier)?.mot, "Vous faites son hivernage", metier);
  }
});
essai("un autre métier, « Autre métier » ou un nom que la liste ignore : pas de ligne", () => {
  for (const metier of ["Plombier", "Maçon", "Toiletteur", "Autre métier", "Jardinier paysagiste", "paysagiste"]) {
    assert.equal(porteDeLHivernage(su(OUI_OUI), metier), null, metier);
    assert.equal(porteDeLHivernage(su(JAMAIS, [DEVIS_AUTO]), metier), null, metier);
  }
});
essai("sans ligne, un devis accepté qui dit l'arrosage pose quand même la question sur sa carte", () => {
  assert.equal(porteDeLHivernage(su(JAMAIS, [DEVIS_AUTO]), "Plombier"), null);
  assert.deepEqual(ceQueLaFicheDit({ ...base, pieces: [DEVIS_AUTO] }, "2026-10-20"), {
    genre: "question-hivernage",
    arrosageSu: true,
  });
});

console.log("Ce que ses réponses écrivent, sur sa fiche comme dans ses coordonnées");
const LE = "2026-12-26";
const ecrit = (reponses: Parameters<typeof ceQueSesReponsesEcrivent>[0], faits: FaitsDArrosage, pieces: PieceQuiParle[] = []) =>
  ceQueSesReponsesEcrivent(reponses, su(faits, pieces), LE);
essai("sa réponse sur l'arrosage s'écrit datée du jour", () => {
  assert.deepEqual(ecrit({ arrosage: false }, JAMAIS), { arrosageAutomatique: false, arrosageReponduLe: LE });
});
essai("son « Oui » à l'hivernage dit aussi l'arrosage, daté du jour", () => {
  assert.deepEqual(ecrit({ hivernage: true }, JAMAIS), { arrosageAutomatique: true, arrosageReponduLe: LE, hivernageParNous: true });
});
essai("son « Oui », puis la règle : la goutte et « Vous faites son hivernage » suivent", () => {
  const apres = { ...JAMAIS, ...ecrit({ hivernage: true }, JAMAIS) };
  assert.equal(aHiverner(su(apres, []), "2026-11-03"), true);
  assert.equal(porte(apres).mot, "Vous faites son hivernage");
});
essai("l'arrosage décoché du même geste garde le dernier mot sur son « Oui »", () => {
  assert.deepEqual(ecrit({ arrosage: false, hivernage: true }, JAMAIS), {
    arrosageAutomatique: false,
    arrosageReponduLe: LE,
    hivernageParNous: true,
  });
});
essai("« Non » quand rien ne dit son arrosage ni son hivernage : rien n'est noté (la planche B)", () => {
  assert.deepEqual(ecrit({ hivernage: false }, JAMAIS), {});
  // Un devis accepté plus tard le propose donc encore.
  assert.equal(aHiverner(su(JAMAIS, [{ ...DEVIS_AUTO, jour: "2026-12-28" }]), "2027-01-04"), true);
});
essai("« Non » quand un devis accepté dit l'arrosage : son hivernage est refusé", () => {
  assert.deepEqual(ecrit({ hivernage: false }, JAMAIS, [DEVIS_AUTO]), { hivernageParNous: false });
});
essai("« Non » après son « Oui » : son hivernage est retiré, l'arrosage reste", () => {
  assert.deepEqual(ecrit({ hivernage: false }, OUI_OUI), { hivernageParNous: false });
});
essai("« Non » sur un hivernage noté dont l'arrosage a été décoché : il est retiré aussi", () => {
  assert.deepEqual(ecrit({ hivernage: false }, { ...OUI_OUI, arrosageAutomatique: false }), { hivernageParNous: false });
});
essai("« Non » avec l'arrosage coché du même geste : son hivernage est refusé", () => {
  assert.deepEqual(ecrit({ arrosage: true, hivernage: false }, JAMAIS), {
    arrosageAutomatique: true,
    arrosageReponduLe: LE,
    hivernageParNous: false,
  });
});
essai("rien d'envoyé : rien d'écrit", () => {
  assert.deepEqual(ecrit({}, OUI_OUI), {});
});

console.log("Le prévu");
const poses: HivernagePose[] = [
  { chantierId: "a", jour: "2025-11-14", moment: "matin" },
  { chantierId: "b", jour: "2026-11-12", moment: "matin" },
  { chantierId: "c", jour: "2026-12-03", moment: "journee" },
];
essai("le plus proche à venir dans la saison, jamais celui d'une autre saison", () => {
  assert.equal(hivernagePrevu(poses, "2026-11-05")?.chantierId, "b");
  assert.equal(hivernagePrevu(poses, "2026-11-20")?.chantierId, "c");
});
essai("tous passés : le dernier, encore à noter fait", () => {
  assert.equal(hivernagePrevu(poses, "2027-01-04")?.chantierId, "c");
});
essai("rien dans la saison : rien de prévu", () => {
  assert.equal(hivernagePrevu([poses[0]], "2026-11-05"), null);
});
essai("le moment se lit du départ et de la durée", () => {
  assert.equal(momentDuChantierPose("matin", 1), "matin");
  assert.equal(momentDuChantierPose("apres_midi", 1), "apres_midi");
  assert.equal(momentDuChantierPose("matin", 2), "journee");
  assert.equal(momentDuChantierPose(null, null), "matin");
});
essai("« Prévu le jeudi 12 novembre, le matin »", () => {
  assert.equal(phraseDuPrevu({ jour: "2026-11-12", moment: "matin" }), "Prévu le jeudi 12 novembre, le matin");
  assert.equal(phraseDuPrevu({ jour: "2026-11-12", moment: "apres_midi" }), "Prévu le jeudi 12 novembre, l’après-midi");
  assert.equal(phraseDuPrevu({ jour: "2026-12-03", moment: "journee" }), "Prévu le jeudi 3 décembre, toute la journée");
});

console.log("La feuille de « Le prévoir »");
essai("aujourd'hui ou après, en semaine, dans la saison", () => {
  assert.equal(jourChoisissable("2026-11-03", "2026-11-03"), true);
  assert.equal(jourChoisissable("2026-11-02", "2026-11-03"), false, "un jour passé");
  assert.equal(jourChoisissable("2026-11-07", "2026-11-03"), false, "un samedi");
  assert.equal(jourChoisissable("2026-11-08", "2026-11-03"), false, "un dimanche");
  assert.equal(jourChoisissable("2027-02-26", "2026-11-03"), true);
  assert.equal(jourChoisissable("2027-03-01", "2026-11-03"), false, "après la saison");
  assert.equal(jourChoisissable("2026-11-12", "2026-10-20"), false, "hors saison, rien ne se prévoit");
});
essai("un férié ne se choisit pas, comme sur sa planche (les fériés sont arrivés sur main le 6 novembre)", () => {
  assert.equal(jourChoisissable("2026-11-11", "2026-11-03"), false, "le 11 novembre");
  assert.equal(jourChoisissable("2026-12-25", "2026-11-03"), false, "Noël, un vendredi");
  assert.equal(jourChoisissable("2027-01-01", "2026-11-03"), false, "le jour de l'an, un vendredi");
  assert.equal(jourChoisissable("2026-11-12", "2026-11-03"), true, "le lendemain du 11 se choisit");
  // L'Alsace et la Moselle ont deux fériés de plus ; le 26 décembre 2027 tombe
  // un dimanche, donc on lit la règle sur une saison où il est en semaine.
  assert.equal(jourChoisissable("2028-12-26", "2028-11-02", true), false, "la Saint-Étienne en Alsace-Moselle");
  assert.equal(jourChoisissable("2028-12-26", "2028-11-02", false), true, "ailleurs, un jour ordinaire");
});
essai("les mois feuilletés : de ce mois-ci à février", () => {
  assert.deepEqual(moisDuPrevoir("2026-11-03"), [
    { annee: 2026, mois: 10 },
    { annee: 2026, mois: 11 },
    { annee: 2027, mois: 0 },
    { annee: 2027, mois: 1 },
  ]);
  assert.deepEqual(moisDuPrevoir("2027-02-10"), [{ annee: 2027, mois: 1 }]);
  assert.deepEqual(moisDuPrevoir("2026-07-16"), []);
});
essai("ce qui est déjà posé, à chaque moment", () => {
  assert.equal(ceQuiEstPose([], [], "matin"), null);
  assert.equal(ceQuiEstPose([], ["M. Lefèvre"], "apres_midi"), "M. Lefèvre");
  assert.equal(ceQuiEstPose([], ["M. Lefèvre"], "journee"), "M. Lefèvre l’après-midi");
  assert.equal(ceQuiEstPose(["M. Bernard"], ["M. Bernard"], "journee"), "M. Bernard toute la journée");
  assert.equal(ceQuiEstPose(["Mme Costa"], ["M. Lefèvre"], "journee"), "Mme Costa le matin, M. Lefèvre l’après-midi");
  assert.equal(ceQuiEstPose(["M. Bernard", "M. Bernard"], [], "matin"), "M. Bernard");
});

essai("ce que le planning porte : ses places, sa fenêtre, le nom du client d'abord", () => {
  const porte = cePlanningPorte(
    [
      { nom: "Chantier Lefèvre", clientNom: "M. Lefèvre", datePlanifiee: "2026-11-12", creneauDebut: "apres_midi", dureeDemiJournees: 1 },
      { nom: "Banque", clientNom: null, datePlanifiee: "2026-11-13", creneauDebut: "matin", dureeDemiJournees: 2 },
      // Une demi-journée rendue : les places posées font foi, pas le bloc d'origine.
      {
        nom: "Chantier Costa",
        clientNom: "Mme Costa",
        datePlanifiee: "2026-11-16",
        creneauDebut: "matin",
        dureeDemiJournees: 2,
        creneaux: [{ jour: "2026-11-16", moment: "apres_midi" }],
      },
      { nom: "Sans date", clientNom: "M. Faucher", datePlanifiee: null, creneauDebut: null, dureeDemiJournees: null },
      { nom: "Hors fenêtre", clientNom: "Mme Aubry", datePlanifiee: "2027-03-02", creneauDebut: "matin", dureeDemiJournees: 1 },
    ],
    "2026-11-03",
    "2027-02-28"
  );
  assert.deepEqual(porte, {
    "2026-11-12:apres_midi": ["M. Lefèvre"],
    "2026-11-13:matin": ["Banque"],
    "2026-11-13:apres_midi": ["Banque"],
    "2026-11-16:apres_midi": ["Mme Costa"],
  });
});

if (echecs > 0) {
  console.log(`\n❌ ${echecs} échec(s).`);
  process.exit(1);
}
console.log("\n✅ L'hivernage : la saison, la goutte et ses questions tiennent.");

import assert from "node:assert/strict";
import { getStatutAffiche, ligneEtatChantier, retireDeLaListe, statutLabel } from "../src/lib/chantier-etat";
import type { ChantierStatut } from "../src/lib/chantier-etat";

/**
 * Tous les statuts, TIRÉS DU TYPE et non recopiés.
 *
 * `statutLabel` est un `Record<ChantierStatut, string>` : le compilateur
 * refuse qu'il en manque un. Une liste écrite à la main dans ce contrôle
 * oublierait le statut ajouté demain — et la ligne resterait grise chez lui
 * sans que rien ne rougisse.
 */
const TOUS_LES_STATUTS = Object.keys(statutLabel) as ChantierStatut[];

// **Ce qui s'écrit sous le nom d'un chantier, dans la liste.**
//
// Le patron, le 13 août 2026, capture à l'appui : *« le devis a été envoyé et
// il n'a toujours pas eu de réponse […] il faut le notifier sous le nom »*,
// puis, devant les cinq propositions : *« j'aime bien le D, mais en dessous de
// "devis envoyé" je veux qu'il y ait marqué la date à laquelle on l'a
// envoyé »*.
//
// Éprouvé ici sans base ni navigateur : c'est une règle, pas un écran.
// Ce que la suite tient, et qui est exactement ce qu'il a demandé :
//
//   1. un devis parti se DIT parti, et non « en attente » ;
//   2. la date d'envoi s'écrit dessous, en clair ;
//   3. **elle n'est jamais devinée** — sans envoi enregistré, pas de ligne ;
//   4. la mention des photos disparaît une fois le devis parti, et reste
//      partout ailleurs ;
//   5. les autres états ne bougent pas d'un mot.

let reussis = 0;
const echecs: string[] = [];
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
    reussis++;
  } catch (e) {
    console.log(`  ✗ ${nom}`);
    console.log(`     ${e instanceof Error ? e.message : e}`);
    echecs.push(nom);
  }
}

// Un jour de référence figé : « le 13 août 2026 » ne doit pas dépendre du jour
// où la suite tourne, sinon elle rougirait toute seule à minuit.
const AUJOURDHUI = new Date(Date.UTC(2026, 7, 13));

console.log("=== La ligne sous le nom d'un chantier ===");

cas("un devis parti se dit parti, et porte sa date d'envoi", () => {
  const l = ligneEtatChantier({
    statut: "en_attente_client",
    photosCount: 0,
    envoyeLe: "2026-08-10",
    aujourdHui: AUJOURDHUI,
  });
  assert.equal(l.etat, "Devis envoyé, sans réponse");
  assert.equal(l.precision, "Lundi 10 août");
  assert.equal(l.enOr, true);
});

cas("« devis envoyé » dit la même chose : c'est le même moment pour lui", () => {
  const l = ligneEtatChantier({ statut: "devis_envoye", photosCount: 3, envoyeLe: "2026-08-10", aujourdHui: AUJOURDHUI });
  assert.equal(l.etat, "Devis envoyé, sans réponse");
});

cas("à relancer : la ligne le dit, et garde la date", () => {
  const l = ligneEtatChantier({ statut: "a_relancer", photosCount: 0, envoyeLe: "2026-07-28", aujourdHui: AUJOURDHUI });
  assert.equal(l.etat, "Devis envoyé, à relancer");
  assert.equal(l.precision, "Mardi 28 juillet");
});

cas("SANS envoi enregistré, aucune date n'est inventée", () => {
  // Le piège que ce contrôle existe pour fermer : prendre la dernière
  // modification du chantier faute de mieux. Ce n'est PAS la date d'envoi, et
  // il compte ses jours d'attente dessus (`CLAUDE.md` §4).
  const l = ligneEtatChantier({ statut: "en_attente_client", photosCount: 0, envoyeLe: null });
  assert.equal(l.etat, "Devis envoyé, sans réponse");
  assert.equal(l.precision, null);
});

cas("la mention des photos disparaît une fois le devis parti", () => {
  const l = ligneEtatChantier({ statut: "en_attente_client", photosCount: 0, envoyeLe: "2026-08-10", aujourdHui: AUJOURDHUI });
  assert.doesNotMatch(l.etat, /photo/i, `La photo occupe la place de ce qui compte : « ${l.etat} »`);
});

cas("avant l'envoi, elle reste — c'est là qu'elle sert", () => {
  assert.equal(
    ligneEtatChantier({ statut: "brouillon", photosCount: 0 }).etat,
    "Brouillon, sans photo"
  );
  assert.equal(
    ligneEtatChantier({ statut: "a_verifier", photosCount: 1 }).etat,
    "À vérifier, 1 photo"
  );
  assert.equal(
    ligneEtatChantier({ statut: "verifie", photosCount: 4 }).etat,
    "Vérifié, 4 photos"
  );
});

cas("les états qui n'ont rien à voir avec un envoi ne bougent pas d'un mot", () => {
  for (const [statut, attendu] of [
    ["planifie", "Planifié, sans photo"],
    ["termine", "À facturer, sans photo"],
    ["facture", "Facturé, sans photo"],
  ] as const) {
    const l = ligneEtatChantier({ statut, photosCount: 0 });
    assert.equal(l.etat, attendu);
    assert.equal(l.precision, null);
  }
});

cas("l'or est sur TOUTES les lignes, sans exception", () => {
  const or = (s: Parameters<typeof ligneEtatChantier>[0]["statut"]) =>
    ligneEtatChantier({ statut: s, photosCount: 0 }).enOr;
  // **Sa consigne du 16 août 2026**, capture de l'accueil à l'appui : « mets le
  // "devis prêt à envoyer sans photo" en doré ; pour tous les messages je veux
  // que cette partie-là apparaisse en doré ».
  //
  // Ce contrôle a rougi à juste titre en changeant de cible : il exigeait que
  // six états seulement soient en or, et que six autres ne le soient PAS. Cette
  // seconde moitié est devenue fausse d'un coup — c'est exactement ce qu'on lui
  // demandait de dire.
  //
  // **Il balaie TOUS les statuts, et non une liste écrite à la main.** Écrite à
  // la main, elle oublierait le statut ajouté demain, et la ligne resterait
  // grise chez lui sans que rien ne le dise.
  for (const s of TOUS_LES_STATUTS) {
    assert.equal(or(s), true, `${s} devrait être en or : il les a tous demandés`);
  }
});

cas("INVARIANT — la date affichée est celle qu'on lui a donnée", () => {
  // Aucun décalage de fuseau : « 2026-08-01 » ne doit jamais s'afficher
  // « 31 juillet », ce que produirait un `new Date(iso)` naïf.
  for (const [iso, attendu] of [
    ["2026-08-01", "Samedi 1er août"],
    ["2026-01-31", "Samedi 31 janvier"],
    ["2026-12-25", "Vendredi 25 décembre"],
  ] as const) {
    const l = ligneEtatChantier({ statut: "en_attente_client", photosCount: 0, envoyeLe: iso, aujourdHui: AUJOURDHUI });
    assert.equal(l.precision, attendu);
  }
});

// **Un devis signé SANS DATE n'est pas un devis sans réponse** (8 décembre
// 2026, vu sur l'accueil figé de la planche « Commencer avant la fin du
// délai »). `getStatutAffiche` tenait qu'un devis accepté porte toujours sa
// date : signé sans date, il retombait sur « Devis envoyé, sans réponse », et
// une ligne glissée hors de la liste pendant l'attente ne revenait plus à la
// signature.
cas("un devis signé sans date se dit accepté, et revient dans la liste", () => {
  const parti = new Date(Date.UTC(2026, 7, 10, 9));
  const statut = getStatutAffiche(
    {
      photosCount: 2,
      aUneNoteVocale: false,
      informationsVerifieesAt: parti,
      devisGenereAt: parti,
      devisEnvoyeAt: parti,
      datePlanifiee: null,
      envoiEnvoyeAt: parti,
      envoiExpireAt: new Date(Date.UTC(2026, 8, 10)),
      envoiReponse: "acceptee",
    },
    AUJOURDHUI
  );
  const l = ligneEtatChantier({ statut, photosCount: 2, envoyeLe: "2026-08-10", aujourdHui: AUJOURDHUI });
  assert.equal(l.etat, "Devis accepté, sans date");
  assert.equal(l.precision, null);
  assert.equal(retireDeLaListe({ statut, retireDeLaListeAt: new Date(Date.UTC(2026, 7, 11)), envoiEnvoyeAt: parti }), false);
});

console.log(`\n${reussis} réussi(s), ${echecs.length} échoué(s).`);
if (echecs.length > 0) process.exit(1);
console.log("✅ La ligne sous le nom dit ce qui est parti, et quand.");

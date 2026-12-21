/**
 * LES NOTIFICATIONS SUR LE TÉLÉPHONE, en règles pures (sa planche du
 * 8 décembre 2026, codée le 9). Sans base, sans réseau, sans navigateur.
 *
 * Ce qu'elle tient :
 *   · le défaut et la liste des types sont les MÊMES dans le code et dans la
 *     migration 0223 : deux listes qui divergent, et une entreprise ne peut
 *     plus enregistrer son choix (la contrainte le refuse) ;
 *   · seuls les services d'Apple, de Google, de Mozilla et de Microsoft sont
 *     joignables : une adresse inscrite par un navigateur ne doit jamais faire
 *     sortir le serveur ailleurs ;
 *   · la tournée ne sonne qu'aux heures de l'entreprise, 8 h à 20 h par défaut,
 *     heure de Paris, été comme hiver ; sans limite (sa décision du 20 décembre
 *     2026) : une fin avant le début franchit minuit, une fin égale au début
 *     sonne toute la journée ;
 *   · la ligne de ces heures n'existe que si la tournée a quelque chose à
 *     faire sonner ;
 *   · un rappel sonne une fois, la facture impayée à son rythme, et dix rappels
 *     nés ensemble font UNE notification ;
 *   · l'écran verrouillé dit le chantier et le client, jamais le message ;
 *   · la ligne sous l'interrupteur suit ce que le téléphone permet.
 *
 * Usage : npx tsx scripts/test-notifications-telephone.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  HEURES_DES_RAPPELS_PAR_DEFAUT,
  MESSAGE_D_ESSAI,
  TELEPHONE_PAR_DEFAUT,
  TYPES_TELEPHONE,
  aPousser,
  abonnementRecevable,
  choixRecevable,
  etatDuTelephone,
  heureDePousserLesRappels,
  heureVoisine,
  heuresRecevables,
  laTourneeSonne,
  ligneDuTelephone,
  messageDeLaCarte,
  messageDesRappels,
  serviceDeNotificationReconnu,
  sonnentToutLeJour,
} from "../src/lib/notifications-telephone";
import { rappelAffiche, rappelVersCarte, versCarte } from "../src/lib/cartes-de-l-accueil";
import { RAPPELS_PAR_DEFAUT, type ReglagesRappels } from "../src/lib/rappels";

let echecs = 0;
let reussis = 0;
function essai(nom: string, f: () => void) {
  try {
    f();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (erreur) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${erreur instanceof Error ? erreur.message : erreur}`);
  }
}

const MIGRATION = readFileSync(path.join(__dirname, "..", "drizzle", "0223_notifications_sur_le_telephone.sql"), "utf8");
const MIGRATION_HEURES = readFileSync(path.join(__dirname, "..", "drizzle", "0244_heures_des_rappels.sql"), "utf8");
const JOUR = 24 * 60 * 60 * 1000;

/** Une clé P-256 non compressée et un secret, au bon format (65 et 16 octets). */
const P256DH = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString("base64url");
const AUTH = Buffer.alloc(16, 3).toString("base64url");

console.log("\nNotifications sur le téléphone, règles pures\n");

essai("la migration porte le même défaut et la même liste que le code", () => {
  const defaut = MIGRATION.match(/notifications_telephone" text\[\] NOT NULL DEFAULT ARRAY\[([^\]]*)\]/);
  assert.ok(defaut, "le défaut de la colonne est introuvable dans la migration");
  assert.deepEqual(defaut[1].split(",").map((t) => t.trim().replace(/'/g, "")), [...TELEPHONE_PAR_DEFAUT]);
  const liste = MIGRATION.match(/<@ ARRAY\[([^\]]*)\]/);
  assert.ok(liste, "la contrainte des types connus est introuvable");
  assert.deepEqual(
    liste[1].split(",").map((t) => t.trim().replace(/'/g, "")).filter(Boolean),
    [...TYPES_TELEPHONE],
    "un type du code que la base refuserait, ou l'inverse"
  );
});

essai("par défaut, seules les réponses de clients sonnent", () => {
  assert.deepEqual([...TELEPHONE_PAR_DEFAUT], ["reponse-devis"]);
  assert.deepEqual(choixRecevable(undefined), ["reponse-devis"]);
});

essai("un choix venu de l'écran ne garde que les noms connus, une fois, dans l'ordre", () => {
  assert.deepEqual(choixRecevable(["devis-caduc", "inconnu", "reponse-devis", "devis-caduc", 3]), ["reponse-devis", "devis-caduc"]);
  assert.deepEqual(choixRecevable([]), []);
});

essai("seuls les services de notification reconnus sont joignables", () => {
  for (const bonne of [
    "https://web.push.apple.com/QGuQyavXutnMHqv",
    "https://api.push.apple.com/3/device/abc",
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ]) {
    assert.ok(serviceDeNotificationReconnu(bonne), `${bonne} devrait passer`);
  }
  for (const mauvaise of [
    "http://web.push.apple.com/abc",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/x",
    "https://web.push.apple.com.attaquant.fr/x",
    "https://fcm.googleapis.com:8443/x",
    "https://user:mdp@fcm.googleapis.com/x",
    "https://evil.com/?https://fcm.googleapis.com",
    "javascript:alert(1)",
    "",
    `https://fcm.googleapis.com/${"a".repeat(2100)}`,
  ]) {
    assert.ok(!serviceDeNotificationReconnu(mauvaise), `${mauvaise.slice(0, 60)} ne devrait pas passer`);
  }
});

essai("un abonnement ne se garde qu'avec une adresse reconnue et deux clés au bon format", () => {
  const bon = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: P256DH, auth: AUTH } };
  assert.deepEqual(abonnementRecevable(bon), { endpoint: bon.endpoint, p256dh: P256DH, auth: AUTH });
  assert.equal(abonnementRecevable({ ...bon, endpoint: "https://ailleurs.fr/x" }), null);
  assert.equal(abonnementRecevable({ ...bon, keys: { p256dh: AUTH, auth: AUTH } }), null, "une clé de 16 octets n'est pas une clé P-256");
  assert.equal(abonnementRecevable({ ...bon, keys: { p256dh: P256DH, auth: P256DH } }), null);
  assert.equal(abonnementRecevable({ ...bon, keys: { p256dh: "pas de la base64 !", auth: AUTH } }), null);
  assert.equal(abonnementRecevable(null), null);
  assert.equal(abonnementRecevable("chaîne"), null);
});

essai("par défaut, la tournée sonne de 8 h à 20 h, heure de Paris, en hiver comme en été", () => {
  const defaut = HEURES_DES_RAPPELS_PAR_DEFAUT;
  assert.deepEqual(defaut, { debut: 8, fin: 20 });
  // 9 décembre : Paris = UTC+1.
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T06:59:00Z"), defaut), false, "7 h 59 à Paris");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T07:00:00Z"), defaut), true, "8 h à Paris");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T18:59:00Z"), defaut), true, "19 h 59 à Paris");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T19:00:00Z"), defaut), false, "20 h à Paris");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T02:00:00Z"), defaut), false, "3 h du matin");
  // 15 juillet : Paris = UTC+2.
  assert.equal(heureDePousserLesRappels(new Date("2026-07-15T05:59:00Z"), defaut), false, "7 h 59 l'été");
  assert.equal(heureDePousserLesRappels(new Date("2026-07-15T06:00:00Z"), defaut), true, "8 h l'été");
});

essai("une fin avant le début franchit minuit ; une fin égale au début, c'est toute la journée", () => {
  // 9 décembre : Paris = UTC+1, donc 22 h à Paris = 21 h UTC.
  const nuit = { debut: 22, fin: 6 };
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T20:59:00Z"), nuit), false, "21 h 59");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T21:00:00Z"), nuit), true, "22 h");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T23:30:00Z"), nuit), true, "0 h 30, le lendemain");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-10T04:59:00Z"), nuit), true, "5 h 59");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-10T05:00:00Z"), nuit), false, "6 h");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-10T11:00:00Z"), nuit), false, "midi");
  for (const debut of [0, 7, 23]) {
    for (let h = 0; h < 24; h++) {
      const instant = new Date(Date.UTC(2026, 11, 9, h - 1, 15));
      assert.equal(heureDePousserLesRappels(instant, { debut, fin: debut }), true, `de ${debut} h à ${debut} h, à ${h} h`);
    }
  }
  const presqueTout = { debut: 0, fin: 23 };
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T22:00:00Z"), presqueTout), false, "23 h, de 0 h à 23 h");
  assert.equal(heureDePousserLesRappels(new Date("2026-12-09T21:59:00Z"), presqueTout), true, "22 h 59, de 0 h à 23 h");
});

essai("« Toute la journée. » se dit quand aucune heure ne fait attendre, ni plus ni moins", () => {
  // L'écran ne récrit pas la règle (`CLAUDE.md` §3) : il demande si elle laisse
  // une heure fermée. Les 576 réglages possibles, contre la tournée elle-même.
  for (let debut = 0; debut < 24; debut++) {
    for (let fin = 0; fin < 24; fin++) {
      const heures = { debut, fin };
      const ouvertes = Array.from({ length: 24 }, (_, h) =>
        heureDePousserLesRappels(new Date(Date.UTC(2026, 11, 9, h - 1, 15)), heures)
      ).filter(Boolean).length;
      assert.equal(sonnentToutLeJour(heures), ouvertes === 24, `de ${debut} h à ${fin} h : ${ouvertes} heures ouvertes`);
    }
  }
  assert.equal(sonnentToutLeJour({ debut: 8, fin: 8 }), true);
  assert.equal(sonnentToutLeJour({ debut: 5, fin: 4 }), false, "de 5 h à 4 h, ils attendent une heure");
});

essai("une heure se reçoit entière, de 0 à 23 ; tout le reste est refusé", () => {
  assert.deepEqual(heuresRecevables({ debut: 0, fin: 23 }), { debut: 0, fin: 23 });
  assert.deepEqual(heuresRecevables({ debut: 22, fin: 6 }), { debut: 22, fin: 6 });
  assert.deepEqual(heuresRecevables({ debut: 9, fin: 9 }), { debut: 9, fin: 9 });
  for (const mauvais of [
    { debut: 24, fin: 3 },
    { debut: 8, fin: -1 },
    { debut: 7.5, fin: 20 },
    { debut: "8", fin: 20 },
    { debut: 8 },
    { debut: Number.NaN, fin: 20 },
    null,
    undefined,
    "8-20",
    [8, 20],
  ]) {
    assert.equal(heuresRecevables(mauvais), null, `${JSON.stringify(mauvais)} ne devrait pas passer`);
  }
});

essai("le pas d'une heure fait le tour du cadran", () => {
  assert.equal(heureVoisine(8, 1), 9);
  assert.equal(heureVoisine(8, -1), 7);
  assert.equal(heureVoisine(23, 1), 0, "après 23 h, 0 h");
  assert.equal(heureVoisine(0, -1), 23, "avant 0 h, 23 h");
});

essai("la migration porte les mêmes heures par défaut que le code", () => {
  const debut = MIGRATION_HEURES.match(/"rappels_heure_debut" smallint NOT NULL DEFAULT (\d+)/);
  const fin = MIGRATION_HEURES.match(/"rappels_heure_fin" smallint NOT NULL DEFAULT (\d+)/);
  assert.ok(debut && fin, "les deux colonnes sont introuvables dans la migration");
  assert.deepEqual({ debut: Number(debut[1]), fin: Number(fin[1]) }, HEURES_DES_RAPPELS_PAR_DEFAUT);
  assert.match(MIGRATION_HEURES, /"rappels_heure_debut" BETWEEN 0 AND 23/);
  assert.match(MIGRATION_HEURES, /"rappels_heure_fin" BETWEEN 0 AND 23/);
});

essai("la ligne des heures n'existe que si la tournée a quelque chose à faire sonner", () => {
  const eteints: ReglagesRappels = {
    ...RAPPELS_PAR_DEFAUT,
    chantierSansDevisJours: null,
    devisSansReponseJours: null,
    chantierNonFactureJours: null,
    factureImpayeeJours: null,
  };
  assert.equal(laTourneeSonne(RAPPELS_PAR_DEFAUT, ["reponse-devis"]), false, "par défaut, seule la réponse sonne, à l'instant");
  assert.equal(laTourneeSonne(RAPPELS_PAR_DEFAUT, []), false);
  assert.equal(laTourneeSonne(eteints, ["devis-sans-reponse", "facture-impayee"]), false, "des notifications de rappels éteints");
  const paires = [
    ["chantier-sans-devis", "chantierSansDevisJours"],
    ["devis-sans-reponse", "devisSansReponseJours"],
    ["chantier-non-facture", "chantierNonFactureJours"],
    ["facture-impayee", "factureImpayeeJours"],
  ] as const;
  for (const [type, cle] of paires) {
    assert.equal(laTourneeSonne({ ...eteints, [cle]: 3 }, [type]), true, `${type} allumé et choisi`);
    assert.equal(laTourneeSonne({ ...eteints, [cle]: 3 }, ["reponse-devis"]), false, `${type} allumé, pas choisi`);
  }
  // Le lien expiré passe par la tournée : il attend ces heures comme un rappel.
  assert.equal(laTourneeSonne(eteints, ["devis-caduc"]), true, "le lien expiré attend les mêmes heures");
});

essai("l'écran verrouillé dit le titre de la carte, le chantier et le client, jamais le message", () => {
  const carte = versCarte({
    envoiId: "e1",
    chantierId: "c1",
    chantierNom: "Reprise de toiture",
    reponse: "correction",
    responduAt: new Date("2026-12-08T20:00:00Z"),
    dateRetenue: null,
    dateContreProposee: false,
    precisionClient: "Mon code de portail est 4521, et je préfère le matin.",
    joursSouhaites: null,
    datePlanifiee: null,
  });
  const m = messageDeLaCarte(carte, "M. Faucher");
  assert.deepEqual(m, { titre: "Correction demandée", corps: "Reprise de toiture, M. Faucher.", lien: "/" });
  assert.ok(!JSON.stringify(m).includes("4521"), "le message du client est parti sur l'écran verrouillé");
  // Sans client, ou quand le chantier porte déjà son nom : on ne le redit pas.
  assert.equal(messageDeLaCarte(carte, null).corps, "Reprise de toiture.");
  assert.equal(messageDeLaCarte({ ...carte, chantierNom: "M. Faucher" }, "M. Faucher").corps, "M. Faucher.");
});

essai("le rappel sur le téléphone porte les mots de la carte de l'accueil", () => {
  const maintenant = new Date("2026-12-09T10:00:00Z");
  const affiche = rappelAffiche(
    { genre: "devis-sans-reponse", chantierId: "c1", chantierNom: "Haie du fond", depuis: new Date(maintenant.getTime() - 8 * JOUR) },
    maintenant
  );
  const carte = rappelVersCarte(affiche);
  assert.equal(messageDeLaCarte(carte, null).titre, carte.titre);
  assert.equal(messageDeLaCarte(carte, null).corps, "Haie du fond.");
});

essai("un rappel sonne une fois ; s'il disparaît, il est oublié et ressonnera", () => {
  const maintenant = new Date("2026-12-09T10:00:00Z");
  const r = aPousser({
    courantes: [
      { cle: "a", type: "devis-sans-reponse" },
      { cle: "b", type: "chantier-sans-devis" },
    ],
    dejaPoussees: new Map([
      ["a", new Date(maintenant.getTime() - 40 * JOUR)],
      ["z", new Date(maintenant.getTime() - JOUR)],
    ]),
    maintenant,
    rythmeFactureJours: 7,
  });
  assert.deepEqual(r.nouvelles, ["b"], "« a » a déjà sonné, il ne ressonne pas même quarante jours après");
  assert.deepEqual(r.perimees, ["z"], "« z » n'est plus sur l'accueil : oublié, pour ressonner s'il revient");
});

essai("la facture impayée seule se redit, à son rythme", () => {
  const maintenant = new Date("2026-12-09T10:00:00Z");
  const avant = (jours: number) => new Map([["f", new Date(maintenant.getTime() - jours * JOUR)]]);
  const courantes = [{ cle: "f", type: "facture-impayee" as const }];
  assert.deepEqual(aPousser({ courantes, dejaPoussees: avant(6), maintenant, rythmeFactureJours: 7 }).nouvelles, []);
  assert.deepEqual(aPousser({ courantes, dejaPoussees: avant(7), maintenant, rythmeFactureJours: 7 }).nouvelles, ["f"]);
});

essai("plusieurs rappels nés ensemble font UNE notification", () => {
  const un = { titre: "Devis sans réponse", corps: "Haie du fond.", lien: "/" };
  assert.equal(messageDesRappels([]), null);
  assert.deepEqual(messageDesRappels([un]), un);
  assert.deepEqual(messageDesRappels([un, { ...un, corps: "Pergola." }]), {
    titre: "2 rappels",
    corps: "Haie du fond ; Pergola.",
    lien: "/",
  });
  const dix = Array.from({ length: 10 }, (_, i) => ({ ...un, corps: `Chantier ${i + 1}.` }));
  assert.deepEqual(messageDesRappels(dix), { titre: "10 rappels", corps: "Chantier 1 ; Chantier 2 ; et 8 autres.", lien: "/" });
  const trois = messageDesRappels(dix.slice(0, 3));
  assert.equal(trois?.corps, "Chantier 1 ; Chantier 2 ; et 1 autre.");
});

essai("la notification d'essai est celle de la planche, mot pour mot", () => {
  assert.equal(MESSAGE_D_ESSAI.titre, "Essai");
  assert.equal(MESSAGE_D_ESSAI.corps, "Les réponses de vos clients arriveront ainsi.");
});

essai("la ligne sous l'interrupteur suit ce que le téléphone permet", () => {
  const base = { cleServeur: true, ios: true, ecranAccueil: true, pushPossible: true, permission: "default" as const, abonne: false };
  assert.equal(etatDuTelephone({ ...base, cleServeur: false }), "indisponible");
  assert.equal(etatDuTelephone({ ...base, ecranAccueil: false, pushPossible: false }), "safari", "dans Safari, il faut d'abord l'écran d'accueil");
  assert.equal(etatDuTelephone({ ...base, ios: false, pushPossible: false }), "navigateur");
  assert.equal(etatDuTelephone({ ...base, permission: "denied" }), "refuse");
  assert.equal(etatDuTelephone(base), "eteint");
  assert.equal(etatDuTelephone({ ...base, permission: "granted", abonne: true }), "allume");
  // Autorisé mais pas abonné (un abonnement perdu) : il se rallume d'un geste.
  assert.equal(etatDuTelephone({ ...base, permission: "granted" }), "eteint");

  assert.equal(ligneDuTelephone("eteint", true), "Elles arrivent même Cause fermé.");
  assert.equal(ligneDuTelephone("allume", true), "Activé sur ce téléphone.");
  assert.equal(ligneDuTelephone("refuse", true), "Refusé sur ce téléphone. Pour le rétablir : Réglages de l'iPhone, Notifications, Cause.");
  assert.equal(
    ligneDuTelephone("safari", true),
    "Ajoutez d'abord Cause à l'écran d'accueil : dans Safari, Partager, puis Sur l'écran d'accueil."
  );
  assert.ok(!ligneDuTelephone("refuse", false).includes("iPhone"), "un Android ne parle pas de l'iPhone");
});

essai("aucun SMS : ni type, ni mot (sa décision du 9 décembre 2026)", () => {
  assert.ok(!TYPES_TELEPHONE.some((t) => /sms/i.test(t)));
  const ecran = readFileSync(path.join(__dirname, "..", "src", "app", "reglages", "notifications", "SurCeTelephone.tsx"), "utf8");
  const sansCommentaires = ecran.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  assert.ok(!/\bSMS\b/.test(sansCommentaires), "un SMS est réapparu à l'écran");
});

console.log(`\n${reussis} réussi(s), ${echecs} échec(s)`);
if (echecs > 0) process.exit(1);

import assert from "node:assert";
import {
  canalPourJoindre,
  composerMessageClient,
  composerMessageEntretien,
  composerMessageFacture,
  composerMessageAvoir,
  composerMessageFactureDAcompte,
  lienTransmission,
  refusDuMessage,
  rendreMessage,
  MESSAGE_MAX,
  MESSAGES_PAR_DEFAUT,
} from "../src/lib/message-client";
import { CIVILITE_PAR_DEFAUT, avecCivilite } from "../src/lib/civilite";

// Le message qui remet le devis au client part de la boîte du patron, en son
// nom. Ce qu'il contient n'est donc pas un détail de présentation : c'est un
// texte commercial signé par lui.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const LIEN = "https://exemple.test/devis/jeton-abc";
/** Un envoi ordinaire : le lien meurt le vendredi 13 novembre 2026, la case « autre date » cochée. */
const ENVOI = { expireLe: "2026-11-13", autreDateAutorisee: true, sansDate: false };

test("Le message porte le lien du devis, en entier", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  assert.ok(m.corps.includes(LIEN), "sans le lien, le message ne sert à rien");
});

test("Le message nomme le client et signe l'entreprise", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  assert.ok(m.corps.startsWith("Bonjour M. Bernard,"));
  assert.ok(m.corps.trimEnd().endsWith("Eden Nature"));
  assert.ok(m.objet.includes("Eden Nature"));
});

test("Client sans nom : le message reste correct, jamais « Bonjour ,  »", () => {
  const m = composerMessageClient({ clientNom: "   ", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  assert.ok(m.corps.startsWith("Bonjour,"), "un salut bancal se remarque plus qu'il ne dérange");
});

// Le prix figure dans le devis. Le répéter ici créerait deux sources : le jour
// où le devis est repris, le message dirait encore l'ancien montant.
test("Aucun montant n'est répété dans le message", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  assert.equal(/\d+[.,]\d{2}\s*€|\d+\s*€/.test(m.corps), false);
});

test("E-mail : objet et corps sont transmis à l'application du patron", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  const url = lienTransmission({ canal: "email", destinataire: "client@exemple.fr", message: m });
  assert.ok(url.startsWith("mailto:"));
  assert.ok(url.includes(encodeURIComponent("client@exemple.fr")));
  assert.ok(url.includes("subject="));
  assert.ok(url.includes(encodeURIComponent(LIEN)), "le lien doit survivre à l'encodage");
});

test("SMS : le corps passe, et la forme accepte iOS comme Android", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  const url = lienTransmission({ canal: "sms", destinataire: "0612345678", message: m });
  assert.ok(url.startsWith("sms:0612345678"));
  assert.ok(url.includes("?&body="), "sans `?&`, iOS ouvre Messages mais laisse le texte de côté");
  assert.ok(url.includes(encodeURIComponent(LIEN)));
});

// ── Sa demande du 29 septembre 2026 ────────────────────────────────────────
// *« vérifie vraiment que si je décoche la possibilité de laisser le client me
// proposer une date, le message qu'il voit ne contient pas la mention »* : il
// la contenait. Puis la durée du lien, avec sa date, et ce qu'il faudra faire
// après (planche `appli/lien-valable-45-jours.html`, A retenue).
const AUTRE_DATE = "Et si aucune des dates proposées ne vous convient, vous pouvez en proposer une autre.";

test("case « autre date » cochée : la phrase est là, à sa place", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  assert.ok(m.corps.includes(`choisir votre date d'intervention. ${AUTRE_DATE} Tout se fait`), m.corps);
});

test("case « autre date » décochée : le client ne lit nulle part qu'il peut proposer une date", () => {
  const m = composerMessageClient({
    clientNom: "M. Bernard",
    entrepriseNom: "Eden Nature",
    lien: LIEN,
    envoi: { ...ENVOI, autreDateAutorisee: false },
  });
  assert.ok(!m.corps.includes("aucune des dates"), m.corps);
  // Et la phrase qui l'entoure ne garde ni trou ni double espace.
  assert.ok(m.corps.includes("choisir votre date d'intervention. Tout se fait sur cette page :"), m.corps);
});

test("la durée du lien, sa date, et qu'il faudra appeler, sous le lien", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  const attendu =
    "Ce lien est valable 45 jours, jusqu'au vendredi 13 novembre. " +
    "Passé ce délai, vous ne pourrez plus répondre depuis ce lien : il faudra appeler Eden Nature.";
  assert.ok(m.corps.includes(`${LIEN}\n\n${attendu}\n\nBien à vous,`), m.corps);
});

test("la durée du lien ne se retire pas d'un message de devis, et le refus le dit", () => {
  const sansDuree = MESSAGES_PAR_DEFAUT.devis.replace("[validite]", "");
  const refus = refusDuMessage(sansDuree, "devis");
  assert.ok(refus && /durée du lien/i.test(refus), `refus : « ${refus} »`);
  // Une facture n'en porte pas : elle n'est pas refusée pour ça.
  assert.equal(refusDuMessage(MESSAGES_PAR_DEFAUT.facture, "facture"), null);
});

test("SON message garde les deux morceaux d'Atlas là où il les a posés", () => {
  const modele = "Bonjour [client], votre [document] est prêt.[autre-date]\n\n[lien]\n\n[validite]\n\n[entreprise]";
  const coche = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI, modele });
  assert.ok(coche.corps.includes(`est prêt. ${AUTRE_DATE}`));
  assert.ok(coche.corps.includes("jusqu'au vendredi 13 novembre"));
  const decoche = composerMessageClient({
    clientNom: "M. Bernard",
    entrepriseNom: "Eden Nature",
    lien: LIEN,
    envoi: { ...ENVOI, autreDateAutorisee: false },
    modele,
  });
  assert.ok(decoche.corps.includes("est prêt.\n\n"), decoche.corps);
});

// Le numéro tel qu'il est RÉELLEMENT saisi sur la fiche du client — avec ses
// espaces, puisque c'est la forme que le champ propose. Un test qui n'emploie
// qu'un numéro collé « 0612345678 » reste vert sur un défaut que le patron
// rencontre à chaque envoi.
test("Un numéro espacé sur la fiche ouvre quand même le bon destinataire", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  const url = lienTransmission({ canal: "sms", destinataire: "06 12 34 56 78", message: m });
  assert.ok(
    url.startsWith("sms:0612345678?"),
    `un espace encodé en %20 fait perdre le destinataire — obtenu : ${url.slice(0, 40)}`
  );
});

test("Un numéro pointé ou tireté est accepté de la même façon", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  assert.ok(
    lienTransmission({ canal: "sms", destinataire: "06.12.34.56.78", message: m }).startsWith(
      "sms:0612345678?"
    )
  );
  assert.ok(
    lienTransmission({ canal: "sms", destinataire: "06-12-34-56-78", message: m }).startsWith(
      "sms:0612345678?"
    )
  );
});

// Ne pas s'ouvrir du tout serait pire : le patron connaît son client et peut
// compléter le destinataire lui-même.
test("Destinataire absent : le message s'ouvre quand même", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  assert.ok(lienTransmission({ canal: "email", destinataire: null, message: m }).startsWith("mailto:?"));
  assert.ok(lienTransmission({ canal: "sms", destinataire: "", message: m }).startsWith("sms:?"));
});

// ═══ WHATSAPP, COMME LE SMS — sa demande du 15 décembre 2026 ═══════════════
//
// *« Comme avec le SMS ou le mail envoyé. »* WhatsApp ouvre l'application sur
// la conversation du client, le message prêt, et la page de Cause reste où
// elle est : c'est le schéma `whatsapp://`, comme `sms:`. Un lien `wa.me`
// ouvert pour lui remplacerait la page de Cause par celle de WhatsApp.
//
// WhatsApp ne lit qu'un numéro INTERNATIONAL, sans « + » ni zéro devant :
// « 06 79 98 45 14 » laissé tel quel ouvre une conversation avec personne.

test("WhatsApp : la conversation de SON client s'ouvre, le message prêt", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  const url = lienTransmission({ canal: "whatsapp", destinataire: "06 79 98 45 14", message: m });
  assert.ok(url.startsWith("whatsapp://send?phone=33679984514&text="), `adresse : ${url.slice(0, 60)}`);
  assert.equal(new URL(url).searchParams.get("text"), m.corps, "le message ne passe pas en entier");
});

test("WhatsApp sans numéro lisible : il choisit le contact, le message reste prêt", () => {
  const m = composerMessageClient({ clientNom: "M. Bernard", entrepriseNom: "Eden Nature", lien: LIEN, envoi: ENVOI });
  for (const destinataire of ["", null, "85 45"]) {
    const url = lienTransmission({ canal: "whatsapp", destinataire, message: m });
    assert.ok(url.startsWith("whatsapp://send?text="), `« ${destinataire} » : ${url.slice(0, 40)}`);
  }
});

test("WhatsApp convenu : il prime, et seulement si le client a un numéro", () => {
  assert.equal(canalPourJoindre({ canal: "whatsapp", telephone: "0612345678", email: "a@b.c" }), "whatsapp");
  assert.equal(canalPourJoindre({ canal: "whatsapp", telephone: "0612345678", email: null }), "whatsapp");
  assert.equal(canalPourJoindre({ canal: "whatsapp", telephone: null, email: "a@b.c" }), "email");
  assert.equal(canalPourJoindre({ canal: "whatsapp", telephone: "", email: "" }), null);
});


// ─── Ce que le CLIENT lit, et que le patron a corrigé le 13 août 2026 ────────
//
// Sa capture du SMS tout prêt : *« Bonjour Martins »*, et *« vous pourrez en
// proposer une autre »*. Deux corrections, mot pour mot : *« pareil pour le
// message tout prêt, c'est Bonjour Mr Martins »* et *« vous pouvez en proposer
// une autre »*.
//
// Ce texte-là est le seul que le client voie de nous avant d'ouvrir le devis :
// il n'a aucune suite de rattrapage.

test("Le message aborde le client par sa civilité", () => {
  const m = composerMessageClient({ clientNom: "Martins", entrepriseNom: "Atelier Démo", lien: LIEN, envoi: ENVOI });
  assert.ok(
    m.corps.startsWith(`Bonjour ${CIVILITE_PAR_DEFAUT} Martins,`),
    `le message s'ouvre sur « ${m.corps.split("\n")[0]} »`
  );
});

test("Une civilité déjà saisie n'est jamais doublée dans le message", () => {
  // « Bonjour Mr. Mme Roux » serait pire que pas de civilité du tout.
  for (const nom of ["Mme Roux", "M. Bernard", "SARL Untel"]) {
    const m = composerMessageClient({ clientNom: nom, entrepriseNom: "Atelier Démo", lien: LIEN, envoi: ENVOI });
    assert.ok(m.corps.startsWith(`Bonjour ${nom},`), `« ${m.corps.split("\n")[0]} »`);
  }
});

test("La facture aborde le client de la même façon que le devis", () => {
  // Deux règles séparées finiraient par diverger, et le client se demanderait
  // si le devis et la facture viennent bien du même artisan.
  const f = composerMessageFacture({
    clientNom: "Martins",
    entrepriseNom: "Atelier Démo",
    numeroFacture: "F2026-0001",
    lien: LIEN,
  });
  assert.ok(f.corps.startsWith(`Bonjour ${avecCivilite("Martins")},`), f.corps.split("\n")[0]);
});

test("La date se propose AU PRÉSENT : « vous pouvez », jamais « vous pourrez »", () => {
  const m = composerMessageClient({ clientNom: "Martins", entrepriseNom: "Atelier Démo", lien: LIEN, envoi: ENVOI });
  assert.ok(
    m.corps.includes("vous pouvez en proposer une autre"),
    "la phrase des dates ne dit plus ce que le patron a demandé"
  );
  // Le futur repoussait le geste à plus tard, comme s'il fallait d'abord faire
  // autre chose. Il ne doit pas revenir par une reformulation.
  //
  // **Dans la phrase qui PROPOSE, et seulement là** (29 septembre 2026) : la
  // ligne de la durée du lien dit, elle, ce qui arrivera APRÈS le délai (« vous
  // ne pourrez plus répondre »), et c'est sa phrase à lui.
  const proposition = m.corps.slice(0, m.corps.indexOf(LIEN));
  assert.ok(!proposition.includes("pourrez"), "le futur est revenu dans la phrase qui propose la date");
});

// ═══ SON MESSAGE, ÉCRIT PAR LUI — sa décision du 23 août 2026 ═══════════
//
// *« Message client A. Liens obligatoire. Et message pour tous. »* puis, devant
// les six bulles de la planche : *« façon 1 »*.

test("le lien est OBLIGATOIRE : un message sans lui est refusé", () => {
  // **Sa règle, et c'est un refus, pas un avertissement.** Sans lien, le
  // message part et le client ne peut rien ouvrir : le patron ne l'apprend
  // qu'au téléphone, une semaine plus tard.
  const refus = refusDuMessage("Bonjour [client], voici votre [document]. [entreprise]", "facture");
  assert.ok(refus, "un message sans lien a été accepté");
  assert.ok(/lien/i.test(refus), `le refus ne nomme pas le lien : « ${refus} »`);
  // Les TROIS messages d'Atlas doivent passer : depuis le 7 septembre 2026 il y
  // en a un par document, et un refus qui n'en verrait qu'un laisserait les deux
  // autres se casser sans bruit.
  for (const [genre, modele] of Object.entries(MESSAGES_PAR_DEFAUT)) {
    assert.equal(refusDuMessage(modele, genre as keyof typeof MESSAGES_PAR_DEFAUT), null, `le message d'Atlas est refusé : ${genre}`);
  }
});

test("un message vide ou démesuré est refusé, et le dit", () => {
  assert.ok(refusDuMessage("   ", "devis"), "un message vide a été accepté");
  // Tronquer serait pire que refuser : un message coupé part QUAND MÊME, et
  // c'est le client qui lit la moitié d'une phrase.
  const trop = "[lien] " + "b".repeat(MESSAGE_MAX);
  const refus = refusDuMessage(trop, "facture");
  assert.ok(refus, "un message de plus de 2 000 caractères a été accepté");
  assert.ok(String(MESSAGE_MAX) === "2000" && refus.includes("2000"),
    `le refus ne dit pas la borne : « ${refus} »`);
});

test("UN SEUL message, et chaque document dit ce qu'il doit dire", () => {
  // **Le cœur de sa « façon 1 ».** Le même gabarit sert les trois envois ; ce
  // qui les distingue vient d'Atlas, à l'endroit où il a posé `[document]`.
  const commun = { clientNom: "Larousse", entrepriseNom: "Eden Nature", lien: LIEN };
  const devis = composerMessageClient({ ...commun, envoi: ENVOI }).corps;
  const facture = composerMessageFacture({
    ...commun,
    numeroFacture: "F2026-0008",
    echeanceLisible: "21 septembre",
  }).corps;
  const rapport = composerMessageEntretien(commun).corps;

  // Le cadre est le même : c'est ce qu'il a demandé.
  for (const corps of [devis, facture, rapport]) {
    // **« Mr. Larousse », pas « Larousse ».** La civilité vient de
    // `src/lib/civilite.ts`, sa règle du 13 août : ce contrôle l'attendait sans
    // elle, et c'est LUI qui avait tort. Un contrôle qui exige moins que le
    // produit finit par autoriser une régression.
    assert.ok(corps.startsWith("Bonjour Mr. Larousse,"), `le cadre diffère : ${corps.slice(0, 40)}`);
    assert.ok(corps.includes(LIEN), "le lien manque");
    assert.ok(corps.trimEnd().endsWith("Eden Nature"), "la signature manque");
  }

  // Le milieu, lui, ne l'est PAS — et c'est ce que la façon 2 lui coûtait.
  assert.ok(/votre devis/i.test(devis), "le devis ne se nomme pas");
  assert.ok(/votre facture F2026-0008/i.test(facture), "la facture ne porte pas son numéro");
  assert.ok(/à régler avant le 21 septembre/i.test(facture),
    "l'échéance manque : c'est précisément ce qu'il a refusé de perdre");
  assert.ok(/retour d.intervention après le passage/i.test(rapport), "le retour d'intervention ne se nomme pas");

  // **Et aucun ne parle du document d'un autre.** Une facture qui annonce un
  // devis, c'est le client qui rappelle pour comprendre.
  assert.ok(!/votre devis/i.test(facture), "la facture parle d'un devis");
  assert.ok(!/votre devis|facture/i.test(rapport), "le retour d'intervention parle d'un autre document");
});

test("SON message remplace celui d'Atlas, partout", () => {
  const sien = "Salut [client] !\n[document]\n[lien]\nÀ bientôt, [entreprise]";
  const commun = { clientNom: "Larousse", entrepriseNom: "Eden Nature", lien: LIEN, modele: sien };
  const devis = composerMessageClient({ ...commun, envoi: ENVOI }).corps;
  const facture = composerMessageFacture({ ...commun, numeroFacture: "F2026-0008" }).corps;

  assert.ok(devis.startsWith("Salut Mr. Larousse !"), `son message n'est pas servi : ${devis.slice(0, 40)}`);
  assert.ok(devis.includes("À bientôt, Eden Nature"), "sa signature n'est pas servie");

  // **CE CAS DÉFENDAIT « UN MESSAGE POUR TOUS », ET CETTE RÈGLE EST TOMBÉE.**
  // Elle datait du 23 août 2026 ; le patron l'a renversée le 7 septembre — trois
  // messages, un par document — et chaque envoi lit désormais SA colonne. Ce
  // qui reste vrai, et que ce cas vérifie maintenant : le modèle qu'on donne
  // est bien celui qui sert, et le mot du document s'y accorde tout seul.
  assert.ok(facture.startsWith("Salut Mr. Larousse !"), "le modèle donné n'est pas servi");
  assert.ok(/\nfacture\n/.test(facture), `le mot du document ne s'accorde pas : ${facture}`);
  // **On vise la LIGNE du document, pas le mot « devis » n'importe où :**
  // l'adresse d'exemple en contient un, et un contrôle qui le lirait accuserait
  // le lien à la place du modèle.
  assert.ok(!/\ndevis\n/.test(facture), "la facture pose encore le mot du devis");
  // Et une pastille inconnue reste en clair plutôt que de disparaître : il la
  // voit à l'aperçu et se corrige, au lieu de perdre un mot sans savoir où.
  assert.ok(
    rendreMessage("[client] [inconnue] [lien]", {
      client: "A", document: "D", lien: "L", entreprise: "E",
    }) === "A [inconnue] L",
    "une pastille inconnue ne survit pas telle quelle"
  );
});

test("un message vide RETOMBE sur celui d'Atlas, il ne part pas nu", () => {
  // Il efface tout, enregistre, et part en chantier : le client doit recevoir
  // un message, pas une ligne vide.
  const corps = composerMessageClient({
    clientNom: "Larousse", entrepriseNom: "Eden Nature", lien: LIEN, modele: "   ", envoi: ENVOI,
  }).corps;
  assert.ok(corps.includes(LIEN) && corps.includes("Bonjour"), `message nu : « ${corps} »`);
});

test("Le canal se DÉDUIT, il ne s'invente pas", () => {
  // **Son défaut du 20 août 2026** : *« sur la fiche client j'ai choisi
  // d'envoyer le devis par email […] c'est l'application SMS qui s'est
  // ouverte »*. Les écrans portaient un `?? "sms"` écrit à la main.

  // 1. Le canal convenu prime — c'est un accord avec la personne.
  assert.equal(
    canalPourJoindre({ canal: "email", telephone: "0612345678", email: "a@b.c" }),
    "email",
    "le canal convenu sur la fiche du client ne prime pas"
  );
  assert.equal(canalPourJoindre({ canal: "sms", telephone: "0612345678", email: "a@b.c" }), "sms");

  // 2. Un canal convenu SANS sa coordonnée ne vaut rien : il ouvrirait un
  //    message sans destinataire.
  assert.equal(canalPourJoindre({ canal: "sms", telephone: null, email: "a@b.c" }), "email");
  assert.equal(canalPourJoindre({ canal: "email", telephone: "0612345678", email: "" }), "sms");

  // 3. Une seule coordonnée : deviner est sans risque.
  assert.equal(canalPourJoindre({ telephone: null, email: "a@b.c" }), "email");
  assert.equal(canalPourJoindre({ telephone: "0612345678", email: null }), "sms");

  // 4. Deux coordonnées et aucun accord : on ne SAIT PAS, et on le dit.
  //    C'est là que le `?? "sms"` mentait.
  assert.equal(
    canalPourJoindre({ telephone: "0612345678", email: "a@b.c" }),
    null,
    "sans canal convenu, l'application choisit encore à sa place"
  );
  assert.equal(canalPourJoindre({ telephone: null, email: null }), null);
});

// ═══ TROIS MESSAGES, UN PAR DOCUMENT — sa décision du 7 septembre 2026 ═══
//
// Ces cas défendent ce que le lot a changé, et rien d'autre : le mot juste par
// document, l'échéance qui emporte ses mots, et le refus d'un message qui ne
// nomme plus ce qu'il transmet.

test("chaque document reçoit SON message, avec le mot juste", () => {
  const devis = composerMessageClient({
    clientNom: "Martins",
    entrepriseNom: "Eden Nature",
    lien: "https://exemple/devis/1",
    envoi: ENVOI,
  }).corps;
  const facture = composerMessageFacture({
    clientNom: "Martins",
    entrepriseNom: "Eden Nature",
    numeroFacture: "F2026-0008",
    echeanceLisible: "21 septembre",
    lien: "https://exemple/facture/1",
  }).corps;
  const passage = composerMessageEntretien({
    clientNom: "Martins",
    entrepriseNom: "Eden Nature",
    lien: "https://exemple/passage/1",
  }).corps;

  // **Le piège que ce lot devait fermer :** un seul modèle pour trois envois
  // faisait dire à la facture « choisissez votre date d'intervention ».
  assert.ok(/Voici votre devis\./.test(devis), `le devis ne dit pas « devis » : ${devis}`);
  assert.ok(/date d'intervention/.test(devis), "le devis ne propose plus de date");
  assert.ok(/Voici votre facture F2026-0008/.test(facture), `la facture : ${facture}`);
  assert.ok(!/date d'intervention/.test(facture), "la facture parle encore de choisir une date");
  assert.ok(/retour d.intervention après le passage/.test(passage), `le retour d'intervention : ${passage}`);
  assert.ok(!/facture|devis/i.test(passage), "le retour d'intervention évoque un autre document");
});

test("l'échéance emporte ses mots quand il n'y en a pas", () => {
  // **Le délai de paiement est un interrupteur : éteint, il n'y a pas
  // d'échéance.** Une pastille qui ne rendrait que la date laisserait alors
  // « facture F2026-0008, à régler avant le . » dans la boîte du client.
  const sans = composerMessageFacture({
    clientNom: "Martins",
    entrepriseNom: "Eden Nature",
    numeroFacture: "F2026-0008",
    echeanceLisible: null,
    lien: "https://exemple/facture/1",
  }).corps;
  assert.ok(!/à régler avant/.test(sans), `une échéance vide est restée : ${sans}`);
  assert.ok(!/, \./.test(sans), `une ponctuation orpheline est restée : ${sans}`);
  assert.ok(/Voici votre facture F2026-0008\./.test(sans), sans);
});

test("le mot du document ne se retire pas", () => {
  // Sa consigne du 7 septembre : *« le lien, les mots devis, facture et fiche
  // client ne peuvent être enlevés »*.
  const refus = refusDuMessage("Bonjour [client], c'est prêt : [lien] — [entreprise]", "facture");
  assert.ok(refus, "un message sans le mot du document a été accepté");
  assert.ok(/document/i.test(refus), `le refus ne nomme pas le document : « ${refus} »`);
  // Et il ne parle pas à tort : le message d'Atlas, lui, passe.
  assert.equal(refusDuMessage(MESSAGES_PAR_DEFAUT.facture, "facture"), null);
});

test("son texte à lui commande, et les pastilles s'y remplissent", () => {
  // Ce que le lot rend possible : la phrase du milieu est à lui.
  const sien = "Coucou [client] ! Ta [document] [numero][echeance]. Ici : [lien]. [entreprise]";
  const corps = composerMessageFacture({
    clientNom: "Martins",
    entrepriseNom: "Eden Nature",
    numeroFacture: "F2026-0009",
    echeanceLisible: "3 octobre",
    lien: "https://exemple/facture/2",
    modele: sien,
  }).corps;
  assert.ok(corps.startsWith("Coucou "), `son texte n'a pas été employé : ${corps}`);
  assert.ok(/Ta facture F2026-0009, à régler avant le 3 octobre\./.test(corps), corps);
  assert.ok(!/\[/.test(corps), `une pastille est restée en clair : ${corps}`);
});

test("l'avoir nomme SA facture, garde le lien seul sur sa ligne, et ne laisse aucune pastille", () => {
  const m = composerMessageAvoir({
    clientNom: "Martin",
    clientCivilite: "mr",
    entrepriseNom: "Eden Nature",
    numeroAvoir: "A2026-000001",
    numeroFacture: "F2026-000012",
    lien: "https://atlas.test/factures/abc",
  });
  assert.equal(m.objet, "Votre avoir A2026-000001 de Eden Nature");
  assert.match(m.corps, /Voici votre avoir A2026-000001, qui rectifie la facture F2026-000012\./);
  assert.match(m.corps, /\n\nhttps:\/\/atlas\.test\/factures\/abc\n\n/);
  assert.ok(!/\[/.test(m.corps), `une pastille est restée en clair : ${m.corps}`);
});

// Sa « La A » du 28 décembre 2026 : sans devis, la pièce nomme les travaux
// (migration 0274), et son message aussi, jamais « le devis null ».
test("Facture d'acompte : le message dit le devis qu'elle paie, ou sans devis ses travaux", () => {
  const commun = { clientNom: "Garnier", clientCivilite: "mme" as const, entrepriseNom: "Eden Nature", numero: "F2026-000003", lien: "https://atlas.test/acompte/abc" };
  const avec = composerMessageFactureDAcompte({ ...commun, paie: { devis: "2026-000012", travaux: null } });
  assert.match(avec.corps, /pour l'acompte reçu sur le devis 2026-000012\./);
  const sans = composerMessageFactureDAcompte({ ...commun, paie: { devis: null, travaux: "Terrasse Garnier" } });
  assert.equal(sans.objet, "Votre facture d'acompte F2026-000003 de Eden Nature");
  assert.match(sans.corps, /pour l'acompte reçu sur les travaux : Terrasse Garnier\./);
  assert.ok(!/devis|null/.test(sans.corps), `le message sans devis nomme un devis : ${sans.corps}`);
  assert.match(sans.corps, /\n\nhttps:\/\/atlas\.test\/acompte\/abc\n\n/);
});

console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
if (failed > 0) process.exit(1);

import assert from "node:assert/strict";
import {
  ACCES_COMPTABLES_MAX,
  DUREE_DU_COOKIE_COMPTABLE_S,
  adresseDeConnexion,
  clientsTrouves,
  courrielDInvitation,
  courrielDuCodeComptable,
  estFormeDuDossier,
  etatDeLaPersonne,
  lireLInvitation,
  periodeDuDossier,
  porteDuComptable,
  situationDesAcces,
  situationDuClient,
} from "../src/lib/acces-comptable";

// L'accès permanent du comptable : les règles, sans base (`src/lib/acces-comptable.ts`).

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

const jour = (d: Date) => d.toISOString().slice(0, 10);

test("l'adresse de connexion se lit en minuscules, une saisie qui n'en est pas une ne rend rien", () => {
  assert.equal(adresseDeConnexion("  C.Martin@Cabinet.FR "), "c.martin@cabinet.fr");
  assert.equal(adresseDeConnexion("c.martin"), null);
  assert.equal(adresseDeConnexion("a b@c.fr"), null);
  assert.equal(adresseDeConnexion(42), null);
  assert.equal(adresseDeConnexion(undefined), null);
});

test("l'invitation : le nom se resserre, et chaque refus a sa phrase", () => {
  assert.deepEqual(lireLInvitation({ email: "Paul@Cabinet.fr", nom: "  Paul   Lemoine " }, []), { ok: true, valeur: { email: "paul@cabinet.fr", nom: "Paul Lemoine" } });
  assert.deepEqual(lireLInvitation({ email: "paul", nom: "Paul" }, []), { ok: false, raison: "Cette adresse e-mail ne semble pas complète." });
  assert.deepEqual(lireLInvitation({ email: "paul@cabinet.fr", nom: " " }, []), { ok: false, raison: "Son nom manque." });
  assert.deepEqual(lireLInvitation({ email: "paul@cabinet.fr", nom: "x".repeat(121) }, []), { ok: false, raison: "Ce nom est trop long." });
  assert.deepEqual(lireLInvitation({ email: "PAUL@cabinet.fr", nom: "Paul" }, ["paul@cabinet.fr"]), { ok: false, raison: "Cette personne est déjà invitée." });
});

test("trois personnes au plus", () => {
  assert.equal(ACCES_COMPTABLES_MAX, 3);
  const trois = ["a@c.fr", "b@c.fr", "d@c.fr"];
  assert.equal(lireLInvitation({ email: "e@c.fr", nom: "E" }, trois.slice(0, 2)).ok, true);
  assert.deepEqual(lireLInvitation({ email: "e@c.fr", nom: "E" }, trois), { ok: false, raison: "Trois personnes ont déjà accès. Retirez-en une d’abord." });
});

test("la ligne sous le titre suit les personnes", () => {
  const invitee = { premiereConnexion: null };
  const entree = { premiereConnexion: new Date("2026-12-10T10:00:00Z") };
  assert.equal(situationDesAcces([]), "Aucun accès pour l’instant.");
  assert.equal(situationDesAcces([invitee]), "En attente de sa première connexion.");
  assert.equal(situationDesAcces([entree, invitee]), "Une personne a accès.");
  assert.equal(situationDesAcces([entree, entree]), "2 personnes ont accès.");
});

test("la ligne de la porte dit qui a accès", () => {
  const claire = { nom: "Claire Martin", premiereConnexion: new Date() };
  const paul = { nom: "Paul Lemoine", premiereConnexion: null };
  assert.equal(porteDuComptable([]), "Aucun accès");
  assert.equal(porteDuComptable([paul]), "Invitation envoyée");
  assert.equal(porteDuComptable([claire, paul]), "Claire Martin a accès");
  assert.equal(porteDuComptable([claire, { ...paul, premiereConnexion: new Date() }]), "2 personnes ont accès");
});

test("l'étiquette d'une personne : ambre en attente, verte une fois entrée", () => {
  const inviteLe = new Date("2026-12-08T10:00:00Z");
  assert.deepEqual(etatDeLaPersonne({ inviteLe, premiereConnexion: null }, jour), { ton: "ambre", texte: "Invitation envoyée le 8 décembre", ouvert: false });
  assert.deepEqual(etatDeLaPersonne({ inviteLe, premiereConnexion: new Date("2026-12-01T10:00:00Z") }, jour), { ton: "vert", texte: "Accès ouvert le 1ᵉʳ décembre", ouvert: true });
});

test("l'invitation ne porte aucun lien qui ouvre : la porte, et le code", () => {
  const c = courrielDInvitation({ entreprise: "Eden Nature", adresse: "https://cause.fr/comptable/connexion?email=c%40x.fr" });
  assert.equal(c.objet, "Eden Nature vous donne accès à ses dossiers sur Cause");
  assert.ok(c.texte.includes("https://cause.fr/comptable/connexion"));
  assert.ok(!/[—–·]/.test(c.texte + c.objet), "ni tiret ni point médian dans un texte qu'il lit");
  // Sa capture du 14 décembre : le lien remplit déjà son adresse sur la page.
  assert.ok(!/Tapez/.test(c.texte), "rien à taper : le lien porte déjà son adresse");
});

test("un deux-points ou un point d'interrogation ne passe jamais seul à la ligne (sa capture du 14 décembre)", () => {
  const courriels = [
    courrielDInvitation({ entreprise: "Eden Nature", adresse: "https://cause.fr/comptable/connexion?email=c%40x.fr" }),
    courrielDuCodeComptable("123456"),
  ];
  for (const c of courriels) {
    const tout = `${c.objet}\n${c.texte}`;
    assert.ok(!/ [:?!;]/.test(tout), `une espace ordinaire avant la ponctuation se coupe : ${JSON.stringify(tout.match(/.{0,12} [:?!;]/)?.[0])}`);
  }
});

test("trois formes se téléchargent, pas une de plus", () => {
  assert.ok(estFormeDuDossier("pdf") && estFormeDuDossier("excel") && estFormeDuDossier("fec"));
  assert.equal(estFormeDuDossier("zip"), false);
  assert.equal(estFormeDuDossier("../pdf"), false);
});

test("le cookie du comptable dure ce qu'un navigateur garde de plus long : 400 jours", () => {
  assert.equal(DUREE_DU_COOKIE_COMPTABLE_S, 400 * 86_400);
});

test("le nom d'un dossier, comme dans Mes dossiers justifiés", () => {
  assert.equal(periodeDuDossier({ du: "2026-11-01", au: "2026-11-30" }), "Du 1ᵉʳ novembre 2026 au 30 novembre 2026");
});

test("la ligne d'un client dit combien de dossiers, et jusqu'où va le dernier", () => {
  assert.equal(situationDuClient({ dossiers: 0, dernierAu: null }), "Aucun dossier arrêté pour l’instant.");
  assert.equal(situationDuClient({ dossiers: 1, dernierAu: "2026-11-30" }), "Un dossier, le dernier jusqu’au 30 novembre 2026.");
  assert.equal(situationDuClient({ dossiers: 4, dernierAu: "2026-12-01" }), "4 dossiers, le dernier jusqu’au 1ᵉʳ décembre 2026.");
});

test("la recherche d'un client ignore les accents et les capitales, et une saisie vide rend tout", () => {
  const clients = [{ entreprise: "Élagage Durand" }, { entreprise: "Atelier Démo" }, { entreprise: "Paysages du Val" }];
  assert.deepEqual(clientsTrouves(clients, "elag").map((c) => c.entreprise), ["Élagage Durand"]);
  assert.deepEqual(clientsTrouves(clients, "  DEMO ").map((c) => c.entreprise), ["Atelier Démo"]);
  assert.equal(clientsTrouves(clients, "").length, 3);
  assert.equal(clientsTrouves(clients, "plombier").length, 0);
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed) process.exit(1);

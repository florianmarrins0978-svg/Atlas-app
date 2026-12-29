// Pose, sur la base de démonstration, ce que l'histoire de la visite guidée ne
// joue pas geste par geste : l'équipe et Mme Costa, les fournisseurs, le contenu
// de la fiche de sécurité, sa signature, la banque, les véhicules. Chaque phase se
// joue LE JOUR de sa scène (`histoire.mjs`, sous `faketime`) : ce que la base date
// elle-même est vrai. TOUT EST INVENTÉ (sa consigne du 20 novembre, redite le 21 :
// « tu mets que des informations bidons ») : numéros de la tranche de fiction de
// l'ARCEP, plaques « DE-…-MO », example.com. Les plaques portent un O, lettre que
// le système d'immatriculation n'attribue jamais (il écarte I, O et U) : aucun
// véhicule réel ne peut les porter (sa question du 22 novembre).
//
// Jamais sur la sienne : `histoire.mjs` l'appelle sur la base de démonstration
// qu'il vient de réensemencer.
import { Client } from "pg";
import { cocher, contenuVide, LIBELLES, RIEN_A_SIGNALER, type ContenuFiche } from "../../../src/lib/fiche-securite";
import type { Marque } from "../../../src/lib/croquis-securite";
import { completerLaFicheSignee, enregistrerLaFiche, signerLaFiche } from "../../../src/server/repositories/fiches-securite";
import { creerVehicule, mettreAJourVehicule } from "../../../src/server/repositories/vehicules";
import { ajouterPrixAchat, creerSociete, reglerMarge } from "../../../src/server/repositories/fournisseurs-partenaires";
import { sourceDuPrixTape } from "../../../src/lib/prix-achat";
import { creerTarif } from "../../../src/server/repositories/tarifs";
import { pool } from "../../../src/server/db/client";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const quoi = process.argv[2];
const admin = new Client({ connectionString: "postgresql://postgres@localhost:5432/atlas_test" });

// Le croquis du chantier Lefèvre : la parcelle, la maison, le tilleul et sa
// zone de chute, la haie dessinée au crayon le long du chemin, l'accès, le
// stockage, le réseau, les secours. Pas de ligne électrique : la fiche dit
// « Rien à signaler » pour les réseaux, et le croquis ne la contredit pas.
const CROQUIS: Marque[] = [
  { t: "limite", x: 24, y: 22, x2: 376, y2: 262 },
  { t: "voie", x: 0, y: 284, x2: 400, y2: 284 },
  { t: "acces", x: 312, y: 284, x2: 312, y2: 236 },
  { t: "maison", x: 112, y: 92 },
  { t: "tailler", x: 214, y: 118 },
  { t: "danger", x: 252, y: 150, mot: "Chute de branches" },
  { t: "crayon", pts: [40, 250, 90, 252, 140, 249, 190, 251, 240, 249, 290, 251] },
  { t: "stockage", x: 336, y: 196 },
  { t: "reseau", x: 72, y: 206 },
  { t: "secours", x: 352, y: 232 },
];

// Une signature tracée au doigt sur une toile, rendue en PNG, comme la signe l'écran.
async function signatures(): Promise<Record<string, string>> {
  const nav = await lancer();
  const page = await nav.newPage();
  const traces: Record<string, number[][]> = {
    chef: [[10, 60, 30, 20, 50, 70, 70, 25, 95, 65, 120, 30, 150, 62, 190, 40, 240, 55]],
    Paul: [[15, 55, 40, 25, 60, 60, 85, 30, 110, 58], [125, 40, 170, 42]],
    Kévin: [[12, 30, 35, 65, 60, 30], [80, 50, 120, 35, 150, 60, 185, 45]],
  };
  const png: Record<string, string> = await page.evaluate((traces: Record<string, number[][]>) => {
    const r: Record<string, string> = {};
    for (const [nom, lignes] of Object.entries(traces)) {
      const c = document.createElement("canvas"); c.width = 260; c.height = 90;
      const g = c.getContext("2d")!; g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#1c1c1a";
      for (const l of lignes) { g.beginPath(); g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) g.quadraticCurveTo(l[i - 2], l[i - 1], (l[i - 2] + l[i]) / 2, (l[i - 1] + l[i + 1]) / 2); g.lineTo(l.at(-2)!, l.at(-1)!); g.stroke(); }
      r[nom] = c.toDataURL("image/png");
    }
    return r;
  }, traces);
  await nav.close();
  return png;
}

async function main() {
  await admin.connect();
  const { rows: [demo] } = await admin.query(`SELECT u.id AS "utilisateurId", m.entreprise_id AS "entrepriseId" FROM users u JOIN membres_entreprise m ON m.utilisateur_id = u.id WHERE u.email = 'demo@atlas.local' LIMIT 1`);
  const ctx = { utilisateurId: demo.utilisateurId as string, entrepriseId: demo.entrepriseId as string };
  const e = ctx.entrepriseId;
  // Par son client : le chantier porte le nom que l'appli compose, sa civilité
  // comprise (« Mr. Lefèvre »), et la recherche par « Lefèvre » ne trouvait rien.
  const chantierLefevre = async () => {
    const { rows } = await admin.query(`SELECT c.id FROM chantiers c JOIN clients cl ON cl.id = c.client_id WHERE c.entreprise_id = $1 AND cl.nom = 'Lefèvre' AND c.deleted_at IS NULL`, [e]);
    if (rows.length !== 1) throw new Error(`Le chantier de M. Lefèvre : ${rows.length} trouvés, un attendu.`);
    return rows[0].id as string;
  };

  // Le 2 novembre, avant tout : l'équipe, et Mme Costa, dont la haie sera plantée le 10.
  // Ses prix sont posés ici ; son devis, son accord et sa facture passent par l'appli.
  if (quoi === "debut") {
    // L'entreprise de démonstration porte « 02 40 00 00 00 » et « contact@atelier-demo.fr »,
    // et ses clients des numéros qui peuvent exister (le jeu de `seed.ts`) : la visite
    // n'en montre que de fictifs. Le jeu écrit aussi la civilité dans le nom
    // (« Mme Costa ») : un devis repris de la fiche l'imprimait deux fois.
    await admin.query(`UPDATE entreprises SET telephone = '02 61 91 00 00', email = 'contact@example.com', nombre_salaries = 3 WHERE id = $1`, [e]);
    await admin.query(
      `UPDATE clients SET telephone = CASE nom WHEN 'M. Bernard' THEN '06 39 98 00 11' WHEN 'Mme Costa' THEN '06 39 98 00 22' WHEN 'M. Faucher' THEN '06 39 98 00 33' WHEN 'Mme Aubry' THEN '06 39 98 00 44' ELSE telephone END,
         civilite = CASE WHEN nom LIKE 'Mme %' THEN 'mme' ELSE 'mr' END, nom = regexp_replace(nom, '^(Mme|M\\.) ', '')
       WHERE entreprise_id = $1 AND nom ~ '^(Mme|M\\.) '`, [e]);
    const autres = await admin.query(`SELECT nom, telephone FROM clients WHERE entreprise_id = $1 AND telephone IS NOT NULL AND telephone NOT LIKE '06 39 98%'`, [e]);
    if (autres.rowCount) throw new Error(`Des clients du jeu gardent un numéro qui peut exister : ${autres.rows.map((r) => r.nom).join(", ")}.`);
    // Le jeu date ses chantiers de juillet, et l'accueil du 2 novembre les montrait
    // ainsi, trois mois avant l'histoire : ils glissent ensemble jusqu'à la fin
    // d'octobre, leur ordre et leurs écarts gardés.
    await admin.query(
      `WITH glisse AS (SELECT date_trunc('day', now()) - interval '5 days' - date_trunc('day', max(created_at)) AS d FROM chantiers WHERE entreprise_id = $1)
       UPDATE chantiers SET created_at = created_at + glisse.d, updated_at = updated_at + glisse.d,
         informations_verifiees_at = informations_verifiees_at + glisse.d, prix_valide_at = prix_valide_at + glisse.d,
         devis_genere_at = devis_genere_at + glisse.d, devis_envoye_at = devis_envoye_at + glisse.d,
         termine_at = termine_at + glisse.d, facture_envoyee_at = facture_envoyee_at + glisse.d
       FROM glisse WHERE entreprise_id = $1`, [e]);
    for (const [rang, nom] of [[1, "Paul"], [2, "Kévin"], [3, "Hugo"]] as const) {
      await admin.query(`INSERT INTO equipes (entreprise_id, rang, nom) VALUES ($1, $2, $3) ON CONFLICT (entreprise_id, rang) DO UPDATE SET nom = EXCLUDED.nom`, [e, rang, nom]);
    }
    const { rows: [costa] } = await admin.query(`UPDATE clients SET email = 'costa@example.com', adresse = '3 impasse des Lavandes, 44120 Vertou' WHERE entreprise_id = $1 AND nom = 'Costa' RETURNING id`, [e]);
    const { rows: [chantier] } = await admin.query(
      `INSERT INTO chantiers (entreprise_id, nom, client_id, adresse_chantier, informations_verifiees_at, prix_valide_at)
       VALUES ($1, 'Plantation de la haie', $2, '3 impasse des Lavandes, 44120 Vertou', now(), now()) RETURNING id`, [e, costa.id]);
    const lignes = [["Plantation d'une haie de photinias", 18, "ml", 45, 810], ["Paillage du pied de haie", 1, "forfait", 120, 120], ["Pose de claustras en bois, 3 panneaux", 3, "u", 165, 495]] as const;
    let ordre = 0;
    for (const [libelle, q, u, pu, m] of lignes) await admin.query(`INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, quantite, unite, prix_unitaire, montant, ordre) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [e, chantier.id, libelle, q, u, pu, m, ordre++]);
    // Ses prix de paysagiste, ceux que la dictée du 21 retrouve pour M. Lefèvre
    // (le jeu de démonstration n'a que des tarifs de bâtiment).
    for (const [intitule, prix, unite] of [["Taille de haie de thuyas", "12", "ml"], ["Ramassage des déchets verts", "90", "forfait"], ["Élagage d'un tilleul", "380", "u"]]) {
      await creerTarif(ctx, { intitule, prix, unite });
    }
    console.log(JSON.stringify({ costa: chantier.id }));
  }

  // Le 27 novembre : ses deux fournisseurs, leurs prix relevés ce jour-là, et sa marge
  // de 20 % sur le matériel.
  if (quoi === "fournisseurs") {
    await reglerMarge(ctx, "materiel", "1.20");
    const releve = new Date().toISOString().slice(0, 10);
    // Leur TVA, celle qu'il touche sous chaque prix (migration 0276) : les
    // plantes vivantes à 10 % (CGI art. 278 bis, BOI-TVA-LIQ-30-10-35), la
    // quincaillerie au taux normal. Le paillage et le terreau n'en ont aucune
    // qu'une source sûre donne : ils restent « TVA à donner », comme chez lui
    // tant qu'il ne l'a pas touchée.
    const societes: [string, [string, string, string, string | null][]][] = [
      ["Pépinière des Saules", [
        ["Paillage écorce de pin, sac de 50 L", "sac", "7.80", null],
        ["Photinia Red Robin, pot de 10 L", "pièce", "12.50", "10.00"],
        ["Terreau universel, sac de 40 L", "sac", "8.90", null],
        ["Thuya plicata 100/125 cm", "pièce", "18.90", "10.00"],
      ]],
      ["Quincaillerie du Port", [
        ["Piquet de châtaignier, 1,50 m", "pièce", "3.20", "20.00"],
        ["Fil de fer galvanisé, 100 m", "pièce", "14.50", "20.00"],
      ]],
    ];
    for (const [nom, prix] of societes) {
      const societe = await creerSociete(ctx, "fournisseur", nom);
      for (const [article, unite, prixHt, tauxTva] of prix) {
        await ajouterPrixAchat(ctx, societe.id, { nom: article, unite, prixHt, tauxTva, source: sourceDuPrixTape(releve), releveLe: releve });
      }
    }
  }

  // Le 21 novembre, la fiche ouverte : tout ce que la loi demande, et le croquis.
  // Elle s'enregistre par la fonction même de son écran ; elle rouvrira sur son croquis.
  if (quoi === "remplir-la-fiche") {
    const id = await chantierLefevre();
    let c: ContenuFiche = {
      ...contenuVide(),
      donneur: "client", donneurNom: "Lefèvre", donneurPrenom: "Michel", donneurTel: "06 39 98 12 34", donneurRole: "Propriétaire",
      responsableNom: "Morel", responsablePrenom: "Julien", responsableTel: "06 39 98 00 11", telephoneIncident: "06 39 98 00 11",
      nombreDeTravailleurs: 3, pointDeRencontre: "Devant le portail, chemin du Verger", lieuTrousse: "Dans le camion, sous le siège passager",
      observations: "Tilleul de 14 m, deux charpentières au-dessus du toit.", signataire: "Julien Morel",
      equipe: [
        { nom: "Paul", present: true, formations: [], sst: "2025-09-12", gsa: "" },
        { nom: "Kévin", present: true, formations: [], sst: "2025-03-04", gsa: "" },
      ],
      croquis: { fond: "blanc", fondPhotoId: null, marques: CROQUIS },
    };
    for (const t of ["Élagage d’entretien", "Broyage", "Évacuation des rémanents"]) c = cocher(c, "travaux", t);
    for (const t of LIBELLES.coupe.slice(0, 2)) c = cocher(c, "coupe", t);
    for (const t of LIBELLES.epi.slice(0, 5)) c = cocher(c, "epi", t);
    c = cocher(c, "balisage", LIBELLES.balisage[0]);
    for (const f of ["risquesArbres", "biologique", "reseaux", "environnement"] as const) c = cocher(c, f, RIEN_A_SIGNALER);
    c = cocher(c, "noyade", "Pas de risque de noyade");
    c = cocher(c, "meteo", LIBELLES.meteo[0]);
    c = cocher(c, "secours", LIBELLES.secours[0]);
    await enregistrerLaFiche(ctx, id, { contenu: c, etapeVue: 2, loiLue: true });
  }

  // Le 25 novembre au matin, avant le départ : le chef signe, puis l'équipe lit et
  // signe à son tour. Les lectures et la réponse au plan de prévention viennent APRÈS
  // la signature, par leurs propres gestes : écrites avant, elles ne sont pas gardées.
  // M. Lefèvre est un particulier : pas de plan de prévention, rien à lui envoyer.
  if (quoi === "signer") {
    const id = await chantierLefevre();
    const png = await signatures();
    await signerLaFiche(ctx, id, { signaturePng: png.chef, signataire: "Julien Morel" });
    const le = new Date().toISOString();
    await completerLaFicheSignee(ctx, id, (c) => ({ ...c, prevention: "non", lectures: ["Paul", "Kévin"].map((nom) => ({ nom, png: png[nom], le })) }));
  }

  // Le 27 novembre : sa banque reliée (Banque Démo, lue à l'instant : aucun appel au
  // prestataire), un mois de lignes, et le virement de M. Lefèvre arrivé ce matin, au
  // montant de sa facture et sous son numéro. Daté d'avant sa facture, Cause ne le
  // rapprocherait pas.
  if (quoi === "banque") {
    const { rows: [f] } = await admin.query(`SELECT numero_commercial AS numero, total_ttc AS ttc FROM factures WHERE chantier_id = $1 ORDER BY created_at DESC LIMIT 1`, [await chantierLefevre()]);
    await admin.query(`INSERT INTO liaisons_bancaires (entreprise_id, session_id, comptes, banque, accord_jusqu_au, lu_le, historique_jours) VALUES ($1, 'demo-session', ARRAY['demo-compte'], 'Banque Démo', now() + interval '170 days', now(), 365)`, [e]);
    const aujourdhui = `(now() AT TIME ZONE 'Europe/Paris')::date`;
    const lignes: [string, string, string, string, string, string, boolean][] = [
      ["m01", "2026-11-02", "450.00", "sortie", "SCI Les Ateliers", "PRLV SCI LES ATELIERS LOYER DEPOT", true],
      ["m02", "2026-11-04", "186.00", "sortie", "Pépinière des Saules", "CB PEPINIERE DES SAULES", false],
      ["m03", "2026-11-06", "64.90", "sortie", "Mutuelle Artisans Démo", "PRLV ASSURANCE PRO", false],
      ["m04", "2026-11-13", "1116.00", "entree", "Remise de chèque", "REMISE CHEQUE 0004512", false],
      ["m05", "2026-11-12", "38.50", "sortie", "Quincaillerie du Port", "CB QUINCAILLERIE DU PORT", false],
      ["m06", "2026-11-15", "312.00", "sortie", "URSSAF", "PRLV URSSAF COTISATIONS", true],
      ["m07", "2026-11-17", "72.40", "sortie", "Station du Rond-Point", "CB STATION DU ROND POINT", false],
    ];
    for (const [cle, jour, montant, sens, contrepartie, libelle, justifiee] of lignes) {
      await admin.query(
        `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, contrepartie, libelle, justification, motif, relie_par, justifie_le)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [e, cle, jour, montant, sens, contrepartie, libelle, justifiee ? "motif" : null, justifiee ? (cle === "m01" ? "loyer" : "impots") : null, justifiee ? "patron" : null, justifiee ? new Date() : null]);
    }
    const libelle = `VIR M LEFEVRE ${f.numero}`;
    await admin.query(`INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, contrepartie, libelle) VALUES ($1, 'm08', ${aujourdhui}, $2, 'entree', 'M. Lefèvre', $3)`, [e, f.ttc, libelle]);
    await admin.query(`INSERT INTO virements_recus (entreprise_id, cle, jour, montant, payeur, libelle, etat) VALUES ($1, 'm08', ${aujourdhui}, $2, 'M. Lefèvre', $3, 'nouveau')`, [e, f.ttc, libelle]);
  }

  // Le 27 novembre, dans les Réglages : ses véhicules, avec des contrôles proches.
  // Le rappel de l'accueil part deux mois avant.
  if (quoi === "vehicules") {
    const vehicules = [
      { nom: "Camion benne", plaque: "DE-123-MO", modele: "Renault Master benne", controleTechniqueAvant: "2026-12-03", pollutionAvant: "2027-03-15" },
      { nom: "Fourgon", plaque: "DE-456-MO", modele: "Peugeot Boxer", controleTechniqueAvant: "2027-06-30", pollutionAvant: "2026-12-20" },
      { nom: "Petit utilitaire", plaque: "DE-789-MO", modele: "Renault Kangoo", controleTechniqueAvant: "2027-09-10", pollutionAvant: null },
    ];
    for (const { nom, ...champs } of vehicules) {
      const v = await creerVehicule(ctx, nom);
      await mettreAJourVehicule(ctx, v.id, champs as never);
    }
  }
  await admin.end();
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });

import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { lireLeRegistre } from "../src/lib/registre-entreprises";
import { lireLaReponseDeVies } from "../src/lib/tva-europeenne";
import { lireLAnnuaire } from "../src/lib/annuaire-administration";
import {
  annulerLeRemplissage,
  casesDuRemplissage,
  fusionnerLesRemplissages,
  laSuiteDeLaFiche,
  ouVaLAdresseDuRegistre,
  phraseDuRemplissage,
  remplirDepuisLeSiret,
  type CasesDuSiret,
  type FicheDuClientProposee,
} from "../src/lib/reprise-du-registre";
import { demanderAVies } from "../src/server/tva-europeenne";
import { AUCUN_CONTACT, contactALAnnuaire } from "../src/server/annuaire-administration";
import { ficheDuRegistrePourUnClient, numeroTvaConfirme } from "../src/server/registre-entreprises";
import { numeroTvaFrancais } from "../src/lib/autoliquidation";

// ═══════════════════════════════════════════════════════════════════════════
// LE SIRET D'UN CLIENT REMPLIT SA FICHE — sa demande du 30 décembre 2026,
// après sa planche du 28 (*« La A. Et oui »*)
// ═══════════════════════════════════════════════════════════════════════════
//
// Ses mots : *« à partir du moment où je tape le siret, toutes les
// informations de la fiche qui peuvent être remplies automatiquement, qu'elles
// se remplissent »*. Ce que la suite défend :
//   · le registre dit lui-même qui est une administration ; sans le dire, personne ;
//   · le nom et l'adresse se posent ; un n° TVA, un téléphone, un e-mail tapés restent ;
//   · le n° TVA n'arrive que confirmé par VIES, et jamais pour une mairie ; il
//     suit la fiche, qui ne l'attend pas, et « Annuler » défait les deux ;
//   · une mairie tapée sous Entreprise passe sur Public, avec son téléphone et son
//     e-mail lus à l'annuaire de l'administration, au SIRET exact ;
//   · l'adresse du chantier déjà tapée reste : celle du registre va au client ;
//   · « Annuler » rend chaque case, sauf celle qu'il a retouchée ;
//   · VIES ou l'annuaire en panne, muets ou incompris ne posent rien.

let echecs = 0;
async function cas(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`❌ ${nom}\n   ${e instanceof Error ? e.message : e}`);
  }
}

// La forme relevée sur le vrai registre le 28 décembre 2026 pour une commune
// (catégorie juridique 7210, `complements.est_administration`), noms inventés.
const MAIRIE = "21440988000017";
const commune = (complements: Record<string, unknown> | undefined) => ({
  results: [
    {
      siren: "214409880",
      nom_complet: "COMMUNE DE VALCOURT",
      nature_juridique: "7210",
      statut_diffusion: "O",
      ...(complements === undefined ? {} : { complements }),
      siege: { siret: MAIRIE, adresse: "1 PLACE DE LA MAIRIE 44190 VALCOURT", etat_administratif: "A" },
      matching_etablissements: [],
    },
  ],
});

const SARL: FicheDuClientProposee = {
  nom: "LEROY ET FILS",
  adresse: "4 Rue des Tanneurs 44000 Nantes",
  administration: false,
  numeroTva: "FR25812345678",
  telephone: null,
  email: null,
};
const VALCOURT: FicheDuClientProposee = {
  nom: "COMMUNE DE VALCOURT",
  adresse: "1 Place de la Mairie 44190 Valcourt",
  administration: true,
  numeroTva: null,
  telephone: "0240123456",
  email: "mairie@valcourt.fr",
};

/** Une fiche de création vierge, puis ce qu'il y a tapé. */
const vierge = (tape: Partial<CasesDuSiret> = {}): CasesDuSiret => ({
  nom: "",
  civilite: null,
  telephone: "",
  email: "",
  adresse: "",
  adresseClient: "",
  numeroTva: "FR",
  ...tape,
});

/**
 * La forme relevée sur le vrai annuaire le 30 décembre 2026 (mairie de
 * Saint-Satur, `21180233500011`), numéros inventés : le téléphone est une
 * liste écrite en texte JSON dans le JSON.
 */
const MAIRIE_A_L_ANNUAIRE = (siret: string, telephone: unknown, courriel: unknown) => ({
  total_count: 1,
  results: [{ siret, telephone, adresse_courriel: courriel }],
});

async function ecouter(serveur: Server): Promise<string> {
  await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
  return `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
}

async function main() {
  await cas("le registre dit qu'une commune est une administration ; sans le dire, ce n'en est pas une", () => {
    const lue = lireLeRegistre(commune({ est_administration: true }), MAIRIE);
    assert.equal(lue.etat === "trouve" && lue.administration, true);
    for (const autre of [undefined, {}, { est_administration: false }, { est_administration: "true" }]) {
      const l = lireLeRegistre(commune(autre), MAIRIE);
      assert.equal(l.etat === "trouve" && l.administration, false, JSON.stringify(autre));
    }
  });

  await cas("une SARL, fiche vide : le nom, l'adresse et le n° TVA confirmé se posent", () => {
    const r = remplirDepuisLeSiret(SARL, vierge(), "entreprise");
    assert.deepEqual(casesDuRemplissage(r), {
      nom: "LEROY ET FILS",
      adresse: "4 Rue des Tanneurs 44000 Nantes",
      civilite: "entreprise",
      numeroTva: "FR25812345678",
    });
    assert.equal(phraseDuRemplissage(r, "entreprise"), "Repris du SIRET : nom, adresse et n° TVA.");
  });

  // Sans geste, le vide seul (`champsARemplir`, la règle de la dictée et du
  // client retrouvé) : la revue du lot du 30 décembre 2026 a relevé que le nom
  // et l'adresse tapés se remplaçaient encore comme sous « Reprendre ».
  await cas("le nom qu'il a tapé reste ; « Entreprise » allumée par le nom se fige", () => {
    // « Entreprise » allumée par le nom tapé (« SARL Leroy ») s'éteindrait sous
    // un nom repris (la revue du 29 décembre 2026).
    const r = remplirDepuisLeSiret(SARL, vierge({ nom: "SARL Leroy" }), "entreprise");
    assert.deepEqual(casesDuRemplissage(r), { civilite: "entreprise", adresse: SARL.adresse, numeroTva: "FR25812345678" });
    assert.equal(phraseDuRemplissage(r, "entreprise"), "Repris du SIRET : adresse et n° TVA.");
  });

  await cas("un n° TVA, un téléphone et un e-mail déjà tapés ne sont jamais remplacés", () => {
    const r = remplirDepuisLeSiret(SARL, vierge({ civilite: "entreprise", numeroTva: "FR99999999999" }), "entreprise");
    assert.equal(r.numeroTva, undefined);
    assert.equal(phraseDuRemplissage(r, "entreprise"), "Repris du SIRET : nom et adresse.");
    const m = remplirDepuisLeSiret(VALCOURT, vierge({ civilite: "public", telephone: "06 11 22 33 44", email: "secretaire@valcourt.fr" }), "public");
    assert.equal(m.telephone, undefined, "le téléphone tapé a été remplacé");
    assert.equal(m.email, undefined, "l'e-mail tapé a été remplacé");
  });

  // Relevé par la revue du 28 décembre 2026 : sous Public, la case TVA
  // n'existe pas (`casesDuClient`), et le numéro restait caché dans l'écran,
  // puis sur la fiche d'un client public.
  await cas("une entreprise tapée sous Public : ni n° TVA posé, ni pastille changée", () => {
    const r = remplirDepuisLeSiret(SARL, vierge({ civilite: "public" }), "public");
    assert.equal(r.numeroTva, undefined, "un n° TVA caché a été posé sous Public");
    assert.equal(r.civilite, undefined, "une entreprise sous Public a changé de pastille");
    assert.equal(phraseDuRemplissage(r, "public"), "Repris du SIRET : nom et adresse.");
  });

  await cas("sans le « oui » de VIES, aucun n° TVA ne se pose", () => {
    const r = remplirDepuisLeSiret({ ...SARL, numeroTva: null }, vierge({ civilite: "entreprise" }), "entreprise");
    assert.equal(r.numeroTva, undefined);
  });

  await cas("une mairie tapée sous Entreprise passe sur Public, avec son téléphone et son e-mail, sans n° TVA", () => {
    const r = remplirDepuisLeSiret(VALCOURT, vierge({ civilite: "entreprise" }), "entreprise");
    assert.deepEqual(r.civilite, { avant: "entreprise", mis: "public" });
    assert.equal(r.numeroTva, undefined, "une mairie a reçu un n° TVA");
    // Écrit comme quand il le tape : la case le montre espacé.
    assert.equal(r.telephone?.mis, "02 40 12 34 56");
    assert.equal(r.email?.mis, "mairie@valcourt.fr");
    assert.equal(phraseDuRemplissage(r, "public"), "Repris du SIRET : nom, adresse, téléphone et e-mail. Client public.");
  });

  await cas("la mairie remplie, la pastille repassée sur Entreprise : la ligne ne dit plus « Client public »", () => {
    const r = remplirDepuisLeSiret(VALCOURT, vierge({ civilite: "entreprise" }), "entreprise");
    assert.equal(phraseDuRemplissage(r, "entreprise"), "Repris du SIRET : nom, adresse, téléphone et e-mail.");
  });

  await cas("une mairie déjà sous Public : rien sur la pastille", () => {
    const r = remplirDepuisLeSiret(VALCOURT, vierge({ civilite: "public" }), "public");
    assert.equal(r.civilite, undefined);
  });

  await cas("la phrase dit ce qui a changé, et rien quand rien n'a changé", () => {
    assert.equal(phraseDuRemplissage({ adresse: { avant: "", mis: "x" } }, "entreprise"), "Repris du SIRET : adresse.");
    assert.equal(phraseDuRemplissage({ adresseClient: { avant: "", mis: "x" } }, "entreprise"), "Repris du SIRET : adresse.");
    assert.equal(phraseDuRemplissage({ civilite: { avant: null, mis: "public" } }, "public"), "Client public.");
    assert.equal(phraseDuRemplissage({ civilite: { avant: null, mis: "entreprise" } }, "entreprise"), "");
    assert.equal(phraseDuRemplissage({}, "entreprise"), "");
    // Une case qui porte déjà ce que le SIRET y mettrait n'est pas comptée.
    const deja = remplirDepuisLeSiret(SARL, vierge({ civilite: "entreprise", nom: SARL.nom!, adresse: "4 rue des tanneurs 44000 NANTES" }), "entreprise");
    assert.equal(deja.nom, undefined);
    assert.equal(deja.adresse, undefined);
    assert.equal(deja.adresseClient, undefined);
  });

  await cas("l'adresse du chantier déjà tapée reste : celle du registre va au client", () => {
    assert.equal(ouVaLAdresseDuRegistre("", SARL.adresse!), "chantier");
    assert.equal(ouVaLAdresseDuRegistre("   ", SARL.adresse!), "chantier");
    assert.equal(ouVaLAdresseDuRegistre("12 rue des Lilas, Nantes", SARL.adresse!), "client");
    assert.equal(ouVaLAdresseDuRegistre("4 rue des tanneurs 44000 NANTES", SARL.adresse!), null);
    const r = remplirDepuisLeSiret(SARL, vierge({ adresse: "12 rue des Lilas, Nantes" }), "entreprise");
    assert.equal(r.adresse, undefined, "l'adresse du chantier tapée a été remplacée");
    assert.deepEqual(r.adresseClient, { avant: "", mis: SARL.adresse });
  });

  await cas("« Ses coordonnées », une seule adresse : vide, celle du registre la remplit ; tapée, elle reste", () => {
    const vide = remplirDepuisLeSiret(SARL, vierge({ adresseClient: null }), "entreprise");
    assert.deepEqual(vide.adresse, { avant: "", mis: SARL.adresse });
    assert.equal(vide.adresseClient, undefined);
    const tapee = remplirDepuisLeSiret(SARL, vierge({ adresseClient: null, adresse: "12 rue des Lilas, Nantes" }), "entreprise");
    assert.equal(tapee.adresse, undefined, "l'adresse tapée a été remplacée");
  });
  await cas("la fiche de création, l'adresse du client déjà tapée : rien ne la remplace", () => {
    const r = remplirDepuisLeSiret(SARL, vierge({ adresse: "12 rue des Lilas, Nantes", adresseClient: "8 rue Crébillon, Nantes" }), "entreprise");
    assert.equal(r.adresse, undefined);
    assert.equal(r.adresseClient, undefined, "l'adresse du client tapée a été remplacée");
  });
  await cas("« Annuler » rend chaque case, sauf celle qu'il a retouchée", () => {
    const avant = vierge({ civilite: null });
    const r = remplirDepuisLeSiret(VALCOURT, avant, "entreprise");
    const apres = { ...avant, ...casesDuRemplissage(r) };
    assert.deepEqual(annulerLeRemplissage(r, apres), {
      nom: "",
      adresse: "",
      civilite: null,
      telephone: "",
      email: "",
    });
    // Il corrige l'adresse reprise, puis annule : sa correction reste.
    const rendu = annulerLeRemplissage(r, { ...apres, adresse: "1 place de la Mairie, Valcourt (annexe)" });
    assert.equal(rendu.adresse, undefined, "« Annuler » a effacé une adresse qu'il avait corrigée");
    assert.equal(rendu.nom, "");
  });

  // Le n° TVA arrive cinq à six secondes après le nom et l'adresse (VIES,
  // relevé du 30 décembre 2026) : la fiche ne l'attend plus.
  await cas("la suite : le n° TVA seul s'écrit, dans l'écran tel qu'il est, et « Annuler » défait les deux", () => {
    const sansTva = { ...SARL, numeroTva: null };
    const avant = vierge();
    const premier = remplirDepuisLeSiret(sansTva, avant, "entreprise");
    assert.equal(premier.numeroTva, undefined);
    // Pendant l'attente, il vide le nom posé : la suite ne le remet pas.
    const pendant = { ...avant, ...casesDuRemplissage(premier), nom: "" };
    const suite = laSuiteDeLaFiche(sansTva, "FR25812345678")!;
    assert.deepEqual(suite.fiche, SARL, "la fiche entière, à reposer");
    const second = remplirDepuisLeSiret(suite.neuf, pendant, "entreprise");
    assert.deepEqual(casesDuRemplissage(second), { numeroTva: "FR25812345678" });
    const tout = fusionnerLesRemplissages(premier, second);
    assert.equal(phraseDuRemplissage(tout, "entreprise"), "Repris du SIRET : nom, adresse et n° TVA.");
    const apres = { ...pendant, ...casesDuRemplissage(second) };
    assert.deepEqual(annulerLeRemplissage(tout, apres), { adresse: "", civilite: null, numeroTva: "FR" });
    assert.equal(laSuiteDeLaFiche(sansTva, null), null, "sans « oui » de VIES, la suite n'a rien");
  });
  await cas("la suite : un n° TVA tapé pendant l'attente reste ; la pastille changée pour Mr, rien", () => {
    const sansTva = { ...SARL, numeroTva: null };
    const neuf = laSuiteDeLaFiche(sansTva, "FR25812345678")!.neuf;
    assert.deepEqual(remplirDepuisLeSiret(neuf, vierge({ civilite: "entreprise", numeroTva: "FR11111111111" }), "entreprise"), {});
    assert.deepEqual(remplirDepuisLeSiret(neuf, vierge({ civilite: "mr" }), "mr"), {});
  });
  await cas("deux remplissages d'une même case : elle garde ce qu'elle portait avant le premier", () => {
    const tout = fusionnerLesRemplissages({ nom: { avant: "", mis: "A" } }, { nom: { avant: "A", mis: "B" }, email: { avant: "", mis: "x@y.fr" } });
    assert.deepEqual(tout, { nom: { avant: "", mis: "B" }, email: { avant: "", mis: "x@y.fr" } });
  });

  await cas("l'annuaire : au SIRET exact, le premier numéro qui joint, la première adresse entière", () => {
    const lu = lireLAnnuaire(
      MAIRIE_A_L_ANNUAIRE(
        MAIRIE,
        JSON.stringify([
          { valeur: "3949", description: "Numéro court" },
          { valeur: "02 40 12 34 56", description: "" },
          { valeur: "02 40 99 99 99", description: "Accueil" },
        ]),
        "mairie@valcourt.fr;etat-civil@valcourt.fr"
      ),
      "214 409 880 00017"
    );
    assert.deepEqual(lu, { etat: "trouve", contact: { telephone: "0240123456", email: "mairie@valcourt.fr" } });
    // L'international se garde, comme quand il le tape (`telephoneLu`).
    const inter = lireLAnnuaire(MAIRIE_A_L_ANNUAIRE(MAIRIE, [{ valeur: "+33240123456" }], null), MAIRIE);
    assert.deepEqual(inter, { etat: "trouve", contact: { telephone: "+33240123456", email: null } });
    // Une adresse coupée, relevée telle quelle sur l'annuaire, ne se pose pas.
    const coupee = lireLAnnuaire(MAIRIE_A_L_ANNUAIRE(MAIRIE, null, "dsden33@ac-bordeaux.f"), MAIRIE);
    assert.deepEqual(coupee, { etat: "trouve", contact: { telephone: null, email: null } });
    // Un autre établissement du même SIREN n'est pas lui.
    assert.deepEqual(lireLAnnuaire(MAIRIE_A_L_ANNUAIRE("21440988000025", [{ valeur: "0240123456" }], null), MAIRIE), { etat: "inconnu" });
    assert.deepEqual(lireLAnnuaire({ total_count: 0, results: [] }, MAIRIE), { etat: "inconnu" });
  });

  await cas("l'annuaire dont la forme a changé est illisible, jamais « sans téléphone »", () => {
    for (const r of [
      null,
      "texte",
      { results: "x" },
      MAIRIE_A_L_ANNUAIRE(MAIRIE, "pas du JSON", null),
      MAIRIE_A_L_ANNUAIRE(MAIRIE, JSON.stringify({ valeur: "0240123456" }), null),
      MAIRIE_A_L_ANNUAIRE(MAIRIE, [{ numero: "0240123456" }], null),
      MAIRIE_A_L_ANNUAIRE(MAIRIE, null, 42),
    ]) {
      assert.deepEqual(lireLAnnuaire(r, MAIRIE), { etat: "illisible" }, JSON.stringify(r));
    }
  });

  await cas("VIES : seul isValid tranche, un service occupé ne dit pas « invalide »", () => {
    assert.equal(lireLaReponseDeVies({ isValid: true, userError: "VALID" }), "valide");
    assert.equal(lireLaReponseDeVies({ isValid: false, userError: "INVALID" }), "invalide");
    assert.equal(lireLaReponseDeVies({ isValid: false }), "invalide");
    assert.equal(lireLaReponseDeVies({ isValid: false, userError: "MS_UNAVAILABLE" }), "occupe");
    // La réponse relevée le 30 décembre 2026 sur le vrai service, 13 fois sur 24.
    assert.equal(lireLaReponseDeVies({ isValid: false, userError: "MS_MAX_CONCURRENT_REQ", name: "---" }), "occupe");
    assert.equal(lireLaReponseDeVies({ isValid: false, userError: "VAT_BLOCKED" }), "illisible");
    for (const r of [null, "texte", {}, { isValid: "true" }]) assert.equal(lireLaReponseDeVies(r), "illisible", JSON.stringify(r));
  });

  // Le vrai client, contre un faux VIES : il confirme, refuse, tombe, se tait,
  // ou répond « occupé » (une fois, puis confirme ; ou toujours).
  let mode: "valide" | "invalide" | "panne" | "silence" | "occupe-une-fois" | "occupe" | "occupe-puis-silence" = "valide";
  const vus: string[] = [];
  const vies = createServer((req, res) => {
    vus.push(req.url ?? "");
    if (mode === "silence") return;
    // « Occupé » au bout de trois secondes (relevé jusqu'à 2,5 s), puis muet :
    // une seconde demande qui recommencerait l'horloge attendrait treize secondes.
    if (mode === "occupe-puis-silence") {
      mode = "silence";
      return void setTimeout(
        () => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ isValid: false, userError: "MS_MAX_CONCURRENT_REQ" })),
        3_000
      );
    }
    if (mode === "panne") return void res.writeHead(503).end();
    const occupe = mode === "occupe" || (mode === "occupe-une-fois" && (mode = "valide") === "valide");
    res.writeHead(200, { "Content-Type": "application/json" }).end(
      JSON.stringify(
        occupe
          ? { isValid: false, userError: "MS_MAX_CONCURRENT_REQ" }
          : mode === "valide"
            ? { isValid: true, userError: "VALID" }
            : { isValid: false, userError: "INVALID" }
      )
    );
  });
  const base = await ecouter(vies);
  try {
    await cas("VIES reçoit le numéro sans « FR », au bon chemin, et sa réponse est lue", async () => {
      const numero = numeroTvaFrancais("812345678");
      assert.equal(await demanderAVies(numero, base), "valide");
      assert.equal(vus.at(-1), `/taxation_customs/vies/rest-api/ms/FR/vat/${numero.slice(2)}`);
      mode = "invalide";
      assert.equal(await demanderAVies(numero, base), "invalide");
    });
    await cas("VIES en panne ou muet est injoignable, dans le délai", async () => {
      mode = "panne";
      assert.equal(await demanderAVies("FR25812345678", base), "injoignable");
      mode = "silence";
      const debut = Date.now();
      assert.equal(await demanderAVies("FR25812345678", base), "injoignable");
      const attendu = Date.now() - debut;
      // Une réponse « valide » arrive en 6,2 s au pire relevé : le délai ne la coupe pas.
      assert.ok(attendu >= 9_000 && attendu < 12_000, `le délai de dix secondes n'a pas tranché : ${attendu} ms`);
    });
    await cas("VIES occupé puis muet : la seconde demande tient dans le même délai", async () => {
      mode = "occupe-puis-silence";
      const avant = vus.length;
      const debut = Date.now();
      assert.equal(await demanderAVies("FR25812345678", base), "injoignable");
      assert.equal(vus.length - avant, 2, "VIES occupé n'a pas été redemandé");
      assert.ok(Date.now() - debut < 11_500, `la seconde demande a recommencé l'horloge : ${Date.now() - debut} ms`);
      mode = "valide";
    });
    await cas("VIES occupé se redemande tout de suite : confirmé ensuite, il confirme ; toujours occupé, quatre demandes, puis rien", async () => {
      mode = "occupe-une-fois";
      const avant = vus.length;
      assert.equal(await demanderAVies("FR25812345678", base), "valide");
      assert.equal(vus.length - avant, 2, "VIES occupé n'a pas été redemandé");
      mode = "occupe";
      const apres = vus.length;
      const debut = Date.now();
      assert.equal(await demanderAVies("FR25812345678", base), "injoignable");
      assert.equal(vus.length - apres, 4, `VIES toujours occupé a reçu ${vus.length - apres} demandes`);
      assert.ok(Date.now() - debut < 2_000, "des demandes ont attendu entre elles");
      mode = "valide";
    });

    // Le chemin entier du serveur : le registre, puis VIES pour une entreprise
    // et jamais pour une mairie. La BAN est muette : l'adresse reste celle du registre.
    const ENTREPRISE = "81234568400011";
    const leroy = {
      results: [
        {
          siren: "812345684",
          nom_complet: "LEROY ET FILS",
          nature_juridique: "5499",
          statut_diffusion: "O",
          complements: { est_administration: false },
          siege: { siret: ENTREPRISE, adresse: "4 RUE DES TANNEURS 44000 NANTES", etat_administratif: "A" },
          matching_etablissements: [],
        },
      ],
    };
    const registre = createServer((req, res) => {
      const q = new URL(req.url ?? "/", "http://x").searchParams.get("q");
      const corps = q === ENTREPRISE ? leroy : q === MAIRIE ? commune({ est_administration: true }) : { results: [] };
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(corps));
    });
    // Un faux annuaire de l'administration : il connaît la mairie, répond mal,
    // tombe ou se tait. Il garde chaque demande, pour voir qui lui parle.
    let annuaireMode: "repond" | "illisible" | "panne" | "silence" = "repond";
    const demandesALAnnuaire: URL[] = [];
    const annuaire = createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://x");
      demandesALAnnuaire.push(url);
      if (annuaireMode === "silence") return;
      if (annuaireMode === "panne") return void res.writeHead(503).end();
      const corps =
        annuaireMode === "illisible"
          ? { results: [{ siret: MAIRIE, telephone: "pas du JSON" }] }
          : url.searchParams.get("where") === `siret="${MAIRIE}"`
            ? MAIRIE_A_L_ANNUAIRE(MAIRIE, JSON.stringify([{ valeur: "02 40 12 34 56", description: "" }]), "mairie@valcourt.fr")
            : { total_count: 0, results: [] };
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(corps));
    });
    process.env.REGISTRE_ENTREPRISES_BASE = await ecouter(registre);
    process.env.TVA_EUROPEENNE_BASE = base;
    process.env.ANNUAIRE_ADMINISTRATION_BASE = await ecouter(annuaire);
    process.env.ADRESSE_BASE_URL = "http://127.0.0.1:9"; // personne n'y répond
    try {
      await cas("la fiche d'une entreprise n'attend pas VIES, et l'annuaire n'est jamais appelé", async () => {
        mode = "silence";
        const avantAnnuaire = demandesALAnnuaire.length;
        const avantVies = vus.length;
        const debut = Date.now();
        assert.deepEqual(await ficheDuRegistrePourUnClient("812 345 684 00011"), {
          nom: "LEROY ET FILS",
          adresse: "4 RUE DES TANNEURS 44000 NANTES",
          administration: false,
          numeroTva: null,
          telephone: null,
          email: null,
        });
        assert.equal(vus.length, avantVies, "la fiche a demandé à VIES");
        assert.ok(Date.now() - debut < 5_000, "la fiche a attendu VIES");
        assert.equal(demandesALAnnuaire.length, avantAnnuaire, "le SIRET d'une entreprise est parti à l'annuaire de l'administration");
        mode = "valide";
      });
      await cas("son n° TVA : confirmé par VIES, il vient ; refusé, rien ; un SIRET impossible ne se demande pas", async () => {
        mode = "valide";
        assert.equal(await numeroTvaConfirme("812 345 684 00011"), numeroTvaFrancais("812345684"));
        assert.equal(vus.at(-1), `/taxation_customs/vies/rest-api/ms/FR/vat/${numeroTvaFrancais("812345684").slice(2)}`);
        mode = "invalide";
        assert.equal(await numeroTvaConfirme(ENTREPRISE), null);
        const avant = vus.length;
        assert.equal(await numeroTvaConfirme("81234567800022"), null);
        assert.equal(vus.length, avant, "un SIRET impossible est parti à VIES");
        mode = "valide";
      });
      await cas("une mairie : jamais VIES, ni n° TVA ; son téléphone et son e-mail lus à l'annuaire, à son SIRET", async () => {
        mode = "valide";
        const avant = vus.length;
        const mairie = await ficheDuRegistrePourUnClient(MAIRIE);
        assert.equal(mairie?.administration, true);
        assert.equal(mairie?.numeroTva, null);
        assert.equal(vus.length, avant, "VIES a été appelé pour une mairie");
        // Le n° TVA se demande à part : le serveur, pas l'écran, refuse VIES à
        // une administration et à un SIRET que le registre ne connaît pas.
        assert.equal(await numeroTvaConfirme(MAIRIE), null);
        assert.equal(await numeroTvaConfirme("12345678200010"), null);
        assert.equal(vus.length, avant, "VIES a été appelé pour une mairie ou un SIRET inconnu");
        assert.equal(mairie?.telephone, "0240123456");
        assert.equal(mairie?.email, "mairie@valcourt.fr");
        const demande = demandesALAnnuaire.at(-1)!;
        assert.equal(demande.pathname, "/api/explore/v2.1/catalog/datasets/api-lannuaire-administration/records");
        assert.equal(demande.searchParams.get("where"), `siret="${MAIRIE}"`);
      });
      await cas("l'annuaire illisible, en panne ou muet ne pose rien, dans le délai, et la fiche se remplit quand même", async () => {
        for (const m of ["illisible", "panne", "silence"] as const) {
          annuaireMode = m;
          const debut = Date.now();
          assert.deepEqual(await contactALAnnuaire(MAIRIE), AUCUN_CONTACT, m);
          assert.ok(Date.now() - debut < 6_000, `${m} : le délai de quatre secondes n'a pas tranché`);
        }
        annuaireMode = "panne";
        const mairie = await ficheDuRegistrePourUnClient(MAIRIE);
        assert.equal(mairie?.nom, "COMMUNE DE VALCOURT");
        assert.equal(mairie?.telephone, null);
        annuaireMode = "repond";
      });
      await cas("un SIRET inconnu du registre ne rend rien ; un SIRET impossible ne se demande pas", async () => {
        assert.equal(await ficheDuRegistrePourUnClient("12345678200010"), null);
        assert.equal(await ficheDuRegistrePourUnClient("81234567800022"), null);
      });
    } finally {
      registre.closeAllConnections();
      registre.close();
      annuaire.closeAllConnections();
      annuaire.close();
    }
  } finally {
    vies.closeAllConnections();
    vies.close();
  }

  console.log(`\nLe SIRET d'un client remplit sa fiche : ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

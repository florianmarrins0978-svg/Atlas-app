import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { lireLeRegistre } from "../src/lib/registre-entreprises";
import { lireLaReponseDeVies } from "../src/lib/tva-europeenne";
import {
  ligneDeLaFiche,
  ouVaLAdresseDuRegistre,
  phraseDeLaReprise,
  repriseDuRegistre,
  type FicheDuClientProposee,
} from "../src/lib/reprise-du-registre";
import { demanderAVies } from "../src/server/tva-europeenne";
import { ficheDuRegistrePourUnClient } from "../src/server/registre-entreprises";
import { numeroTvaFrancais } from "../src/lib/autoliquidation";

// ═══════════════════════════════════════════════════════════════════════════
// LA FICHE DU REGISTRE SOUS LE SIRET D'UN CLIENT — sa planche du 28 décembre
// 2026, *« La A. Et oui »*
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa question : *« Quand je tape le siret de l'entreprise ça serait bien qu'il
// remplisse automatiquement les infos qu'il connaît c'est possible ? Et pour
// public aussi non ? »*. Ce que la suite défend :
//   · le registre dit lui-même qui est une administration ; sans le dire, personne ;
//   · « Reprendre » prend le nom et l'adresse, jamais un n° TVA déjà tapé ;
//   · le n° TVA n'arrive que confirmé par VIES, et jamais pour une mairie ;
//   · une mairie tapée sous Entreprise passe sur Public ;
//   · l'adresse du chantier déjà tapée reste : celle du registre va au client ;
//   · VIES en panne, muet ou incompris ne confirme rien.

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
  forme: "SARL",
  administration: false,
  numeroTva: "FR25812345678",
};
const VALCOURT: FicheDuClientProposee = {
  nom: "COMMUNE DE VALCOURT",
  adresse: "1 Place de la Mairie 44190 Valcourt",
  forme: null,
  administration: true,
  numeroTva: null,
};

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

  await cas("« Reprendre » prend le nom, l'adresse et le n° TVA confirmé d'une entreprise", () => {
    // « Entreprise » se fige : allumée par le nom tapé (« SARL Leroy »), elle
    // s'éteindrait sous celui du registre (la revue du 29 décembre 2026).
    assert.deepEqual(repriseDuRegistre(SARL, { numeroTva: "FR", civilite: "entreprise" }), {
      nom: "LEROY ET FILS",
      adresse: "4 Rue des Tanneurs 44000 Nantes",
      civilite: "entreprise",
      numeroTva: "FR25812345678",
    });
    assert.equal(phraseDeLaReprise(repriseDuRegistre(SARL, { numeroTva: "", civilite: "entreprise" }), "entreprise"), "Nom, adresse et n° TVA repris du registre.");
  });

  await cas("un n° TVA déjà tapé n'est jamais remplacé", () => {
    const r = repriseDuRegistre(SARL, { numeroTva: "FR99999999999", civilite: "entreprise" });
    assert.equal(r.numeroTva, undefined);
    assert.equal(phraseDeLaReprise(r, "entreprise"), "Nom et adresse repris du registre.");
  });

  // Relevé par la revue du 28 décembre 2026 : sous Public, la case TVA
  // n'existe pas (`casesDuClient`), et le numéro restait caché dans l'écran,
  // puis sur la fiche d'un client public.
  await cas("une entreprise tapée sous Public : ni n° TVA posé, ni montré", () => {
    const r = repriseDuRegistre(SARL, { numeroTva: "FR", civilite: "public" });
    assert.equal(r.numeroTva, undefined, "un n° TVA caché a été posé sous Public");
    assert.equal(r.civilite, undefined, "une entreprise sous Public a changé de pastille");
    assert.equal(ligneDeLaFiche(SARL, "public"), "SARL");
    assert.equal(phraseDeLaReprise(r, "public"), "Nom et adresse repris du registre.");
  });

  await cas("sans le « oui » de VIES, la fiche ne montre ni ne pose aucun n° TVA", () => {
    const sans = { ...SARL, numeroTva: null };
    assert.equal(repriseDuRegistre(sans, { numeroTva: "FR", civilite: "entreprise" }).numeroTva, undefined);
    assert.equal(ligneDeLaFiche(sans, "entreprise"), "SARL");
    assert.equal(ligneDeLaFiche(SARL, "entreprise"), "SARL, TVA FR25812345678");
    assert.equal(ligneDeLaFiche({ ...sans, forme: null }, "entreprise"), null);
  });

  await cas("une mairie tapée sous Entreprise passe sur Public, et la fiche le dit", () => {
    assert.equal(ligneDeLaFiche(VALCOURT, "entreprise"), "Client public");
    const r = repriseDuRegistre(VALCOURT, { numeroTva: "FR", civilite: "entreprise" });
    assert.equal(r.civilite, "public");
    assert.equal(r.numeroTva, undefined, "une mairie a reçu un n° TVA");
    assert.equal(phraseDeLaReprise(r, "public"), "Nom et adresse repris du registre. Client public.");
  });

  await cas("la mairie reprise, la pastille repassée sur Entreprise : la ligne ne dit plus « Client public »", () => {
    const r = repriseDuRegistre(VALCOURT, { numeroTva: "FR", civilite: "entreprise" });
    assert.equal(phraseDeLaReprise(r, "entreprise"), "Nom et adresse repris du registre.");
  });

  await cas("une mairie déjà sous Public : le nom et l'adresse, et rien sur la pastille", () => {
    assert.equal(ligneDeLaFiche(VALCOURT, "public"), null);
    const r = repriseDuRegistre(VALCOURT, { numeroTva: "FR", civilite: "public" });
    assert.equal(r.civilite, undefined);
    assert.equal(phraseDeLaReprise(r, "public"), "Nom et adresse repris du registre.");
  });

  await cas("la phrase s'accorde avec ce qui a été repris", () => {
    assert.equal(phraseDeLaReprise({ adresse: "x" }, "entreprise"), "Adresse reprise du registre.");
    assert.equal(phraseDeLaReprise({ nom: "x" }, "entreprise"), "Nom repris du registre.");
    assert.equal(phraseDeLaReprise({ numeroTva: "x" }, "entreprise"), "N° TVA repris du registre.");
    assert.equal(phraseDeLaReprise({ civilite: "public" }, "public"), "Client public.");
  });

  await cas("l'adresse du chantier déjà tapée reste : celle du registre va au client", () => {
    assert.equal(ouVaLAdresseDuRegistre("", SARL.adresse!), "chantier");
    assert.equal(ouVaLAdresseDuRegistre("   ", SARL.adresse!), "chantier");
    assert.equal(ouVaLAdresseDuRegistre("12 rue des Lilas, Nantes", SARL.adresse!), "client");
    assert.equal(ouVaLAdresseDuRegistre("4 rue des tanneurs 44000 NANTES", SARL.adresse!), null);
  });

  await cas("VIES : seul isValid tranche, et un service en panne ne dit pas « invalide »", () => {
    assert.equal(lireLaReponseDeVies({ isValid: true, userError: "VALID" }), "valide");
    assert.equal(lireLaReponseDeVies({ isValid: false, userError: "INVALID" }), "invalide");
    assert.equal(lireLaReponseDeVies({ isValid: false }), "invalide");
    assert.equal(lireLaReponseDeVies({ isValid: false, userError: "MS_UNAVAILABLE" }), "illisible");
    for (const r of [null, "texte", {}, { isValid: "true" }]) assert.equal(lireLaReponseDeVies(r), "illisible", JSON.stringify(r));
  });

  // Le vrai client, contre un faux VIES : il confirme, refuse, tombe, ou se tait.
  let mode: "valide" | "invalide" | "panne" | "silence" = "valide";
  const vus: string[] = [];
  const vies = createServer((req, res) => {
    vus.push(req.url ?? "");
    if (mode === "silence") return;
    if (mode === "panne") return void res.writeHead(503).end();
    res.writeHead(200, { "Content-Type": "application/json" }).end(
      JSON.stringify(mode === "valide" ? { isValid: true, userError: "VALID" } : { isValid: false, userError: "INVALID" })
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
      assert.ok(Date.now() - debut < 6_000, "le délai de quatre secondes n'a pas tranché");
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
    process.env.REGISTRE_ENTREPRISES_BASE = await ecouter(registre);
    process.env.TVA_EUROPEENNE_BASE = base;
    process.env.ADRESSE_BASE_URL = "http://127.0.0.1:9"; // personne n'y répond
    try {
      await cas("une entreprise confirmée par VIES reçoit son n° TVA ; refusée, aucun", async () => {
        mode = "valide";
        const confirmee = await ficheDuRegistrePourUnClient("812 345 684 00011");
        assert.deepEqual(confirmee, {
          nom: "LEROY ET FILS",
          adresse: "4 RUE DES TANNEURS 44000 NANTES",
          forme: "SARL",
          administration: false,
          numeroTva: numeroTvaFrancais("812345684"),
        });
        mode = "invalide";
        assert.equal((await ficheDuRegistrePourUnClient(ENTREPRISE))?.numeroTva, null);
      });
      await cas("une mairie ne fait jamais appeler VIES, et n'a pas de n° TVA", async () => {
        mode = "valide";
        const avant = vus.length;
        const mairie = await ficheDuRegistrePourUnClient(MAIRIE);
        assert.equal(mairie?.administration, true);
        assert.equal(mairie?.numeroTva, null);
        assert.equal(vus.length, avant, "VIES a été appelé pour une mairie");
      });
      await cas("un SIRET inconnu du registre ne rend rien ; un SIRET impossible ne se demande pas", async () => {
        assert.equal(await ficheDuRegistrePourUnClient("12345678200010"), null);
        assert.equal(await ficheDuRegistrePourUnClient("81234567800022"), null);
      });
    } finally {
      registre.closeAllConnections();
      registre.close();
    }
  } finally {
    vies.closeAllConnections();
    vies.close();
  }

  console.log(`\nLa fiche du registre sous le SIRET d'un client : ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

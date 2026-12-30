import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { seulement } from "@/lib/champs-permis";
import { withEntreprise } from "../db/with-entreprise";
import { chantiers, clients } from "../db/schema";
import type { Ctx } from "./context";
import { casesDuClient, ficheAOuvrir, type CiviliteClient } from "@/lib/civilite";
import type { CanalClient } from "@/lib/canal-client";
import { siretLu } from "@/lib/siren";
import { numeroTvaLu } from "@/lib/autoliquidation";
import { referenceChorusLue } from "@/lib/facture-publique";
import { sesReponsesPesees } from "./hivernage";
import {
  rapprocherClient,
  complementsPourFiche,
  clientAPreremplir,
  clientsProposes,
} from "@/lib/rapprochement-client";

export async function listerClients(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select().from(clients).where(isNull(clients.deletedAt))
  );
}

export async function getClient(ctx: Ctx, id: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select()
      .from(clients)
      .where(and(eq(clients.id, id), isNull(clients.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  });
}


/**
 * Les clients contre lesquels on reconnaît quelqu'un.
 *
 * **Une seule liste, et c'est le point.** Elle sert à l'enregistrement
 * (`trouverOuCreerClient`) ET à la reconnaissance pendant qu'il tape
 * (`reconnaitreLeClient`), et à l'import d'un tableau (28 octobre 2026). Deux
 * requêtes finiraient par diverger sur un `effaceLe` oublié — l'écran
 * annoncerait alors un homme que l'enregistrement ne retrouve pas, ou
 * l'inverse (`CLAUDE.md` §3).
 */
export function clientsQuOnPeutReconnaitre(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({
        id: clients.id,
        nom: clients.nom,
        telephone: clients.telephone,
        email: clients.email,
        adresse: clients.adresse,
        civilite: clients.civilite,
        canalCommunication: clients.canalCommunication,
        siret: clients.siret,
        numeroTva: clients.numeroTva,
        codeService: clients.codeService,
        aLEtranger: clients.aLEtranger,
        creeLe: clients.createdAt,
      })
      .from(clients)
      .where(and(isNull(clients.deletedAt), isNull(clients.effaceLe)))
  );
}

/** Ce que l'écran de création montre quand il reconnaît quelqu'un. */
export type ClientReconnu = {
  id: string;
  nom: string;
  /**
   * Le nom et la pastille tels que sa fiche s'ouvre (`ficheAOuvrir`), comme
   * « Nouveau devis » : « SARL Leroy » sans pastille arrive sur « Entreprise »
   * (sa capture du 29 décembre 2026, la SARL reconnue sans elle), « M. Lefort »
   * sur « Mr » et « Lefort ».
   */
  civilite: CiviliteClient | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  canalCommunication: CanalClient | null;
  /** Ses numéros d'entreprise ou de service public, que l'écran repose (28 décembre 2026). */
  siret: string | null;
  numeroTva: string | null;
  codeService: string | null;
  /**
   * Sa case « À l'étranger » : reconnu, il reçoit les cases de sa fiche
   * (`casesDuClient`), celles que le serveur garde (`completerSaFicheDeLaSaisie`).
   */
  aLEtranger: boolean | null;
  /** Combien de chantiers portent déjà sa fiche — « 3 chantiers » à l'écran. */
  chantiers: number;
};

/**
 * Ce que l'écran apprend d'une frappe — celui qu'on POSE, et ceux qu'on PROPOSE.
 *
 * **Une seule question, une seule réponse.** L'écran demande « qui cela
 * peut-il être ? » et reçoit les deux moitiés ensemble : une seconde action
 * pour les propositions aurait doublé les requêtes à chaque lettre et fait
 * vivre deux attentes de frappe — deux règles pour une question, que
 * `CLAUDE.md` §3 refuse.
 */
export type ReconnaissanceClient = {
  /** Celui qu'Atlas pose de lui-même. `null` tant que ce n'est pas certain. */
  lui: ClientReconnu | null;
  /**
   * Ceux qu'il propose quand il n'ose pas poser — vide dès qu'il a posé.
   *
   * Poser ET proposer le même homme, ce serait deux réponses à une question :
   * la fiche se remplit toute seule, et une liste sous la case redemanderait
   * de choisir ce qui vient d'être choisi.
   */
  propositions: ClientReconnu[];
};

/**
 * RECONNAÎTRE LE CLIENT PENDANT QU'IL TAPE — proposition C, tranchée le
 * 9 septembre 2026 ; et le PROPOSER quand le nom n'est que commencé, sa
 * demande du 20 septembre 2026.
 *
 * `lui` reste `null` tant que l'identification n'est pas certaine : c'est
 * `clientAPreremplir` qui en décide, et elle seule. Ici on ne fait que lui
 * donner à lire, puis compter les chantiers pour que le patron sache **de
 * qui** il s'agit — sur quatre Martins, « Saint-Marc, 3 chantiers » est ce
 * qui les sépare à l'œil.
 */
export async function reconnaitreLeClient(
  ctx: Ctx,
  saisie: { nom: string; telephone?: string; email?: string }
): Promise<ReconnaissanceClient> {
  const nom = saisie.nom.trim();
  // Deux lettres ne reconnaissent personne, et interroger la base à chaque
  // frappe ferait une requête par caractère pour rien.
  if (nom.length < 2) return { lui: null, propositions: [] };

  const existants = await clientsQuOnPeutReconnaitre(ctx);
  const certain = clientAPreremplir({ ...saisie, nom }, existants);
  const proposes = certain ? [] : clientsProposes({ ...saisie, nom }, existants);

  const retenus = certain ? [certain] : proposes;
  if (retenus.length === 0) return { lui: null, propositions: [] };

  const comptes = await compterLesChantiers(ctx, retenus.map((c) => c.id));
  const fiches = retenus.map((c) => {
    const retrouve = existants.find((e) => e.id === c.id)!;
    const ouverte = ficheAOuvrir({ nom: retrouve.nom, civilite: retrouve.civilite as CiviliteClient | null });
    return {
      id: retrouve.id,
      nom: ouverte.nom,
      civilite: ouverte.civilite,
      telephone: retrouve.telephone,
      email: retrouve.email,
      adresse: retrouve.adresse,
      canalCommunication: retrouve.canalCommunication as CanalClient | null,
      siret: retrouve.siret,
      numeroTva: retrouve.numeroTva,
      codeService: retrouve.codeService,
      aLEtranger: retrouve.aLEtranger,
      chantiers: comptes.get(retrouve.id) ?? 0,
    };
  });

  return certain ? { lui: fiches[0], propositions: [] } : { lui: null, propositions: fiches };
}

/**
 * Combien de chantiers portent chacune de ces fiches.
 *
 * **Une seule requête pour toute la liste**, et non une par proposition : cinq
 * allers-retours à chaque pause de frappe se paient sur un téléphone en
 * bordure de réseau, là où il s'en sert.
 */
async function compterLesChantiers(ctx: Ctx, ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const lignes = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ clientId: chantiers.clientId, n: count() })
      .from(chantiers)
      .where(and(inArray(chantiers.clientId, ids), isNull(chantiers.deletedAt)))
      .groupBy(chantiers.clientId)
  );
  return new Map(lignes.map((l) => [l.clientId as string, Number(l.n)]));
}

/**
 * Retrouver la fiche d'un client déjà connu, ou en créer une.
 *
 * **Le patron, le 17 août 2026 :** *« si je crée un nouveau chantier, mais que
 * c'est monsieur Martins et qu'on a déjà une fiche client monsieur Martins, [il
 * faut que] le devis, la facture s'ajoute à la fiche client de monsieur Martins
 * qui est déjà créé. »* Jusque-là `creerClient` insérait toujours, et sa fiche
 * client annonçait « 1 chantier » à vie.
 *
 * **La règle de reconnaissance vit dans `src/lib/rapprochement-client.ts`**,
 * pure et éprouvée sans base (`CLAUDE.md` §3). Ici, on ne fait que la nourrir
 * et écrire ce qu'elle décide.
 *
 * **Les clients EFFACÉS sont hors du jeu.** Un effacement RGPD pose `deletedAt`
 * en même temps que `effaceLe` (`donnees-client.ts`), et rattacher un chantier
 * neuf à cette fiche-là ressusciterait un dossier que le client a demandé de
 * faire disparaître. Le filtre est donc explicite, même s'il fait doublon avec
 * `deletedAt` : c'est une garantie qu'on veut lire.
 */
export async function trouverOuCreerClient(
  ctx: Ctx,
  data: {
    nom: string;
    civilite?: CiviliteClient;
    telephone?: string;
    adresse?: string;
    email?: string;
    canalCommunication?: CanalClient;
    /**
     * Il a appuyé sur « Ce n'est pas lui ».
     *
     * Sans ce passage, le refus ne survivait pas à l'enregistrement : les cases
     * reprises vidées, le nom restait seul, et la règle du nom seul retrouvait
     * le même homme. Le chantier serait parti chez celui qu'il venait d'écarter.
     */
    refuseLeRapprochement?: boolean;
  }
): Promise<{ client: typeof clients.$inferSelect; reutilise: boolean }> {
  const existants = await clientsQuOnPeutReconnaitre(ctx);

  const verdict = rapprocherClient(data, existants);
  if (verdict.type === "creer") {
    return { client: await creerClient(ctx, data), reutilise: false };
  }

  const retrouve = existants.find((c) => c.id === verdict.id)!;
  return { client: await completerLaFiche(ctx, retrouve, data), reutilise: true };
}

/** Ce qu'une fiche déjà connue doit porter pour qu'on sache ce qui lui manque. */
export type FicheDejaConnue = {
  id: string;
  nom: string;
  civilite: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  canalCommunication: string | null;
  creeLe: Date | string;
  /** Une entreprise cliente (migration 0119) ; absents sur les fiches d'avant. */
  siret?: string | null;
  numeroTva?: string | null;
  /** Un service public : son code service Chorus Pro. */
  codeService?: string | null;
};

/**
 * CE QU'IL VIENT DE TAPER ENTRE DANS LA FICHE — les cases VIDES, et elles
 * seules.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Sa demande du 11 septembre 2026, sur la fiche qui facture :** *« il n'avait
 * pas l'info de l'adresse e-mail, donc là je l'ai rajoutée, et ce qu'il faut
 * faire c'est que maintenant il a l'info et il doit la rajouter dans la
 * catégorie client, comme ça la prochaine fois que je taperai Frédéric
 * l'adresse e-mail pourra être ajoutée automatiquement aussi. »*
 *
 * **POURQUOI CETTE FONCTION EXISTE, ALORS QUE LA RÈGLE ÉTAIT DÉJÀ ÉCRITE.**
 * Elle l'était deux fois : ici, et recopiée dans `creerChantierAction` pour le
 * client qu'on tient déjà par son identifiant — celui qu'Atlas vient de
 * reconnaître à l'écran, donc le chemin même de sa demande. Les deux copies
 * avaient déjà divergé : la seconde apprenait le numéro, l'e-mail et l'adresse,
 * mais **jamais la civilité ni le canal d'envoi**. Il choisit « Mr » et « SMS »
 * sur cet écran-là ; sa fiche ne les retenait pas, et il les rechoisissait à
 * chaque fois sans jamais savoir pourquoi. C'est exactement ce que `CLAUDE.md`
 * §3 refuse : deux implémentations d'une seule règle finissent par diverger.
 *
 * **Rien n'est jamais écrasé** (`complementsPourFiche`) : ce qu'il tape à la
 * volée complète le vide, il n'efface pas le numéro qu'il avait pris le temps
 * de noter. Pour corriger une fiche, il y a l'écran des coordonnées.
 *
 * La civilité et le canal ne passent pas par `complementsPourFiche` parce que
 * ce sont des énumérations et non du texte libre — les y mêler aurait demandé
 * un type flou pour un gain nul.
 */
export async function completerLaFiche(
  ctx: Ctx,
  existante: FicheDejaConnue,
  saisie: {
    civilite?: CiviliteClient;
    telephone?: string;
    email?: string;
    adresse?: string;
    canalCommunication?: CanalClient;
    /** Déjà lus par `siretLu` et `numeroTvaLu` : seule une valeur valable arrive ici. */
    siret?: string;
    numeroTva?: string;
    /** Déjà lu par `referenceChorusLue`. */
    codeService?: string;
  }
): Promise<typeof clients.$inferSelect> {
  const aEcrire: Parameters<typeof mettreAJourClient>[2] = complementsPourFiche(
    { ...existante, nom: existante.nom },
    { ...saisie, nom: existante.nom }
  );
  if (saisie.civilite && !existante.civilite) aEcrire.civilite = saisie.civilite;
  if (saisie.canalCommunication && !existante.canalCommunication) {
    aEcrire.canalCommunication = saisie.canalCommunication;
  }
  // Le SIRET et le n° TVA d'une entreprise (4 octobre 2026), le code service
  // d'un service public (27 octobre 2026) : la même règle, le vide se
  // complète, rien ne s'écrase.
  if (saisie.siret && !existante.siret) aEcrire.siret = saisie.siret;
  if (saisie.numeroTva && !existante.numeroTva) aEcrire.numeroTva = saisie.numeroTva;
  if (saisie.codeService && !existante.codeService) aEcrire.codeService = saisie.codeService;

  // Rien à compléter : on ne touche pas `updated_at` pour rien — sa fiche
  // porterait une date de modification qu'aucune modification n'explique.
  if (Object.keys(aEcrire).length === 0) return (await getClient(ctx, existante.id))!;
  return (await mettreAJourClient(ctx, existante.id, aEcrire)) ?? (await getClient(ctx, existante.id))!;
}

/**
 * CE QUI EST TAPÉ SUR LA FICHE CLIENT VA SUR SA FICHE, PAR TOUTES LES PORTES.
 *
 * Sa remarque du 28 décembre 2026 : *« quand je reprends mon client sarl et
 * que j'ai déjà écrit son siret il me le réécrit pas il faut le garder en
 * mémoire »*. La règle vivait dans `creerChantierAction` seule : un SIRET tapé
 * après la photo ou la note qui avait déjà créé le chantier passait par
 * `reprendreChantierAction`, qui l'ignorait, et « Faire la facture » sur le
 * devis qui attendait partait sans rien garder. Une seule écriture pour les trois.
 *
 * **Les numéros sont ceux des cases que sa civilité ouvre** (`casesDuClient`),
 * et « À l'étranger » sur sa fiche : une entreprise établie ailleurs n'a pas de
 * SIRET à garder (la session 7, « Ce que vous facturez »). Ils sont
 * lus comme l'écran les a signalés (`siretLu`, `numeroTvaLu`,
 * `referenceChorusLue`) : une valeur qui n'en est pas une ne s'écrit pas. Les
 * coordonnées arrivent déjà lues (`ceQuiVaSurSaFiche`). Le vide seul se
 * complète (`completerLaFiche`).
 *
 * Rend `false` quand la fiche n'existe plus : « Faire la facture » sur le
 * devis qui attend le dit au lieu de facturer un client effacé entre-temps.
 */
export async function completerSaFicheDeLaSaisie(
  ctx: Ctx,
  clientId: string,
  saisie: {
    civilite?: CiviliteClient;
    telephone?: string;
    email?: string;
    adresse?: string;
    canalCommunication?: CanalClient;
    siret?: string;
    numeroTva?: string;
    codeService?: string;
  }
): Promise<boolean> {
  const fiche = await getClient(ctx, clientId);
  if (!fiche) return false;
  const cases = casesDuClient(saisie.civilite, fiche.aLEtranger);
  const lue = {
    civilite: saisie.civilite,
    telephone: saisie.telephone,
    email: saisie.email,
    adresse: saisie.adresse,
    canalCommunication: saisie.canalCommunication,
    siret: (cases.siret && siretLu(saisie.siret)) || undefined,
    numeroTva: (cases.numeroTva && numeroTvaLu(saisie.numeroTva)) || undefined,
    codeService: (cases.codeService && referenceChorusLue(saisie.codeService ?? "")) || undefined,
  };
  if (Object.values(lue).some(Boolean)) await completerLaFiche(ctx, { ...fiche, creeLe: fiche.createdAt }, lue);
  return true;
}

export async function creerClient(
  ctx: Ctx,
  data: {
    nom: string;
    /** « Mr » / « Mme », ou absent : les trois états (migration 0038). */
    civilite?: CiviliteClient;
    telephone?: string;
    adresse?: string;
    email?: string;
    // Canal convenu avec le client pour l'envoi du devis (docs/AGENT.md §2.1).
    // C'est un choix du client, pas un réglage de l'application : un artisan
    // sait que certains des siens ne lisent jamais leurs e-mails.
    canalCommunication?: CanalClient;
  }
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .insert(clients)
      .values({ entrepriseId: ctx.entrepriseId, ...data, createdBy: ctx.utilisateurId })
      .returning();
    return row;
  });
}

/**
 * Met à jour les coordonnées et le canal d'un client.
 *
 * Les champs absents de `data` ne sont pas touchés : un écran qui ne présente
 * que le canal ne doit pas effacer un téléphone au passage.
 */
export async function mettreAJourClient(
  ctx: Ctx,
  id: string,
  data: {
    nom?: string;
    civilite?: CiviliteClient | null;
    telephone?: string | null;
    adresse?: string | null;
    email?: string | null;
    canalCommunication?: CanalClient | null;
    /** Une entreprise cliente (migration 0119) ; déjà lus par `siretLu` et `numeroTvaLu`. */
    siret?: string | null;
    numeroTva?: string | null;
    /** Un client public (migration 0137) ; déjà lu par `referenceChorusLue`. */
    codeService?: string | null;
    /** Une entreprise établie hors de France (migration 0263) : `null` remet « jamais dit ». */
    aLEtranger?: boolean | null;
    /** Son arrosage et son hivernage (migration 0171) : `null` remet « jamais demandé ». */
    arrosageAutomatique?: boolean | null;
    hivernageParNous?: boolean | null;
  }
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // Ses réponses sur l'arrosage et l'hivernage, envoyées seulement s'il a
    // touché la case, s'écrivent par la règle de sa fiche
    // (`ceQueSesReponsesEcrivent`) ; les six autres appelants n'en envoient
    // pas, et ne paient pas la lecture qui les pèse.
    const reponses = { arrosage: data.arrosageAutomatique, hivernage: data.hivernageParNous };
    const sesReponses =
      reponses.arrosage === undefined && reponses.hivernage === undefined
        ? {}
        : await sesReponsesPesees(tx, ctx.entrepriseId, id, reponses);
    if (!sesReponses) return null;
    const [row] = await tx
      .update(clients)
      // Les champs déclarés et eux seuls : `{ ...data }` laissait écrire la date
      // d'effacement ou le motif de conservation d'un client (audit E7).
      .set({
        ...seulement(data, [
          "nom", "civilite", "telephone", "adresse", "email", "canalCommunication", "siret", "numeroTva", "codeService",
          "aLEtranger",
        ]),
        ...sesReponses,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(clients.id, id),
          eq(clients.entrepriseId, ctx.entrepriseId),
          isNull(clients.deletedAt)
        )
      )
      .returning();
    return row ?? null;
  });
}

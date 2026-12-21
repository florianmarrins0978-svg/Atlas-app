import type { Ctx } from "../repositories/context";
import {
  facturesSansHtCherche,
  noterHtCherche,
  noterIllisible,
  noterLecture,
  noterObjetCherche,
  noterSensVerifie,
  pdfSansObjetCherche,
  piecesAuSensNonVerifie,
  prendrePiecesALire,
  redresserLaPiece,
} from "../repositories/pieces-importees";
import { getEntreprise } from "../repositories/entreprises";
import { enregistrerObjet, lireObjet, supprimerObjet } from "../storage";
import { logger } from "../logger";
import { extraireTexte, lireLeHt, lirePiece, photoCoucheeDuPdf, photoEnPdf } from "./lire-piece";
import { formatDuFichier, lireChampsDuTexte } from "../../lib/import-pieces";
import { pourLeCompteDe } from "../ai/compteur";

/**
 * LA LECTURE EN ARRIÈRE-PLAN — sans file de travail, et c'est délibéré.
 *
 * Atlas n'a pas de planificateur en production (`docs/DEPLOIEMENT-PURGE.md`).
 * La lecture part donc de `after()` : chaque pièce reçue, et chaque coup d'œil
 * de l'écran sur l'état de l'envoi, relance cette boucle une fois la réponse
 * partie. Le serveur continue de lire quand le téléphone est fermé : c'est ce
 * qui permet d'écrire « vous pouvez fermer l'appli ».
 *
 * **Une seule boucle par entreprise et par serveur** : cent pièces reçues ne
 * lancent pas cent boucles, la première ramasse ce que les suivantes apportent.
 * Une boucle tuée en route (serveur redémarré) laisse ses pièces « en lecture » :
 * `prendrePiecesALire` les reprend après dix minutes, au prochain coup d'œil.
 */
const enCours = new Set<string>();

/**
 * Une seule boucle par entreprise et par serveur, pour chacune des boucles de
 * ce fichier : l'appel qui la trouve en marche rend `dejaEnCours` sans rien
 * lancer, et la boucle en marche ramasse ce qu'il apportait.
 */
async function seuleBoucle<T>(enMarche: Set<string>, entrepriseId: string, dejaEnCours: T, boucle: () => Promise<T>): Promise<T> {
  if (enMarche.has(entrepriseId)) return dejaEnCours;
  enMarche.add(entrepriseId);
  try {
    return await boucle();
  } finally {
    enMarche.delete(entrepriseId);
  }
}

/** Quatre pièces à la fois : l'IA répond en secondes, le texte en millisecondes. */
const PAR_TOUR = 4;

export async function traiterPiecesEnAttente(ctx: Ctx): Promise<number> {
  return seuleBoucle(enCours, ctx.entrepriseId, 0, async () => {
    let lues = 0;
    // Le nom de son entreprise, que l'en-tête de ses pièces imprime : jamais
    // celui du client (`lireChampsDuTexte`). Lu une fois pour tout l'envoi.
    const artisan = (await getEntreprise(ctx))?.nom ?? null;
    for (;;) {
      const lot = await prendrePiecesALire(ctx, PAR_TOUR);
      if (lot.length === 0) break;
      await Promise.all(
        lot.map(async (p) => {
          try {
            const octets = new Uint8Array(await lireObjet(p.fichierCle));
            // Lancée par `after()`, la lecture n'a plus de requête pour dire
            // qui paie l'IA : on le pose (`compteur.ts`), sinon la production
            // refuse l'appel.
            await noterLecture(ctx, p.id, await pourLeCompteDe(ctx, () => lirePiece(octets, artisan)));
          } catch (err) {
            logger.error("Pièce importée illisible", { piece: p.id, erreur: err instanceof Error ? err.message : String(err) });
            await noterIllisible(ctx, p.id);
          }
          lues++;
        })
      );
    }
    return lues;
  });
}

/**
 * Combien de PDF une ouverture de fiche relit au plus : 80 ms chacun. Un client
 * qui en aurait davantage voit les suivants à l'ouverture d'après.
 */
const OBJETS_PAR_OUVERTURE = 30;

/**
 * Les PDF importés AVANT que l'objet se lise (migration 0161) n'ont que leur
 * numéro sur la fiche. Sa remarque du 3 novembre 2026, sur son devis Beseme :
 * *« objet et titre, c'est la même chose »*. Chacun se relit UNE fois, au
 * texte seul : jamais l'IA, qu'il paierait pour un titre.
 */
export async function chercherLesObjets(ctx: Ctx, clientId: string): Promise<void> {
  for (const p of await pdfSansObjetCherche(ctx, clientId, OBJETS_PAR_OUVERTURE)) {
    let objet: string | null = null;
    try {
      objet = lireChampsDuTexte(await extraireTexte(new Uint8Array(await lireObjet(p.fichierCle)))).objetLu;
    } catch (err) {
      // Un PDF illisible ne se relira pas à chaque ouverture : il garde son numéro.
      logger.warn("Objet d'une pièce importée illisible", { piece: p.id, erreur: err instanceof Error ? err.message : String(err) });
    }
    await noterObjetCherche(ctx, p.id, objet);
  }
}

/** Combien de factures une visite de Mon année relit au plus : l'IA répond en secondes. */
const HT_PAR_VISITE = 10;
const htEnCours = new Set<string>();

/**
 * LE HT DES FACTURES IMPORTÉES AVANT LUI (migration 0181), cherché une fois.
 * Sa question du 8 novembre 2026 : *« la limite, comment on peut corriger ce
 * problème ? »* ; Mon année ne compte une facture importée qu'en HT, et
 * l'import ne lisait que le TTC.
 *
 * Le modèle de `chercherLesObjets`, à une différence près, et c'est la sienne :
 * l'IA lit aussi, pour les scans et les mises en page que le texte ne dit pas
 * (*« tu peux les lire avec l'IA aussi »*), sur ses crédits (`pourLeCompteDe`).
 * Lancé par `after()` depuis Mon année : dix par visite, une seule boucle par
 * entreprise et par serveur.
 */
export async function chercherLesHt(ctx: Ctx): Promise<void> {
  return seuleBoucle(htEnCours, ctx.entrepriseId, undefined, async () => {
    for (const p of await facturesSansHtCherche(ctx, HT_PAR_VISITE)) {
      try {
        const ht = await pourLeCompteDe(ctx, async () => lireLeHt(new Uint8Array(await lireObjet(p.fichierCle))));
        await noterHtCherche(ctx, p.id, ht);
      } catch (err) {
        // Non marquée : une panne passagère (l'IA, le stockage) ne la laisse pas
        // sans HT pour toujours. Elle se relira à la visite suivante.
        logger.warn("HT d'une facture importée pas encore lu", { piece: p.id, erreur: err instanceof Error ? err.message : String(err) });
      }
    }
  });
}

/** Combien de photos une visite de l'accueil relit au plus : une centaine de millisecondes chacune. */
const PHOTOS_PAR_VISITE = 50;
const redressementEnCours = new Set<string>();

/**
 * LES PHOTOS RANGÉES COUCHÉES PAR L'ANCIEN `photoEnPdf`, redressées une fois.
 * Sa demande du 21 décembre : *« Code le redressement »*, plutôt que de les
 * tourner une à une ou de les importer deux fois.
 *
 * Le modèle de `chercherLesHt` : lancé par `after()` depuis l'accueil, où
 * chaque ouverture de l'appli passe, une seule boucle par entreprise et par
 * serveur. Chaque pièce se vérifie UNE fois (`sensVerifieLe`) : un PDF
 * importé tel quel se note sans être lu ni recomposé, une photo se relit, et
 * se réécrit debout si elle était couchée (`photoCoucheeDuPdf`), par le même
 * `photoEnPdf` que l'import. Le PDF neuf se range à côté de l'ancien, dans le
 * même dossier.
 */
export async function redresserLesPiecesCouchees(ctx: Ctx): Promise<void> {
  return seuleBoucle(redressementEnCours, ctx.entrepriseId, undefined, async () => {
    try {
      const aVoir = await piecesAuSensNonVerifie(ctx);
      const photos = aVoir.filter((p) => formatDuFichier(p.fichierNom) === "photo");
      await noterSensVerifie(ctx, aVoir.filter((p) => !photos.includes(p)).map((p) => p.id));
      let redressees = 0;
      for (const p of photos.slice(0, PHOTOS_PAR_VISITE)) {
        if (await redresserLaPhoto(ctx, p)) redressees++;
      }
      if (photos.length > 0) logger.info("Pièces importées en photo vérifiées", { aVerifier: photos.length, redressees });
    } catch (err) {
      // La base refuse d'écrire (lecture seule) ou ne répond pas : rien n'est
      // noté, la visite suivante reprend où celle-ci s'est arrêtée.
      logger.warn("Sens des pièces importées pas encore vérifié", { entrepriseId: ctx.entrepriseId, erreur: err instanceof Error ? err.message : String(err) });
    }
  });
}

/**
 * Une photo, relue et redressée si elle était couchée. Ce qui ne changera pas
 * demain se note, et la pièce reste telle qu'elle est arrivée ; une panne du
 * stockage ne note rien, la visite suivante la reprend. Seule une panne de la
 * base remonte : elle arrête la visite entière.
 */
async function redresserLaPhoto(ctx: Ctx, p: { id: string; fichierCle: string }): Promise<boolean> {
  let octets: Uint8Array;
  try {
    octets = new Uint8Array(await lireObjet(p.fichierCle));
  } catch (err) {
    logger.warn("Pièce importée pas encore relue pour son sens", { piece: p.id, erreur: err instanceof Error ? err.message : String(err) });
    return false;
  }
  let debout: Uint8Array | null = null;
  try {
    const jpeg = await photoCoucheeDuPdf(octets);
    if (jpeg) debout = await photoEnPdf(jpeg, "image/jpeg");
  } catch (err) {
    // Les mêmes octets donneront la même erreur demain.
    logger.warn("Pièce importée illisible, laissée telle quelle", { piece: p.id, erreur: err instanceof Error ? err.message : String(err) });
  }
  if (!debout) {
    await noterSensVerifie(ctx, [p.id]);
    return false;
  }
  let cle: string;
  try {
    cle = (await enregistrerObjet(p.fichierCle.slice(0, p.fichierCle.lastIndexOf("/")), Buffer.from(debout), ".pdf", "application/pdf")).storageKey;
  } catch (err) {
    logger.warn("Pièce importée couchée pas encore redressée", { piece: p.id, erreur: err instanceof Error ? err.message : String(err) });
    return false;
  }
  let prise = false;
  try {
    prise = await redresserLaPiece(ctx, p.id, p.fichierCle, cle);
  } finally {
    // Une pièce effacée entre-temps, ou une base qui refuse d'écrire : le
    // PDF neuf ne reste pas sans pièce.
    if (!prise) await supprimerObjet(cle);
  }
  return prise;
}

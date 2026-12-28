"use server";

import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { exigerEcran } from "@/server/garde-action";
import { getCurrentCtx } from "@/server/session-ctx";
import { getClient, mettreAJourClient } from "@/server/repositories/clients";
import { siretLu } from "@/lib/siren";
import { numeroTvaLu, numeroTvaVide } from "@/lib/autoliquidation";
import { telephoneLu } from "@/lib/numero-telephone";
import { casesDuClient, type CiviliteClient } from "@/lib/civilite";
import { referenceChorusLue } from "@/lib/facture-publique";

/**
 * ─── MODIFIER UN CLIENT DEPUIS SA PROPRE FICHE ──────────────────────────────
 *
 * **Sa demande du 14 septembre 2026 :** *« je veux pouvoir modifier un client
 * si par exemple il change d'adresse ou de numéro »*, puis, devant les trois
 * places proposées (`appli/modifier-un-client.html`) : *« la A »* — une ligne
 * sous ses coordonnées, là où l'on s'aperçoit qu'elles sont fausses.
 *
 * **Ce que cela ajoute, et ce que cela ne remplace pas.** Le chemin d'avant
 * reste : depuis un chantier, `reprendreChantierAction` enregistre la fiche
 * client comme avant. Celui-ci en ouvre un second, pour le cas qu'aucun ne
 * couvrait — un client SANS chantier en cours n'était modifiable nulle part.
 *
 * **CE QUI DIFFÈRE DE L'AUTRE PORTE, et c'est tout son intérêt :** ici, rien
 * du chantier. L'écran du chantier porte l'adresse des TRAVAUX, et le client
 * reprend celle-ci quand il n'en a pas à lui — un confort à la création qui
 * devient un piège quand on vient corriger : changer l'une changeait l'autre
 * sans le dire. Cette action n'écrit que le client.
 *
 * **UN REFUS SE REND EN VALEUR, JAMAIS EN EXCEPTION** (`AGENTS.md`, piège
 * 0 ter) : le message d'une exception levée par une action serveur n'atteint
 * jamais son écran — Next.js le remplace en production par un identifiant
 * opaque, et son banc sert une version bâtie.
 */
export type SesCoordonnees = {
  nom: string;
  civilite: CiviliteClient | null;
  telephone: string;
  email: string;
  adresse: string;
  /** Pour une entreprise cliente (son choix du 4 octobre 2026). */
  siret: string;
  numeroTva: string;
  /** Pour un client public, ce que Chorus Pro vérifie (22 octobre 2026). */
  codeService: string;
  /**
   * Une entreprise établie hors de France (sa réponse A du 27 décembre 2026).
   * `null` : jamais dit, rendu tel quel tant qu'on n'y touche pas ; il vaut
   * « en France ».
   */
  aLEtranger: boolean | null;
  /**
   * Son arrosage et son hivernage (sa planche du 5 novembre 2026), absents
   * quand il n'a pas touché la case : corriger un téléphone ne répond pas à
   * sa place. `null` : jamais demandé.
   */
  arrosageAutomatique?: boolean | null;
  hivernageParNous?: boolean | null;
};

export type ResultatCoordonnees = { ok: true } | { ok: false; raison: string };

export async function enregistrerSesCoordonneesAction(
  clientId: string,
  data: SesCoordonnees
): Promise<ResultatCoordonnees> {
  const ctx = await getCurrentCtx();
  // Le même écran que la fiche qu'il vient de quitter : qui peut la lire peut
  // la corriger. Un second droit inventé ici se serait mis à diverger de la
  // règle des rôles (`acces-roles.ts`).
  await exigerEcran(ctx, "/clients", "modifier les coordonnées d'un client");

  // **Le nom seul est obligatoire**, et c'est la règle de l'autre porte :
  // sans lui, la fiche perdrait ce par quoi il la reconnaît. Le reste peut
  // être vide — un client sans e-mail existe.
  const nom = data.nom.trim();
  if (nom.length === 0) {
    return { ok: false, raison: "Le nom ne peut pas être vide." };
  }

  // **Un numéro mal tapé se refuse ici, avec ses mots** : il partirait tel
  // quel sous le nom du client, sur le devis et la facture.
  const telephone = telephoneLu(data.telephone);
  if (telephone === null) return { ok: false, raison: "Le téléphone a 10 chiffres." };
  //
  // **Les numéros des cases que sa civilité ouvre, et eux seuls**
  // (`casesDuClient`), comme aux deux autres portes
  // (`completerSaFicheDeLaSaisie`). L'écran garde ce qu'une pastille changée a
  // caché : un n° TVA tapé sous Entreprise restait dans l'état sous Public, et
  // s'écrivait sur la fiche d'un client public, ou refusait l'enregistrement
  // pour une case qu'il ne voyait plus. « Reprendre » le registre d'une mairie
  // y menait tout droit (28 décembre 2026). Coché « À l'étranger », il n'a plus
  // de SIRET (la session 7). Une case fermée ne s'écrit pas : ce que la fiche
  // portait reste.
  const cases = casesDuClient(data.civilite ?? null, data.aLEtranger);
  const siret = cases.siret ? siretLu(data.siret) : undefined;
  if (siret === null) return { ok: false, raison: "Le SIRET a 14 chiffres." };
  const numeroTva = !cases.numeroTva ? undefined : numeroTvaVide(data.numeroTva) ? "" : numeroTvaLu(data.numeroTva);
  if (numeroTva === null) {
    return { ok: false, raison: "Ce numéro de TVA n'a pas la bonne forme : FR suivi de 11 chiffres en France." };
  }
  const codeService = cases.codeService ? referenceChorusLue(data.codeService) : undefined;

  // Le type n'existe pas à l'exécution : ce qui n'est ni oui, ni non, ni
  // « jamais demandé », ni une case pas touchée, ne s'écrit pas.
  const triEtat = (v: unknown) => v === true || v === false || v === null || v === undefined;
  if (!triEtat(data.arrosageAutomatique) || !triEtat(data.hivernageParNous)) {
    return { ok: false, raison: "La case de l'arrosage ne se lit pas." };
  }
  if (!triEtat(data.aLEtranger)) return { ok: false, raison: "La case « À l'étranger » ne se lit pas." };

  const existant = await getClient(ctx, clientId);
  if (!existant) {
    return { ok: false, raison: "Ce client n'existe plus." };
  }

  const modifie = await mettreAJourClient(ctx, clientId, {
    nom,
    civilite: data.civilite ?? null,
    telephone: telephone || null,
    email: data.email.trim() || null,
    adresse: data.adresse.trim() || null,
    siret: siret === undefined ? undefined : siret || null,
    numeroTva: numeroTva === undefined ? undefined : numeroTva || null,
    codeService: codeService === undefined ? undefined : codeService || null,
    aLEtranger: cases.aLEtranger ? data.aLEtranger : undefined,
    arrosageAutomatique: data.arrosageAutomatique,
    hivernageParNous: data.hivernageParNous,
  });

  // **`mettreAJourClient` rend `null` quand rien n'a été touché**, et ce n'est
  // pas un détail : la mise à jour est filtrée sur l'entreprise. Zéro ligne
  // veut dire « pas à vous » — le taire aurait rendu un écran qui annonce
  // enregistré sur une fiche inchangée.
  if (!modifie) {
    return { ok: false, raison: "Ces coordonnées n'ont pas pu être enregistrées." };
  }

  declarerLEcriture();
  return { ok: true };
}

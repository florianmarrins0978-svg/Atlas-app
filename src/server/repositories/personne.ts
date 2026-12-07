import { cache } from "react";
import { eq, sql } from "drizzle-orm";
import type { AnyPgColumn, AnyPgTable } from "drizzle-orm/pg-core";
import { db } from "../db/client";
import { acceptationsDocuments, codesVerificationEmail, documentsLegaux, membresEntreprise, users } from "../db/schema";

/**
 * CE QUE L'APPLICATION SAIT DE LA PERSONNE CONNECTÉE, lu en UNE requête.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi une seule lecture — 7 décembre 2026.** Sa phrase : *« quand je
 * clique pour passer de page en page, il y a presque une demi-seconde à chaque
 * fois »*. Avant chaque écran, cinq questions sur la personne partaient l'une
 * après l'autre, chacune dans sa transaction : son code e-mail attend-il
 * (`garderLAdresseVerifiee`), son compte existe-t-il, quelles conditions
 * a-t-elle acceptées (`garderLesDocumentsLegaux`), depuis quand ses jetons
 * valent-ils, quelle est son entreprise (`getCurrentCtx`), et sa charte de
 * couleurs, relue par le gabarit et par le planning. Quinze allers vers la
 * base, sur CHAQUE changement d'écran, avant que l'écran lise quoi que ce
 * soit. Ici : quatre (ouvrir, poser la personne, lire, fermer).
 *
 * **Une seule implémentation de chaque réponse** (`CLAUDE.md` §3) : les
 * fonctions d'avant (`verificationEnAttente`, `utilisateurExiste`,
 * `coupureDesJetons`, `charteDeLaPersonne`, les acceptations de
 * `documentsAAccepter`, l'adhésion de `getCurrentCtx`) lisent désormais toutes
 * ici. Changer une règle se fait à cet endroit, et nulle part ailleurs.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Une fois par RENDU, jamais d'une requête à l'autre** (`cache()` de React,
 * comme `getCurrentCtx`) : un écran suivant relit tout, et c'est ce qui garde
 * « Me déconnecter partout », un code entré ou des conditions acceptées
 * visibles au toucher suivant. Une action serveur, une suite, une route n'ont
 * pas de mémoire : elles relisent à chaque appel, comme avant.
 *
 * **La clé est la personne, et rien d'autre** : la session fermée dépend de
 * l'identifiant de session, elle reste lue à part (`sessionFermee`), en même
 * temps que celle-ci. La mêler ici obligerait le planning et le gabarit, qui ne
 * connaissent que la personne, à relire tout pour une autre clé.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Le cloisonnement est celui d'avant, à la lettre.** La personne est posée
 * dans `app.utilisateur_id`, pour cette transaction seulement : c'est ce que
 * faisaient les trois lectures cloisonnées par personne (le code e-mail, les
 * acceptations, l'adhésion, migrations 0012, 0014, 0091). Les tables sans
 * cloison (`users`) sont bornées par l'identifiant de la SESSION, jamais par
 * un identifiant venu de l'écran.
 *
 * **Une personne qui n'existe plus rend une fiche vide** (`existe: false`, rien
 * en attente, aucune entreprise) : c'est exactement ce que rendaient les
 * lectures séparées, puisque chacune de ces tables disparaît avec son compte
 * (`onDelete: cascade`).
 */
export type Personne = {
  existe: boolean;
  /** « Me déconnecter partout » : un jeton émis avant ne vaut plus. */
  jetonsValidesDepuis: Date | null;
  /** Le nom brut en base ; `charteDeLaPersonne` le normalise. */
  charte: string | null;
  /** Un compte créé par la porte qui n'a pas encore entré son code. */
  verificationEnAttente: boolean;
  /** Sa première adhésion, comme `getCurrentCtx` l'a toujours prise. */
  entrepriseId: string | null;
  /** Ce qu'elle a accepté, avec le type : un préavis dépend d'une version précédente. */
  acceptations: Array<{ documentId: string; type: string }>;
};

const PERSONNE_ABSENTE: Personne = {
  existe: false,
  jetonsValidesDepuis: null,
  charte: null,
  verificationEnAttente: false,
  entrepriseId: null,
  acceptations: [],
};

/**
 * Une colonne écrite avec sa table. **Drizzle les omet dans les champs d'une
 * sélection à une seule table** : `"utilisateur_id" = "id"` se lirait alors
 * dans la table de la sous-requête (l'adhésion comparée à son propre `id`,
 * donc jamais trouvée), ou serait refusé comme ambigu. Payé en l'écrivant :
 * `scripts/test-personne-db.ts` a rougi sur huit cas sur neuf.
 */
function qualifiee(table: AnyPgTable, colonne: AnyPgColumn) {
  return sql`${table}.${sql.identifier(colonne.name)}`;
}

export const lirePersonne = cache(async function lirePersonne(utilisateurId: string): Promise<Personne> {
  const lui = qualifiee(users, users.id);
  const [ligne] = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`);
    return tx
      .select({
        jetonsValidesDepuis: users.jetonsValidesDepuis,
        charte: users.charte,
        verificationEnAttente: sql<boolean>`exists (
          select 1 from ${codesVerificationEmail}
          where ${qualifiee(codesVerificationEmail, codesVerificationEmail.utilisateurId)} = ${lui}
        )`,
        entrepriseId: sql<string | null>`(
          select ${qualifiee(membresEntreprise, membresEntreprise.entrepriseId)} from ${membresEntreprise}
          where ${qualifiee(membresEntreprise, membresEntreprise.utilisateurId)} = ${lui}
          order by ${qualifiee(membresEntreprise, membresEntreprise.createdAt)}
          limit 1
        )`,
        acceptations: sql<Array<{ documentId: string; type: string }>>`coalesce((
          select json_agg(json_build_object(
            'documentId', ${qualifiee(acceptationsDocuments, acceptationsDocuments.documentId)},
            'type', ${qualifiee(documentsLegaux, documentsLegaux.type)}
          ))
          from ${acceptationsDocuments}
          inner join ${documentsLegaux}
            on ${qualifiee(documentsLegaux, documentsLegaux.id)} = ${qualifiee(acceptationsDocuments, acceptationsDocuments.documentId)}
          where ${qualifiee(acceptationsDocuments, acceptationsDocuments.utilisateurId)} = ${lui}
        ), '[]'::json)`,
      })
      .from(users)
      .where(eq(users.id, utilisateurId))
      .limit(1);
  });
  if (!ligne) return PERSONNE_ABSENTE;
  return { existe: true, ...ligne };
});

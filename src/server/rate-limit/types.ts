// Seuils centralisés (jamais éparpillés dans les Server Actions/routes).
// Fenêtre glissante simple (comptage par fenêtre fixe) — suffisant pour se
// protéger d'un abus grossier ; pas une garantie de fenêtre glissante exacte.
export const LIMITES = {
  // 5 tentatives / 15 min pour UN visiteur (email + adresse IP). Compté par
  // email seul, ce seuil verrouillait tout le monde à la fois : le banc d'essai
  // partage un compte unique, et les essais du patron s'additionnaient à ceux
  // des personnes à qui il faisait essayer. Le 6 août 2026, ses parents se sont
  // vu répondre « mot de passe incorrect » avec le bon mot de passe.
  connexion: { max: 5, fenetreMs: 15 * 60 * 1000 },
  // Garde-fou de second rang, par email seul et volontairement large : il ne
  // gêne aucun usage normal, et freine une attaque répartie sur beaucoup
  // d'adresses IP, que le seuil ci-dessus laisserait passer.
  connexionParCompte: { max: 300, fenetreMs: 15 * 60 * 1000 },
  /**
   * « Ouvrir avec Face ID » — large à dessein, et ce n'est pas un relâchement.
   *
   * **Ce seuil ne protège PAS un mot de passe.** Une signature WebAuthn ne se
   * devine pas : la clé privée ne sort jamais de la puce du téléphone, et
   * marteler la porte n'apporte rien à qui n'a pas l'appareil. Ce qu'il borne,
   * c'est le COÛT — un défi tiré, une lecture en base, une vérification de
   * signature à chaque appui.
   *
   * **Et il doit rester TRÈS au-dessus de l'usage réel**, pour deux raisons qui
   * se cumulent. La première : un artisan qui se fait mal reconnaître réappuie —
   * trois fois, quatre fois, sur un chantier, avec de la poussière sur
   * l'objectif. La seconde, et c'est elle qui fixe le chiffre : **à cet instant
   * personne ne s'est nommé**, donc ce seuil ne peut se compter que sur la
   * source. Or sans `ATLAS_PROXY_SAUTS` posé, la source n'est pas établie et
   * **tous les visiteurs partagent le même seau** (`src/lib/source-visiteur.ts`).
   * Un chiffre serré mettrait alors dehors des artisans qui n'ont rien fait, le
   * jour où Atlas en sert plusieurs. Même raisonnement que `rechercheAdresse`.
   */
  cleAppareil: { max: 120, fenetreMs: 60 * 1000 },
  /**
   * SE PROUVER À NOUVEAU avant un geste sensible (M11).
   *
   * **Ce seuil existe parce que cette action est plus commode à marteler que la
   * page de connexion** : elle est atteignable avec une session déjà ouverte, et
   * elle dit oui ou non sur un mot de passe. Sans borne, elle serait un banc
   * d'essai pour qui a volé un cookie et cherche le mot de passe.
   *
   * Compté par UTILISATEUR — à cet instant il est nommé, contrairement à la
   * connexion. Cinq essais couvrent largement une faute de frappe ; au-delà,
   * quinze minutes d'attente ne gênent que celui qui cherche.
   */
  preuveRecente: { max: 5, fenetreMs: 15 * 60 * 1000 },
  /**
   * RÉPONDRE À UN DEVIS depuis le lien public (constat F9).
   *
   * **Ce que ce seuil protège, et ce qu'il ne protège PAS.** Il ne défend aucun
   * secret : le jeton du lien fait 256 bits tirés au sort
   * (`envois-devis.ts`, `randomBytes(32)`), il ne se devine pas, et aucun
   * nombre d'essais n'y changerait rien. Le dire compte — une alerte qui
   * exagère s'apprend à être ignorée.
   *
   * Ce qu'il borne, c'est le COÛT : c'est la seule écriture d'Atlas ouverte
   * SANS session, donc la seule qu'on puisse marteler sans rien voler. Chaque
   * appel lit le jeton en base, écrit la réponse, et peut poser une date de
   * chantier.
   *
   * **Deux compteurs, parce qu'ils ne bornent pas la même chose :**
   *
   * | | |
   * |---|---|
   * | par JETON | un lien précis noyé sous les réponses, depuis n'importe où |
   * | par SOURCE | quelqu'un qui martèle, quel que soit le lien employé |
   *
   * Dix par minute sur un lien : un client répond une fois, et recommence tout
   * au plus deux ou trois fois — « cette date vient d'être retenue, choisissez-en
   * une autre » est un aller-retour normal.
   *
   * **Et le compteur par source NE S'APPLIQUE QUE SI LA SOURCE EST ÉTABLIE.**
   * Corrigé à la revue hostile de ce lot, avant toute livraison. Sans
   * `ATLAS_PROXY_SAUTS` posé, `sourceDuVisiteur` rend délibérément une valeur
   * commune (`src/lib/source-visiteur.ts`) : tous les clients partagent alors
   * un seul seau, et ce seuil devenait **une arme retournée** — soixante appels
   * depuis n'importe où, et plus aucun client de plus aucun artisan ne peut
   * signer son devis. Une dépense de calcul échangée contre un blocage
   * commercial n'est pas une protection.
   *
   * La condition vit au point d'appel (`src/app/devis/[jeton]/actions.ts`), là
   * où la source est lue. Le seuil par jeton, lui, s'applique toujours : il ne
   * borne qu'un lien, celui qu'on martèle.
   *
   * Soixante reste large à dessein, même quand la source est établie : derrière
   * un mandataire d'entreprise, plusieurs clients peuvent partager une adresse.
   * Même raisonnement que `rechercheAdresse` et `cleAppareil`.
   */
  /**
   * LA QUESTION DU SIREN, avant la création du compte (23 novembre 2026).
   *
   * **Ce qu'il borne, c'est le relevé** : elle dit, sans session, si une
   * entreprise a déjà un compte Cause. Un à un, ce n'est rien (le SIRET est
   * public, et « Créer mon compte » le dirait de toute façon) ; à la chaîne, ce
   * serait la liste des clients de Cause. Trente par quart d'heure couvrent
   * une inscription à tâtons, et restent larges pour un seau partagé quand la
   * source n'est pas établie (`cleAppareil`). Au-delà, on ne bloque personne :
   * la question se tait, et le compte se crée selon la même règle.
   */
  questionSiren: { max: 30, fenetreMs: 15 * 60 * 1000 },
  reponseDevis: { max: 10, fenetreMs: 60 * 1000 },
  reponseDevisParSource: { max: 60, fenetreMs: 60 * 1000 },
  /**
   * OUVRIR ET CONFIRMER SA FACTURE depuis le lien public (9 septembre 2026).
   *
   * **Même famille que `reponseDevis`, et pour la même raison :** ce sont les
   * seules écritures d'Atlas ouvertes SANS session. Ce seuil ne défend aucun
   * secret — le jeton fait 256 bits tirés au sort et ne se devine pas ; il
   * borne le COÛT d'un appel qu'on peut marteler sans rien voler.
   *
   * **Plus large que la réponse au devis, et c'est voulu.** Ces deux écritures
   * sont idempotentes en base — l'ouverture ne s'écrit qu'une fois, l'accusé
   * non plus (`envois-factures.ts`, les gardes `IS NULL`). Marteler ne change
   * donc rien après le premier appel, là où une réponse à un devis peut poser
   * une date de chantier à chaque fois.
   *
   * **Et le compteur par source ne s'applique QUE si la source est établie** —
   * la leçon de la revue hostile de F9, qui vaut mot pour mot ici : sans
   * `ATLAS_PROXY_SAUTS`, tous les visiteurs partagent un seul seau, et ce seuil
   * deviendrait une arme retournée. Plus aucun client de plus aucun artisan ne
   * pourrait confirmer sa facture. La condition vit au point d'appel.
   */
  receptionFacture: { max: 20, fenetreMs: 60 * 1000 },
  receptionFactureParSource: { max: 120, fenetreMs: 60 * 1000 },
  /**
   * LE VERDICT DU COMPTABLE, depuis son lien (24 octobre 2026). Même famille :
   * une écriture sans session, qu'on borne pour son coût. Large, parce qu'un
   * comptable enchaîne Valider et Suivant sur des centaines de lignes.
   */
  verdictComptable: { max: 120, fenetreMs: 60 * 1000 },
  verdictComptableParSource: { max: 600, fenetreMs: 60 * 1000 },
  /**
   * L'ATTESTATION SIGNÉE, depuis le même lien (27 octobre 2026). Étroite, à
   * l'inverse des verdicts : une signature compose un PDF et le range, et un
   * comptable n'en signe qu'une par dossier, deux s'il reprend une ligne.
   */
  attestationComptable: { max: 6, fenetreMs: 10 * 60 * 1000 },
  attestationComptableParSource: { max: 30, fenetreMs: 10 * 60 * 1000 },
  /** LE RENVOI À CORRIGER (27 octobre 2026) : un avis part chez le patron à chaque fois, donc étroit comme la signature. */
  retourComptable: { max: 6, fenetreMs: 10 * 60 * 1000 },
  retourComptableParSource: { max: 30, fenetreMs: 10 * 60 * 1000 },
  assistant: { max: 20, fenetreMs: 60 * 1000 }, // 20 requêtes IA / minute / entreprise
  confirmationProposition: { max: 30, fenetreMs: 60 * 1000 },
  televersementFichier: { max: 20, fenetreMs: 60 * 1000 },
  // Une idée pour l'appli (5 novembre 2026) : chacune arrive chez l'éditeur.
  // Cinq par quart d'heure et par personne laissent dire tout ce qu'on veut ;
  // au-delà, c'est un doigt resté appuyé, ou quelqu'un qui remplit la boîte
  // d'un autre. **Un quart d'heure, pas une heure** : aucune fenêtre n'enferme
  // plus longtemps (`test-connexion-limite`, qui a rougi sur la première
  // version à la batterie commune du 6 novembre 2026).
  ideeEnvoyee: { max: 5, fenetreMs: 15 * 60 * 1000 },
  // L'import de devis et factures (22 octobre 2026) : 2 000 pièces par envoi,
  // parties une à une. Au seuil ordinaire de vingt par minute, un envoi
  // prendrait plus d'une heure et demie l'appli ouverte. Six cents par minute
  // laisse passer ce qu'un réseau de chantier envoie vraiment (quelques pièces
  // par seconde), et borne encore ce qu'une session volée pourrait déverser.
  importPiece: { max: 600, fenetreMs: 60 * 1000 },
  // Le diagnostic végétal : un appel de vision par photo, et une photo pèse.
  // Plus serré que le téléversement ordinaire parce que ce seuil-là ne protège
  // pas seulement le service — **il borne une facture**. Reste très au-dessus
  // d'un usage réel : personne ne diagnostique dix arbres en une minute.
  diagnosticVegetal: { max: 10, fenetreMs: 60 * 1000 },
  // L'aide à la saisie d'adresse part à chaque pause dans la frappe : une
  // adresse entière en consomme cinq ou six. Large à dessein — ce seuil ne
  // protège pas Atlas, il évite que l'adresse publique du banc d'essai serve de
  // relais vers un service public qui, lui, nous couperait.
  rechercheAdresse: { max: 120, fenetreMs: 60 * 1000 },
  // La carte du point GPS : une vue en demande une douzaine, chaque zoom ou
  // déplacement autant. Même raison que `rechercheAdresse` : ne pas servir de
  // relais vers l'IGN.
  tuilesDeCarte: { max: 400, fenetreMs: 60 * 1000 },
  /**
   * Ouvrir la page de paiement — comptée PAR ENTREPRISE, et serrée.
   *
   * **Chaque appui crée un objet chez le prestataire**, et il y reste. Un
   * double appui nerveux sur un réseau lent — le geste ordinaire d'un artisan
   * sur un chantier — fabriquerait autant de sessions de paiement qu'il y a
   * d'appuis, et elles encombreraient son tableau de bord le jour où il
   * cherche la bonne.
   *
   * **Six par minute, pas moins :** il a le droit d'hésiter entre trois
   * formules et deux périodicités avant de se décider, et un refus au
   * quatrième essai se lirait comme une panne. Ce seuil borne le gaspillage,
   * il n'arbitre pas son choix.
   */
  ouvrirLePaiement: { max: 6, fenetreMs: 60 * 1000 },
  /**
   * Relier l'Urssaf, y inscrire un client, lui envoyer une facture (lot 3 de
   * l'avance immédiate), compté PAR ENTREPRISE. Chacun de ces appuis part
   * chez l'Urssaf avec les codes de l'artisan : un doigt resté appuyé ne doit
   * pas faire couper sa liaison par l'Urssaf. Dix par minute couvrent une
   * faute de frappe corrigée, une inscription refaite, plusieurs factures de
   * suite. Les relectures à l'ouverture des écrans n'y passent pas : elles
   * sont déjà espacées de cinq minutes (`aRelire`).
   */
  urssaf: { max: 10, fenetreMs: 60 * 1000 },
  /**
   * « Recevoir un code » du mot de passe oublié, compté par SOURCE.
   *
   * Chaque adresse est déjà bornée à trois codes par quart d'heure, en base
   * (`src/lib/code-verification.ts`). Ce seuil-ci borne l'autre abus : faire
   * partir un code vers cent adresses différentes depuis un même poste. Il
   * reste large parce que, sans `ATLAS_PROXY_SAUTS`, tous les visiteurs
   * partagent la même source (même raisonnement que `cleAppareil`).
   */
  motDePasseOublie: { max: 30, fenetreMs: 15 * 60 * 1000 },
  /**
   * LA PORTE DU COMPTABLE (14 décembre 2026) : « Recevoir un code » et le code
   * tapé, comptés par SOURCE. Chaque adresse est déjà bornée en base (trois
   * codes, cinq essais) ; ce seuil borne qui frappe à beaucoup d'adresses.
   * Large pour la même raison que `motDePasseOublie`.
   */
  porteDuComptable: { max: 60, fenetreMs: 15 * 60 * 1000 },
  /**
   * Inviter un comptable, ou renvoyer l'invitation, compté PAR ENTREPRISE :
   * chaque appui envoie un e-mail vers une adresse que Cause ne connaît pas.
   */
  invitationComptable: { max: 6, fenetreMs: 10 * 60 * 1000 },
} as const;

export type ResultatLimite = { autorise: true } | { autorise: false; retryAfterMs: number };

export interface MagasinLimite {
  // Incrémente le compteur pour `cle` dans la fenêtre courante et renvoie le
  // résultat. Implémentations : mémoire (dev/test) et Redis (production).
  verifierEtIncrementer(cle: string, max: number, fenetreMs: number): Promise<ResultatLimite>;

  /**
   * REND ce qu'un appel vient de consommer — sans jamais descendre sous zéro,
   * ni ressusciter une clé expirée.
   *
   * **Pourquoi un seuil doit pouvoir rendre (17 septembre 2026).** Le compteur
   * monte AVANT qu'on sache si le geste réussit : c'est ce qui le rend atomique,
   * et il faut que ça le reste. Mais un geste qui aboutit n'a rien à consommer —
   * un seuil anti-martèlement compte des essais qui RATENT. Sans ce retour,
   * cinq connexions RÉUSSIES depuis un même wifi mettaient la sixième dehors,
   * avec le bon mot de passe : *« un ami s'était connecté à mon appli via son
   * tél, et sur le sien ça n'a pas marché »*.
   *
   * Rendre plutôt que « regarder puis consommer » : la seconde forme ouvre une
   * fenêtre entre la lecture et l'écriture, et c'est par là qu'un martèlement
   * passerait.
   */
  rendre(cle: string): Promise<void>;

  // Libère ce qui doit l'être. Facultatif : l'adaptateur mémoire n'a rien à
  // fermer. L'adaptateur Redis, lui, tient une connexion ouverte — et une
  // connexion oubliée empêche un processus de rendre la main (voir
  // `fermerLimiteur`, et le défaut du 8 août 2026 qu'il documente).
  fermer?(): Promise<void>;
}

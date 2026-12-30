import { createHash } from "node:crypto";

/**
 * Versions publiées des documents légaux.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  CES TEXTES SONT DES CANEVAS. Ils ne sont pas rédigés par un juriste et
 *  n'ont aucune valeur en l'état. Ils décrivent la STRUCTURE attendue et
 *  rendent le mécanisme d'acceptation exerçable de bout en bout ; le contenu
 *  doit être remplacé avant toute utilisation avec de vrais artisans.
 *  Voir docs/RGPD.md §9.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Règle absolue : **une version publiée ne se modifie jamais.** Corriger un
 * texte, c'est ajouter une entrée avec une nouvelle `version`. Sans cette
 * règle, une acceptation déjà recueillie désignerait un texte qui n'existe
 * plus — c'est-à-dire rien.
 *
 * L'ordre du tableau est l'ordre d'affichage à l'utilisateur — celui des
 * TYPES, pris à leur première apparition.
 *
 * **Et les versions d'un même type se déclarent dans l'ordre chronologique,
 * la plus récente EN DERNIER.** On lit ainsi l'histoire du document de haut
 * en bas, et un contrôle peut dire laquelle devrait être en vigueur —
 * `test-documents-legaux` le fait. Posée à l'envers le 9 septembre 2026,
 * elle a fait rougir ce contrôle sur une base pourtant juste.
 */

export type TypeDocumentLegal = "cgu" | "sous_traitance" | "confidentialite";

export type VersionDocument = {
  type: TypeDocumentLegal;
  version: string;
  titre: string;
  /** Sous-titre affiché sous le titre, pour dire en une phrase de quoi il s'agit. */
  resume: string;
  acceptationRequise: boolean;
  contenu: string;
  /**
   * Pour une version qui en remplace une autre : le jour (`AAAA-MM-JJ`) où elle
   * s'impose à ceux qui avaient accepté la précédente, **au moins trente jours
   * après sa notification** (article 15, `exigeeMaintenant`). Une version neuve
   * sans cette date est refusée par `test-acceptation-documents.ts` : elle
   * bloquerait tout le monde le jour de sa publication.
   */
  enVigueurLe?: string;
};

export const VERSIONS_DOCUMENTS: VersionDocument[] = [
  {
    type: "cgu",
    version: "canevas-1",
    titre: "Conditions générales d'utilisation",
    resume: "Ce que le service fait, ce qu'il ne fait pas, et les règles d'usage.",
    acceptationRequise: true,
    contenu: `# Conditions générales d'utilisation

> **Canevas non juridique.** À remplacer avant toute mise en service réelle.

## 1. Objet

Atlas est un outil d'aide à la préparation de devis pour les artisans. Il
transcrit une note dictée, en propose une structuration modifiable, et calcule
un prix **à partir de la grille tarifaire renseignée par l'utilisateur**.

## 2. Ce qu'Atlas ne fait pas

Atlas n'est pas un logiciel de comptabilité et **n'émet aucun document légal**.
La facturation conforme relève d'un outil comptable distinct.

Atlas ne décide jamais à la place de l'utilisateur : aucun prix, aucune durée,
aucune donnée client n'est affirmé sans validation humaine explicite.

## 3. Responsabilité de l'utilisateur

L'utilisateur reste seul responsable du contenu des devis et factures qu'il
émet, des prix qu'il pratique, et des engagements pris envers ses clients.

## 4. Disponibilité

À rédiger : engagement de disponibilité, maintenance, évolutions.

## 5. Durée, résiliation, restitution des données

À rédiger : conditions de résiliation, et modalités de récupération des
données par l'utilisateur à son départ.
`,
  },
  {
    /**
     * **LA VERSION QUI ENGAGE VRAIMENT — 9 septembre 2026.**
     *
     * Sa question : *« ça sera visible où ? »*. Elle a montré que l’artisan
     * cochait `canevas-1` — quatre paragraphes dont trois disaient « à
     * rédiger » — pendant que dix-neuf articles écrits, publiés et lisibles
     * depuis son téléphone n’étaient acceptés par personne. Il avait donc de
     * bonnes conditions, et elles n’engageaient aucun de ses clients.
     *
     * **`canevas-1` reste juste en dessous, et ne bougera jamais.** C’est la
     * règle en tête de ce fichier : les acceptations déjà recueillies portent
     * l’empreinte de CE texte-là, et le corriger les ferait désigner un
     * document disparu. On ajoute, on ne remplace pas.
     *
     * **Le texte n’a pas été retapé** : il est déduit une fois de la page
     * publiée (`scripts/generer-version-legale.ts`), et
     * `test-pages-legales-uniques` refuse ensuite tout écart entre les trois
     * endroits où il vit — `appli/`, `public/` et ici. Le retaper en aurait
     * fait une troisième version divergente (`CLAUDE.md` §3).
     *
     * **Ce qui reste à faire, et qui se VOIT :** seize [À COMPLÉTER] subsistent,
     * la raison sociale et l’hébergeur en tête. Ils s’affichent tels quels à
     * l’artisan, et c’est voulu — les cacher ferait accepter un document qui
     * paraît fini alors qu’il ne l’est pas.
     */
    type: "cgu",
    version: "2",
    titre: "Conditions générales d'utilisation",
    resume:
      "Ce qu'Atlas fait, ce qu'il ne fait pas, vos données, et le prix de l'abonnement.",
    acceptationRequise: true,
    contenu: `ARTICLE 1 — Qui édite Atlas

Atlas est édité par :

Dénomination sociale : [À COMPLÉTER]

Forme juridique : [À COMPLÉTER]

Capital social : [À COMPLÉTER]

Siège social : [À COMPLÉTER]

RCS et numéro SIREN : [À COMPLÉTER]

Numéro de TVA intracommunautaire : [À COMPLÉTER]

Directeur de la publication : [À COMPLÉTER]

Téléphone : [À COMPLÉTER]

Contact : [À COMPLÉTER — adresse e-mail dédiée]

Hébergeur : [À COMPLÉTER — dénomination, adresse, téléphone]

Pourquoi ces cases sont vides et le restent. Ces mentions sont imposées par l’article 1-1 de la loi pour la confiance dans l’économie numérique — depuis la loi SREN du 21 mai 2024, qui a remplacé l’ancien article 6-III. Les omettre est puni d’un an d’emprisonnement et de 75 000 € d’amende, portés à 375 000 € pour une personne morale (article 1-2 de la même loi). Les remplir au plausible serait donc pire que les laisser vides.

ARTICLE 2 — Ce que ce document engage

Les présentes conditions régissent l’accès à Atlas et son utilisation. Elles forment un contrat entre l’éditeur et vous — professionnel agissant dans le cadre de votre activité. Atlas n’est pas destiné aux consommateurs.

Vous les acceptez en créant un compte. Si vous n’en acceptez pas un point, n’utilisez pas le service.

Si vous créez un compte pour le compte d’une entreprise, vous déclarez avoir le pouvoir de l’engager.

Deux documents s’y ajoutent et en font partie intégrante :

· la politique de confidentialité ;

· le contrat de sous-traitance au sens de l’article 28 du RGPD, qui régit les données de vos clients — [À COMPLÉTER — document distinct, à faire rédiger].

ARTICLE 3 — Ce qu’Atlas fait — et ce qu’il ne fait pas

Atlas est un outil d’aide à la préparation du travail administratif d’un artisan : transcription d’une note dictée, rédaction de propositions de lignes de devis, planning, préparation de factures et de relevés de TVA, et outils de métier (plan d’arrosage, diagnostic végétal, fiches d’entretien).

Ce qu’Atlas n’est pas

· Atlas n’est pas un logiciel de comptabilité, et ne se substitue à aucune obligation comptable, fiscale ou déclarative. Il prépare des éléments destinés à être transmis aux outils et aux professionnels dont c’est le métier.

· Atlas ne fournit aucun conseil comptable, fiscal, juridique, technique ou d’assurance.

· Atlas n’émet aucun document en votre nom sans votre geste. Aucun devis, aucune facture, aucun envoi ne part sans que vous l’ayez validé.

Les outils de métier sont des aides au dimensionnement

Les calculs de métier — en particulier le plan d’arrosage — sont des aides à la décision fondées sur les informations que vous saisissez. Ils ne constituent ni une étude d’exécution, ni une note de calcul opposable, ni un document de conception au sens des règles de l’art.

Vous demeurez seul responsable du dimensionnement, du choix du matériel, de la conformité de l’installation et de sa mise en œuvre. Il vous appartient de vérifier chaque valeur avant d’engager un chantier. Atlas signale à l’écran ce qu’il n’a pas pu calculer ; l’absence de réserve ne vaut pas garantie d’exactitude.

ARTICLE 4 — L’assistance par intelligence artificielle

Atlas utilise des modèles d’intelligence artificielle fournis par des tiers pour transcrire vos dictées, en extraire des informations et proposer des lignes de devis.

L’intelligence artificielle prépare ; vous décidez.

Tout résultat produit par ces modèles est une proposition, susceptible d’être inexacte, incomplète ou inadaptée. Vous vous engagez à la relire et à la corriger avant tout usage. Vous demeurez seul auteur et seul responsable des devis, factures, prix, durées, quantités et documents que vous émettez à partir d’Atlas, ainsi que de leur conformité.

L’éditeur ne garantit ni l’exactitude, ni la pertinence, ni la complétude des propositions générées, et n’est pas responsable des conséquences d’un contenu généré que vous auriez validé sans vérification.

Vous êtes informé que le contenu de vos dictées et des informations de chantier est transmis aux fournisseurs listés dans la politique de confidentialité. Ne dictez pas d’information que vous ne souhaitez pas voir transmise à ces fournisseurs — notamment des données sensibles au sens de l’article 9 du RGPD (santé, situation familiale, opinions).

ARTICLE 5 — Votre compte et vos accès

· Vous vous engagez à fournir des informations exactes et à les tenir à jour.

· Vos identifiants sont personnels et confidentiels. Vous êtes responsable de leur conservation et de tout usage fait depuis votre compte.

· Vous informez l’éditeur sans délai de toute utilisation non autorisée dont vous auriez connaissance.

· En tant que titulaire du compte de l’entreprise, vous créez et supprimez les accès de vos collaborateurs et vous êtes responsable de leurs agissements sur le service, ainsi que du retrait d’un accès devenu inutile.

ARTICLE 6 — Ce que vous vous engagez à ne pas faire

· utiliser Atlas à des fins illicites, ou en violation des droits d’un tiers ;

· y verser des contenus dont vous n’avez pas le droit de disposer ;

· tenter d’accéder aux données d’une autre entreprise, contourner une mesure de sécurité, ou éprouver la résistance du service sans autorisation écrite préalable ;

· procéder à une extraction massive ou automatisée des données du service ;

· décompiler ou désassembler le service, hors les cas prévus par l’article L.122-6-1 du Code de la propriété intellectuelle ;

· revendre, sous-licencier ou mettre le service à disposition d’un tiers sans autorisation écrite ;

· soumettre au service des volumes manifestement disproportionnés au regard d’un usage professionnel normal.

ARTICLE 7 — Vos contenus vous appartiennent

Vous demeurez propriétaire de tout ce que vous versez dans Atlas : clients, chantiers, dictées, photos, prix, devis et factures.

Vous concédez à l’éditeur une licence non exclusive, limitée à la durée du contrat et strictement nécessaire à l’exécution du service : héberger, afficher, sauvegarder, transmettre aux sous-traitants listés, et générer les documents que vous demandez.

Aucun autre usage. L’éditeur n’exploite pas vos contenus à des fins commerciales, publicitaires, statistiques nominatives, ni pour entraîner des modèles d’intelligence artificielle.

Le service lui-même — son code, son interface, ses bases de connaissances métier — reste la propriété exclusive de l’éditeur. Ces conditions ne vous en cèdent aucun droit.

ARTICLE 8 — Données personnelles

Deux relations distinctes, qu’il ne faut pas confondre :

Données concernées · Rôle de l’éditeur · Votre rôle ·

Votre compte, votre entreprise, votre abonnement · Responsable de traitement · Personne concernée ·

Les données de vos clients — nom, adresse, téléphone, chantiers, devis · Sous-traitant · Responsable de traitement ·

Pour la seconde relation, l’article 28 du RGPD impose un contrat de sous-traitance écrit, distinct des présentes conditions. Il précise la liste des sous-traitants ultérieurs, que vous autorisez en l’acceptant, et dont tout changement vous est notifié avec un délai pour vous y opposer.

Le détail est dans la politique de confidentialité.

ARTICLE 9 — Disponibilité du service

L’éditeur est tenu d’une obligation de moyens quant à la disponibilité et au bon fonctionnement d’Atlas.

Aucun taux de disponibilité n’est garanti en l’absence de convention de service (SLA) souscrite séparément. Le service peut être interrompu, notamment :

· pour maintenance, corrective ou évolutive ;

· du fait d’un hébergeur, d’un opérateur, d’un fournisseur d’intelligence artificielle ou de tout autre tiers ;

· du fait de votre propre connexion, de votre matériel ou de votre configuration ;

· en cas de force majeure (article 16).

Les fonctions faisant appel à l’intelligence artificielle dépendent de services tiers : leur indisponibilité, leur lenteur ou leur modification échappent au contrôle de l’éditeur.

L’éditeur peut faire évoluer le service, en modifier ou en retirer des fonctions. Si un retrait affecte substantiellement l’usage que vous en faites, vous pouvez résilier sans frais dans les conditions de l’article 12.

ARTICLE 10 — Sauvegarde et perte de données

L’essentiel en une phrase.

Atlas met en œuvre des moyens raisonnables pour conserver vos données, mais il vous appartient d’en conserver votre propre copie — et le service vous en donne le moyen à tout moment.

Ce que l’éditeur s’engage à faire

L’éditeur met en œuvre les moyens techniques raisonnables, conformes à l’état de l’art, pour préserver l’intégrité et la disponibilité de vos données : cloisonnement des entreprises appliqué au niveau de la base de données, empreintes des mots de passe, en-têtes de sécurité, limitation de débit, et procédures de sauvegarde et de restauration documentées.

Il s’agit d’une obligation de moyens renforcée, non d’une obligation de résultat.

Ce que vous vous engagez à faire

Atlas met à votre disposition, en permanence et sans frais, une fonction d’export de l’ensemble des données de votre entreprise, dans un fichier qui s’ouvre sans Atlas : Réglages, puis Mes données.

Vous vous engagez à en faire usage régulièrement et à conserver ces copies sur un support dont vous avez la maîtrise. Cette copie est votre sauvegarde de référence.

Ce qui en découle

En cas de perte, d’altération ou d’indisponibilité de données, l’intervention de l’éditeur consiste à rétablir le service et restaurer les données à partir de ses dernières sauvegardes disponibles. Vous acceptez que cette restauration puisse comporter une perte portant sur la période séparant l’incident de la dernière sauvegarde exploitable.

L’éditeur n’est pas responsable des pertes de données résultant :

· d’une suppression, d’une modification ou d’une manipulation effectuée depuis votre compte ou celui d’un de vos collaborateurs ;

· d’un défaut de conservation de vos propres exports ;

· de la perte, du partage ou de la compromission de vos identifiants ;

· du fait d’un tiers — hébergeur, opérateur, fournisseur — ou d’un acte de malveillance dirigé contre ces tiers ;

· d’une cause de force majeure.

Les durées de conservation applicables — y compris les suppressions automatiques et les conservations imposées par la loi — figurent dans la politique de confidentialité.

ARTICLE 11 — Responsabilité

11.1 — Dommages exclus

La responsabilité de l’éditeur ne peut être engagée au titre des dommages indirects, notamment : perte d’exploitation, perte de chiffre d’affaires, de bénéfice, de marge ou d’économies escomptées, perte de clientèle ou de chance, perte de commande, atteinte à l’image ou à la réputation, ainsi que toute action dirigée contre vous par un tiers, dès lors que ces préjudices ne sont pas la suite immédiate et directe d’un manquement de l’éditeur.

11.2 — Plafond

En tout état de cause, et pour l’ensemble des dommages confondus survenus au cours d’une même année contractuelle, la responsabilité de l’éditeur est plafonnée au plus élevé des deux montants suivants :

· le total des sommes que vous avez effectivement versées au titre de l’abonnement au cours des douze mois précédant le fait générateur ;

· [À COMPLÉTER — un montant plancher, en euros].

Pourquoi un plancher, et pourquoi il n’est pas rempli ici. Un plafond dérisoire — a fortiori un plafond nul, ce que donnerait un service gratuit — est écarté par le juge comme privant l’obligation essentielle de sa substance. Le montant doit donc être réel et proportionné, et se décide avec le juriste et l’assureur, pas ici.

11.3 — Ce que rien ne peut exclure

Les limitations ci-dessus ne s’appliquent pas :

· en cas de dol ou de faute lourde de l’éditeur (article 1231-3 du Code civil) ;

· en cas de dommage corporel ;

· dans tous les cas où la loi interdit une telle limitation.

Elles ne font pas obstacle aux droits que les personnes concernées tiennent du RGPD, qui ne peuvent être écartés par contrat.

11.4 — Votre responsabilité

Vous êtes responsable de l’exactitude des données que vous saisissez, du contrôle des propositions générées avant émission, du respect de vos obligations professionnelles, comptables et fiscales, et de la licéité des traitements que vous mettez en œuvre sur les données de vos clients.

Vous garantissez l’éditeur contre toute réclamation d’un tiers résultant d’un usage du service contraire aux présentes conditions ou à la loi.

11.5 — Délai pour agir

Conformément à l’article 2254 du Code civil, toute action fondée sur les présentes doit être engagée dans un délai de douze mois à compter du jour où vous avez connu ou auriez dû connaître le fait générateur, à peine de forclusion.

ARTICLE 12 — Durée, suspension, résiliation

Le contrat est conclu pour la durée de l’abonnement souscrit et se renouvelle selon les modalités indiquées lors de la souscription.

Résiliation par vous

Vous pouvez résilier à tout moment, avec effet à la fin de la période en cours. Les sommes déjà versées au titre de la période en cours restent acquises, sauf manquement de l’éditeur.

Suspension ou résiliation par l’éditeur

L’éditeur peut suspendre l’accès, immédiatement et sans indemnité, en cas de manquement grave — notamment un usage illicite, une atteinte à la sécurité, ou un défaut de paiement persistant après mise en demeure restée sans effet pendant quinze jours.

Hors urgence ou illicéité manifeste, la suspension est précédée d’un avertissement laissant un délai raisonnable pour y remédier.

ARTICLE 13 — Récupérer vos données

Pendant toute la durée du contrat, vous pouvez exporter l’intégralité des données de votre entreprise depuis Réglages, puis Mes données, dans un format exploitable sans Atlas.

À compter de la fin du contrat, vos données restent récupérables par ce moyen pendant [À COMPLÉTER — un délai, 30 jours étant l’usage]. Passé ce délai, elles sont supprimées, à l’exception de ce que la loi impose de conserver — notamment les pièces comptables, conservées dix ans en application de l’article L.123-22 du Code de commerce.

Aucune prestation de reprise, de conversion ou d’accompagnement à la migration n’est incluse ; elle peut faire l’objet d’un devis distinct.

ARTICLE 14 — Prix, abonnement et paiement

14.1 — Les formules

Atlas est proposé par abonnement, en trois formules. Les tarifs s’entendent hors taxes ; la TVA française au taux en vigueur s’y ajoute.

Formule · Par mois · Par an · Comptes qui facturent ·

Artisan · 29 € HT · 290 € HT · 1 ·

Entreprise · 59 € HT · 590 € HT · jusqu’à 5 ·

Illimité · 120 € HT · 1 200 € HT · sans limite ·

Ce qui se compte, et ce qui ne se compte pas. Seuls comptent les comptes autorisés à établir des devis ou des factures — le propriétaire, les commerciaux et le service facturation. Les comptes « salarié », qui ne consultent que le planning, ne sont pas comptés et ne donnent lieu à aucun supplément, quel que soit leur nombre.

Chaque formule comprend, sans limitation de nombre : les devis, les factures, la transcription des dictées et leur mise en devis, le stockage des documents et des photos, les mises à jour et l’assistance.

14.2 — Essai gratuit

L’abonnement peut être précédé d’un essai gratuit de [À COMPLÉTER — 14 ou 30 jours], sans saisie de moyen de paiement. À son terme, l’accès est suspendu sauf souscription ; aucune somme n’est prélevée et aucune reconduction n’intervient d’elle-même.

14.3 — Paiement

Le paiement s’effectue par carte bancaire ou par prélèvement SEPA, à la souscription puis à chaque échéance, par l’intermédiaire du prestataire de paiement [À COMPLÉTER — nom du prestataire]. L’éditeur ne collecte ni ne conserve aucune donnée de carte bancaire : elles sont saisies sur les pages sécurisées du prestataire, qui en assure seul la conservation.

La facture correspondante est mise à disposition dans Réglages, puis Abonnement, à chaque échéance.

14.4 — Reconduction

L’abonnement se renouvelle par tacite reconduction pour une période identique, sauf résiliation avant l’échéance (article 12). Conformément à l’article L.215-1 du Code de la consommation, lorsque le souscripteur est une personne physique n’agissant pas pour les besoins de son activité professionnelle, l’éditeur l’informe de la faculté de ne pas reconduire, au plus tôt trois mois et au plus tard un mois avant l’échéance.

14.5 — Défaut de paiement

Un paiement refusé donne lieu à une relance. À défaut de régularisation dans un délai de quinze jours après mise en demeure, l’accès peut être suspendu (article 12), sans que les données soient supprimées pendant le délai prévu à l’article 13.

Entre professionnels, toute somme non réglée à échéance porte de plein droit intérêt au taux prévu à l’article L.441-10 du Code de commerce, et donne lieu à l’indemnité forfaitaire de recouvrement de 40 € prévue à l’article D.441-5.

14.6 — Changement de formule

Le passage à une formule supérieure prend effet immédiatement ; la différence est due au prorata de la période restante. Le passage à une formule inférieure prend effet à l’échéance suivante. Un changement vers une formule dont le nombre de comptes est insuffisant suppose d’avoir au préalable ramené le nombre de comptes concernés sous ce seuil.

14.7 — Révision des tarifs

L’éditeur peut réviser ses tarifs. Toute hausse est notifiée par un moyen durable au moins trente jours avant sa prise d’effet et ne s’applique qu’à compter de l’échéance suivante ; vous pouvez alors résilier sans frais avant cette date. Une période annuelle déjà réglée n’est jamais affectée en cours de route.

14.8 — Droit de rétractation

Atlas est destiné aux professionnels. Le droit de rétractation de quatorze jours prévu à l’article L.221-18 du Code de la consommation ne s’applique pas lorsque le souscripteur agit pour les besoins de son activité professionnelle et que son entreprise emploie plus de cinq salariés, ou lorsque l’objet du contrat entre dans le champ de son activité principale. [À COMPLÉTER — à faire confirmer : l’article L.221-3 étend la rétractation aux professionnels de cinq salariés au plus dont l’objet du contrat n’entre pas dans le champ de l’activité principale. Le doute doit se trancher en faveur de l’accorder.]

ARTICLE 15 — Modification des présentes conditions

L’éditeur peut modifier les présentes conditions. Toute modification substantielle vous est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur.

Si vous refusez la nouvelle version, vous pouvez résilier sans frais avant cette date. La poursuite de l’utilisation après l’entrée en vigueur vaut acceptation.

Chaque version est datée et numérotée ; les versions antérieures sont conservées et communiquées sur demande.

ARTICLE 16 — Force majeure

Aucune des parties ne répond d’un manquement causé par un événement de force majeure au sens de l’article 1218 du Code civil.

Sont notamment regardés comme tels, dès lors qu’ils réunissent les caractères de ce texte : les défaillances généralisées des réseaux de communication électronique ou de fourniture d’énergie, les défaillances d’un hébergeur ou d’un opérateur, les attaques informatiques d’une ampleur qui n’a pas pu être raisonnablement prévenue, les catastrophes naturelles, incendies et inondations, ainsi que les décisions d’une autorité publique faisant obstacle à l’exécution.

Si l’empêchement se prolonge au-delà de trente jours, chaque partie peut résilier de plein droit, sans indemnité.

ARTICLE 17 — Preuve

Les journaux techniques et enregistrements conservés par l’éditeur dans des conditions de nature à en garantir l’intégrité font foi entre les parties, jusqu’à preuve contraire, des connexions, des acceptations et des opérations réalisées sur le service.

ARTICLE 18 — Droit applicable et litiges

Les présentes conditions sont soumises au droit français.

En cas de différend, les parties s’efforcent d’abord de trouver une solution amiable. À défaut d’accord dans un délai de trente jours à compter de la première réclamation écrite, le litige est porté devant le tribunal de commerce du ressort du siège social de l’éditeur, y compris en cas de pluralité de défendeurs, d’appel en garantie ou de procédure d’urgence.

ARTICLE 19 — Dispositions diverses

· Nullité partielle. Si une clause est jugée nulle, non écrite ou inapplicable, elle est réputée non écrite dans cette seule mesure ; les autres conservent leur plein effet, et les parties s’efforcent de lui substituer une clause valable d’effet équivalent.

· Non-renonciation. Le fait de ne pas se prévaloir d’un manquement ne vaut pas renonciation à s’en prévaloir ultérieurement.

· Cession. Vous ne pouvez céder le contrat sans l’accord écrit de l’éditeur. L’éditeur peut le céder en cas d’opération sur son capital ou de transfert de son activité, à charge de vous en informer.

· Intégralité. Les présentes conditions, la politique de confidentialité et le contrat de sous-traitance forment l’intégralité de l’accord.

· Langue. La version française fait seule foi.
`,
  },
  {
    /**
     * **LES NOUVEAUX PRIX ET CE QU'ARTISAN NE COMPREND PLUS — 24 septembre 2026.**
     *
     * Sa décision, sur la planche `appli/abonnements-ce-qui-manque.html` :
     * Artisan à 39 €, Illimité à 159 €, et Artisan sans les outils de paysage
     * (plan d'arrosage, diagnostic végétal, fiche de chantier). La version 2
     * annonçait 29 et 120 € : la laisser en vigueur ferait accepter des prix
     * que l'écran ne montre plus.
     *
     * Deux autres écarts avec l'application sont corrigés au passage, parce
     * que le contrat doit dire ce que fait Atlas : l'essai dure **quinze
     * jours** (`JOURS_ESSAI`), et à son terme le service passe en **lecture
     * seule** (`enLectureSeule`) ; la version 2 disait « l'accès est
     * suspendu », ce qui n'est pas ce qu'il vit.
     *
     * Texte déduit de la page publiée (`scripts/generer-version-legale.ts`), sans
     * tiret ni point médian. Quinze [À COMPLÉTER] restent visibles.
     */
    type: "cgu",
    version: "3",
    titre: "Conditions générales d'utilisation",
    resume:
      "Ce qu'Atlas fait, ce qu'il ne fait pas, vos données, et le prix de l'abonnement.",
    acceptationRequise: true,
    contenu: `ARTICLE 1 : Qui édite Atlas

Atlas est édité par :

Dénomination sociale : [À COMPLÉTER]

Forme juridique : [À COMPLÉTER]

Capital social : [À COMPLÉTER]

Siège social : [À COMPLÉTER]

RCS et numéro SIREN : [À COMPLÉTER]

Numéro de TVA intracommunautaire : [À COMPLÉTER]

Directeur de la publication : [À COMPLÉTER]

Téléphone : [À COMPLÉTER]

Contact : [À COMPLÉTER, adresse e-mail dédiée]

Hébergeur : [À COMPLÉTER, dénomination, adresse, téléphone]

Pourquoi ces cases sont vides et le restent. Ces mentions sont imposées par l’article 1-1 de la loi pour la confiance dans l’économie numérique, depuis la loi SREN du 21 mai 2024, qui a remplacé l’ancien article 6-III. Les omettre est puni d’un an d’emprisonnement et de 75 000 € d’amende, portés à 375 000 € pour une personne morale (article 1-2 de la même loi). Les remplir au plausible serait donc pire que les laisser vides.

ARTICLE 2 : Ce que ce document engage

Les présentes conditions régissent l’accès à Atlas et son utilisation. Elles forment un contrat entre l’éditeur et vous, professionnel agissant dans le cadre de votre activité. Atlas n’est pas destiné aux consommateurs.

Vous les acceptez en créant un compte. Si vous n’en acceptez pas un point, n’utilisez pas le service.

Si vous créez un compte pour le compte d’une entreprise, vous déclarez avoir le pouvoir de l’engager.

Deux documents s’y ajoutent et en font partie intégrante :

• la politique de confidentialité ;

• le contrat de sous-traitance au sens de l’article 28 du RGPD, qui régit les données de vos clients : [À COMPLÉTER : document distinct, à faire rédiger].

ARTICLE 3 : Ce qu’Atlas fait, et ce qu’il ne fait pas

Atlas est un outil d’aide à la préparation du travail administratif d’un artisan : transcription d’une note dictée, rédaction de propositions de lignes de devis, planning, préparation de factures et de relevés de TVA, et outils de métier (plan d’arrosage, diagnostic végétal, fiches d’entretien), selon la formule souscrite (article 14).

Ce qu’Atlas n’est pas

• Atlas n’est pas un logiciel de comptabilité, et ne se substitue à aucune obligation comptable, fiscale ou déclarative. Il prépare des éléments destinés à être transmis aux outils et aux professionnels dont c’est le métier.

• Atlas ne fournit aucun conseil comptable, fiscal, juridique, technique ou d’assurance.

• Atlas n’émet aucun document en votre nom sans votre geste. Aucun devis, aucune facture, aucun envoi ne part sans que vous l’ayez validé.

Les outils de métier sont des aides au dimensionnement

Les calculs de métier, en particulier le plan d’arrosage, sont des aides à la décision fondées sur les informations que vous saisissez. Ils ne constituent ni une étude d’exécution, ni une note de calcul opposable, ni un document de conception au sens des règles de l’art.

Vous demeurez seul responsable du dimensionnement, du choix du matériel, de la conformité de l’installation et de sa mise en œuvre. Il vous appartient de vérifier chaque valeur avant d’engager un chantier. Atlas signale à l’écran ce qu’il n’a pas pu calculer ; l’absence de réserve ne vaut pas garantie d’exactitude.

ARTICLE 4 : L’assistance par intelligence artificielle

Atlas utilise des modèles d’intelligence artificielle fournis par des tiers pour transcrire vos dictées, en extraire des informations et proposer des lignes de devis.

L’intelligence artificielle prépare ; vous décidez.

Tout résultat produit par ces modèles est une proposition, susceptible d’être inexacte, incomplète ou inadaptée. Vous vous engagez à la relire et à la corriger avant tout usage. Vous demeurez seul auteur et seul responsable des devis, factures, prix, durées, quantités et documents que vous émettez à partir d’Atlas, ainsi que de leur conformité.

L’éditeur ne garantit ni l’exactitude, ni la pertinence, ni la complétude des propositions générées, et n’est pas responsable des conséquences d’un contenu généré que vous auriez validé sans vérification.

Vous êtes informé que le contenu de vos dictées et des informations de chantier est transmis aux fournisseurs listés dans la politique de confidentialité. Ne dictez pas d’information que vous ne souhaitez pas voir transmise à ces fournisseurs, notamment des données sensibles au sens de l’article 9 du RGPD (santé, situation familiale, opinions).

ARTICLE 5 : Votre compte et vos accès

• Vous vous engagez à fournir des informations exactes et à les tenir à jour.

• Vos identifiants sont personnels et confidentiels. Vous êtes responsable de leur conservation et de tout usage fait depuis votre compte.

• Vous informez l’éditeur sans délai de toute utilisation non autorisée dont vous auriez connaissance.

• En tant que titulaire du compte de l’entreprise, vous créez et supprimez les accès de vos collaborateurs et vous êtes responsable de leurs agissements sur le service, ainsi que du retrait d’un accès devenu inutile.

ARTICLE 6 : Ce que vous vous engagez à ne pas faire

• utiliser Atlas à des fins illicites, ou en violation des droits d’un tiers ;

• y verser des contenus dont vous n’avez pas le droit de disposer ;

• tenter d’accéder aux données d’une autre entreprise, contourner une mesure de sécurité, ou éprouver la résistance du service sans autorisation écrite préalable ;

• procéder à une extraction massive ou automatisée des données du service ;

• décompiler ou désassembler le service, hors les cas prévus par l’article L.122-6-1 du Code de la propriété intellectuelle ;

• revendre, sous-licencier ou mettre le service à disposition d’un tiers sans autorisation écrite ;

• soumettre au service des volumes manifestement disproportionnés au regard d’un usage professionnel normal.

ARTICLE 7 : Vos contenus vous appartiennent

Vous demeurez propriétaire de tout ce que vous versez dans Atlas : clients, chantiers, dictées, photos, prix, devis et factures.

Vous concédez à l’éditeur une licence non exclusive, limitée à la durée du contrat et strictement nécessaire à l’exécution du service : héberger, afficher, sauvegarder, transmettre aux sous-traitants listés, et générer les documents que vous demandez.

Aucun autre usage. L’éditeur n’exploite pas vos contenus à des fins commerciales, publicitaires, statistiques nominatives, ni pour entraîner des modèles d’intelligence artificielle.

Le service lui-même (son code, son interface, ses bases de connaissances métier) reste la propriété exclusive de l’éditeur. Ces conditions ne vous en cèdent aucun droit.

ARTICLE 8 : Données personnelles

Deux relations distinctes, qu’il ne faut pas confondre :

Données concernées, Rôle de l’éditeur, Votre rôle

Votre compte, votre entreprise, votre abonnement, Responsable de traitement, Personne concernée

Les données de vos clients, nom, adresse, téléphone, chantiers, devis, Sous-traitant, Responsable de traitement

Pour la seconde relation, l’article 28 du RGPD impose un contrat de sous-traitance écrit, distinct des présentes conditions. Il précise la liste des sous-traitants ultérieurs, que vous autorisez en l’acceptant, et dont tout changement vous est notifié avec un délai pour vous y opposer.

Le détail est dans la politique de confidentialité.

ARTICLE 9 : Disponibilité du service

L’éditeur est tenu d’une obligation de moyens quant à la disponibilité et au bon fonctionnement d’Atlas.

Aucun taux de disponibilité n’est garanti en l’absence de convention de service (SLA) souscrite séparément. Le service peut être interrompu, notamment :

• pour maintenance, corrective ou évolutive ;

• du fait d’un hébergeur, d’un opérateur, d’un fournisseur d’intelligence artificielle ou de tout autre tiers ;

• du fait de votre propre connexion, de votre matériel ou de votre configuration ;

• en cas de force majeure (article 16).

Les fonctions faisant appel à l’intelligence artificielle dépendent de services tiers : leur indisponibilité, leur lenteur ou leur modification échappent au contrôle de l’éditeur.

L’éditeur peut faire évoluer le service, en modifier ou en retirer des fonctions. Si un retrait affecte substantiellement l’usage que vous en faites, vous pouvez résilier sans frais dans les conditions de l’article 12.

ARTICLE 10 : Sauvegarde et perte de données

L’essentiel en une phrase.

Atlas met en œuvre des moyens raisonnables pour conserver vos données, mais il vous appartient d’en conserver votre propre copie : et le service vous en donne le moyen à tout moment.

Ce que l’éditeur s’engage à faire

L’éditeur met en œuvre les moyens techniques raisonnables, conformes à l’état de l’art, pour préserver l’intégrité et la disponibilité de vos données : cloisonnement des entreprises appliqué au niveau de la base de données, empreintes des mots de passe, en-têtes de sécurité, limitation de débit, et procédures de sauvegarde et de restauration documentées.

Il s’agit d’une obligation de moyens renforcée, non d’une obligation de résultat.

Ce que vous vous engagez à faire

Atlas met à votre disposition, en permanence et sans frais, une fonction d’export de l’ensemble des données de votre entreprise, dans un fichier qui s’ouvre sans Atlas : Réglages, puis Mes données.

Vous vous engagez à en faire usage régulièrement et à conserver ces copies sur un support dont vous avez la maîtrise. Cette copie est votre sauvegarde de référence.

Ce qui en découle

En cas de perte, d’altération ou d’indisponibilité de données, l’intervention de l’éditeur consiste à rétablir le service et restaurer les données à partir de ses dernières sauvegardes disponibles. Vous acceptez que cette restauration puisse comporter une perte portant sur la période séparant l’incident de la dernière sauvegarde exploitable.

L’éditeur n’est pas responsable des pertes de données résultant :

• d’une suppression, d’une modification ou d’une manipulation effectuée depuis votre compte ou celui d’un de vos collaborateurs ;

• d’un défaut de conservation de vos propres exports ;

• de la perte, du partage ou de la compromission de vos identifiants ;

• du fait d’un tiers (hébergeur, opérateur, fournisseur) ou d’un acte de malveillance dirigé contre ces tiers ;

• d’une cause de force majeure.

Les durées de conservation applicables, y compris les suppressions automatiques et les conservations imposées par la loi, figurent dans la politique de confidentialité.

ARTICLE 11 : Responsabilité

11.1, Dommages exclus

La responsabilité de l’éditeur ne peut être engagée au titre des dommages indirects, notamment : perte d’exploitation, perte de chiffre d’affaires, de bénéfice, de marge ou d’économies escomptées, perte de clientèle ou de chance, perte de commande, atteinte à l’image ou à la réputation, ainsi que toute action dirigée contre vous par un tiers, dès lors que ces préjudices ne sont pas la suite immédiate et directe d’un manquement de l’éditeur.

11.2, Plafond

En tout état de cause, et pour l’ensemble des dommages confondus survenus au cours d’une même année contractuelle, la responsabilité de l’éditeur est plafonnée au plus élevé des deux montants suivants :

• le total des sommes que vous avez effectivement versées au titre de l’abonnement au cours des douze mois précédant le fait générateur ;

• [À COMPLÉTER, un montant plancher, en euros].

Pourquoi un plancher, et pourquoi il n’est pas rempli ici. Un plafond dérisoire (a fortiori un plafond nul, ce que donnerait un service gratuit) est écarté par le juge comme privant l’obligation essentielle de sa substance. Le montant doit donc être réel et proportionné, et se décide avec le juriste et l’assureur, pas ici.

11.3 : Ce que rien ne peut exclure

Les limitations ci-dessus ne s’appliquent pas :

• en cas de dol ou de faute lourde de l’éditeur (article 1231-3 du Code civil) ;

• en cas de dommage corporel ;

• dans tous les cas où la loi interdit une telle limitation.

Elles ne font pas obstacle aux droits que les personnes concernées tiennent du RGPD, qui ne peuvent être écartés par contrat.

11.4 : Votre responsabilité

Vous êtes responsable de l’exactitude des données que vous saisissez, du contrôle des propositions générées avant émission, du respect de vos obligations professionnelles, comptables et fiscales, et de la licéité des traitements que vous mettez en œuvre sur les données de vos clients.

Vous garantissez l’éditeur contre toute réclamation d’un tiers résultant d’un usage du service contraire aux présentes conditions ou à la loi.

11.5, Délai pour agir

Conformément à l’article 2254 du Code civil, toute action fondée sur les présentes doit être engagée dans un délai de douze mois à compter du jour où vous avez connu ou auriez dû connaître le fait générateur, à peine de forclusion.

ARTICLE 12 : Durée, suspension, résiliation

Le contrat est conclu pour la durée de l’abonnement souscrit et se renouvelle selon les modalités indiquées lors de la souscription.

Résiliation par vous

Vous pouvez résilier à tout moment, avec effet à la fin de la période en cours. Les sommes déjà versées au titre de la période en cours restent acquises, sauf manquement de l’éditeur.

Suspension ou résiliation par l’éditeur

L’éditeur peut suspendre l’accès, immédiatement et sans indemnité, en cas de manquement grave : notamment un usage illicite, une atteinte à la sécurité, ou un défaut de paiement persistant après mise en demeure restée sans effet pendant quinze jours.

Hors urgence ou illicéité manifeste, la suspension est précédée d’un avertissement laissant un délai raisonnable pour y remédier.

ARTICLE 13 : Récupérer vos données

Pendant toute la durée du contrat, vous pouvez exporter l’intégralité des données de votre entreprise depuis Réglages, puis Mes données, dans un format exploitable sans Atlas.

À compter de la fin du contrat, vos données restent récupérables par ce moyen pendant [À COMPLÉTER, un délai, 30 jours étant l’usage]. Passé ce délai, elles sont supprimées, à l’exception de ce que la loi impose de conserver : notamment les pièces comptables, conservées dix ans en application de l’article L.123-22 du Code de commerce.

Aucune prestation de reprise, de conversion ou d’accompagnement à la migration n’est incluse ; elle peut faire l’objet d’un devis distinct.

ARTICLE 14 : Prix, abonnement et paiement

14.1 : Les formules

Atlas est proposé par abonnement, en trois formules. Les tarifs s’entendent hors taxes ; la TVA française au taux en vigueur s’y ajoute.

Formule, Par mois, Par an, Comptes qui facturent

Artisan, 39 € HT, 390 € HT, 1

Entreprise, 59 € HT, 590 € HT, jusqu’à 5

Illimité, 159 € HT, 1 590 € HT, sans limite

Ce qui se compte, et ce qui ne se compte pas. Seuls comptent les comptes autorisés à établir des devis ou des factures, le propriétaire, les commerciaux et le service facturation. Les comptes « salarié », qui ne consultent que le planning, ne sont pas comptés et ne donnent lieu à aucun supplément, quel que soit leur nombre.

Chaque formule comprend, sans limitation de nombre : les devis, les factures, la transcription des dictées et leur mise en devis, le stockage des documents et des photos, les mises à jour et l’assistance.

Ce que la formule Artisan ne comprend pas. Les formules Entreprise et Illimité comprennent en outre les outils de paysage (le plan d’arrosage automatique, le diagnostic végétal et la fiche de chantier), les absences des équipes et les retours d’intervention. La formule Artisan ne les comprend pas.

14.2 : Essai gratuit

L’abonnement peut être précédé d’un essai gratuit de quinze jours, sans saisie de moyen de paiement, pendant lequel tous les outils de la formule Illimité sont ouverts. À son terme, sauf souscription, le service passe en lecture seule : vos données restent consultables et exportables, mais rien de nouveau ne peut être créé ; aucune somme n’est prélevée et aucune reconduction n’intervient d’elle-même.

14.3, Paiement

Le paiement s’effectue par carte bancaire ou par prélèvement SEPA, à la souscription puis à chaque échéance, par l’intermédiaire du prestataire de paiement [À COMPLÉTER : nom du prestataire]. L’éditeur ne collecte ni ne conserve aucune donnée de carte bancaire : elles sont saisies sur les pages sécurisées du prestataire, qui en assure seul la conservation.

La facture correspondante est mise à disposition dans Réglages, puis Abonnement, à chaque échéance.

14.4 : Reconduction

L’abonnement se renouvelle par tacite reconduction pour une période identique, sauf résiliation avant l’échéance (article 12). Conformément à l’article L.215-1 du Code de la consommation, lorsque le souscripteur est une personne physique n’agissant pas pour les besoins de son activité professionnelle, l’éditeur l’informe de la faculté de ne pas reconduire, au plus tôt trois mois et au plus tard un mois avant l’échéance.

14.5 : Défaut de paiement

Un paiement refusé donne lieu à une relance. À défaut de régularisation dans un délai de quinze jours après mise en demeure, l’accès peut être suspendu (article 12), sans que les données soient supprimées pendant le délai prévu à l’article 13.

Entre professionnels, toute somme non réglée à échéance porte de plein droit intérêt au taux prévu à l’article L.441-10 du Code de commerce, et donne lieu à l’indemnité forfaitaire de recouvrement de 40 € prévue à l’article D.441-5.

14.6, Changement de formule

Le passage à une formule supérieure prend effet immédiatement ; la différence est due au prorata de la période restante. Le passage à une formule inférieure prend effet à l’échéance suivante. Un changement vers une formule dont le nombre de comptes est insuffisant suppose d’avoir au préalable ramené le nombre de comptes concernés sous ce seuil.

14.7, Révision des tarifs

L’éditeur peut réviser ses tarifs. Toute hausse est notifiée par un moyen durable au moins trente jours avant sa prise d’effet et ne s’applique qu’à compter de l’échéance suivante ; vous pouvez alors résilier sans frais avant cette date. Une période annuelle déjà réglée n’est jamais affectée en cours de route.

14.8, Droit de rétractation

Atlas est destiné aux professionnels. Le droit de rétractation de quatorze jours prévu à l’article L.221-18 du Code de la consommation ne s’applique pas lorsque le souscripteur agit pour les besoins de son activité professionnelle et que son entreprise emploie plus de cinq salariés, ou lorsque l’objet du contrat entre dans le champ de son activité principale. [À COMPLÉTER, à faire confirmer : l’article L.221-3 étend la rétractation aux professionnels de cinq salariés au plus dont l’objet du contrat n’entre pas dans le champ de l’activité principale. Le doute doit se trancher en faveur de l’accorder.]

ARTICLE 15 : Modification des présentes conditions

L’éditeur peut modifier les présentes conditions. Toute modification substantielle vous est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur.

Si vous refusez la nouvelle version, vous pouvez résilier sans frais avant cette date. La poursuite de l’utilisation après l’entrée en vigueur vaut acceptation.

Chaque version est datée et numérotée ; les versions antérieures sont conservées et communiquées sur demande.

ARTICLE 16 : Force majeure

Aucune des parties ne répond d’un manquement causé par un événement de force majeure au sens de l’article 1218 du Code civil.

Sont notamment regardés comme tels, dès lors qu’ils réunissent les caractères de ce texte : les défaillances généralisées des réseaux de communication électronique ou de fourniture d’énergie, les défaillances d’un hébergeur ou d’un opérateur, les attaques informatiques d’une ampleur qui n’a pas pu être raisonnablement prévenue, les catastrophes naturelles, incendies et inondations, ainsi que les décisions d’une autorité publique faisant obstacle à l’exécution.

Si l’empêchement se prolonge au-delà de trente jours, chaque partie peut résilier de plein droit, sans indemnité.

ARTICLE 17 : Preuve

Les journaux techniques et enregistrements conservés par l’éditeur dans des conditions de nature à en garantir l’intégrité font foi entre les parties, jusqu’à preuve contraire, des connexions, des acceptations et des opérations réalisées sur le service.

ARTICLE 18 : Droit applicable et litiges

Les présentes conditions sont soumises au droit français.

En cas de différend, les parties s’efforcent d’abord de trouver une solution amiable. À défaut d’accord dans un délai de trente jours à compter de la première réclamation écrite, le litige est porté devant le tribunal de commerce du ressort du siège social de l’éditeur, y compris en cas de pluralité de défendeurs, d’appel en garantie ou de procédure d’urgence.

ARTICLE 19 : Dispositions diverses

• Nullité partielle. Si une clause est jugée nulle, non écrite ou inapplicable, elle est réputée non écrite dans cette seule mesure ; les autres conservent leur plein effet, et les parties s’efforcent de lui substituer une clause valable d’effet équivalent.

• Non-renonciation. Le fait de ne pas se prévaloir d’un manquement ne vaut pas renonciation à s’en prévaloir ultérieurement.

• Cession. Vous ne pouvez céder le contrat sans l’accord écrit de l’éditeur. L’éditeur peut le céder en cas d’opération sur son capital ou de transfert de son activité, à charge de vous en informer.

• Intégralité. Les présentes conditions, la politique de confidentialité et le contrat de sous-traitance forment l’intégralité de l’accord.

• Langue. La version française fait seule foi.
`,
  },
  {
    /**
     * **CHANGER DE FORMULE : CE QUI EST DÛ, ET QUAND, 23 novembre 2026.**
     *
     * Payé pour de vrai avec une clé de test, l'article 14.6 de la version 3
     * (« la différence est due au prorata ») laissait monter d'une formule sans
     * rien payer jusqu'à l'échéance, puis résilier. Ses décisions du même
     * soir (planche `appli/soignee/changer-de-formule.html`,
     * `src/lib/changement-de-formule.ts`) :
     *
     *   1. monter, au mois : le prix entier, le jour du changement devient
     *      l'échéance, rien n'est remboursé ;
     *   2. monter, à l'année : la différence entière des deux prix annuels,
     *      jamais au prorata, l'échéance ne bouge pas ;
     *   3. du mois à l'année : l'année entière, l'échéance remise ;
     *   4. descendre, ou de l'année au mois : à l'échéance, rien de dû avant ;
     *   5. moins d'accès que l'entreprise n'en a : les accès en trop partent à
     *      l'échéance, annoncés sur la feuille ; leurs devis et factures restent.
     *
     * Son texte du 23 novembre portait les trois phrases du 1 et du 4 ; le 2,
     * le 3 et le 5 viennent de ses réponses du soir, et la phrase sur le
     * nombre de comptes de la version 3 est réécrite au lieu d'être perdue.
     *
     * **Et le module Paysage**, réuni à ce lot le 24 novembre (son « oui ») :
     * les outils de paysage s'ajoutent à toute formule pour 6 € HT par mois
     * (60 € à l'année) et aucune ne les comprend plus ; Artisan est pour une
     * seule personne, salariés compris ; un plan et un diagnostic sont
     * offerts une fois ; l'essai suit (14.2) ; ajouter les outils est une
     * montée, les retirer une descente (14.6).
     *
     * **Seuls les articles 14.1, 14.2 et 14.6 changent** : le reste est celui
     * de la version 3, mot pour mot, déduit de la page publiée
     * (`scripts/generer-version-legale.ts`).
     *
     * **Le nom Cause et la case « Qui édite » y sont, sur sa décision du
     * 24 novembre 2026** (une seule acceptation pour tout) : son extrait Kbis
     * (entrepreneur individuel, RCS Versailles 133 027 037, nom commercial
     * Cause), l'adresse qu'il garde, son téléphone, une adresse de contact
     * provisoire en attendant celle d'OVH, et Scaleway relevé sur ses mentions
     * légales. Le numéro de TVA est celui que les impôts attribuent à son SIREN
     * (FR37133027037) : il opte pour la TVA, et VIES doit le dire valide avant
     * que cette version parte sur `main`. Reste à compléter le téléphone de
     * Scaleway, absent de ses mentions.
     *
     * `enVigueurLe` : trente jours au moins après sa publication (article 15).
     * À recaler sur le jour où elle part sur `main`.
     */
    type: "cgu",
    version: "4",
    titre: "Conditions générales d'utilisation",
    resume:
      "Ce que Cause fait, ce qu'il ne fait pas, vos données, et le prix de l'abonnement.",
    acceptationRequise: true,
    enVigueurLe: "2027-01-04",
    contenu: `ARTICLE 1 : Qui édite Cause

Cause est édité par :

Éditeur : Florian Martins, entrepreneur individuel, sous le nom commercial Cause

Forme juridique : Entreprise individuelle (micro-entreprise)

Adresse : 10 rue Denfert Rochereau, 78200 Mantes-la-Jolie

RCS et numéro SIREN : RCS Versailles 133 027 037

Numéro de TVA intracommunautaire : FR37133027037

Directeur de la publication : Florian Martins

Téléphone : 06 79 98 45 14

Contact : florian.martins0978@laposte.net

Hébergeur : Scaleway SAS, 8 rue de la Ville-l’Évêque, 75008 Paris, RCS Paris 433 115 904, téléphone [À COMPLÉTER]

Pourquoi ces mentions. Elles sont imposées par l’article 1-1 de la loi pour la confiance dans l’économie numérique, depuis la loi SREN du 21 mai 2024, qui a remplacé l’ancien article 6-III. Les omettre est puni d’un an d’emprisonnement et de 75 000 € d’amende (article 1-2 de la même loi).

ARTICLE 2 : Ce que ce document engage

Les présentes conditions régissent l’accès à Cause et son utilisation. Elles forment un contrat entre l’éditeur et vous, professionnel agissant dans le cadre de votre activité. Cause n’est pas destiné aux consommateurs.

Vous les acceptez en créant un compte. Si vous n’en acceptez pas un point, n’utilisez pas le service.

Si vous créez un compte pour le compte d’une entreprise, vous déclarez avoir le pouvoir de l’engager.

Deux documents s’y ajoutent et en font partie intégrante :

• la politique de confidentialité ;

• le contrat de sous-traitance au sens de l’article 28 du RGPD, qui régit les données de vos clients : [À COMPLÉTER : document distinct, à faire rédiger].

ARTICLE 3 : Ce que Cause fait, et ce qu’il ne fait pas

Cause est un outil d’aide à la préparation du travail administratif d’un artisan : transcription d’une note dictée, rédaction de propositions de lignes de devis, planning, préparation de factures et de relevés de TVA, et outils de métier (plan d’arrosage, diagnostic végétal, fiches d’entretien), selon la formule souscrite (article 14).

Ce que Cause n’est pas

• Cause n’est pas un logiciel de comptabilité, et ne se substitue à aucune obligation comptable, fiscale ou déclarative. Il prépare des éléments destinés à être transmis aux outils et aux professionnels dont c’est le métier.

• Cause ne fournit aucun conseil comptable, fiscal, juridique, technique ou d’assurance.

• Cause n’émet aucun document en votre nom sans votre geste. Aucun devis, aucune facture, aucun envoi ne part sans que vous l’ayez validé.

Les outils de métier sont des aides au dimensionnement

Les calculs de métier, en particulier le plan d’arrosage, sont des aides à la décision fondées sur les informations que vous saisissez. Ils ne constituent ni une étude d’exécution, ni une note de calcul opposable, ni un document de conception au sens des règles de l’art.

Vous demeurez seul responsable du dimensionnement, du choix du matériel, de la conformité de l’installation et de sa mise en œuvre. Il vous appartient de vérifier chaque valeur avant d’engager un chantier. Cause signale à l’écran ce qu’il n’a pas pu calculer ; l’absence de réserve ne vaut pas garantie d’exactitude.

ARTICLE 4 : L’assistance par intelligence artificielle

Cause utilise des modèles d’intelligence artificielle fournis par des tiers pour transcrire vos dictées, en extraire des informations et proposer des lignes de devis.

L’intelligence artificielle prépare ; vous décidez.

Tout résultat produit par ces modèles est une proposition, susceptible d’être inexacte, incomplète ou inadaptée. Vous vous engagez à la relire et à la corriger avant tout usage. Vous demeurez seul auteur et seul responsable des devis, factures, prix, durées, quantités et documents que vous émettez à partir de Cause, ainsi que de leur conformité.

L’éditeur ne garantit ni l’exactitude, ni la pertinence, ni la complétude des propositions générées, et n’est pas responsable des conséquences d’un contenu généré que vous auriez validé sans vérification.

Vous êtes informé que le contenu de vos dictées et des informations de chantier est transmis aux fournisseurs listés dans la politique de confidentialité. Ne dictez pas d’information que vous ne souhaitez pas voir transmise à ces fournisseurs, notamment des données sensibles au sens de l’article 9 du RGPD (santé, situation familiale, opinions).

ARTICLE 5 : Votre compte et vos accès

• Vous vous engagez à fournir des informations exactes et à les tenir à jour.

• Vos identifiants sont personnels et confidentiels. Vous êtes responsable de leur conservation et de tout usage fait depuis votre compte.

• Vous informez l’éditeur sans délai de toute utilisation non autorisée dont vous auriez connaissance.

• En tant que titulaire du compte de l’entreprise, vous créez et supprimez les accès de vos collaborateurs et vous êtes responsable de leurs agissements sur le service, ainsi que du retrait d’un accès devenu inutile.

ARTICLE 6 : Ce que vous vous engagez à ne pas faire

• utiliser Cause à des fins illicites, ou en violation des droits d’un tiers ;

• y verser des contenus dont vous n’avez pas le droit de disposer ;

• tenter d’accéder aux données d’une autre entreprise, contourner une mesure de sécurité, ou éprouver la résistance du service sans autorisation écrite préalable ;

• procéder à une extraction massive ou automatisée des données du service ;

• décompiler ou désassembler le service, hors les cas prévus par l’article L.122-6-1 du Code de la propriété intellectuelle ;

• revendre, sous-licencier ou mettre le service à disposition d’un tiers sans autorisation écrite ;

• soumettre au service des volumes manifestement disproportionnés au regard d’un usage professionnel normal.

ARTICLE 7 : Vos contenus vous appartiennent

Vous demeurez propriétaire de tout ce que vous versez dans Cause : clients, chantiers, dictées, photos, prix, devis et factures.

Vous concédez à l’éditeur une licence non exclusive, limitée à la durée du contrat et strictement nécessaire à l’exécution du service : héberger, afficher, sauvegarder, transmettre aux sous-traitants listés, et générer les documents que vous demandez.

Aucun autre usage. L’éditeur n’exploite pas vos contenus à des fins commerciales, publicitaires, statistiques nominatives, ni pour entraîner des modèles d’intelligence artificielle.

Le service lui-même (son code, son interface, ses bases de connaissances métier) reste la propriété exclusive de l’éditeur. Ces conditions ne vous en cèdent aucun droit.

ARTICLE 8 : Données personnelles

Deux relations distinctes, qu’il ne faut pas confondre :

Données concernées, Rôle de l’éditeur, Votre rôle

Votre compte, votre entreprise, votre abonnement, Responsable de traitement, Personne concernée

Les données de vos clients, nom, adresse, téléphone, chantiers, devis, Sous-traitant, Responsable de traitement

Pour la seconde relation, l’article 28 du RGPD impose un contrat de sous-traitance écrit, distinct des présentes conditions. Il précise la liste des sous-traitants ultérieurs, que vous autorisez en l’acceptant, et dont tout changement vous est notifié avec un délai pour vous y opposer.

Le détail est dans la politique de confidentialité.

ARTICLE 9 : Disponibilité du service

L’éditeur est tenu d’une obligation de moyens quant à la disponibilité et au bon fonctionnement de Cause.

Aucun taux de disponibilité n’est garanti en l’absence de convention de service (SLA) souscrite séparément. Le service peut être interrompu, notamment :

• pour maintenance, corrective ou évolutive ;

• du fait d’un hébergeur, d’un opérateur, d’un fournisseur d’intelligence artificielle ou de tout autre tiers ;

• du fait de votre propre connexion, de votre matériel ou de votre configuration ;

• en cas de force majeure (article 16).

Les fonctions faisant appel à l’intelligence artificielle dépendent de services tiers : leur indisponibilité, leur lenteur ou leur modification échappent au contrôle de l’éditeur.

L’éditeur peut faire évoluer le service, en modifier ou en retirer des fonctions. Si un retrait affecte substantiellement l’usage que vous en faites, vous pouvez résilier sans frais dans les conditions de l’article 12.

ARTICLE 10 : Sauvegarde et perte de données

L’essentiel en une phrase.

Cause met en œuvre des moyens raisonnables pour conserver vos données, mais il vous appartient d’en conserver votre propre copie : et le service vous en donne le moyen à tout moment.

Ce que l’éditeur s’engage à faire

L’éditeur met en œuvre les moyens techniques raisonnables, conformes à l’état de l’art, pour préserver l’intégrité et la disponibilité de vos données : cloisonnement des entreprises appliqué au niveau de la base de données, empreintes des mots de passe, en-têtes de sécurité, limitation de débit, et procédures de sauvegarde et de restauration documentées.

Il s’agit d’une obligation de moyens renforcée, non d’une obligation de résultat.

Ce que vous vous engagez à faire

Cause met à votre disposition, en permanence et sans frais, une fonction d’export de l’ensemble des données de votre entreprise, dans un fichier qui s’ouvre sans Cause : Réglages, puis Mes données.

Vous vous engagez à en faire usage régulièrement et à conserver ces copies sur un support dont vous avez la maîtrise. Cette copie est votre sauvegarde de référence.

Ce qui en découle

En cas de perte, d’altération ou d’indisponibilité de données, l’intervention de l’éditeur consiste à rétablir le service et restaurer les données à partir de ses dernières sauvegardes disponibles. Vous acceptez que cette restauration puisse comporter une perte portant sur la période séparant l’incident de la dernière sauvegarde exploitable.

L’éditeur n’est pas responsable des pertes de données résultant :

• d’une suppression, d’une modification ou d’une manipulation effectuée depuis votre compte ou celui d’un de vos collaborateurs ;

• d’un défaut de conservation de vos propres exports ;

• de la perte, du partage ou de la compromission de vos identifiants ;

• du fait d’un tiers (hébergeur, opérateur, fournisseur) ou d’un acte de malveillance dirigé contre ces tiers ;

• d’une cause de force majeure.

Les durées de conservation applicables, y compris les suppressions automatiques et les conservations imposées par la loi, figurent dans la politique de confidentialité.

ARTICLE 11 : Responsabilité

11.1, Dommages exclus

La responsabilité de l’éditeur ne peut être engagée au titre des dommages indirects, notamment : perte d’exploitation, perte de chiffre d’affaires, de bénéfice, de marge ou d’économies escomptées, perte de clientèle ou de chance, perte de commande, atteinte à l’image ou à la réputation, ainsi que toute action dirigée contre vous par un tiers, dès lors que ces préjudices ne sont pas la suite immédiate et directe d’un manquement de l’éditeur.

11.2, Plafond

En tout état de cause, et pour l’ensemble des dommages confondus survenus au cours d’une même année contractuelle, la responsabilité de l’éditeur est plafonnée au plus élevé des deux montants suivants :

• le total des sommes que vous avez effectivement versées au titre de l’abonnement au cours des douze mois précédant le fait générateur ;

• [À COMPLÉTER, un montant plancher, en euros].

Pourquoi un plancher, et pourquoi il n’est pas rempli ici. Un plafond dérisoire (a fortiori un plafond nul, ce que donnerait un service gratuit) est écarté par le juge comme privant l’obligation essentielle de sa substance. Le montant doit donc être réel et proportionné, et se décide avec le juriste et l’assureur, pas ici.

11.3 : Ce que rien ne peut exclure

Les limitations ci-dessus ne s’appliquent pas :

• en cas de dol ou de faute lourde de l’éditeur (article 1231-3 du Code civil) ;

• en cas de dommage corporel ;

• dans tous les cas où la loi interdit une telle limitation.

Elles ne font pas obstacle aux droits que les personnes concernées tiennent du RGPD, qui ne peuvent être écartés par contrat.

11.4 : Votre responsabilité

Vous êtes responsable de l’exactitude des données que vous saisissez, du contrôle des propositions générées avant émission, du respect de vos obligations professionnelles, comptables et fiscales, et de la licéité des traitements que vous mettez en œuvre sur les données de vos clients.

Vous garantissez l’éditeur contre toute réclamation d’un tiers résultant d’un usage du service contraire aux présentes conditions ou à la loi.

11.5, Délai pour agir

Conformément à l’article 2254 du Code civil, toute action fondée sur les présentes doit être engagée dans un délai de douze mois à compter du jour où vous avez connu ou auriez dû connaître le fait générateur, à peine de forclusion.

ARTICLE 12 : Durée, suspension, résiliation

Le contrat est conclu pour la durée de l’abonnement souscrit et se renouvelle selon les modalités indiquées lors de la souscription.

Résiliation par vous

Vous pouvez résilier à tout moment, avec effet à la fin de la période en cours. Les sommes déjà versées au titre de la période en cours restent acquises, sauf manquement de l’éditeur.

Suspension ou résiliation par l’éditeur

L’éditeur peut suspendre l’accès, immédiatement et sans indemnité, en cas de manquement grave : notamment un usage illicite, une atteinte à la sécurité, ou un défaut de paiement persistant après mise en demeure restée sans effet pendant quinze jours.

Hors urgence ou illicéité manifeste, la suspension est précédée d’un avertissement laissant un délai raisonnable pour y remédier.

ARTICLE 13 : Récupérer vos données

Pendant toute la durée du contrat, vous pouvez exporter l’intégralité des données de votre entreprise depuis Réglages, puis Mes données, dans un format exploitable sans Cause.

À compter de la fin du contrat, vos données restent récupérables par ce moyen pendant 30 jours. Passé ce délai, elles sont supprimées, à l’exception de ce que la loi impose de conserver : notamment les pièces comptables, conservées dix ans en application de l’article L.123-22 du Code de commerce.

Aucune prestation de reprise, de conversion ou d’accompagnement à la migration n’est incluse ; elle peut faire l’objet d’un devis distinct.

ARTICLE 14 : Prix, abonnement et paiement

14.1 : Les formules

Cause est proposé par abonnement, en trois formules. Les tarifs s’entendent hors taxes ; la TVA française au taux en vigueur s’y ajoute.

Formule, Par mois, Par an, Comptes

Artisan, 39 € HT, 390 € HT, 1, salariés compris

Entreprise, 59 € HT, 590 € HT, jusqu’à 5 qui facturent

Illimité, 159 € HT, 1 590 € HT, sans limite

Ce qui se compte, et ce qui ne se compte pas. La formule Artisan est réservée à une seule personne : elle ne comprend aucun autre compte, salarié compris. Dans les formules Entreprise et Illimité, seuls comptent les comptes autorisés à établir des devis ou des factures, le propriétaire, les commerciaux et le service facturation. Les comptes « salarié », qui ne consultent que le planning, n’y sont pas comptés et ne donnent lieu à aucun supplément, quel que soit leur nombre.

Chaque formule comprend, sans limitation de nombre : les devis, les factures, la transcription des dictées et leur mise en devis, le stockage des documents et des photos, les mises à jour et l’assistance.

Ce que la formule Artisan ne comprend pas. Les formules Entreprise et Illimité comprennent en outre les absences des équipes et les retours d’intervention. La formule Artisan ne les comprend pas.

Les outils de paysage. Le plan d’arrosage automatique, le diagnostic végétal et la fiche de chantier s’ajoutent à n’importe quelle formule, dans le même abonnement, pour 6 € HT par mois ou 60 € HT par an. Aucune formule ne les comprend sans cet ajout. Un plan d’arrosage et un diagnostic végétal sont offerts une seule fois par entreprise, essai compris.

14.2 : Essai gratuit

L’abonnement est précédé d’un essai gratuit de quinze jours, un seul par entreprise, reconnue à son numéro SIREN. L’essai commence quand vous enregistrez un moyen de paiement sur la page sécurisée du prestataire de paiement (article 14.3), et l’accès au service avec lui ; rien n’est prélevé pendant l’essai. Les outils de la formule choisie sont ouverts, ainsi que la fiche de chantier ; le plan d’arrosage et le diagnostic végétal y sont offerts une fois, comme le prévoit l’article 14.1. La date et le montant du premier prélèvement vous sont indiqués avant l’enregistrement du moyen de paiement.

Vous pouvez résilier à tout moment pendant l’essai, sans frais, en touchant « Résilier » dans Réglages, Abonnement : rien ne vous est alors prélevé, et vous gardez l’accès jusqu’au terme de l’essai. Sans résiliation, l’abonnement à la formule choisie commence au terme de l’essai, avec le premier prélèvement. Sans moyen de paiement enregistré, rien n’est prélevé et aucune reconduction n’intervient : au terme d’un essai ouvert ainsi, le service passe en lecture seule, vos données restant consultables et exportables.

14.3, Paiement

Le paiement s’effectue par carte bancaire ou par prélèvement SEPA, à la souscription puis à chaque échéance, par l’intermédiaire du prestataire de paiement Stripe (Stripe Payments Europe, Limited). L’éditeur ne collecte ni ne conserve aucune donnée de carte bancaire : elles sont saisies sur les pages sécurisées du prestataire, qui en assure seul la conservation.

La facture correspondante est mise à disposition dans Réglages, puis Abonnement, à chaque échéance.

14.4 : Reconduction

L’abonnement se renouvelle par tacite reconduction pour une période identique, sauf résiliation avant l’échéance (article 12). Conformément à l’article L.215-1 du Code de la consommation, lorsque le souscripteur est une personne physique n’agissant pas pour les besoins de son activité professionnelle, l’éditeur l’informe de la faculté de ne pas reconduire, au plus tôt trois mois et au plus tard un mois avant l’échéance.

14.5 : Défaut de paiement

Un paiement refusé donne lieu à une relance. À défaut de régularisation dans un délai de quinze jours après mise en demeure, l’accès peut être suspendu (article 12), sans que les données soient supprimées pendant le délai prévu à l’article 13.

Entre professionnels, toute somme non réglée à échéance porte de plein droit intérêt au taux prévu à l’article L.441-10 du Code de commerce, et donne lieu à l’indemnité forfaitaire de recouvrement de 40 € prévue à l’article D.441-5.

14.6, Changement de formule

Le passage à une formule supérieure prend effet immédiatement. Pour un abonnement mensuel, son prix est dû en entier à la date du changement, qui devient la nouvelle date d’échéance ; la période en cours de l’ancienne formule n’est pas remboursée. Pour un abonnement annuel, seule la différence entre les prix annuels des deux formules est due à la date du changement, sans calcul au prorata, et la date d’échéance ne change pas.

Le passage d’un paiement mensuel à un paiement annuel prend effet immédiatement : le prix annuel est dû en entier à la date du changement, qui devient la nouvelle date d’échéance, et la période mensuelle en cours n’est pas remboursée.

Le passage à une formule inférieure, ou d’un paiement annuel à un paiement mensuel, prend effet à l’échéance suivante : rien n’est dû à la date du changement, et la formule en cours reste ouverte jusque-là. Si la nouvelle formule ouvre moins d’accès que l’entreprise n’en utilise, les accès en surnombre sont supprimés à cette échéance, ce dont vous êtes averti au moment du changement ; les devis et factures créés par ces accès restent à l’entreprise.

Ajouter les outils de paysage suit les règles d’un passage à une formule supérieure ; les retirer, celles d’un passage à une formule inférieure.

14.7, Révision des tarifs

L’éditeur peut réviser ses tarifs. Toute hausse est notifiée par un moyen durable au moins trente jours avant sa prise d’effet et ne s’applique qu’à compter de l’échéance suivante ; vous pouvez alors résilier sans frais avant cette date. Une période annuelle déjà réglée n’est jamais affectée en cours de route.

14.8, Droit de rétractation

Cause est destiné aux professionnels. Le droit de rétractation de quatorze jours prévu à l’article L.221-18 du Code de la consommation ne s’applique pas lorsque le souscripteur agit pour les besoins de son activité professionnelle et que son entreprise emploie plus de cinq salariés, ou lorsque l’objet du contrat entre dans le champ de son activité principale. [À COMPLÉTER, à faire confirmer : l’article L.221-3 étend la rétractation aux professionnels de cinq salariés au plus dont l’objet du contrat n’entre pas dans le champ de l’activité principale. Le doute doit se trancher en faveur de l’accorder.]

ARTICLE 15 : Modification des présentes conditions

L’éditeur peut modifier les présentes conditions. Toute modification substantielle vous est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur.

Si vous refusez la nouvelle version, vous pouvez résilier sans frais avant cette date. La poursuite de l’utilisation après l’entrée en vigueur vaut acceptation.

Chaque version est datée et numérotée ; les versions antérieures sont conservées et communiquées sur demande.

ARTICLE 16 : Force majeure

Aucune des parties ne répond d’un manquement causé par un événement de force majeure au sens de l’article 1218 du Code civil.

Sont notamment regardés comme tels, dès lors qu’ils réunissent les caractères de ce texte : les défaillances généralisées des réseaux de communication électronique ou de fourniture d’énergie, les défaillances d’un hébergeur ou d’un opérateur, les attaques informatiques d’une ampleur qui n’a pas pu être raisonnablement prévenue, les catastrophes naturelles, incendies et inondations, ainsi que les décisions d’une autorité publique faisant obstacle à l’exécution.

Si l’empêchement se prolonge au-delà de trente jours, chaque partie peut résilier de plein droit, sans indemnité.

ARTICLE 17 : Preuve

Les journaux techniques et enregistrements conservés par l’éditeur dans des conditions de nature à en garantir l’intégrité font foi entre les parties, jusqu’à preuve contraire, des connexions, des acceptations et des opérations réalisées sur le service.

ARTICLE 18 : Droit applicable et litiges

Les présentes conditions sont soumises au droit français.

En cas de différend, les parties s’efforcent d’abord de trouver une solution amiable. À défaut d’accord dans un délai de trente jours à compter de la première réclamation écrite, le litige est porté devant le tribunal de commerce du ressort du siège social de l’éditeur, y compris en cas de pluralité de défendeurs, d’appel en garantie ou de procédure d’urgence.

ARTICLE 19 : Dispositions diverses

• Nullité partielle. Si une clause est jugée nulle, non écrite ou inapplicable, elle est réputée non écrite dans cette seule mesure ; les autres conservent leur plein effet, et les parties s’efforcent de lui substituer une clause valable d’effet équivalent.

• Non-renonciation. Le fait de ne pas se prévaloir d’un manquement ne vaut pas renonciation à s’en prévaloir ultérieurement.

• Cession. Vous ne pouvez céder le contrat sans l’accord écrit de l’éditeur. L’éditeur peut le céder en cas d’opération sur son capital ou de transfert de son activité, à charge de vous en informer.

• Intégralité. Les présentes conditions, la politique de confidentialité et le contrat de sous-traitance forment l’intégralité de l’accord.

• Langue. La version française fait seule foi.
`,
  },
  {
    /**
     * **LA VERSION DU CONTRE-AUDIT, 1er décembre 2026.**
     *
     * Le contre-audit de la version 4 (30 novembre 2026, envoyé hors dépôt) a
     * trouvé un contrat qui ne pouvait pas engager tel quel : des notes de
     * rédaction acceptées comme des clauses (« le doute doit se trancher en
     * faveur de l'accorder », « se décide avec le juriste, pas ici »), un
     * plafond nul pour un client en essai, une rétractation accordée a
     * contrario à presque tous les artisans, une clause de tribunal sans effet
     * contre un non-commerçant (article 48 du code de procédure civile), un
     * délai pour agir qui visait aussi le prix d'un abonnement (article 2254,
     * alinéa 3, du code civil).
     *
     * **Ses décisions du 30 novembre et du 1er décembre 2026** : la fiche de
     * chantier n'est ouverte pendant l'essai qu'avec l'option Paysage (14.2) ;
     * au départ, l'artisan choisit de garder ses factures dix ans ou de les
     * effacer, et sans réponse on garde (13, planche
     * `appli/soignee/garder-ses-factures.html`).
     *
     * **Deux [À COMPLÉTER] restent, et c'est délibéré** : le téléphone de
     * Scaleway (introuvable sur ses mentions légales) et le contrat de
     * sous-traitance, à faire rédiger par un juriste. Les remplir au plausible
     * ferait accepter ce qui n'existe pas. **Cette version ne doit donc pas
     * s'imposer à de vrais artisans avant ce contrat** (`TODO.md`).
     *
     * Texte déduit de la page publiée (`scripts/generer-version-legale.ts`).
     * `enVigueurLe` : le jour de la version 4, plus de trente jours après sa
     * publication ; la version 4 n'a engagé personne en production.
     */
    type: "cgu",
    version: "5",
    titre: "Conditions générales d'utilisation",
    resume:
      "Ce que Cause fait, ce qu'il ne fait pas, vos données, et le prix de l'abonnement.",
    acceptationRequise: true,
    enVigueurLe: "2027-01-04",
    contenu: `ARTICLE 1 : Qui édite Cause

Cause est édité par :

Éditeur : Florian Martins, entrepreneur individuel, sous le nom commercial Cause

Forme juridique : Entreprise individuelle (micro-entreprise)

Adresse : 10 rue Denfert Rochereau, 78200 Mantes-la-Jolie

RCS et numéro SIREN : RCS Versailles 133 027 037

Numéro de TVA intracommunautaire : FR37133027037

Directeur de la publication : Florian Martins

Téléphone : 06 79 98 45 14

Contact : florian.martins0978@laposte.net

Hébergeur : Scaleway SAS, 8 rue de la Ville-l’Évêque, 75008 Paris, RCS Paris 433 115 904, téléphone [À COMPLÉTER]

ARTICLE 2 : Ce que ce document engage

Les présentes conditions régissent l’accès à Cause et son utilisation. Elles forment un contrat entre l’éditeur et vous, professionnel agissant dans le cadre de votre activité. Cause n’est pas destiné aux consommateurs.

Vous les acceptez par un geste exprès lors de la création de votre compte. Si vous n’en acceptez pas un point, n’utilisez pas le service.

Si vous créez un compte pour le compte d’une entreprise, vous déclarez avoir le pouvoir de l’engager.

Deux documents s’y ajoutent et en font partie intégrante :

• la politique de confidentialité ;

• le contrat de sous-traitance au sens de l’article 28 du RGPD, qui régit les données de vos clients : [À COMPLÉTER : document distinct, à faire rédiger].

ARTICLE 3 : Ce que Cause fait, et ce qu’il ne fait pas

Cause est un outil d’aide à la préparation du travail administratif d’un artisan : transcription d’une note dictée, rédaction de propositions de lignes de devis, planning, préparation de factures et de relevés de TVA, et outils de métier (plan d’arrosage, diagnostic végétal, fiche de chantier), selon la formule souscrite (article 14).

Ce que Cause n’est pas

• Cause n’est pas un logiciel de comptabilité, et ne se substitue à aucune obligation comptable, fiscale ou déclarative. Il prépare des éléments destinés à être transmis aux outils et aux professionnels dont c’est le métier.

• Cause ne fournit aucun conseil comptable, fiscal, juridique, technique ou d’assurance.

• Cause n’émet aucun document en votre nom sans votre geste. Aucun devis, aucune facture, aucun envoi ne part sans que vous l’ayez validé.

• Cause n’est pas une plateforme agréée de facturation électronique. La transmission de vos factures électroniques passe par la plateforme agréée que vous y reliez.

Les outils de métier sont des aides au dimensionnement

Les calculs de métier, en particulier le plan d’arrosage, sont des aides à la décision fondées sur les informations que vous saisissez. Ils ne constituent ni une étude d’exécution, ni une note de calcul opposable, ni un document de conception au sens des règles de l’art.

Vous demeurez seul responsable du dimensionnement, du choix du matériel, de la conformité de l’installation et de sa mise en œuvre. Il vous appartient de vérifier chaque valeur avant d’engager un chantier. Cause signale à l’écran ce qu’il n’a pas pu calculer ; l’absence de réserve ne vaut pas garantie d’exactitude.

Le diagnostic végétal est une aide à l’identification, fondée sur des fiches publiques dont la source est citée. Il ne constitue pas un conseil à l’utilisation de produits phytopharmaceutiques.

ARTICLE 4 : L’assistance par intelligence artificielle

Cause utilise des modèles d’intelligence artificielle fournis par des tiers pour transcrire vos dictées, en extraire des informations et proposer des lignes de devis.

L’intelligence artificielle prépare ; vous décidez.

Tout résultat produit par ces modèles est une proposition, susceptible d’être inexacte, incomplète ou inadaptée. Vous vous engagez à la relire et à la corriger avant tout usage. Vous demeurez seul auteur et seul responsable des devis, factures, prix, durées, quantités et documents que vous émettez à partir de Cause, ainsi que de leur conformité.

L’éditeur ne garantit ni l’exactitude, ni la pertinence, ni la complétude des propositions générées, et n’est pas responsable des conséquences d’un contenu généré que vous auriez validé sans vérification.

Vous êtes informé que le contenu de vos dictées, les informations de vos chantiers et de vos clients que vous consultez avec l’assistant, ainsi que les images et documents que vous lui faites lire, sont transmis aux fournisseurs listés dans la politique de confidentialité. Ne dictez pas d’information que vous ne souhaitez pas voir transmise à ces fournisseurs, notamment des données sensibles au sens de l’article 9 du RGPD (santé, situation familiale, opinions).

ARTICLE 5 : Votre compte et vos accès

• Vous vous engagez à fournir des informations exactes et à les tenir à jour.

• Vos identifiants sont personnels et confidentiels. Vous êtes responsable de leur conservation et de tout usage fait depuis votre compte.

• Vous informez l’éditeur sans délai de toute utilisation non autorisée dont vous auriez connaissance.

• En tant que titulaire du compte de l’entreprise, vous créez et supprimez les accès de vos collaborateurs et vous êtes responsable de leurs agissements sur le service, ainsi que du retrait d’un accès devenu inutile.

ARTICLE 6 : Ce que vous vous engagez à ne pas faire

• utiliser Cause à des fins illicites, ou en violation des droits d’un tiers ;

• y verser des contenus dont vous n’avez pas le droit de disposer ;

• tenter d’accéder aux données d’une autre entreprise, contourner une mesure de sécurité, ou éprouver la résistance du service sans autorisation écrite préalable ;

• procéder à une extraction massive ou automatisée des données du service, hors la fonction d’export prévue aux articles 10 et 13 ;

• décompiler ou désassembler le service, hors les cas prévus par l’article L.122-6-1 du Code de la propriété intellectuelle ;

• revendre, sous-licencier ou mettre le service à disposition d’un tiers sans autorisation écrite ;

• soumettre au service des volumes manifestement disproportionnés au regard d’un usage professionnel normal.

ARTICLE 7 : Vos contenus vous appartiennent

Vous demeurez propriétaire de tout ce que vous versez dans Cause : clients, chantiers, dictées, photos, prix, devis et factures.

Vous concédez à l’éditeur une licence non exclusive, limitée à la durée du contrat et strictement nécessaire à l’exécution du service : héberger, afficher, sauvegarder, transmettre aux sous-traitants listés, et générer les documents que vous demandez.

Aucun autre usage. L’éditeur n’exploite pas vos contenus à des fins commerciales, publicitaires, statistiques nominatives, ni pour entraîner des modèles d’intelligence artificielle.

Le service lui-même (son code, son interface, ses bases de connaissances métier) reste la propriété exclusive de l’éditeur. Ces conditions ne vous en cèdent aucun droit.

ARTICLE 8 : Données personnelles

Deux relations distinctes, qu’il ne faut pas confondre :

Données concernées, Rôle de l’éditeur, Votre rôle

Votre compte, votre entreprise, votre abonnement, Responsable de traitement, Personne concernée

Les données de vos clients, nom, adresse, téléphone, chantiers, devis, Sous-traitant, Responsable de traitement

Pour la seconde relation, l’article 28 du RGPD impose un contrat de sous-traitance écrit, distinct des présentes conditions. Il précise la liste des sous-traitants ultérieurs, que vous autorisez en l’acceptant, et dont tout changement vous est notifié avec un délai pour vous y opposer.

Le détail est dans la politique de confidentialité.

ARTICLE 9 : Disponibilité du service

L’éditeur est tenu d’une obligation de moyens quant à la disponibilité et au bon fonctionnement de Cause.

Aucun taux de disponibilité n’est garanti en l’absence de convention de service (SLA) souscrite séparément. Le service peut être interrompu, notamment :

• pour maintenance, corrective ou évolutive ;

• du fait d’un hébergeur, d’un opérateur, d’un fournisseur d’intelligence artificielle ou de tout autre tiers ;

• du fait de votre propre connexion, de votre matériel ou de votre configuration ;

• en cas de force majeure (article 16).

Les fonctions faisant appel à l’intelligence artificielle dépendent de services tiers : leur indisponibilité, leur lenteur ou leur modification échappent au contrôle de l’éditeur.

L’éditeur peut faire évoluer le service, en modifier ou en retirer des fonctions. Si un retrait affecte substantiellement l’usage que vous en faites, vous pouvez résilier sans frais dans les conditions de l’article 12.

ARTICLE 10 : Sauvegarde et perte de données

L’essentiel en une phrase.

Cause met en œuvre des moyens raisonnables pour conserver vos données, mais il vous appartient d’en conserver votre propre copie : et le service vous en donne le moyen à tout moment.

Ce que l’éditeur s’engage à faire

L’éditeur met en œuvre les moyens techniques raisonnables, conformes à l’état de l’art, pour préserver l’intégrité et la disponibilité de vos données : cloisonnement des entreprises appliqué au niveau de la base de données, empreintes des mots de passe, en-têtes de sécurité, limitation de débit, et procédures de sauvegarde et de restauration documentées.

Il s’agit d’une obligation de moyens, non d’une obligation de résultat.

Ce que vous vous engagez à faire

Cause met à votre disposition, en permanence et sans frais, une fonction d’export de l’ensemble des données de votre entreprise, dans un fichier qui s’ouvre sans Cause : Réglages, puis Mes données.

Vous vous engagez à en faire usage régulièrement et à conserver ces copies sur un support dont vous avez la maîtrise. Cette copie est votre sauvegarde de référence.

Ce qui en découle

En cas de perte, d’altération ou d’indisponibilité de données, l’intervention de l’éditeur consiste à rétablir le service et restaurer les données à partir de ses dernières sauvegardes disponibles. Vous acceptez que cette restauration puisse comporter une perte portant sur la période séparant l’incident de la dernière sauvegarde exploitable.

L’éditeur n’est pas responsable des pertes de données résultant :

• d’une suppression, d’une modification ou d’une manipulation effectuée depuis votre compte ou celui d’un de vos collaborateurs ;

• d’un défaut de conservation de vos propres exports ;

• de la perte, du partage ou de la compromission de vos identifiants ;

• du fait d’un tiers (hébergeur, opérateur, fournisseur) ou d’un acte de malveillance dirigé contre ces tiers ;

• d’une cause de force majeure.

Les durées de conservation applicables, y compris les suppressions automatiques et les conservations imposées par la loi, figurent dans la politique de confidentialité.

ARTICLE 11 : Responsabilité

11.1, Dommages exclus

La responsabilité de l’éditeur ne peut être engagée au titre des dommages indirects, notamment : perte d’exploitation, perte de chiffre d’affaires, de bénéfice, de marge ou d’économies escomptées, perte de clientèle ou de chance, perte de commande, atteinte à l’image ou à la réputation, ainsi que toute action dirigée contre vous par un tiers, dès lors que ces préjudices ne sont pas la suite immédiate et directe d’un manquement de l’éditeur.

11.2, Plafond

En tout état de cause, et pour l’ensemble des dommages confondus survenus au cours d’une même année contractuelle, la responsabilité de l’éditeur est plafonnée au plus élevé des deux montants suivants :

• le total des sommes que vous avez effectivement versées au titre de l’abonnement au cours des douze mois précédant le fait générateur ;

• le prix annuel hors taxes, en vigueur à cette date, de la formule et des options souscrites ou, pendant l’essai, choisies.

11.3 : Ce que rien ne peut exclure

Les limitations ci-dessus ne s’appliquent pas :

• en cas de dol ou de faute lourde de l’éditeur (article 1231-3 du Code civil) ;

• en cas de dommage corporel ;

• dans tous les cas où la loi interdit une telle limitation.

Elles ne font pas obstacle aux droits que les personnes concernées tiennent du RGPD, qui ne peuvent être écartés par contrat.

11.4 : Votre responsabilité

Vous êtes responsable de l’exactitude des données que vous saisissez, du contrôle des propositions générées avant émission, du respect de vos obligations professionnelles, comptables et fiscales, et de la licéité des traitements que vous mettez en œuvre sur les données de vos clients.

Vous garantissez l’éditeur contre toute réclamation d’un tiers résultant d’un usage du service contraire aux présentes conditions ou à la loi.

11.5, Délai pour agir

Conformément à l’article 2254 du Code civil, toute action en responsabilité fondée sur les présentes se prescrit par un an à compter du jour où son titulaire a connu ou aurait dû connaître les faits lui permettant de l’exercer. Ce délai ne s’applique pas aux actions en paiement ou en remboursement du prix de l’abonnement.

ARTICLE 12 : Durée, suspension, résiliation

Le contrat est conclu pour la durée de l’abonnement souscrit et se renouvelle selon les modalités indiquées lors de la souscription.

Résiliation par vous

Vous pouvez résilier à tout moment, avec effet à la fin de la période en cours. Les sommes déjà versées au titre de la période en cours restent acquises, sauf manquement de l’éditeur. La résiliation, comme la fermeture de votre compte, entraîne le sort de vos données prévu à l’article 13.

Suspension ou résiliation par l’éditeur

L’éditeur peut suspendre l’accès, immédiatement et sans indemnité, en cas de manquement grave : notamment un usage illicite, une atteinte à la sécurité, ou un défaut de paiement persistant après mise en demeure restée sans effet pendant quinze jours.

Hors urgence ou illicéité manifeste, la suspension est précédée d’un avertissement laissant un délai raisonnable pour y remédier.

L’éditeur peut résilier le contrat si un manquement grave n’est pas réparé dans les trente jours d’une mise en demeure. Toute suspension ou résiliation par l’éditeur vous est motivée par écrit.

ARTICLE 13 : Récupérer vos données

Pendant toute la durée du contrat, vous pouvez exporter l’intégralité des données de votre entreprise depuis Réglages, puis Mes données, dans un format exploitable sans Cause.

Vous pouvez à tout moment demander à récupérer vos données ou à passer chez un autre fournisseur. Le préavis est celui de la résiliation (article 12), et ne dépasse jamais deux mois. L’export comprend l’ensemble des données de votre entreprise, listées dans le fichier LISEZ-MOI de l’archive, dans un format structuré, couramment utilisé et lisible par machine, sans frais.

À compter de la fin du contrat, vos données restent consultables et exportables pendant 30 jours. Passé ce délai, elles sont effacées, à l’exception de vos factures, avoirs, devis et contrats acceptés, de leurs documents, ainsi que des fiches des clients et chantiers qui les portent.

Vos factures après votre départ

Quand vous résiliez ou fermez votre compte, vous choisissez de garder ces pièces ou de les effacer. Votre réponse est enregistrée, avec sa date.

• Si vous choisissez de les garder, ou si le contrat prend fin sans que vous ayez répondu, elles sont conservées dix ans à compter de leur date, sur votre instruction donnée par l’acceptation des présentes, et restent consultables en lecture seule avec votre mot de passe. Au terme de ces dix ans, elles sont effacées.

• Si vous choisissez de les effacer, elles le sont avec le reste, au terme des trente jours. Il vous appartient d’en avoir conservé votre copie.

Vous pouvez demander à tout moment l’effacement anticipé de ces pièces. Vous restez seul tenu de vos propres obligations de conservation. L’effacement vous est confirmé.

Les factures d’abonnement que l’éditeur vous adresse sont conservées par lui dix ans, pour son propre compte.

ARTICLE 14 : Prix, abonnement et paiement

14.1 : Les formules

Cause est proposé par abonnement, en trois formules. Les tarifs s’entendent hors taxes ; la TVA française au taux en vigueur s’y ajoute.

Formule, Par mois, Par an, Comptes

Artisan, 39 € HT, 390 € HT, 1, salariés compris

Entreprise, 59 € HT, 590 € HT, jusqu’à 5 qui facturent

Illimité, 159 € HT, 1 590 € HT, sans limite

Ce qui se compte, et ce qui ne se compte pas. La formule Artisan est réservée à une seule personne : elle ne comprend aucun autre compte, salarié compris. Dans les formules Entreprise et Illimité, seuls comptent les comptes autorisés à établir des devis ou des factures, le propriétaire, les commerciaux et le service facturation. Les comptes « salarié », qui ne consultent que le planning, n’y sont pas comptés et ne donnent lieu à aucun supplément, quel que soit leur nombre.

Chaque formule comprend, sans limitation de nombre : les devis, les factures, la transcription des dictées et leur mise en devis, le stockage des documents et des photos, les mises à jour et l’assistance.

Ce que la formule Artisan ne comprend pas. Les formules Entreprise et Illimité comprennent en outre les absences des équipes et les retours d’intervention. La formule Artisan ne les comprend pas.

Les outils de paysage. Le plan d’arrosage automatique, le diagnostic végétal et la fiche de chantier s’ajoutent à n’importe quelle formule, dans le même abonnement, pour 6 € HT par mois ou 60 € HT par an. Aucune formule ne les comprend sans cet ajout. Un plan d’arrosage et un diagnostic végétal sont offerts une seule fois par entreprise, essai compris.

14.2 : Essai gratuit

L’abonnement est précédé d’un essai gratuit de quinze jours, un seul par entreprise, reconnue à son numéro SIREN. L’essai commence quand vous enregistrez un moyen de paiement sur la page sécurisée du prestataire de paiement (article 14.3), et l’accès au service avec lui ; rien n’est prélevé pendant l’essai. Les outils de la formule et des options choisies sont ouverts ; le plan d’arrosage et le diagnostic végétal y sont offerts une fois, comme le prévoit l’article 14.1. La date et le montant du premier prélèvement vous sont indiqués avant l’enregistrement du moyen de paiement.

Vous pouvez résilier à tout moment pendant l’essai, sans frais, en touchant « Résilier » dans Réglages, Abonnement : rien ne vous est alors prélevé, et vous gardez l’accès jusqu’au terme de l’essai. Sans résiliation, l’abonnement à la formule choisie commence au terme de l’essai, avec le premier prélèvement. Sans moyen de paiement enregistré, rien n’est prélevé et aucune reconduction n’intervient : au terme d’un essai ouvert ainsi, le service passe en lecture seule, vos données restant consultables et exportables.

14.3, Paiement

Le paiement s’effectue par carte bancaire ou par prélèvement SEPA, à la souscription puis à chaque échéance, par l’intermédiaire du prestataire de paiement Stripe (Stripe Payments Europe, Limited). L’éditeur ne collecte ni ne conserve aucune donnée de carte bancaire : elles sont saisies sur les pages sécurisées du prestataire, qui en assure seul la conservation.

La facture correspondante est mise à disposition dans Réglages, puis Abonnement, à chaque échéance.

14.4 : Reconduction

L’abonnement se renouvelle par tacite reconduction pour une période identique, sauf résiliation avant l’échéance (article 12).

14.5 : Défaut de paiement

Un paiement refusé donne lieu à une relance. À défaut de régularisation dans un délai de quinze jours après mise en demeure, l’accès peut être suspendu (article 12), sans que les données soient supprimées pendant le délai prévu à l’article 13.

Entre professionnels, toute somme non réglée à échéance porte de plein droit intérêt au taux prévu à l’article L.441-10 du Code de commerce, et donne lieu à l’indemnité forfaitaire de recouvrement de 40 € prévue à l’article D.441-5.

14.6, Changement de formule

Le passage à une formule supérieure prend effet immédiatement. Pour un abonnement mensuel, son prix est dû en entier à la date du changement, qui devient la nouvelle date d’échéance ; la période en cours de l’ancienne formule n’est pas remboursée. Pour un abonnement annuel, seule la différence entre les prix annuels des deux formules est due à la date du changement, sans calcul au prorata, et la date d’échéance ne change pas.

Le passage d’un paiement mensuel à un paiement annuel prend effet immédiatement : le prix annuel est dû en entier à la date du changement, qui devient la nouvelle date d’échéance, et la période mensuelle en cours n’est pas remboursée.

Le passage à une formule inférieure, ou d’un paiement annuel à un paiement mensuel, prend effet à l’échéance suivante : rien n’est dû à la date du changement, et la formule en cours reste ouverte jusque-là. Si la nouvelle formule ouvre moins d’accès que l’entreprise n’en utilise, les accès en surnombre sont supprimés à cette échéance, ce dont vous êtes averti au moment du changement ; les devis et factures créés par ces accès restent à l’entreprise.

Ajouter les outils de paysage suit les règles d’un passage à une formule supérieure ; les retirer, celles d’un passage à une formule inférieure.

14.7, Révision des tarifs

L’éditeur peut réviser ses tarifs. Toute hausse est notifiée par un moyen durable au moins trente jours avant sa prise d’effet et ne s’applique qu’à compter de l’échéance suivante ; vous pouvez alors résilier sans frais avant cette date. Une période annuelle déjà réglée n’est jamais affectée en cours de route.

14.8, Droit de rétractation

Cause est souscrit en ligne, entre professionnels : ce contrat à distance n’ouvre pas le droit de rétractation prévu par le Code de la consommation. L’essai gratuit de l’article 14.2 permet de renoncer sans frais pendant quinze jours.

Si votre abonnement est conclu hors établissement au sens de l’article L.221-1 du Code de la consommation (par exemple lors d’une démonstration chez vous), que votre entreprise emploie cinq salariés au plus et que Cause n’entre pas dans le champ de votre activité principale, vous disposez d’un délai de quatorze jours pour vous rétracter, conformément aux articles L.221-3 et L.221-18 du même code, en le notifiant à l’adresse de l’article 1.

ARTICLE 15 : Modification des présentes conditions

L’éditeur peut modifier les présentes conditions. Toute modification substantielle vous est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur.

La nouvelle version vous est présentée à votre connexion, et son acceptation se fait par un geste exprès. Si vous la refusez, l’abonnement est résilié et la part non utilisée de la période en cours vous est remboursée.

Chaque version est datée et numérotée ; les versions antérieures sont conservées et communiquées sur demande.

ARTICLE 16 : Force majeure

Aucune des parties ne répond d’un manquement causé par un événement de force majeure au sens de l’article 1218 du Code civil.

Sont notamment regardés comme tels, dès lors qu’ils réunissent les caractères de ce texte : les défaillances généralisées des réseaux de communication électronique ou de fourniture d’énergie, les défaillances d’un hébergeur ou d’un opérateur, les attaques informatiques d’une ampleur qui n’a pas pu être raisonnablement prévenue, les catastrophes naturelles, incendies et inondations, ainsi que les décisions d’une autorité publique faisant obstacle à l’exécution.

Si l’empêchement se prolonge au-delà de trente jours, chaque partie peut résilier de plein droit, sans indemnité.

ARTICLE 17 : Preuve

Les journaux techniques et enregistrements conservés par l’éditeur dans des conditions de nature à en garantir l’intégrité font foi entre les parties, jusqu’à preuve contraire, des connexions, des acceptations et des opérations réalisées sur le service.

ARTICLE 18 : Droit applicable et litiges

Les présentes conditions sont soumises au droit français.

En cas de différend, les parties s’efforcent d’abord de trouver une solution amiable. À défaut d’accord dans un délai de trente jours à compter de la première réclamation écrite : si vous avez la qualité de commerçant, le litige est porté devant la juridiction consulaire du ressort du siège de l’éditeur (tribunal de commerce ou tribunal des activités économiques de Versailles), y compris en cas de pluralité de défendeurs ou d’appel en garantie ; dans les autres cas, la juridiction compétente est déterminée selon les règles de droit commun.

ARTICLE 19 : Dispositions diverses

• Nullité partielle. Si une clause est jugée nulle, non écrite ou inapplicable, elle est réputée non écrite dans cette seule mesure ; les autres conservent leur plein effet, et les parties s’efforcent de lui substituer une clause valable d’effet équivalent.

• Non-renonciation. Le fait de ne pas se prévaloir d’un manquement ne vaut pas renonciation à s’en prévaloir ultérieurement.

• Cession. Vous ne pouvez céder le contrat sans l’accord écrit de l’éditeur. L’éditeur peut le céder en cas d’opération sur son capital ou de transfert de son activité, à charge de vous en informer.

• Intégralité. Les présentes conditions, la politique de confidentialité et le contrat de sous-traitance forment l’intégralité de l’accord.

• Langue. La version française fait seule foi.
`,
  },
  {
    /**
     * **L'ADRESSE DE CAUSE, 4 décembre 2026.** Sa décision : *« l'adresse
     * contact@cause.fr est désormais en ligne, c'est l'adresse qui sera
     * utilisée par défaut pour tout ce qui a à faire avec l'application »*.
     * Seule la ligne « Contact » de l'article 1 change depuis la version 5 ;
     * une version acceptée ne se réécrit pas, d'où une version neuve.
     *
     * `enVigueurLe` : celui de la version 5, qui n'a engagé personne et
     * reste à plus de trente jours. Les deux [À COMPLÉTER] de la version 5
     * restent, et la même réserve avec eux : pas de vrais artisans avant le
     * contrat de sous-traitance (`TODO.md`).
     */
    type: "cgu",
    version: "6",
    titre: "Conditions générales d'utilisation",
    resume:
      "Ce que Cause fait, ce qu'il ne fait pas, vos données, et le prix de l'abonnement.",
    acceptationRequise: true,
    enVigueurLe: "2027-01-04",
    contenu: `ARTICLE 1 : Qui édite Cause

Cause est édité par :

Éditeur : Florian Martins, entrepreneur individuel, sous le nom commercial Cause

Forme juridique : Entreprise individuelle (micro-entreprise)

Adresse : 10 rue Denfert Rochereau, 78200 Mantes-la-Jolie

RCS et numéro SIREN : RCS Versailles 133 027 037

Numéro de TVA intracommunautaire : FR37133027037

Directeur de la publication : Florian Martins

Téléphone : 06 79 98 45 14

Contact : contact@cause.fr

Hébergeur : Scaleway SAS, 8 rue de la Ville-l’Évêque, 75008 Paris, RCS Paris 433 115 904, téléphone [À COMPLÉTER]

ARTICLE 2 : Ce que ce document engage

Les présentes conditions régissent l’accès à Cause et son utilisation. Elles forment un contrat entre l’éditeur et vous, professionnel agissant dans le cadre de votre activité. Cause n’est pas destiné aux consommateurs.

Vous les acceptez par un geste exprès lors de la création de votre compte. Si vous n’en acceptez pas un point, n’utilisez pas le service.

Si vous créez un compte pour le compte d’une entreprise, vous déclarez avoir le pouvoir de l’engager.

Deux documents s’y ajoutent et en font partie intégrante :

• la politique de confidentialité ;

• le contrat de sous-traitance au sens de l’article 28 du RGPD, qui régit les données de vos clients : [À COMPLÉTER : document distinct, à faire rédiger].

ARTICLE 3 : Ce que Cause fait, et ce qu’il ne fait pas

Cause est un outil d’aide à la préparation du travail administratif d’un artisan : transcription d’une note dictée, rédaction de propositions de lignes de devis, planning, préparation de factures et de relevés de TVA, et outils de métier (plan d’arrosage, diagnostic végétal, fiche de chantier), selon la formule souscrite (article 14).

Ce que Cause n’est pas

• Cause n’est pas un logiciel de comptabilité, et ne se substitue à aucune obligation comptable, fiscale ou déclarative. Il prépare des éléments destinés à être transmis aux outils et aux professionnels dont c’est le métier.

• Cause ne fournit aucun conseil comptable, fiscal, juridique, technique ou d’assurance.

• Cause n’émet aucun document en votre nom sans votre geste. Aucun devis, aucune facture, aucun envoi ne part sans que vous l’ayez validé.

• Cause n’est pas une plateforme agréée de facturation électronique. La transmission de vos factures électroniques passe par la plateforme agréée que vous y reliez.

Les outils de métier sont des aides au dimensionnement

Les calculs de métier, en particulier le plan d’arrosage, sont des aides à la décision fondées sur les informations que vous saisissez. Ils ne constituent ni une étude d’exécution, ni une note de calcul opposable, ni un document de conception au sens des règles de l’art.

Vous demeurez seul responsable du dimensionnement, du choix du matériel, de la conformité de l’installation et de sa mise en œuvre. Il vous appartient de vérifier chaque valeur avant d’engager un chantier. Cause signale à l’écran ce qu’il n’a pas pu calculer ; l’absence de réserve ne vaut pas garantie d’exactitude.

Le diagnostic végétal est une aide à l’identification, fondée sur des fiches publiques dont la source est citée. Il ne constitue pas un conseil à l’utilisation de produits phytopharmaceutiques.

ARTICLE 4 : L’assistance par intelligence artificielle

Cause utilise des modèles d’intelligence artificielle fournis par des tiers pour transcrire vos dictées, en extraire des informations et proposer des lignes de devis.

L’intelligence artificielle prépare ; vous décidez.

Tout résultat produit par ces modèles est une proposition, susceptible d’être inexacte, incomplète ou inadaptée. Vous vous engagez à la relire et à la corriger avant tout usage. Vous demeurez seul auteur et seul responsable des devis, factures, prix, durées, quantités et documents que vous émettez à partir de Cause, ainsi que de leur conformité.

L’éditeur ne garantit ni l’exactitude, ni la pertinence, ni la complétude des propositions générées, et n’est pas responsable des conséquences d’un contenu généré que vous auriez validé sans vérification.

Vous êtes informé que le contenu de vos dictées, les informations de vos chantiers et de vos clients que vous consultez avec l’assistant, ainsi que les images et documents que vous lui faites lire, sont transmis aux fournisseurs listés dans la politique de confidentialité. Ne dictez pas d’information que vous ne souhaitez pas voir transmise à ces fournisseurs, notamment des données sensibles au sens de l’article 9 du RGPD (santé, situation familiale, opinions).

ARTICLE 5 : Votre compte et vos accès

• Vous vous engagez à fournir des informations exactes et à les tenir à jour.

• Vos identifiants sont personnels et confidentiels. Vous êtes responsable de leur conservation et de tout usage fait depuis votre compte.

• Vous informez l’éditeur sans délai de toute utilisation non autorisée dont vous auriez connaissance.

• En tant que titulaire du compte de l’entreprise, vous créez et supprimez les accès de vos collaborateurs et vous êtes responsable de leurs agissements sur le service, ainsi que du retrait d’un accès devenu inutile.

ARTICLE 6 : Ce que vous vous engagez à ne pas faire

• utiliser Cause à des fins illicites, ou en violation des droits d’un tiers ;

• y verser des contenus dont vous n’avez pas le droit de disposer ;

• tenter d’accéder aux données d’une autre entreprise, contourner une mesure de sécurité, ou éprouver la résistance du service sans autorisation écrite préalable ;

• procéder à une extraction massive ou automatisée des données du service, hors la fonction d’export prévue aux articles 10 et 13 ;

• décompiler ou désassembler le service, hors les cas prévus par l’article L.122-6-1 du Code de la propriété intellectuelle ;

• revendre, sous-licencier ou mettre le service à disposition d’un tiers sans autorisation écrite ;

• soumettre au service des volumes manifestement disproportionnés au regard d’un usage professionnel normal.

ARTICLE 7 : Vos contenus vous appartiennent

Vous demeurez propriétaire de tout ce que vous versez dans Cause : clients, chantiers, dictées, photos, prix, devis et factures.

Vous concédez à l’éditeur une licence non exclusive, limitée à la durée du contrat et strictement nécessaire à l’exécution du service : héberger, afficher, sauvegarder, transmettre aux sous-traitants listés, et générer les documents que vous demandez.

Aucun autre usage. L’éditeur n’exploite pas vos contenus à des fins commerciales, publicitaires, statistiques nominatives, ni pour entraîner des modèles d’intelligence artificielle.

Le service lui-même (son code, son interface, ses bases de connaissances métier) reste la propriété exclusive de l’éditeur. Ces conditions ne vous en cèdent aucun droit.

ARTICLE 8 : Données personnelles

Deux relations distinctes, qu’il ne faut pas confondre :

Données concernées, Rôle de l’éditeur, Votre rôle

Votre compte, votre entreprise, votre abonnement, Responsable de traitement, Personne concernée

Les données de vos clients, nom, adresse, téléphone, chantiers, devis, Sous-traitant, Responsable de traitement

Pour la seconde relation, l’article 28 du RGPD impose un contrat de sous-traitance écrit, distinct des présentes conditions. Il précise la liste des sous-traitants ultérieurs, que vous autorisez en l’acceptant, et dont tout changement vous est notifié avec un délai pour vous y opposer.

Le détail est dans la politique de confidentialité.

ARTICLE 9 : Disponibilité du service

L’éditeur est tenu d’une obligation de moyens quant à la disponibilité et au bon fonctionnement de Cause.

Aucun taux de disponibilité n’est garanti en l’absence de convention de service (SLA) souscrite séparément. Le service peut être interrompu, notamment :

• pour maintenance, corrective ou évolutive ;

• du fait d’un hébergeur, d’un opérateur, d’un fournisseur d’intelligence artificielle ou de tout autre tiers ;

• du fait de votre propre connexion, de votre matériel ou de votre configuration ;

• en cas de force majeure (article 16).

Les fonctions faisant appel à l’intelligence artificielle dépendent de services tiers : leur indisponibilité, leur lenteur ou leur modification échappent au contrôle de l’éditeur.

L’éditeur peut faire évoluer le service, en modifier ou en retirer des fonctions. Si un retrait affecte substantiellement l’usage que vous en faites, vous pouvez résilier sans frais dans les conditions de l’article 12.

ARTICLE 10 : Sauvegarde et perte de données

L’essentiel en une phrase.

Cause met en œuvre des moyens raisonnables pour conserver vos données, mais il vous appartient d’en conserver votre propre copie : et le service vous en donne le moyen à tout moment.

Ce que l’éditeur s’engage à faire

L’éditeur met en œuvre les moyens techniques raisonnables, conformes à l’état de l’art, pour préserver l’intégrité et la disponibilité de vos données : cloisonnement des entreprises appliqué au niveau de la base de données, empreintes des mots de passe, en-têtes de sécurité, limitation de débit, et procédures de sauvegarde et de restauration documentées.

Il s’agit d’une obligation de moyens, non d’une obligation de résultat.

Ce que vous vous engagez à faire

Cause met à votre disposition, en permanence et sans frais, une fonction d’export de l’ensemble des données de votre entreprise, dans un fichier qui s’ouvre sans Cause : Réglages, puis Mes données.

Vous vous engagez à en faire usage régulièrement et à conserver ces copies sur un support dont vous avez la maîtrise. Cette copie est votre sauvegarde de référence.

Ce qui en découle

En cas de perte, d’altération ou d’indisponibilité de données, l’intervention de l’éditeur consiste à rétablir le service et restaurer les données à partir de ses dernières sauvegardes disponibles. Vous acceptez que cette restauration puisse comporter une perte portant sur la période séparant l’incident de la dernière sauvegarde exploitable.

L’éditeur n’est pas responsable des pertes de données résultant :

• d’une suppression, d’une modification ou d’une manipulation effectuée depuis votre compte ou celui d’un de vos collaborateurs ;

• d’un défaut de conservation de vos propres exports ;

• de la perte, du partage ou de la compromission de vos identifiants ;

• du fait d’un tiers (hébergeur, opérateur, fournisseur) ou d’un acte de malveillance dirigé contre ces tiers ;

• d’une cause de force majeure.

Les durées de conservation applicables, y compris les suppressions automatiques et les conservations imposées par la loi, figurent dans la politique de confidentialité.

ARTICLE 11 : Responsabilité

11.1, Dommages exclus

La responsabilité de l’éditeur ne peut être engagée au titre des dommages indirects, notamment : perte d’exploitation, perte de chiffre d’affaires, de bénéfice, de marge ou d’économies escomptées, perte de clientèle ou de chance, perte de commande, atteinte à l’image ou à la réputation, ainsi que toute action dirigée contre vous par un tiers, dès lors que ces préjudices ne sont pas la suite immédiate et directe d’un manquement de l’éditeur.

11.2, Plafond

En tout état de cause, et pour l’ensemble des dommages confondus survenus au cours d’une même année contractuelle, la responsabilité de l’éditeur est plafonnée au plus élevé des deux montants suivants :

• le total des sommes que vous avez effectivement versées au titre de l’abonnement au cours des douze mois précédant le fait générateur ;

• le prix annuel hors taxes, en vigueur à cette date, de la formule et des options souscrites ou, pendant l’essai, choisies.

11.3 : Ce que rien ne peut exclure

Les limitations ci-dessus ne s’appliquent pas :

• en cas de dol ou de faute lourde de l’éditeur (article 1231-3 du Code civil) ;

• en cas de dommage corporel ;

• dans tous les cas où la loi interdit une telle limitation.

Elles ne font pas obstacle aux droits que les personnes concernées tiennent du RGPD, qui ne peuvent être écartés par contrat.

11.4 : Votre responsabilité

Vous êtes responsable de l’exactitude des données que vous saisissez, du contrôle des propositions générées avant émission, du respect de vos obligations professionnelles, comptables et fiscales, et de la licéité des traitements que vous mettez en œuvre sur les données de vos clients.

Vous garantissez l’éditeur contre toute réclamation d’un tiers résultant d’un usage du service contraire aux présentes conditions ou à la loi.

11.5, Délai pour agir

Conformément à l’article 2254 du Code civil, toute action en responsabilité fondée sur les présentes se prescrit par un an à compter du jour où son titulaire a connu ou aurait dû connaître les faits lui permettant de l’exercer. Ce délai ne s’applique pas aux actions en paiement ou en remboursement du prix de l’abonnement.

ARTICLE 12 : Durée, suspension, résiliation

Le contrat est conclu pour la durée de l’abonnement souscrit et se renouvelle selon les modalités indiquées lors de la souscription.

Résiliation par vous

Vous pouvez résilier à tout moment, avec effet à la fin de la période en cours. Les sommes déjà versées au titre de la période en cours restent acquises, sauf manquement de l’éditeur. La résiliation, comme la fermeture de votre compte, entraîne le sort de vos données prévu à l’article 13.

Suspension ou résiliation par l’éditeur

L’éditeur peut suspendre l’accès, immédiatement et sans indemnité, en cas de manquement grave : notamment un usage illicite, une atteinte à la sécurité, ou un défaut de paiement persistant après mise en demeure restée sans effet pendant quinze jours.

Hors urgence ou illicéité manifeste, la suspension est précédée d’un avertissement laissant un délai raisonnable pour y remédier.

L’éditeur peut résilier le contrat si un manquement grave n’est pas réparé dans les trente jours d’une mise en demeure. Toute suspension ou résiliation par l’éditeur vous est motivée par écrit.

ARTICLE 13 : Récupérer vos données

Pendant toute la durée du contrat, vous pouvez exporter l’intégralité des données de votre entreprise depuis Réglages, puis Mes données, dans un format exploitable sans Cause.

Vous pouvez à tout moment demander à récupérer vos données ou à passer chez un autre fournisseur. Le préavis est celui de la résiliation (article 12), et ne dépasse jamais deux mois. L’export comprend l’ensemble des données de votre entreprise, listées dans le fichier LISEZ-MOI de l’archive, dans un format structuré, couramment utilisé et lisible par machine, sans frais.

À compter de la fin du contrat, vos données restent consultables et exportables pendant 30 jours. Passé ce délai, elles sont effacées, à l’exception de vos factures, avoirs, devis et contrats acceptés, de leurs documents, ainsi que des fiches des clients et chantiers qui les portent.

Vos factures après votre départ

Quand vous résiliez ou fermez votre compte, vous choisissez de garder ces pièces ou de les effacer. Votre réponse est enregistrée, avec sa date.

• Si vous choisissez de les garder, ou si le contrat prend fin sans que vous ayez répondu, elles sont conservées dix ans à compter de leur date, sur votre instruction donnée par l’acceptation des présentes, et restent consultables en lecture seule avec votre mot de passe. Au terme de ces dix ans, elles sont effacées.

• Si vous choisissez de les effacer, elles le sont avec le reste, au terme des trente jours. Il vous appartient d’en avoir conservé votre copie.

Vous pouvez demander à tout moment l’effacement anticipé de ces pièces. Vous restez seul tenu de vos propres obligations de conservation. L’effacement vous est confirmé.

Les factures d’abonnement que l’éditeur vous adresse sont conservées par lui dix ans, pour son propre compte.

ARTICLE 14 : Prix, abonnement et paiement

14.1 : Les formules

Cause est proposé par abonnement, en trois formules. Les tarifs s’entendent hors taxes ; la TVA française au taux en vigueur s’y ajoute.

Formule, Par mois, Par an, Comptes

Artisan, 39 € HT, 390 € HT, 1, salariés compris

Entreprise, 59 € HT, 590 € HT, jusqu’à 5 qui facturent

Illimité, 159 € HT, 1 590 € HT, sans limite

Ce qui se compte, et ce qui ne se compte pas. La formule Artisan est réservée à une seule personne : elle ne comprend aucun autre compte, salarié compris. Dans les formules Entreprise et Illimité, seuls comptent les comptes autorisés à établir des devis ou des factures, le propriétaire, les commerciaux et le service facturation. Les comptes « salarié », qui ne consultent que le planning, n’y sont pas comptés et ne donnent lieu à aucun supplément, quel que soit leur nombre.

Chaque formule comprend, sans limitation de nombre : les devis, les factures, la transcription des dictées et leur mise en devis, le stockage des documents et des photos, les mises à jour et l’assistance.

Ce que la formule Artisan ne comprend pas. Les formules Entreprise et Illimité comprennent en outre les absences des équipes et les retours d’intervention. La formule Artisan ne les comprend pas.

Les outils de paysage. Le plan d’arrosage automatique, le diagnostic végétal et la fiche de chantier s’ajoutent à n’importe quelle formule, dans le même abonnement, pour 6 € HT par mois ou 60 € HT par an. Aucune formule ne les comprend sans cet ajout. Un plan d’arrosage et un diagnostic végétal sont offerts une seule fois par entreprise, essai compris.

14.2 : Essai gratuit

L’abonnement est précédé d’un essai gratuit de quinze jours, un seul par entreprise, reconnue à son numéro SIREN. L’essai commence quand vous enregistrez un moyen de paiement sur la page sécurisée du prestataire de paiement (article 14.3), et l’accès au service avec lui ; rien n’est prélevé pendant l’essai. Les outils de la formule et des options choisies sont ouverts ; le plan d’arrosage et le diagnostic végétal y sont offerts une fois, comme le prévoit l’article 14.1. La date et le montant du premier prélèvement vous sont indiqués avant l’enregistrement du moyen de paiement.

Vous pouvez résilier à tout moment pendant l’essai, sans frais, en touchant « Résilier » dans Réglages, Abonnement : rien ne vous est alors prélevé, et vous gardez l’accès jusqu’au terme de l’essai. Sans résiliation, l’abonnement à la formule choisie commence au terme de l’essai, avec le premier prélèvement. Sans moyen de paiement enregistré, rien n’est prélevé et aucune reconduction n’intervient : au terme d’un essai ouvert ainsi, le service passe en lecture seule, vos données restant consultables et exportables.

14.3, Paiement

Le paiement s’effectue par carte bancaire ou par prélèvement SEPA, à la souscription puis à chaque échéance, par l’intermédiaire du prestataire de paiement Stripe (Stripe Payments Europe, Limited). L’éditeur ne collecte ni ne conserve aucune donnée de carte bancaire : elles sont saisies sur les pages sécurisées du prestataire, qui en assure seul la conservation.

La facture correspondante est mise à disposition dans Réglages, puis Abonnement, à chaque échéance.

14.4 : Reconduction

L’abonnement se renouvelle par tacite reconduction pour une période identique, sauf résiliation avant l’échéance (article 12).

14.5 : Défaut de paiement

Un paiement refusé donne lieu à une relance. À défaut de régularisation dans un délai de quinze jours après mise en demeure, l’accès peut être suspendu (article 12), sans que les données soient supprimées pendant le délai prévu à l’article 13.

Entre professionnels, toute somme non réglée à échéance porte de plein droit intérêt au taux prévu à l’article L.441-10 du Code de commerce, et donne lieu à l’indemnité forfaitaire de recouvrement de 40 € prévue à l’article D.441-5.

14.6, Changement de formule

Le passage à une formule supérieure prend effet immédiatement. Pour un abonnement mensuel, son prix est dû en entier à la date du changement, qui devient la nouvelle date d’échéance ; la période en cours de l’ancienne formule n’est pas remboursée. Pour un abonnement annuel, seule la différence entre les prix annuels des deux formules est due à la date du changement, sans calcul au prorata, et la date d’échéance ne change pas.

Le passage d’un paiement mensuel à un paiement annuel prend effet immédiatement : le prix annuel est dû en entier à la date du changement, qui devient la nouvelle date d’échéance, et la période mensuelle en cours n’est pas remboursée.

Le passage à une formule inférieure, ou d’un paiement annuel à un paiement mensuel, prend effet à l’échéance suivante : rien n’est dû à la date du changement, et la formule en cours reste ouverte jusque-là. Si la nouvelle formule ouvre moins d’accès que l’entreprise n’en utilise, les accès en surnombre sont supprimés à cette échéance, ce dont vous êtes averti au moment du changement ; les devis et factures créés par ces accès restent à l’entreprise.

Ajouter les outils de paysage suit les règles d’un passage à une formule supérieure ; les retirer, celles d’un passage à une formule inférieure.

14.7, Révision des tarifs

L’éditeur peut réviser ses tarifs. Toute hausse est notifiée par un moyen durable au moins trente jours avant sa prise d’effet et ne s’applique qu’à compter de l’échéance suivante ; vous pouvez alors résilier sans frais avant cette date. Une période annuelle déjà réglée n’est jamais affectée en cours de route.

14.8, Droit de rétractation

Cause est souscrit en ligne, entre professionnels : ce contrat à distance n’ouvre pas le droit de rétractation prévu par le Code de la consommation. L’essai gratuit de l’article 14.2 permet de renoncer sans frais pendant quinze jours.

Si votre abonnement est conclu hors établissement au sens de l’article L.221-1 du Code de la consommation (par exemple lors d’une démonstration chez vous), que votre entreprise emploie cinq salariés au plus et que Cause n’entre pas dans le champ de votre activité principale, vous disposez d’un délai de quatorze jours pour vous rétracter, conformément aux articles L.221-3 et L.221-18 du même code, en le notifiant à l’adresse de l’article 1.

ARTICLE 15 : Modification des présentes conditions

L’éditeur peut modifier les présentes conditions. Toute modification substantielle vous est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur.

La nouvelle version vous est présentée à votre connexion, et son acceptation se fait par un geste exprès. Si vous la refusez, l’abonnement est résilié et la part non utilisée de la période en cours vous est remboursée.

Chaque version est datée et numérotée ; les versions antérieures sont conservées et communiquées sur demande.

ARTICLE 16 : Force majeure

Aucune des parties ne répond d’un manquement causé par un événement de force majeure au sens de l’article 1218 du Code civil.

Sont notamment regardés comme tels, dès lors qu’ils réunissent les caractères de ce texte : les défaillances généralisées des réseaux de communication électronique ou de fourniture d’énergie, les défaillances d’un hébergeur ou d’un opérateur, les attaques informatiques d’une ampleur qui n’a pas pu être raisonnablement prévenue, les catastrophes naturelles, incendies et inondations, ainsi que les décisions d’une autorité publique faisant obstacle à l’exécution.

Si l’empêchement se prolonge au-delà de trente jours, chaque partie peut résilier de plein droit, sans indemnité.

ARTICLE 17 : Preuve

Les journaux techniques et enregistrements conservés par l’éditeur dans des conditions de nature à en garantir l’intégrité font foi entre les parties, jusqu’à preuve contraire, des connexions, des acceptations et des opérations réalisées sur le service.

ARTICLE 18 : Droit applicable et litiges

Les présentes conditions sont soumises au droit français.

En cas de différend, les parties s’efforcent d’abord de trouver une solution amiable. À défaut d’accord dans un délai de trente jours à compter de la première réclamation écrite : si vous avez la qualité de commerçant, le litige est porté devant la juridiction consulaire du ressort du siège de l’éditeur (tribunal de commerce ou tribunal des activités économiques de Versailles), y compris en cas de pluralité de défendeurs ou d’appel en garantie ; dans les autres cas, la juridiction compétente est déterminée selon les règles de droit commun.

ARTICLE 19 : Dispositions diverses

• Nullité partielle. Si une clause est jugée nulle, non écrite ou inapplicable, elle est réputée non écrite dans cette seule mesure ; les autres conservent leur plein effet, et les parties s’efforcent de lui substituer une clause valable d’effet équivalent.

• Non-renonciation. Le fait de ne pas se prévaloir d’un manquement ne vaut pas renonciation à s’en prévaloir ultérieurement.

• Cession. Vous ne pouvez céder le contrat sans l’accord écrit de l’éditeur. L’éditeur peut le céder en cas d’opération sur son capital ou de transfert de son activité, à charge de vous en informer.

• Intégralité. Les présentes conditions, la politique de confidentialité et le contrat de sous-traitance forment l’intégralité de l’accord.

• Langue. La version française fait seule foi.
`,
  },
  {
    /**
     * **LE TÉLÉPHONE DE L'HÉBERGEUR, 15 décembre 2026.** Il proposait d'y
     * mettre le sien ; le sien est déjà en article 1, comme éditeur, et la
     * ligne de l'hébergeur demande celui de Scaleway. Or Scaleway n'en publie
     * aucun dans ses propres mentions légales (relues ce jour-là sur
     * scaleway.com : un courrier, et l'assistance par ticket). Sa décision du
     * même jour : la ligne telle que Scaleway la publie, nom, adresse et RCS,
     * sans téléphone. Seule cette ligne change depuis la version 6.
     *
     * `enVigueurLe` : trente jours au moins après sa publication (article 15).
     * Le contrat de sous-traitance reste en [À COMPLÉTER], et la même réserve
     * avec lui : pas de vrais artisans avant ce contrat (`TODO.md`).
     */
    type: "cgu",
    version: "7",
    titre: "Conditions générales d'utilisation",
    resume:
      "Ce que Cause fait, ce qu'il ne fait pas, vos données, et le prix de l'abonnement.",
    acceptationRequise: true,
    enVigueurLe: "2027-01-15",
    contenu: `ARTICLE 1 : Qui édite Cause

Cause est édité par :

Éditeur : Florian Martins, entrepreneur individuel, sous le nom commercial Cause

Forme juridique : Entreprise individuelle (micro-entreprise)

Adresse : 10 rue Denfert Rochereau, 78200 Mantes-la-Jolie

RCS et numéro SIREN : RCS Versailles 133 027 037

Numéro de TVA intracommunautaire : FR37133027037

Directeur de la publication : Florian Martins

Téléphone : 06 79 98 45 14

Contact : contact@cause.fr

Hébergeur : Scaleway SAS, 8 rue de la Ville-l’Évêque, 75008 Paris, RCS Paris 433 115 904

ARTICLE 2 : Ce que ce document engage

Les présentes conditions régissent l’accès à Cause et son utilisation. Elles forment un contrat entre l’éditeur et vous, professionnel agissant dans le cadre de votre activité. Cause n’est pas destiné aux consommateurs.

Vous les acceptez par un geste exprès lors de la création de votre compte. Si vous n’en acceptez pas un point, n’utilisez pas le service.

Si vous créez un compte pour le compte d’une entreprise, vous déclarez avoir le pouvoir de l’engager.

Deux documents s’y ajoutent et en font partie intégrante :

• la politique de confidentialité ;

• le contrat de sous-traitance au sens de l’article 28 du RGPD, qui régit les données de vos clients : [À COMPLÉTER : document distinct, à faire rédiger].

ARTICLE 3 : Ce que Cause fait, et ce qu’il ne fait pas

Cause est un outil d’aide à la préparation du travail administratif d’un artisan : transcription d’une note dictée, rédaction de propositions de lignes de devis, planning, préparation de factures et de relevés de TVA, et outils de métier (plan d’arrosage, diagnostic végétal, fiche de chantier), selon la formule souscrite (article 14).

Ce que Cause n’est pas

• Cause n’est pas un logiciel de comptabilité, et ne se substitue à aucune obligation comptable, fiscale ou déclarative. Il prépare des éléments destinés à être transmis aux outils et aux professionnels dont c’est le métier.

• Cause ne fournit aucun conseil comptable, fiscal, juridique, technique ou d’assurance.

• Cause n’émet aucun document en votre nom sans votre geste. Aucun devis, aucune facture, aucun envoi ne part sans que vous l’ayez validé.

• Cause n’est pas une plateforme agréée de facturation électronique. La transmission de vos factures électroniques passe par la plateforme agréée que vous y reliez.

Les outils de métier sont des aides au dimensionnement

Les calculs de métier, en particulier le plan d’arrosage, sont des aides à la décision fondées sur les informations que vous saisissez. Ils ne constituent ni une étude d’exécution, ni une note de calcul opposable, ni un document de conception au sens des règles de l’art.

Vous demeurez seul responsable du dimensionnement, du choix du matériel, de la conformité de l’installation et de sa mise en œuvre. Il vous appartient de vérifier chaque valeur avant d’engager un chantier. Cause signale à l’écran ce qu’il n’a pas pu calculer ; l’absence de réserve ne vaut pas garantie d’exactitude.

Le diagnostic végétal est une aide à l’identification, fondée sur des fiches publiques dont la source est citée. Il ne constitue pas un conseil à l’utilisation de produits phytopharmaceutiques.

ARTICLE 4 : L’assistance par intelligence artificielle

Cause utilise des modèles d’intelligence artificielle fournis par des tiers pour transcrire vos dictées, en extraire des informations et proposer des lignes de devis.

L’intelligence artificielle prépare ; vous décidez.

Tout résultat produit par ces modèles est une proposition, susceptible d’être inexacte, incomplète ou inadaptée. Vous vous engagez à la relire et à la corriger avant tout usage. Vous demeurez seul auteur et seul responsable des devis, factures, prix, durées, quantités et documents que vous émettez à partir de Cause, ainsi que de leur conformité.

L’éditeur ne garantit ni l’exactitude, ni la pertinence, ni la complétude des propositions générées, et n’est pas responsable des conséquences d’un contenu généré que vous auriez validé sans vérification.

Vous êtes informé que le contenu de vos dictées, les informations de vos chantiers et de vos clients que vous consultez avec l’assistant, ainsi que les images et documents que vous lui faites lire, sont transmis aux fournisseurs listés dans la politique de confidentialité. Ne dictez pas d’information que vous ne souhaitez pas voir transmise à ces fournisseurs, notamment des données sensibles au sens de l’article 9 du RGPD (santé, situation familiale, opinions).

ARTICLE 5 : Votre compte et vos accès

• Vous vous engagez à fournir des informations exactes et à les tenir à jour.

• Vos identifiants sont personnels et confidentiels. Vous êtes responsable de leur conservation et de tout usage fait depuis votre compte.

• Vous informez l’éditeur sans délai de toute utilisation non autorisée dont vous auriez connaissance.

• En tant que titulaire du compte de l’entreprise, vous créez et supprimez les accès de vos collaborateurs et vous êtes responsable de leurs agissements sur le service, ainsi que du retrait d’un accès devenu inutile.

ARTICLE 6 : Ce que vous vous engagez à ne pas faire

• utiliser Cause à des fins illicites, ou en violation des droits d’un tiers ;

• y verser des contenus dont vous n’avez pas le droit de disposer ;

• tenter d’accéder aux données d’une autre entreprise, contourner une mesure de sécurité, ou éprouver la résistance du service sans autorisation écrite préalable ;

• procéder à une extraction massive ou automatisée des données du service, hors la fonction d’export prévue aux articles 10 et 13 ;

• décompiler ou désassembler le service, hors les cas prévus par l’article L.122-6-1 du Code de la propriété intellectuelle ;

• revendre, sous-licencier ou mettre le service à disposition d’un tiers sans autorisation écrite ;

• soumettre au service des volumes manifestement disproportionnés au regard d’un usage professionnel normal.

ARTICLE 7 : Vos contenus vous appartiennent

Vous demeurez propriétaire de tout ce que vous versez dans Cause : clients, chantiers, dictées, photos, prix, devis et factures.

Vous concédez à l’éditeur une licence non exclusive, limitée à la durée du contrat et strictement nécessaire à l’exécution du service : héberger, afficher, sauvegarder, transmettre aux sous-traitants listés, et générer les documents que vous demandez.

Aucun autre usage. L’éditeur n’exploite pas vos contenus à des fins commerciales, publicitaires, statistiques nominatives, ni pour entraîner des modèles d’intelligence artificielle.

Le service lui-même (son code, son interface, ses bases de connaissances métier) reste la propriété exclusive de l’éditeur. Ces conditions ne vous en cèdent aucun droit.

ARTICLE 8 : Données personnelles

Deux relations distinctes, qu’il ne faut pas confondre :

Données concernées, Rôle de l’éditeur, Votre rôle

Votre compte, votre entreprise, votre abonnement, Responsable de traitement, Personne concernée

Les données de vos clients, nom, adresse, téléphone, chantiers, devis, Sous-traitant, Responsable de traitement

Pour la seconde relation, l’article 28 du RGPD impose un contrat de sous-traitance écrit, distinct des présentes conditions. Il précise la liste des sous-traitants ultérieurs, que vous autorisez en l’acceptant, et dont tout changement vous est notifié avec un délai pour vous y opposer.

Le détail est dans la politique de confidentialité.

ARTICLE 9 : Disponibilité du service

L’éditeur est tenu d’une obligation de moyens quant à la disponibilité et au bon fonctionnement de Cause.

Aucun taux de disponibilité n’est garanti en l’absence de convention de service (SLA) souscrite séparément. Le service peut être interrompu, notamment :

• pour maintenance, corrective ou évolutive ;

• du fait d’un hébergeur, d’un opérateur, d’un fournisseur d’intelligence artificielle ou de tout autre tiers ;

• du fait de votre propre connexion, de votre matériel ou de votre configuration ;

• en cas de force majeure (article 16).

Les fonctions faisant appel à l’intelligence artificielle dépendent de services tiers : leur indisponibilité, leur lenteur ou leur modification échappent au contrôle de l’éditeur.

L’éditeur peut faire évoluer le service, en modifier ou en retirer des fonctions. Si un retrait affecte substantiellement l’usage que vous en faites, vous pouvez résilier sans frais dans les conditions de l’article 12.

ARTICLE 10 : Sauvegarde et perte de données

L’essentiel en une phrase.

Cause met en œuvre des moyens raisonnables pour conserver vos données, mais il vous appartient d’en conserver votre propre copie : et le service vous en donne le moyen à tout moment.

Ce que l’éditeur s’engage à faire

L’éditeur met en œuvre les moyens techniques raisonnables, conformes à l’état de l’art, pour préserver l’intégrité et la disponibilité de vos données : cloisonnement des entreprises appliqué au niveau de la base de données, empreintes des mots de passe, en-têtes de sécurité, limitation de débit, et procédures de sauvegarde et de restauration documentées.

Il s’agit d’une obligation de moyens, non d’une obligation de résultat.

Ce que vous vous engagez à faire

Cause met à votre disposition, en permanence et sans frais, une fonction d’export de l’ensemble des données de votre entreprise, dans un fichier qui s’ouvre sans Cause : Réglages, puis Mes données.

Vous vous engagez à en faire usage régulièrement et à conserver ces copies sur un support dont vous avez la maîtrise. Cette copie est votre sauvegarde de référence.

Ce qui en découle

En cas de perte, d’altération ou d’indisponibilité de données, l’intervention de l’éditeur consiste à rétablir le service et restaurer les données à partir de ses dernières sauvegardes disponibles. Vous acceptez que cette restauration puisse comporter une perte portant sur la période séparant l’incident de la dernière sauvegarde exploitable.

L’éditeur n’est pas responsable des pertes de données résultant :

• d’une suppression, d’une modification ou d’une manipulation effectuée depuis votre compte ou celui d’un de vos collaborateurs ;

• d’un défaut de conservation de vos propres exports ;

• de la perte, du partage ou de la compromission de vos identifiants ;

• du fait d’un tiers (hébergeur, opérateur, fournisseur) ou d’un acte de malveillance dirigé contre ces tiers ;

• d’une cause de force majeure.

Les durées de conservation applicables, y compris les suppressions automatiques et les conservations imposées par la loi, figurent dans la politique de confidentialité.

ARTICLE 11 : Responsabilité

11.1, Dommages exclus

La responsabilité de l’éditeur ne peut être engagée au titre des dommages indirects, notamment : perte d’exploitation, perte de chiffre d’affaires, de bénéfice, de marge ou d’économies escomptées, perte de clientèle ou de chance, perte de commande, atteinte à l’image ou à la réputation, ainsi que toute action dirigée contre vous par un tiers, dès lors que ces préjudices ne sont pas la suite immédiate et directe d’un manquement de l’éditeur.

11.2, Plafond

En tout état de cause, et pour l’ensemble des dommages confondus survenus au cours d’une même année contractuelle, la responsabilité de l’éditeur est plafonnée au plus élevé des deux montants suivants :

• le total des sommes que vous avez effectivement versées au titre de l’abonnement au cours des douze mois précédant le fait générateur ;

• le prix annuel hors taxes, en vigueur à cette date, de la formule et des options souscrites ou, pendant l’essai, choisies.

11.3 : Ce que rien ne peut exclure

Les limitations ci-dessus ne s’appliquent pas :

• en cas de dol ou de faute lourde de l’éditeur (article 1231-3 du Code civil) ;

• en cas de dommage corporel ;

• dans tous les cas où la loi interdit une telle limitation.

Elles ne font pas obstacle aux droits que les personnes concernées tiennent du RGPD, qui ne peuvent être écartés par contrat.

11.4 : Votre responsabilité

Vous êtes responsable de l’exactitude des données que vous saisissez, du contrôle des propositions générées avant émission, du respect de vos obligations professionnelles, comptables et fiscales, et de la licéité des traitements que vous mettez en œuvre sur les données de vos clients.

Vous garantissez l’éditeur contre toute réclamation d’un tiers résultant d’un usage du service contraire aux présentes conditions ou à la loi.

11.5, Délai pour agir

Conformément à l’article 2254 du Code civil, toute action en responsabilité fondée sur les présentes se prescrit par un an à compter du jour où son titulaire a connu ou aurait dû connaître les faits lui permettant de l’exercer. Ce délai ne s’applique pas aux actions en paiement ou en remboursement du prix de l’abonnement.

ARTICLE 12 : Durée, suspension, résiliation

Le contrat est conclu pour la durée de l’abonnement souscrit et se renouvelle selon les modalités indiquées lors de la souscription.

Résiliation par vous

Vous pouvez résilier à tout moment, avec effet à la fin de la période en cours. Les sommes déjà versées au titre de la période en cours restent acquises, sauf manquement de l’éditeur. La résiliation, comme la fermeture de votre compte, entraîne le sort de vos données prévu à l’article 13.

Suspension ou résiliation par l’éditeur

L’éditeur peut suspendre l’accès, immédiatement et sans indemnité, en cas de manquement grave : notamment un usage illicite, une atteinte à la sécurité, ou un défaut de paiement persistant après mise en demeure restée sans effet pendant quinze jours.

Hors urgence ou illicéité manifeste, la suspension est précédée d’un avertissement laissant un délai raisonnable pour y remédier.

L’éditeur peut résilier le contrat si un manquement grave n’est pas réparé dans les trente jours d’une mise en demeure. Toute suspension ou résiliation par l’éditeur vous est motivée par écrit.

ARTICLE 13 : Récupérer vos données

Pendant toute la durée du contrat, vous pouvez exporter l’intégralité des données de votre entreprise depuis Réglages, puis Mes données, dans un format exploitable sans Cause.

Vous pouvez à tout moment demander à récupérer vos données ou à passer chez un autre fournisseur. Le préavis est celui de la résiliation (article 12), et ne dépasse jamais deux mois. L’export comprend l’ensemble des données de votre entreprise, listées dans le fichier LISEZ-MOI de l’archive, dans un format structuré, couramment utilisé et lisible par machine, sans frais.

À compter de la fin du contrat, vos données restent consultables et exportables pendant 30 jours. Passé ce délai, elles sont effacées, à l’exception de vos factures, avoirs, devis et contrats acceptés, de leurs documents, ainsi que des fiches des clients et chantiers qui les portent.

Vos factures après votre départ

Quand vous résiliez ou fermez votre compte, vous choisissez de garder ces pièces ou de les effacer. Votre réponse est enregistrée, avec sa date.

• Si vous choisissez de les garder, ou si le contrat prend fin sans que vous ayez répondu, elles sont conservées dix ans à compter de leur date, sur votre instruction donnée par l’acceptation des présentes, et restent consultables en lecture seule avec votre mot de passe. Au terme de ces dix ans, elles sont effacées.

• Si vous choisissez de les effacer, elles le sont avec le reste, au terme des trente jours. Il vous appartient d’en avoir conservé votre copie.

Vous pouvez demander à tout moment l’effacement anticipé de ces pièces. Vous restez seul tenu de vos propres obligations de conservation. L’effacement vous est confirmé.

Les factures d’abonnement que l’éditeur vous adresse sont conservées par lui dix ans, pour son propre compte.

ARTICLE 14 : Prix, abonnement et paiement

14.1 : Les formules

Cause est proposé par abonnement, en trois formules. Les tarifs s’entendent hors taxes ; la TVA française au taux en vigueur s’y ajoute.

Formule, Par mois, Par an, Comptes

Artisan, 39 € HT, 390 € HT, 1, salariés compris

Entreprise, 59 € HT, 590 € HT, jusqu’à 5 qui facturent

Illimité, 159 € HT, 1 590 € HT, sans limite

Ce qui se compte, et ce qui ne se compte pas. La formule Artisan est réservée à une seule personne : elle ne comprend aucun autre compte, salarié compris. Dans les formules Entreprise et Illimité, seuls comptent les comptes autorisés à établir des devis ou des factures, le propriétaire, les commerciaux et le service facturation. Les comptes « salarié », qui ne consultent que le planning, n’y sont pas comptés et ne donnent lieu à aucun supplément, quel que soit leur nombre.

Chaque formule comprend, sans limitation de nombre : les devis, les factures, la transcription des dictées et leur mise en devis, le stockage des documents et des photos, les mises à jour et l’assistance.

Ce que la formule Artisan ne comprend pas. Les formules Entreprise et Illimité comprennent en outre les absences des équipes et les retours d’intervention. La formule Artisan ne les comprend pas.

Les outils de paysage. Le plan d’arrosage automatique, le diagnostic végétal et la fiche de chantier s’ajoutent à n’importe quelle formule, dans le même abonnement, pour 6 € HT par mois ou 60 € HT par an. Aucune formule ne les comprend sans cet ajout. Un plan d’arrosage et un diagnostic végétal sont offerts une seule fois par entreprise, essai compris.

14.2 : Essai gratuit

L’abonnement est précédé d’un essai gratuit de quinze jours, un seul par entreprise, reconnue à son numéro SIREN. L’essai commence quand vous enregistrez un moyen de paiement sur la page sécurisée du prestataire de paiement (article 14.3), et l’accès au service avec lui ; rien n’est prélevé pendant l’essai. Les outils de la formule et des options choisies sont ouverts ; le plan d’arrosage et le diagnostic végétal y sont offerts une fois, comme le prévoit l’article 14.1. La date et le montant du premier prélèvement vous sont indiqués avant l’enregistrement du moyen de paiement.

Vous pouvez résilier à tout moment pendant l’essai, sans frais, en touchant « Résilier » dans Réglages, Abonnement : rien ne vous est alors prélevé, et vous gardez l’accès jusqu’au terme de l’essai. Sans résiliation, l’abonnement à la formule choisie commence au terme de l’essai, avec le premier prélèvement. Sans moyen de paiement enregistré, rien n’est prélevé et aucune reconduction n’intervient : au terme d’un essai ouvert ainsi, le service passe en lecture seule, vos données restant consultables et exportables.

14.3, Paiement

Le paiement s’effectue par carte bancaire ou par prélèvement SEPA, à la souscription puis à chaque échéance, par l’intermédiaire du prestataire de paiement Stripe (Stripe Payments Europe, Limited). L’éditeur ne collecte ni ne conserve aucune donnée de carte bancaire : elles sont saisies sur les pages sécurisées du prestataire, qui en assure seul la conservation.

La facture correspondante est mise à disposition dans Réglages, puis Abonnement, à chaque échéance.

14.4 : Reconduction

L’abonnement se renouvelle par tacite reconduction pour une période identique, sauf résiliation avant l’échéance (article 12).

14.5 : Défaut de paiement

Un paiement refusé donne lieu à une relance. À défaut de régularisation dans un délai de quinze jours après mise en demeure, l’accès peut être suspendu (article 12), sans que les données soient supprimées pendant le délai prévu à l’article 13.

Entre professionnels, toute somme non réglée à échéance porte de plein droit intérêt au taux prévu à l’article L.441-10 du Code de commerce, et donne lieu à l’indemnité forfaitaire de recouvrement de 40 € prévue à l’article D.441-5.

14.6, Changement de formule

Le passage à une formule supérieure prend effet immédiatement. Pour un abonnement mensuel, son prix est dû en entier à la date du changement, qui devient la nouvelle date d’échéance ; la période en cours de l’ancienne formule n’est pas remboursée. Pour un abonnement annuel, seule la différence entre les prix annuels des deux formules est due à la date du changement, sans calcul au prorata, et la date d’échéance ne change pas.

Le passage d’un paiement mensuel à un paiement annuel prend effet immédiatement : le prix annuel est dû en entier à la date du changement, qui devient la nouvelle date d’échéance, et la période mensuelle en cours n’est pas remboursée.

Le passage à une formule inférieure, ou d’un paiement annuel à un paiement mensuel, prend effet à l’échéance suivante : rien n’est dû à la date du changement, et la formule en cours reste ouverte jusque-là. Si la nouvelle formule ouvre moins d’accès que l’entreprise n’en utilise, les accès en surnombre sont supprimés à cette échéance, ce dont vous êtes averti au moment du changement ; les devis et factures créés par ces accès restent à l’entreprise.

Ajouter les outils de paysage suit les règles d’un passage à une formule supérieure ; les retirer, celles d’un passage à une formule inférieure.

14.7, Révision des tarifs

L’éditeur peut réviser ses tarifs. Toute hausse est notifiée par un moyen durable au moins trente jours avant sa prise d’effet et ne s’applique qu’à compter de l’échéance suivante ; vous pouvez alors résilier sans frais avant cette date. Une période annuelle déjà réglée n’est jamais affectée en cours de route.

14.8, Droit de rétractation

Cause est souscrit en ligne, entre professionnels : ce contrat à distance n’ouvre pas le droit de rétractation prévu par le Code de la consommation. L’essai gratuit de l’article 14.2 permet de renoncer sans frais pendant quinze jours.

Si votre abonnement est conclu hors établissement au sens de l’article L.221-1 du Code de la consommation (par exemple lors d’une démonstration chez vous), que votre entreprise emploie cinq salariés au plus et que Cause n’entre pas dans le champ de votre activité principale, vous disposez d’un délai de quatorze jours pour vous rétracter, conformément aux articles L.221-3 et L.221-18 du même code, en le notifiant à l’adresse de l’article 1.

ARTICLE 15 : Modification des présentes conditions

L’éditeur peut modifier les présentes conditions. Toute modification substantielle vous est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur.

La nouvelle version vous est présentée à votre connexion, et son acceptation se fait par un geste exprès. Si vous la refusez, l’abonnement est résilié et la part non utilisée de la période en cours vous est remboursée.

Chaque version est datée et numérotée ; les versions antérieures sont conservées et communiquées sur demande.

ARTICLE 16 : Force majeure

Aucune des parties ne répond d’un manquement causé par un événement de force majeure au sens de l’article 1218 du Code civil.

Sont notamment regardés comme tels, dès lors qu’ils réunissent les caractères de ce texte : les défaillances généralisées des réseaux de communication électronique ou de fourniture d’énergie, les défaillances d’un hébergeur ou d’un opérateur, les attaques informatiques d’une ampleur qui n’a pas pu être raisonnablement prévenue, les catastrophes naturelles, incendies et inondations, ainsi que les décisions d’une autorité publique faisant obstacle à l’exécution.

Si l’empêchement se prolonge au-delà de trente jours, chaque partie peut résilier de plein droit, sans indemnité.

ARTICLE 17 : Preuve

Les journaux techniques et enregistrements conservés par l’éditeur dans des conditions de nature à en garantir l’intégrité font foi entre les parties, jusqu’à preuve contraire, des connexions, des acceptations et des opérations réalisées sur le service.

ARTICLE 18 : Droit applicable et litiges

Les présentes conditions sont soumises au droit français.

En cas de différend, les parties s’efforcent d’abord de trouver une solution amiable. À défaut d’accord dans un délai de trente jours à compter de la première réclamation écrite : si vous avez la qualité de commerçant, le litige est porté devant la juridiction consulaire du ressort du siège de l’éditeur (tribunal de commerce ou tribunal des activités économiques de Versailles), y compris en cas de pluralité de défendeurs ou d’appel en garantie ; dans les autres cas, la juridiction compétente est déterminée selon les règles de droit commun.

ARTICLE 19 : Dispositions diverses

• Nullité partielle. Si une clause est jugée nulle, non écrite ou inapplicable, elle est réputée non écrite dans cette seule mesure ; les autres conservent leur plein effet, et les parties s’efforcent de lui substituer une clause valable d’effet équivalent.

• Non-renonciation. Le fait de ne pas se prévaloir d’un manquement ne vaut pas renonciation à s’en prévaloir ultérieurement.

• Cession. Vous ne pouvez céder le contrat sans l’accord écrit de l’éditeur. L’éditeur peut le céder en cas d’opération sur son capital ou de transfert de son activité, à charge de vous en informer.

• Intégralité. Les présentes conditions, la politique de confidentialité et le contrat de sous-traitance forment l’intégralité de l’accord.

• Langue. La version française fait seule foi.
`,
  },
  {
    type: "sous_traitance",
    version: "canevas-1",
    titre: "Contrat de sous-traitance (article 28 RGPD)",
    resume:
      "Comment nous traitons les données de vos clients pour votre compte, et ce que nous nous engageons à faire.",
    acceptationRequise: true,
    contenu: `# Contrat de sous-traitance — article 28 du RGPD

> **Canevas non juridique.** Ce document doit être rédigé ou relu par un
> juriste avant toute utilisation avec de vrais artisans. Les rubriques
> ci-dessous reprennent le contenu que l'article 28.3 rend obligatoire — elles
> indiquent ce qui doit y figurer, elles ne le rédigent pas.

## 1. Qui est qui

**Vous, l'artisan, êtes responsable de traitement** des données de vos clients.
Vous décidez pourquoi et comment elles sont traitées.

**Nous sommes sous-traitant.** Nous traitons ces données uniquement sur vos
instructions, pour vous permettre d'utiliser Atlas.

## 2. Objet, durée, nature et finalité

- **Objet** : préparation de devis, de plannings et de factures.
- **Durée** : celle de votre abonnement, plus les délais de conservation
  prévus au §6.
- **Nature** : collecte, structuration, conservation, transmission.
- **Finalité** : vous faire gagner le temps de saisie administrative.

## 3. Données et personnes concernées

- **Types de données** : identité et coordonnées de vos clients, adresses de
  chantier, contenu des notes vocales et leurs transcriptions, photos, devis,
  factures.
- **Personnes concernées** : vos clients, le plus souvent des particuliers.

## 4. Nos engagements

Reprendre ici les huit obligations de l'article 28.3 : instructions
documentées, confidentialité du personnel, sécurité (article 32),
sous-traitance ultérieure encadrée, assistance à l'exercice des droits,
assistance aux articles 32 à 36, sort des données en fin de contrat, mise à
disposition des éléments d'audit.

## 5. Sous-traitants ultérieurs

Nous faisons appel à des prestataires pour l'hébergement, la transcription
audio et l'assistance par intelligence artificielle. **La liste nominative et
leur localisation figurent en annexe.** Toute modification vous est notifiée à
l'avance et vous pouvez vous y opposer.

> **À compléter par l'annexe réelle** — voir docs/RGPD.md §3, qui tient
> l'inventaire à jour à partir du code.

## 6. Conservation et effacement

À rédiger : durées de conservation par catégorie de donnée, et modalités
d'effacement ou de restitution en fin de contrat.

## 7. Violation de données

Nous vous alertons **sans délai** en cas de violation de données, afin que vous
puissiez respecter votre propre délai de notification de 72 heures auprès de la
CNIL.
`,
  },
  {
    type: "confidentialite",
    version: "canevas-1",
    titre: "Politique de confidentialité",
    resume: "Ce que nous faisons de vos données à vous, en tant qu'abonné.",
    acceptationRequise: false,
    contenu: `# Politique de confidentialité

> **Canevas non juridique.** À remplacer avant toute mise en service réelle.

Ce document concerne **vos** données d'abonné — pas celles de vos clients, qui
relèvent du contrat de sous-traitance.

## Ce que nous conservons

Votre adresse e-mail, le nom de votre entreprise, et les éléments nécessaires à
la gestion de votre abonnement.

## Vos droits

Accès, rectification, effacement, portabilité, opposition. À rédiger : modalités
d'exercice et adresse de contact.

## Où vivent les données

À compléter une fois l'hébergement choisi : hébergeur, pays, et mesures de
sécurité appliquées.
`,
  },
  {
    // **Une idée pour l'appli (5 novembre 2026)** : une donnée neuve part chez
    // l'éditeur, et l'article 13 du RGPD veut qu'on le dise au moment où on la
    // recueille. Sa réponse du 6 novembre : « si c'est obligatoire, on le
    // fait ». Une version de plus, jamais une réécriture de canevas-1. Elle ne
    // demande aucune acceptation : c'est une information, pas un contrat.
    type: "confidentialite",
    version: "canevas-2",
    titre: "Politique de confidentialité",
    resume: "Ce que nous faisons de vos données à vous, en tant qu'abonné.",
    acceptationRequise: false,
    enVigueurLe: "2026-12-07",
    contenu: `# Politique de confidentialité

> **Canevas non juridique.** À remplacer avant toute mise en service réelle.

Ce document concerne **vos** données d'abonné, pas celles de vos clients, qui
relèvent du contrat de sous-traitance.

## Ce que nous conservons

Votre adresse e-mail, le nom de votre entreprise, et les éléments nécessaires à
la gestion de votre abonnement.

## Vos idées pour l'appli

Ce que vous envoyez depuis « Une idée pour l'appli », ou depuis l'assistant,
arrive chez l'éditeur d'Atlas : votre idée, votre prénom, votre rôle, le nom de
votre entreprise et le jour de l'envoi. Il s'en sert pour améliorer Atlas, et
pour vous répondre sous votre idée ; c'est notre intérêt légitime à faire un
meilleur service.

Une idée dictée est transcrite par notre fournisseur de transcription, puis
l'enregistrement est oublié : seul le texte est gardé. Vos idées sont
conservées tant que votre entreprise a un compte.

N'y écrivez ni le nom ni l'adresse d'un client : ce n'est pas utile pour dire
ce qui vous manque.

## Vos droits

Accès, rectification, effacement, portabilité, opposition. À rédiger : modalités
d'exercice et adresse de contact.

## Où vivent les données

À compléter une fois l'hébergement choisi : hébergeur, pays, et mesures de
sécurité appliquées.
`,
  },
  {
    /**
     * **La page publiée, figée (28 décembre 2026).** Sa demande, *« Corrige la
     * page de Confidentialité »*, a corrigé la page ; sa question du même jour,
     * *« Pas de doublon pa de rustine ? »*, a montré que canevas-2 restait en
     * vigueur à côté d'elle : un second texte du même nom, qui disait « Atlas »
     * et n'avait ni hébergeur, ni contact, ni destinataire. Comme pour les
     * conditions générales, le texte se déduit de la page
     * (`scripts/generer-version-legale.ts confidentialite`), et
     * `test-pages-legales-uniques` refuse ensuite tout écart entre les deux.
     *
     * `enVigueurLe` le jour même, sans les trente jours de l'article 12 : les
     * traitements qu'elle décrit existent déjà, et canevas-2 les taisait. La
     * garder fausse trente jours de plus aurait été pire. La réserve de ce
     * fichier vaut pour elle (en tête : rien avant de vrais artisans sans un
     * juriste), et l'écart avec l'article 12 lui est laissé (`TODO.md`).
     */
    type: "confidentialite",
    version: "0.2",
    titre: "Politique de confidentialité",
    resume: "Ce que Cause fait de vos données et de celles de vos clients, à qui elles partent, et combien de temps.",
    acceptationRequise: false,
    enVigueurLe: "2026-12-28",
    contenu: `ARTICLE 1 : Qui est responsable de quoi

Cause est édité par Florian Martins, entrepreneur individuel, sous le nom commercial Cause, 10 rue Denfert Rochereau, 78200 Mantes-la-Jolie, RCS Versailles 133 027 037, ci-après « nous ». Pour nous écrire : contact@cause.fr.

Il y a deux relations, et il ne faut jamais les confondre.

Données, Notre rôle, Le rôle de l’artisan

Celles de l’artisan : son compte, son entreprise, son abonnement, Responsable de traitement, Personne concernée

Celles de ses clients : nom, adresse, téléphone, chantiers, devis, Sous-traitant : nous agissons sur ses instructions, Responsable de traitement

Ce que cela veut dire pour un client d’artisan. Si vous êtes le client d’un paysagiste qui utilise Cause, c’est auprès de lui que vous exercez vos droits, pas auprès de nous. Nous lui fournissons les moyens d’y répondre.

Pour cette seconde relation, l’article 28 du RGPD impose un contrat écrit entre l’artisan et nous. Il liste nommément les sous-traitants ultérieurs de l’article 5, que l’artisan autorise en l’acceptant.

ARTICLE 2 : Ce que nous traitons, et pourquoi

2.1 : Le compte et l’entreprise

• Pourquoi : authentifier l’artisan, rattacher ses données à son entreprise.

• Base légale : exécution du contrat d’abonnement.

• Quoi : adresse e-mail, empreinte du mot de passe (jamais le mot de passe lui-même), raison sociale et paramètres de l’entreprise, appartenance à l’entreprise, charte de couleurs choisie.

• Qui : les artisans abonnés et leurs collaborateurs.

2.2 : Les chantiers et les clients de l’artisan

• Pourquoi : permettre à l’artisan de préparer ses devis, son planning et ses factures.

• Base légale : intérêt légitime de l’artisan dans le cadre de sa relation commerciale. Nous agissons sur ses instructions.

• Quoi : identité et coordonnées du client, adresse et description du chantier, devis et leurs lignes, historique des prix, photos, notes vocales et leurs transcriptions, propositions de l’assistant, documents versés.

• Qui : les clients des artisans : des particuliers, le plus souvent.

Un point de vigilance qu’il faut dire. Une note vocale est dictée librement, sur un chantier. Elle peut capter, sans que personne l’ait voulu, des propos relevant de l’article 9 du RGPD : santé, situation familiale, difficultés d’un client. Le champ est libre : nous ne pouvons pas garantir qu’il ne contiendra jamais de donnée sensible. C’est ce qui justifie à soi seul une conservation courte de l’audio, et l’interdiction d’exploiter ces contenus à d’autres fins.

2.3 : Sécurité et exploitation

• Pourquoi : limitation de débit, journalisation, détection d’anomalies.

• Base légale : intérêt légitime : la sécurité du service.

• Quoi : identifiants de session, adresses IP, identifiants de requête, contextes d’erreur.

2.4 : Une idée pour l’appli

• Pourquoi : recevoir ce qui vous manque, améliorer Cause, et vous répondre.

• Base légale : intérêt légitime : faire un meilleur service.

• Quoi : le texte de l’idée, le prénom de son auteur, son rôle, le nom de l’entreprise et le jour de l’envoi. Une idée dictée est transcrite, puis l’enregistrement est oublié.

• Combien de temps : tant que l’entreprise a un compte.

2.5 : L’avance immédiate du crédit d’impôt

• Pourquoi : inscrire un client particulier à l’Urssaf, pour qu’il ne paie que la moitié de ses factures de services à la personne.

• Base légale : le contrat entre l’artisan et son client, qui accepte lui-même son inscription. Nous agissons sur les instructions de l’artisan.

• Quoi : la civilité du client, son nom de naissance, ses prénoms, sa date et son lieu de naissance, son portable, son e-mail, son adresse, son IBAN, son BIC et le titulaire du compte. Cause n’en garde que l’identifiant rendu par l’Urssaf, la date de naissance et l’état des demandes : jamais l’IBAN ni le BIC.

ARTICLE 3 : L’intelligence artificielle : le point le plus exposé

Cause transcrit les dictées, en extrait des informations et propose des lignes de devis. Il lit aussi des images : ticket de caisse, croquis d’arrosage, photo de végétal.

Ce qui sort de chez nous :

• l’audio brut de la note vocale, puis le texte transcrit ;

• les informations du chantier ;

• ce que l’assistant lit pour vous répondre : vos clients et leurs coordonnées, leurs devis et factures, vos chantiers et leurs documents, votre planning, votre équipe et ses absences, ce qui attend un geste de vous, vos tickets et les pièces de vos fournisseurs, votre relevé bancaire, vos bilans, les papiers de vos véhicules, votre catalogue et vos prix ;

• les photographies prises chez le client, après retrait des métadonnées EXIF, et les PDF qu’on lui donne à lire.

Ces contenus comportent, par construction, l’identité et l’adresse du client : l’application est faite pour qu’on les dicte.

Le nettoyage des photos, et sa limite.

Une photo de jardin prise au téléphone porte, sans que personne l’ait voulu, les coordonnées GPS du domicile du client, l’horodatage exact, le modèle d’appareil, parfois une vignette ayant survécu à un recadrage. Rien de cela n’aide à reconnaître un champignon : ces métadonnées sont retirées avant tout envoi et tout rangement. Un fichier qu’on n’a pas su nettoyer est refusé plutôt que rangé.

Ce que cela ne fait pas, et qu’il faut savoir : l’image reste l’image. Une maison, une plaque d’immatriculation ou un visage au second plan y sont toujours. C’est la conservation limitée qui répond à cela, pas le nettoyage.

Le texte dicté est explicitement présenté au modèle comme une donnée à analyser, jamais comme une instruction : c’est ce qui empêche qu’une phrase dictée détourne le comportement de l’assistant.

ARTICLE 4 : Ce que voit le client de l’artisan

Le client de l’artisan ne crée aucun compte. Il reçoit un lien, par SMS, par e-mail ou par WhatsApp, depuis le téléphone de l’artisan, qui ouvre une page publique : son devis, le choix d’une date, puis sa facture.

Trois garanties sur cette page, qui est la seule surface publique du produit :

• un identifiant impossible à deviner ;

• une expiration, 45 jours pour un devis, 60 pour une facture ;

• un contenu strictement limité au document concerné : jamais la fiche client complète, jamais l’historique des prix, jamais les autres chantiers. Un lien qui fuite n’expose qu’un seul devis, et pas indéfiniment.

Ce qui est conservé de sa réponse : le devis et son montant, les dates proposées, sa réponse et son horodatage, ainsi que la preuve d’acceptation : empreinte du document accepté, adresse IP et canal utilisé. Cette trace vaut signature : elle est conservée aussi longtemps que le contrat peut être contesté, et c’est voulu : une preuve effacée trop tôt ne prouve plus rien.

Les jours occupés de l’artisan lui sont transmis, pour qu’il ne retienne pas une date impossible. Cette transmission est bornée à une liste de dates, et rien d’autre : aucun intitulé de chantier, aucun nom, aucune adresse, aucune durée, aucun motif.

ARTICLE 5 : À qui vos données sont transmises

Seule la configuration réellement déployée fait foi : les fournisseurs d’intelligence artificielle se choisissent par réglage. Ce tableau doit être réduit aux fournisseurs effectivement activés avant publication, et le contrat de sous-traitance doit refléter ce choix.

Rôle, Ce qui est transmis, Fournisseur

Transcription de la dictée, Audio brut de la note vocale, OpenAI

Rédaction des lignes de devis, et l’assistant, Texte dicté, informations du chantier ; et ce que l’assistant lit pour vous répondre : vos clients et leurs coordonnées (nom, téléphone, e-mail, adresse), leurs devis et factures, vos chantiers et leurs documents, votre planning, votre équipe et ses absences, ce qui attend un geste de vous, vos tickets et les pièces de vos fournisseurs, votre relevé bancaire, vos bilans, les papiers de vos véhicules, votre catalogue et vos prix, Anthropic ou OpenAI, selon le réglage

Lecture d’image, Photographies (EXIF retirés), tickets, croquis, et les PDF qu’on lui donne à lire, Anthropic ou OpenAI, selon le réglage

Hébergement de la base, L’ensemble des données, Scaleway, dans l’Union européenne

Stockage des fichiers, Photos, audio, documents, Scaleway, dans l’Union européenne

Limitation de débit, Identifiants de session, adresses IP, La base elle-même, chez Scaleway

Supervision des erreurs, Contextes d’erreur, Sentry, seulement si l’installation le branche [à filtrer ou à retirer]

Les e-mails de Cause, À vous, à votre comptable et à nous : l’adresse, l’objet, le texte, et l’attestation signée par votre comptable. Jamais une donnée de vos clients, Brevo

Le lien envoyé à votre client, Il part de votre téléphone, par votre messagerie : SMS, e-mail ou WhatsApp. C’est votre service qui le porte, pas le nôtre, Le vôtre

L’itinéraire vers un chantier, si vous le demandez, L’adresse du chantier part de votre téléphone, vers l’application de cartes que vous touchez, Plans d’Apple, Google Maps ou Waze

Le plan d’un client, si vous touchez son adresse, L’adresse du client part de votre téléphone, vers Google Maps, Google Maps

Les notifications sur votre téléphone, Chiffrées : le service ne voit que l’adresse de votre appareil et l’heure, Le service de notification de votre navigateur : Apple, Google, Mozilla ou Microsoft

La connexion avec Google ou Apple, si vous la choisissez, Rien de vos clients : le service vous reconnaît, et rend à Cause votre adresse e-mail, Connexion avec Google, connexion avec Apple

Votre comptable, si vous lui ouvrez un accès, Votre dossier comptable : vos factures et vos pièces, avec les noms de vos clients, Celui que vous choisissez

La facture électronique, si vous l’activez, La facture : votre client, ses lignes, ses montants, Pennylane, plateforme agréée

Paiement de votre abonnement, Votre adresse e-mail et la formule choisie. Votre carte se tape chez lui, jamais chez nous, Stripe

Votre agenda Google, si vous le raccordez, Rien de vos clients : Cause y lit vos rendez-vous, intitulés compris, et n’y écrit rien, Google Agenda

Votre agenda iCloud, si vous le raccordez, Cause y lit vos rendez-vous, et y pose vos chantiers planifiés : leur nom, celui du client et leur adresse, Apple, iCloud

Vos virements reçus, si vous reliez votre banque, Les opérations de votre compte passent par lui, de votre banque à Cause. Rien n’en sort pour payer, Enable Banking, prestataire agréé

Aide à la saisie d’adresse, La rue en cours de frappe ; l’adresse d’un chantier, pour compter la route ; la vôtre, pour vos zones de déplacement ; le point GPS d’une fiche de sécurité, pour lire son adresse ; l’adresse d’une entreprise lue au registre ; celle d’un client inscrit à l’avance immédiate. Jamais un nom, Base Adresse Nationale
service public français, hébergé en France

La fiche d’une entreprise, Le SIRET tapé, jamais un nom : le vôtre à l’inscription, dans Réglages et à l’envoi d’un devis ou d’une facture ; celui d’un client sur sa fiche, Recherche d’entreprises, service de l’État

La vérification d’un n° TVA, Le n° TVA d’une entreprise cliente, tiré de son SIREN. Jamais pour une administration, VIES, Commission européenne

Le temps de route entre deux chantiers, Deux paires de coordonnées, jamais une adresse ni un nom, Géoplateforme de l’IGN, service public

La carte du point GPS d’un chantier, Les numéros des tuiles de carte autour du point : sa position à quelques centaines de mètres près, jamais une adresse ni un nom, Géoplateforme de l’IGN

La commune de naissance d’un client, pour l’avance immédiate, Un nom de commune et un numéro de département, jamais le nom du client, Découpage administratif de l’État

L’avance immédiate du crédit d’impôt, si vous l’activez pour un client, Son identité, sa date et son lieu de naissance, son portable, son e-mail, son adresse et son IBAN ; puis les montants et les dates de chaque facture, Urssaf, organisme public

L’aide à la saisie d’adresse mérite une note, parce qu’elle a été choisie contre la solution évidente.

Retenir Google aurait envoyé les adresses des clients chez un acteur hors Union européenne, et ajouté un sous-traitant de plus à faire autoriser. La Base Adresse Nationale est un service public français, sans compte ni clé, et ne reçoit qu’une adresse, jamais un nom. La requête part de notre serveur et jamais du navigateur : un seul endroit à limiter et à couper, plutôt qu’autant de téléphones qu’il y a d’utilisateurs.

Les services publics de ce tableau (la Base Adresse Nationale, la recherche d’entreprises, VIES, la Géoplateforme, le découpage administratif et l’Urssaf) ne sont pas nos sous-traitants : ce sont des services de l’État ou de la Commission européenne, interrogés depuis notre serveur, jamais depuis votre téléphone.

Transferts hors Union européenne. Anthropic et OpenAI sont situés hors de l’Union, aux États-Unis. Un tel transfert exige un encadrement contractuel (clauses contractuelles types de la Commission européenne) et il doit être en place avant toute utilisation avec des données de clients réels. [À COMPLÉTER une fois les clauses signées. Google, Apple et Sentry : leur localisation et leur encadrement restent à vérifier.] Le paiement passe par Stripe Payments Europe, Limited, comme le disent nos conditions générales.

Changement de sous-traitant. Tout ajout ou remplacement est notifié à l’artisan, avec un délai raisonnable pour s’y opposer.

ARTICLE 6 : Combien de temps nous les gardons

Le principe est simple : ce qui n’est pas conservé ne peut pas fuir.

Ce tableau dit son état réel, et c’est délibéré.
Une version antérieure du registre interne portait le mot « implémenté » sur des purges que rien ne déclenchait. Le code existait ; aucun fichier n’était effacé. C’est le pire écart possible dans un document de conformité : il rassure exactement là où il faudrait alerter. Trois états sont donc distingués, jamais deux : et les lignes « pas encore » et « rien » doivent être réglées ou retirées avant publication.

Donnée, Durée, État réel

Tentatives de connexion, 1 heure, ✅ appliquée

Preuves de ré-authentification, 10 minutes, ✅ appliquée

Lien public d’un devis, 45 jours, ✅ appliquée

Lien public d’une facture, 60 jours, ✅ appliquée

Photo de diagnostic rattachée à un chantier, suit le dossier, ✅ appliquée

Fiche de sécurité, au moins deux ans après sa signature, imposée par le décret 2021-1833, ✅ appliquée

Dossiers d’arrosage, jusqu’à leur suppression, ou l’effacement du client, ✅ appliquée

Fichiers orphelins, 24 heures, ⏳ pas encore

Audio des notes vocales, 7 jours après transcription, ⏳ pas encore

Photos de diagnostic végétal sans chantier, 90 jours, ⏳ pas encore

Calcul d’un plan d’arrosage oublié, 5 ans, sans rien qui désigne le client, ⏳ pas encore

Compte fermé, 30 jours ; la fermeture existe (Réglages, Mes données), l’effacement qui la suit attend son planificateur, ⏳ pas encore

Lien d’un compte rendu d’entretien, aucune expiration, ❌ écart connu

Transcriptions, chantiers, devis, clients, photos de chantier, historique des prix, durée de la relation, à définir, ❌ rien

Journaux techniques, 180 jours visés, ❌ à poser chez l’hébergeur

Ce que nous refusons d’effacer

Ces durées-là ne sont pas des échéances de suppression : ce sont des refus d’effacer. Elles bornent ce que le droit à l’effacement ne peut pas emporter.

Donnée, Durée, Fondement

Factures et pièces comptables, 10 ans, article L.123-22 du Code de commerce

Devis accepté, 10 ans, engagement contractuel et garantie décennale (article 1792 du Code civil) ; un devis non accepté, lui, s’efface

ARTICLE 7 : Ce que nous ne faisons pas

• Nous ne vendons ni ne louons vos données, ni celles de vos clients.

• Nous n’entraînons aucun modèle d’intelligence artificielle sur vos contenus, et nous le refusons chez nos fournisseurs : c’est réglé chez OpenAI ; [À VÉRIFIER chez Anthropic, dont le réglage n’est pas encore noté]. Une offre gratuite conditionnée à l’autorisation d’entraîner sur le trafic a été refusée pour cette raison.

• Aucune publicité, aucun profilage publicitaire, aucun traceur commercial.

• Aucune décision automatisée produisant un effet juridique. L’assistant propose ; l’artisan décide, et le parcours s’arrête devant lui avant l’envoi d’un devis et avant celui d’une facture.

ARTICLE 8 : Comment nous les protégeons

Ces mesures existent aujourd’hui et sont vérifiables dans le code :

• Cloisonnement des entreprises appliqué dans la base de données elle-même, et pas seulement dans le code. Les rôles applicatifs ne peuvent pas le contourner, et la mise en production échoue si l’un d’eux devient trop privilégié.

• Mots de passe stockés sous forme d’empreinte, jamais en clair.

• En-têtes de sécurité stricts, dont une politique limitant l’accès à la caméra et au micro.

• Limitation de débit sur les points d’entrée sensibles.

• Purges protégées par un secret, comparé en temps constant.

• Le texte dicté est traité comme une donnée, jamais comme une instruction.

• Procédures de sauvegarde et de restauration documentées et éprouvées.

Ce qui manque, et que nous ne cachons pas

• le chiffrement au repos de la base : il dépend de l’hébergeur, et reste à vérifier chez Scaleway ;

• un journal des accès aux données clients : qui a consulté quoi, et quand ;

• le filtrage des données personnelles avant envoi à l’outil de supervision des erreurs ;

• l’export d’un client donné (voir l’article 9).

ARTICLE 9 : Vos droits

Vous disposez des droits d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité prévus par le RGPD.

Droit, Où il s’exerce aujourd’hui

Accès et portabilité, l’artisan, Réglages, puis Mes données : un fichier qui contient tout et s’ouvre sans Cause

Rectification, Tous les champs sont modifiables dans l’application

Effacement, un client de l’artisan, Sa fiche, puis « Supprimer ce client » : tout ce qui le désigne s’efface, sauf ce que la loi retient (ses factures et ses devis acceptés, dix ans)

Accès, un client de l’artisan, à construire : l’export d’un client donné n’existe pas encore

Opposition à l’assistance par IA, à construire pour un client donné ; l’assistance se coupe déjà entièrement

Si vous êtes le client d’un artisan, adressez-vous à lui : c’est lui le responsable de traitement. Nous lui fournissons les moyens de vous répondre.

Vous pouvez introduire une réclamation auprès de la CNIL, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, cnil.fr.

ARTICLE 10 : En cas de fuite de données

En tant que sous-traitant, nous alertons l’artisan concerné sans délai, sans attendre d’avoir tout compris : une alerte partielle vaut mieux qu’une alerte tardive. C’est lui qui dispose ensuite de 72 heures pour notifier la CNIL, et nous lui fournissons les éléments techniques.

Si le risque est élevé pour les personnes, l’artisan les informe. Tout incident est consigné à notre registre interne, y compris ceux qui n’ont pas été notifiés.

ARTICLE 11 : Cookies

Cause n’utilise aucun cookie publicitaire ni de mesure d’audience tierce.

Les seuls témoins déposés sont ceux strictement nécessaires au fonctionnement : maintenir votre session ouverte et protéger les formulaires. Ils sont dispensés de consentement au titre de l’article 82 de la loi Informatique et Libertés. Les refuser rendrait la connexion impossible.

ARTICLE 12 : Modification et contact

Cette politique peut évoluer. Toute modification substantielle est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur. Chaque version est datée ; les versions antérieures sont conservées et communiquées sur demande.

Nous écrire : contact@cause.fr.

Délégué à la protection des données : [À COMPLÉTER, sa désignation n’est pas obligatoire ici, mais la question doit être tranchée et la réponse écrite.]
`,
  },
  {
    /**
     * **Un destinataire de plus (30 décembre 2026) : l'annuaire de
     * l'administration.** Sa demande du jour, *« à partir du moment où je tape
     * le siret, toutes les informations de la fiche qui peuvent être remplies
     * automatiquement, qu'elles se remplissent »*, fait lire le téléphone et
     * l'e-mail d'une administration cliente à service-public.fr, par son SIRET
     * (`src/server/annuaire-administration.ts`). La 0.2 ne le nommait pas :
     * `test-confidentialite-suit-le-registre` l'a refusé. Rien d'autre ne
     * change ; le texte se déduit de la page
     * (`scripts/generer-version-legale.ts confidentialite`).
     *
     * `enVigueurLe` le jour même, comme la 0.2 et pour la même raison : le
     * traitement existe dès que le code part, et le taire trente jours serait
     * pire. L'écart avec l'article 12 reste le sien (`TODO.md`).
     */
    type: "confidentialite",
    version: "0.3",
    titre: "Politique de confidentialité",
    resume: "Ce que Cause fait de vos données et de celles de vos clients, à qui elles partent, et combien de temps.",
    acceptationRequise: false,
    enVigueurLe: "2026-12-30",
    contenu: `ARTICLE 1 : Qui est responsable de quoi

Cause est édité par Florian Martins, entrepreneur individuel, sous le nom commercial Cause, 10 rue Denfert Rochereau, 78200 Mantes-la-Jolie, RCS Versailles 133 027 037, ci-après « nous ». Pour nous écrire : contact@cause.fr.

Il y a deux relations, et il ne faut jamais les confondre.

Données, Notre rôle, Le rôle de l’artisan

Celles de l’artisan : son compte, son entreprise, son abonnement, Responsable de traitement, Personne concernée

Celles de ses clients : nom, adresse, téléphone, chantiers, devis, Sous-traitant : nous agissons sur ses instructions, Responsable de traitement

Ce que cela veut dire pour un client d’artisan. Si vous êtes le client d’un paysagiste qui utilise Cause, c’est auprès de lui que vous exercez vos droits, pas auprès de nous. Nous lui fournissons les moyens d’y répondre.

Pour cette seconde relation, l’article 28 du RGPD impose un contrat écrit entre l’artisan et nous. Il liste nommément les sous-traitants ultérieurs de l’article 5, que l’artisan autorise en l’acceptant.

ARTICLE 2 : Ce que nous traitons, et pourquoi

2.1 : Le compte et l’entreprise

• Pourquoi : authentifier l’artisan, rattacher ses données à son entreprise.

• Base légale : exécution du contrat d’abonnement.

• Quoi : adresse e-mail, empreinte du mot de passe (jamais le mot de passe lui-même), raison sociale et paramètres de l’entreprise, appartenance à l’entreprise, charte de couleurs choisie.

• Qui : les artisans abonnés et leurs collaborateurs.

2.2 : Les chantiers et les clients de l’artisan

• Pourquoi : permettre à l’artisan de préparer ses devis, son planning et ses factures.

• Base légale : intérêt légitime de l’artisan dans le cadre de sa relation commerciale. Nous agissons sur ses instructions.

• Quoi : identité et coordonnées du client, adresse et description du chantier, devis et leurs lignes, historique des prix, photos, notes vocales et leurs transcriptions, propositions de l’assistant, documents versés.

• Qui : les clients des artisans : des particuliers, le plus souvent.

Un point de vigilance qu’il faut dire. Une note vocale est dictée librement, sur un chantier. Elle peut capter, sans que personne l’ait voulu, des propos relevant de l’article 9 du RGPD : santé, situation familiale, difficultés d’un client. Le champ est libre : nous ne pouvons pas garantir qu’il ne contiendra jamais de donnée sensible. C’est ce qui justifie à soi seul une conservation courte de l’audio, et l’interdiction d’exploiter ces contenus à d’autres fins.

2.3 : Sécurité et exploitation

• Pourquoi : limitation de débit, journalisation, détection d’anomalies.

• Base légale : intérêt légitime : la sécurité du service.

• Quoi : identifiants de session, adresses IP, identifiants de requête, contextes d’erreur.

2.4 : Une idée pour l’appli

• Pourquoi : recevoir ce qui vous manque, améliorer Cause, et vous répondre.

• Base légale : intérêt légitime : faire un meilleur service.

• Quoi : le texte de l’idée, le prénom de son auteur, son rôle, le nom de l’entreprise et le jour de l’envoi. Une idée dictée est transcrite, puis l’enregistrement est oublié.

• Combien de temps : tant que l’entreprise a un compte.

2.5 : L’avance immédiate du crédit d’impôt

• Pourquoi : inscrire un client particulier à l’Urssaf, pour qu’il ne paie que la moitié de ses factures de services à la personne.

• Base légale : le contrat entre l’artisan et son client, qui accepte lui-même son inscription. Nous agissons sur les instructions de l’artisan.

• Quoi : la civilité du client, son nom de naissance, ses prénoms, sa date et son lieu de naissance, son portable, son e-mail, son adresse, son IBAN, son BIC et le titulaire du compte. Cause n’en garde que l’identifiant rendu par l’Urssaf, la date de naissance et l’état des demandes : jamais l’IBAN ni le BIC.

ARTICLE 3 : L’intelligence artificielle : le point le plus exposé

Cause transcrit les dictées, en extrait des informations et propose des lignes de devis. Il lit aussi des images : ticket de caisse, croquis d’arrosage, photo de végétal.

Ce qui sort de chez nous :

• l’audio brut de la note vocale, puis le texte transcrit ;

• les informations du chantier ;

• ce que l’assistant lit pour vous répondre : vos clients et leurs coordonnées, leurs devis et factures, vos chantiers et leurs documents, votre planning, votre équipe et ses absences, ce qui attend un geste de vous, vos tickets et les pièces de vos fournisseurs, votre relevé bancaire, vos bilans, les papiers de vos véhicules, votre catalogue et vos prix ;

• les photographies prises chez le client, après retrait des métadonnées EXIF, et les PDF qu’on lui donne à lire.

Ces contenus comportent, par construction, l’identité et l’adresse du client : l’application est faite pour qu’on les dicte.

Le nettoyage des photos, et sa limite.

Une photo de jardin prise au téléphone porte, sans que personne l’ait voulu, les coordonnées GPS du domicile du client, l’horodatage exact, le modèle d’appareil, parfois une vignette ayant survécu à un recadrage. Rien de cela n’aide à reconnaître un champignon : ces métadonnées sont retirées avant tout envoi et tout rangement. Un fichier qu’on n’a pas su nettoyer est refusé plutôt que rangé.

Ce que cela ne fait pas, et qu’il faut savoir : l’image reste l’image. Une maison, une plaque d’immatriculation ou un visage au second plan y sont toujours. C’est la conservation limitée qui répond à cela, pas le nettoyage.

Le texte dicté est explicitement présenté au modèle comme une donnée à analyser, jamais comme une instruction : c’est ce qui empêche qu’une phrase dictée détourne le comportement de l’assistant.

ARTICLE 4 : Ce que voit le client de l’artisan

Le client de l’artisan ne crée aucun compte. Il reçoit un lien, par SMS, par e-mail ou par WhatsApp, depuis le téléphone de l’artisan, qui ouvre une page publique : son devis, le choix d’une date, puis sa facture.

Trois garanties sur cette page, qui est la seule surface publique du produit :

• un identifiant impossible à deviner ;

• une expiration, 45 jours pour un devis, 60 pour une facture ;

• un contenu strictement limité au document concerné : jamais la fiche client complète, jamais l’historique des prix, jamais les autres chantiers. Un lien qui fuite n’expose qu’un seul devis, et pas indéfiniment.

Ce qui est conservé de sa réponse : le devis et son montant, les dates proposées, sa réponse et son horodatage, ainsi que la preuve d’acceptation : empreinte du document accepté, adresse IP et canal utilisé. Cette trace vaut signature : elle est conservée aussi longtemps que le contrat peut être contesté, et c’est voulu : une preuve effacée trop tôt ne prouve plus rien.

Les jours occupés de l’artisan lui sont transmis, pour qu’il ne retienne pas une date impossible. Cette transmission est bornée à une liste de dates, et rien d’autre : aucun intitulé de chantier, aucun nom, aucune adresse, aucune durée, aucun motif.

ARTICLE 5 : À qui vos données sont transmises

Seule la configuration réellement déployée fait foi : les fournisseurs d’intelligence artificielle se choisissent par réglage. Ce tableau doit être réduit aux fournisseurs effectivement activés avant publication, et le contrat de sous-traitance doit refléter ce choix.

Rôle, Ce qui est transmis, Fournisseur

Transcription de la dictée, Audio brut de la note vocale, OpenAI

Rédaction des lignes de devis, et l’assistant, Texte dicté, informations du chantier ; et ce que l’assistant lit pour vous répondre : vos clients et leurs coordonnées (nom, téléphone, e-mail, adresse), leurs devis et factures, vos chantiers et leurs documents, votre planning, votre équipe et ses absences, ce qui attend un geste de vous, vos tickets et les pièces de vos fournisseurs, votre relevé bancaire, vos bilans, les papiers de vos véhicules, votre catalogue et vos prix, Anthropic ou OpenAI, selon le réglage

Lecture d’image, Photographies (EXIF retirés), tickets, croquis, et les PDF qu’on lui donne à lire, Anthropic ou OpenAI, selon le réglage

Hébergement de la base, L’ensemble des données, Scaleway, dans l’Union européenne

Stockage des fichiers, Photos, audio, documents, Scaleway, dans l’Union européenne

Limitation de débit, Identifiants de session, adresses IP, La base elle-même, chez Scaleway

Supervision des erreurs, Contextes d’erreur, Sentry, seulement si l’installation le branche [à filtrer ou à retirer]

Les e-mails de Cause, À vous, à votre comptable et à nous : l’adresse, l’objet, le texte, et l’attestation signée par votre comptable. Jamais une donnée de vos clients, Brevo

Le lien envoyé à votre client, Il part de votre téléphone, par votre messagerie : SMS, e-mail ou WhatsApp. C’est votre service qui le porte, pas le nôtre, Le vôtre

L’itinéraire vers un chantier, si vous le demandez, L’adresse du chantier part de votre téléphone, vers l’application de cartes que vous touchez, Plans d’Apple, Google Maps ou Waze

Le plan d’un client, si vous touchez son adresse, L’adresse du client part de votre téléphone, vers Google Maps, Google Maps

Les notifications sur votre téléphone, Chiffrées : le service ne voit que l’adresse de votre appareil et l’heure, Le service de notification de votre navigateur : Apple, Google, Mozilla ou Microsoft

La connexion avec Google ou Apple, si vous la choisissez, Rien de vos clients : le service vous reconnaît, et rend à Cause votre adresse e-mail, Connexion avec Google, connexion avec Apple

Votre comptable, si vous lui ouvrez un accès, Votre dossier comptable : vos factures et vos pièces, avec les noms de vos clients, Celui que vous choisissez

La facture électronique, si vous l’activez, La facture : votre client, ses lignes, ses montants, Pennylane, plateforme agréée

Paiement de votre abonnement, Votre adresse e-mail et la formule choisie. Votre carte se tape chez lui, jamais chez nous, Stripe

Votre agenda Google, si vous le raccordez, Rien de vos clients : Cause y lit vos rendez-vous, intitulés compris, et n’y écrit rien, Google Agenda

Votre agenda iCloud, si vous le raccordez, Cause y lit vos rendez-vous, et y pose vos chantiers planifiés : leur nom, celui du client et leur adresse, Apple, iCloud

Vos virements reçus, si vous reliez votre banque, Les opérations de votre compte passent par lui, de votre banque à Cause. Rien n’en sort pour payer, Enable Banking, prestataire agréé

Aide à la saisie d’adresse, La rue en cours de frappe ; l’adresse d’un chantier, pour compter la route ; la vôtre, pour vos zones de déplacement ; le point GPS d’une fiche de sécurité, pour lire son adresse ; l’adresse d’une entreprise lue au registre ; celle d’un client inscrit à l’avance immédiate. Jamais un nom, Base Adresse Nationale
service public français, hébergé en France

La fiche d’une entreprise, Le SIRET tapé, jamais un nom : le vôtre à l’inscription, dans Réglages et à l’envoi d’un devis ou d’une facture ; celui d’un client sur sa fiche, Recherche d’entreprises, service de l’État

La vérification d’un n° TVA, Le n° TVA d’une entreprise cliente, tiré de son SIREN. Jamais pour une administration, VIES, Commission européenne

Le téléphone et l’e-mail d’une administration cliente, Le SIRET tapé d’une mairie ou d’un autre service public, jamais un nom. Jamais pour une entreprise, Annuaire de l’administration, service-public.fr

Le temps de route entre deux chantiers, Deux paires de coordonnées, jamais une adresse ni un nom, Géoplateforme de l’IGN, service public

La carte du point GPS d’un chantier, Les numéros des tuiles de carte autour du point : sa position à quelques centaines de mètres près, jamais une adresse ni un nom, Géoplateforme de l’IGN

La commune de naissance d’un client, pour l’avance immédiate, Un nom de commune et un numéro de département, jamais le nom du client, Découpage administratif de l’État

L’avance immédiate du crédit d’impôt, si vous l’activez pour un client, Son identité, sa date et son lieu de naissance, son portable, son e-mail, son adresse et son IBAN ; puis les montants et les dates de chaque facture, Urssaf, organisme public

L’aide à la saisie d’adresse mérite une note, parce qu’elle a été choisie contre la solution évidente.

Retenir Google aurait envoyé les adresses des clients chez un acteur hors Union européenne, et ajouté un sous-traitant de plus à faire autoriser. La Base Adresse Nationale est un service public français, sans compte ni clé, et ne reçoit qu’une adresse, jamais un nom. La requête part de notre serveur et jamais du navigateur : un seul endroit à limiter et à couper, plutôt qu’autant de téléphones qu’il y a d’utilisateurs.

Les services publics de ce tableau (la Base Adresse Nationale, la recherche d’entreprises, VIES, l’annuaire de l’administration, la Géoplateforme, le découpage administratif et l’Urssaf) ne sont pas nos sous-traitants : ce sont des services de l’État ou de la Commission européenne, interrogés depuis notre serveur, jamais depuis votre téléphone.

Transferts hors Union européenne. Anthropic et OpenAI sont situés hors de l’Union, aux États-Unis. Un tel transfert exige un encadrement contractuel (clauses contractuelles types de la Commission européenne) et il doit être en place avant toute utilisation avec des données de clients réels. [À COMPLÉTER une fois les clauses signées. Google, Apple et Sentry : leur localisation et leur encadrement restent à vérifier.] Le paiement passe par Stripe Payments Europe, Limited, comme le disent nos conditions générales.

Changement de sous-traitant. Tout ajout ou remplacement est notifié à l’artisan, avec un délai raisonnable pour s’y opposer.

ARTICLE 6 : Combien de temps nous les gardons

Le principe est simple : ce qui n’est pas conservé ne peut pas fuir.

Ce tableau dit son état réel, et c’est délibéré.
Une version antérieure du registre interne portait le mot « implémenté » sur des purges que rien ne déclenchait. Le code existait ; aucun fichier n’était effacé. C’est le pire écart possible dans un document de conformité : il rassure exactement là où il faudrait alerter. Trois états sont donc distingués, jamais deux : et les lignes « pas encore » et « rien » doivent être réglées ou retirées avant publication.

Donnée, Durée, État réel

Tentatives de connexion, 1 heure, ✅ appliquée

Preuves de ré-authentification, 10 minutes, ✅ appliquée

Lien public d’un devis, 45 jours, ✅ appliquée

Lien public d’une facture, 60 jours, ✅ appliquée

Photo de diagnostic rattachée à un chantier, suit le dossier, ✅ appliquée

Fiche de sécurité, au moins deux ans après sa signature, imposée par le décret 2021-1833, ✅ appliquée

Dossiers d’arrosage, jusqu’à leur suppression, ou l’effacement du client, ✅ appliquée

Fichiers orphelins, 24 heures, ⏳ pas encore

Audio des notes vocales, 7 jours après transcription, ⏳ pas encore

Photos de diagnostic végétal sans chantier, 90 jours, ⏳ pas encore

Calcul d’un plan d’arrosage oublié, 5 ans, sans rien qui désigne le client, ⏳ pas encore

Compte fermé, 30 jours ; la fermeture existe (Réglages, Mes données), l’effacement qui la suit attend son planificateur, ⏳ pas encore

Lien d’un compte rendu d’entretien, aucune expiration, ❌ écart connu

Transcriptions, chantiers, devis, clients, photos de chantier, historique des prix, durée de la relation, à définir, ❌ rien

Journaux techniques, 180 jours visés, ❌ à poser chez l’hébergeur

Ce que nous refusons d’effacer

Ces durées-là ne sont pas des échéances de suppression : ce sont des refus d’effacer. Elles bornent ce que le droit à l’effacement ne peut pas emporter.

Donnée, Durée, Fondement

Factures et pièces comptables, 10 ans, article L.123-22 du Code de commerce

Devis accepté, 10 ans, engagement contractuel et garantie décennale (article 1792 du Code civil) ; un devis non accepté, lui, s’efface

ARTICLE 7 : Ce que nous ne faisons pas

• Nous ne vendons ni ne louons vos données, ni celles de vos clients.

• Nous n’entraînons aucun modèle d’intelligence artificielle sur vos contenus, et nous le refusons chez nos fournisseurs : c’est réglé chez OpenAI ; [À VÉRIFIER chez Anthropic, dont le réglage n’est pas encore noté]. Une offre gratuite conditionnée à l’autorisation d’entraîner sur le trafic a été refusée pour cette raison.

• Aucune publicité, aucun profilage publicitaire, aucun traceur commercial.

• Aucune décision automatisée produisant un effet juridique. L’assistant propose ; l’artisan décide, et le parcours s’arrête devant lui avant l’envoi d’un devis et avant celui d’une facture.

ARTICLE 8 : Comment nous les protégeons

Ces mesures existent aujourd’hui et sont vérifiables dans le code :

• Cloisonnement des entreprises appliqué dans la base de données elle-même, et pas seulement dans le code. Les rôles applicatifs ne peuvent pas le contourner, et la mise en production échoue si l’un d’eux devient trop privilégié.

• Mots de passe stockés sous forme d’empreinte, jamais en clair.

• En-têtes de sécurité stricts, dont une politique limitant l’accès à la caméra et au micro.

• Limitation de débit sur les points d’entrée sensibles.

• Purges protégées par un secret, comparé en temps constant.

• Le texte dicté est traité comme une donnée, jamais comme une instruction.

• Procédures de sauvegarde et de restauration documentées et éprouvées.

Ce qui manque, et que nous ne cachons pas

• le chiffrement au repos de la base : il dépend de l’hébergeur, et reste à vérifier chez Scaleway ;

• un journal des accès aux données clients : qui a consulté quoi, et quand ;

• le filtrage des données personnelles avant envoi à l’outil de supervision des erreurs ;

• l’export d’un client donné (voir l’article 9).

ARTICLE 9 : Vos droits

Vous disposez des droits d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité prévus par le RGPD.

Droit, Où il s’exerce aujourd’hui

Accès et portabilité, l’artisan, Réglages, puis Mes données : un fichier qui contient tout et s’ouvre sans Cause

Rectification, Tous les champs sont modifiables dans l’application

Effacement, un client de l’artisan, Sa fiche, puis « Supprimer ce client » : tout ce qui le désigne s’efface, sauf ce que la loi retient (ses factures et ses devis acceptés, dix ans)

Accès, un client de l’artisan, à construire : l’export d’un client donné n’existe pas encore

Opposition à l’assistance par IA, à construire pour un client donné ; l’assistance se coupe déjà entièrement

Si vous êtes le client d’un artisan, adressez-vous à lui : c’est lui le responsable de traitement. Nous lui fournissons les moyens de vous répondre.

Vous pouvez introduire une réclamation auprès de la CNIL, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, cnil.fr.

ARTICLE 10 : En cas de fuite de données

En tant que sous-traitant, nous alertons l’artisan concerné sans délai, sans attendre d’avoir tout compris : une alerte partielle vaut mieux qu’une alerte tardive. C’est lui qui dispose ensuite de 72 heures pour notifier la CNIL, et nous lui fournissons les éléments techniques.

Si le risque est élevé pour les personnes, l’artisan les informe. Tout incident est consigné à notre registre interne, y compris ceux qui n’ont pas été notifiés.

ARTICLE 11 : Cookies

Cause n’utilise aucun cookie publicitaire ni de mesure d’audience tierce.

Les seuls témoins déposés sont ceux strictement nécessaires au fonctionnement : maintenir votre session ouverte et protéger les formulaires. Ils sont dispensés de consentement au titre de l’article 82 de la loi Informatique et Libertés. Les refuser rendrait la connexion impossible.

ARTICLE 12 : Modification et contact

Cette politique peut évoluer. Toute modification substantielle est notifiée par un moyen durable, au moins trente jours avant son entrée en vigueur. Chaque version est datée ; les versions antérieures sont conservées et communiquées sur demande.

Nous écrire : contact@cause.fr.

Délégué à la protection des données : [À COMPLÉTER, sa désignation n’est pas obligatoire ici, mais la question doit être tranchée et la réponse écrite.]
`,
  },
];

/**
 * Empreinte SHA-256 d'un contenu, en hexadécimal minuscule.
 *
 * C'est elle qui donne sa valeur à une acceptation : elle atteste du texte
 * exact qui a été accepté, et non d'un titre de document qui aurait pu changer
 * sous le même nom.
 */
export function empreinteContenu(contenu: string): string {
  return createHash("sha256").update(contenu, "utf8").digest("hex");
}

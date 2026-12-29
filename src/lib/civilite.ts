/**
 * Comment on nomme un client, sur un document qui part chez lui.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Le patron, le 13 août 2026, capture du devis à l'appui :** *« il faut qu'il
 * y ait écrit monsieur Martins et pas chez Martins »*, et pour la ligne du
 * client : *« c'est M. Martins »*.
 *
 * Il saisit « Martins » à la création du chantier. L'application ajoutait
 * « Chez » devant — la phrase de l'artisan qui parle de son chantier, pas celle
 * du document qu'il signe. Sur un devis, on s'adresse à quelqu'un.
 *
 * ── CE QUE CETTE FONCTION SUPPOSE, ET QU'IL FAUT SAVOIR ─────────────────────
 *
 * **La civilité est un défaut, pas une donnée.** Il n'existe aucun champ de
 * civilité dans `clients` : quand le patron tape « Martins », rien ne dit si
 * c'est un homme, une femme ou une société. Écrire « Mr. » là où il faudrait
 * « Mme » est une faute visible par le client — c'est le prix de ce choix, et
 * il est assumé parce que le patron l'a demandé en connaissance du nom qu'il
 * avait saisi.
 *
 * Ce que la fonction sait éviter, en revanche, et qui serait pire :
 *
 * - **« Mr. Mme Roux »** — un nom qui porte déjà sa civilité la garde,
 *   quelle qu'en soit la graphie (`M.`, `Mr`, `Mme`, `Mlle`, `Dr`…).
 * - **« Mr. SARL Untel »** — une raison sociale n'est pas une personne.
 *   La liste des marqueurs est volontairement courte et explicite : mieux vaut
 *   la compléter le jour où un cas passe que deviner large et se tromper sur un
 *   vrai patronyme.
 *
 * **Une seule définition, et elle sert partout** (`CLAUDE.md` §3) : le nom du
 * chantier à la création, la fiche du devis, la ligne du client. Deux copies de
 * cette règle finiraient par diverger, et le patron lirait « Mr. Martins » en
 * tête d'un écran et « Martins » trois lignes plus bas.
 */

/**
 * Les deux civilités qu'il peut choisir, et le mot qui les écrit.
 *
 * **Sa demande du 13 août 2026, au soir :** *« il faut intégrer une case
 * monsieur-madame, sous la forme Mr Mme, en cliquable, on choisit au-dessus du
 * nom. »* Depuis, la civilité est une **donnée** : elle vit sur la fiche client
 * (migration 0038) et se recopie sur le devis et la facture.
 */
export const CIVILITES = { mr: "Mr.", mme: "Mme" } as const;

export type Civilite = keyof typeof CIVILITES;

/**
 * La civilité d'un CLIENT : Mr, Mme, ou **Entreprise** — son choix du
 * 4 octobre 2026 (`appli/ni-mr-ni-mme.html`). Une entreprise cliente sans
 * mot-repère dans son nom (« Jardins Ribault ») recevait « Mr. » par défaut,
 * sur la fiche, le devis et la facture. « Entreprise » est un choix comme les
 * deux autres : le nom s'écrit seul.
 *
 * `Civilite` reste celle d'une PERSONNE (le compte de l'artisan) : une
 * entreprise n'y a pas de sens.
 */
export type CiviliteClient = Civilite | "entreprise" | "public";

/**
 * Le mot de chaque pastille de la fiche, sans point (« Mr », comme il l'écrit).
 * « Public », son choix du 22 octobre 2026 : une mairie, un département, une
 * communauté de communes.
 */
export const PASTILLES_CIVILITE: Record<CiviliteClient, string> = {
  mr: "Mr",
  mme: "Mme",
  entreprise: "Entreprise",
  public: "Public",
};

/** Ce qu'il a choisi, ou `null` s'il n'a rien choisi. */
export type CiviliteChoisie = CiviliteClient | null | undefined;

/**
 * Le choix porte-t-il un « Mr. » ou un « Mme » à écrire devant le nom ? Une
 * entreprise et un client public n'en portent pas : une seule question, pour
 * que la cinquième pastille, s'il y en a une, ne s'oublie nulle part.
 */
export function estUnePersonne(civilite: CiviliteChoisie): civilite is Civilite {
  return civilite === "mr" || civilite === "mme";
}

/**
 * Les cases de plus qu'une pastille ouvre, sous le nom du client — la fiche,
 * la création du chantier et l'enregistrement posent la même question.
 *
 * | | SIRET | N° TVA | Code service | À l'étranger |
 * |---|---|---|---|---|
 * | Entreprise | oui, sauf à l'étranger | oui | non | oui |
 * | Public | oui | non : la sous-traitance ne vaut pas pour lui | oui, pour Chorus Pro | non |
 *
 * **« À l'étranger », sa réponse A du 27 décembre 2026**
 * (`appli/soignee/entreprise-a-l-etranger.html`) : une entreprise établie hors
 * de France n'a pas de SIRET ; cochée, sa case part, sans rien effacer, comme
 * repassé sur Mr ou Mme. La case n'est dessinée que sur sa fiche ; la création
 * du chantier lit celle de la fiche d'où elle part ou qu'elle reconnaît, et la
 * porte qui complète la fiche la relit (`completerSaFicheDeLaSaisie`). Un client
 * inconnu n'en a pas : la case SIRET reste, jamais exigée.
 */
export function casesDuClient(
  civilite: CiviliteChoisie,
  aLEtranger?: boolean | null
): { siret: boolean; numeroTva: boolean; codeService: boolean; aLEtranger: boolean } {
  return {
    siret: civilite === "public" || (civilite === "entreprise" && aLEtranger !== true),
    numeroTva: civilite === "entreprise",
    codeService: civilite === "public",
    aLEtranger: civilite === "entreprise",
  };
}

/**
 * Le SIRET que ses pièces portent : celui de sa fiche, pour un client qui en a
 * un (`casesDuClient`), une entreprise établie en France ou un client public.
 * Sa règle du 27 décembre 2026 : *« Un client particulier n'a pas de siret
 * seulement une entreprise »*. Repassé sur Mr ou Mme, ou coché « À
 * l'étranger », il reste sur la fiche sans partir sur un devis ni une facture
 * (la trouvaille 5 de la revue du 27 décembre 2026).
 *
 * **Sans civilité, c'est le nom qui dit ce qu'il est** (`categorieDuClient`),
 * comme pour sa liste de clients, la sous-traitance et Chorus Pro. Une
 * civilité retirée laissait partir le SIRET resté sur la fiche sous « Mr. Jean
 * Morel » (`scripts/test-siret-du-client-db.ts`). « Collège Jules Verne » sans
 * civilité est un client public : son SIRET part, sans « Mr. » devant
 * (`avecCivilite`).
 */
export function siretDuClient(client: {
  nom: string | null | undefined;
  civilite: CiviliteChoisie;
  aLEtranger?: boolean | null;
  siret: string | null;
}): string | null {
  return attendUnSiret(client) ? client.siret : null;
}

/**
 * Ce client a-t-il un SIRET : ce que ses pièces portent (`siretDuClient`), et
 * ce que sa facture réclame au 1er septembre 2027 (`siretDuClientManque`). Une
 * seule règle pour les deux, sans quoi l'une exigerait ce que l'autre efface.
 */
export function attendUnSiret(client: {
  nom: string | null | undefined;
  civilite: CiviliteChoisie;
  aLEtranger?: boolean | null;
}): boolean {
  return casesDuClient(pastilleDeLaCategorie(categorieDuClient(client.nom, client.civilite)), client.aLEtranger).siret;
}

/** La pastille d'une catégorie : un particulier n'en a aucune d'office (Mr ou Mme se choisissent). */
function pastilleDeLaCategorie(categorie: CategorieClient): "entreprise" | "public" | null {
  return categorie === "particulier" ? null : categorie;
}

/**
 * Le mot posé devant un nom nu **quand il n'a rien choisi**. Un seul endroit
 * pour en changer — et il A changé.
 *
 * **Le patron, le 13 août 2026, après avoir vu « Monsieur Martins » à l'écran :**
 * *« Mr. Martins, pas Monsieur. »* C'est sa forme, sur ses documents ; l'usage
 * français écrirait « M. », mais c'est lui qui signe les devis.
 *
 * Tout ce qui affiche un client passe par ici : changer ce mot suffit, et les
 * contrôles construisent leurs attentes à partir de cette constante plutôt que
 * de recopier le mot — sans quoi la moindre correction de sa part rougirait une
 * dizaine de suites sans rien apprendre à personne.
 */
export const CIVILITE_PAR_DEFAUT = CIVILITES.mr;

/**
 * Les civilités qu'on RETIRE du nom, et la pastille que chacune désigne — ou
 * `null` quand aucune des deux ne peut la porter.
 *
 * **Sa demande du 7 septembre 2026, capture de la dictée à l'appui :** il a
 * dicté « monsieur Ludovic », et la case du nom portait « Monsieur Ludovic ».
 * *« Il ne faut jamais qu'il y ait marqué monsieur, madame ou quoi que ce soit
 * d'autre à part le nom dans cette case-là. Mais est-ce que c'est possible que
 * lorsqu'il entend monsieur ou madame, il vienne sélectionner tout seul en haut
 * soit le monsieur, soit le madame ? »*
 *
 * Le mot dit n'est donc pas perdu : il quitte le nom pour aller là où il est
 * une DONNÉE — la pastille, d'où il se recopie sur le devis et la facture
 * (`ChoixCivilite`). Un mot laissé dans le nom se serait retrouvé tel quel sur
 * le document, et il y a écrit « Monsieur » là où il écrit « Mr. ».
 *
 * ── « DOCTEUR » ET « MAÎTRE » AUSSI, ET C'EST LUI QUI L'A TRANCHÉ ───────────
 *
 * J'avais fait l'inverse, et je le lui ai dit : ces deux titres ne désignent
 * aucune pastille, donc les retirer les efface sans laisser de trace, et le nom
 * nu reçoit alors le défaut « Mr. » — **« Mr. Rivière » pour une femme
 * médecin**. Sa réponse, le jour même : *« Docteur et maître ne doivent pas
 * apparaître dans le nom. Seulement les noms de famille ! »*
 *
 * Sa règle prime, et elle se tient : la case du nom porte un nom, un point.
 * **Ce que ça coûte, et qu'il faut savoir :** un titre dicté disparaît, et la
 * pastille reste vide — donc « Mr. » par défaut sur le document. La pastille
 * est juste au-dessus, à un appui, et il relit la fiche avant de créer le
 * chantier ; c'est cet arrêt-là qui rattrape le cas.
 *
 * `null` plutôt qu'une absence de la liste : « retirer, sans rien allumer » est
 * une décision, pas un oubli, et elle doit se lire comme telle.
 *
 * ── « MM » EST MADAME, ET C'EST LUI QUI L'A TRANCHÉ (3 novembre 2026) ───────
 *
 * L'usage officiel écrit « MM. » pour Messieurs. Ses mots, devant l'import de
 * ses anciens devis : *« MM pour madame ou Mm ou M ou M. »*. Sur ses pièces,
 * « MM Dupont » est une cliente : c'est donc Madame, avec ou sans point, et
 * « Messieurs » en toutes lettres reste Monsieur. Ce qui compte pour ranger
 * une pièce, c'est le nom ; une civilité fausse se corrige d'un appui sur la
 * fiche, un nom faux range la facture chez quelqu'un d'autre.
 */
const CIVILITES_A_RETIRER: Record<string, Civilite | null> = {
  m: "mr",
  mr: "mr",
  mm: "mme",
  monsieur: "mr",
  messieurs: "mr",
  mme: "mme",
  mmes: "mme",
  mlle: "mme",
  melle: "mme",
  madame: "mme",
  mesdames: "mme",
  mademoiselle: "mme",
  dr: null,
  docteur: null,
  me: null,
  maitre: null,
};

/**
 * Civilités déjà écrites, sous les graphies qu'un artisan tape vraiment.
 *
 * Comparées sans accent ni casse, et **suivies d'un séparateur** : sans cela,
 * « Merlin » commencerait par « m » et « Mathieu Dubois » passerait pour un
 * « M. » — le contrôle attrape les deux.
 *
 * **Elle se DÉDUIT de la liste ci-dessus**, elle ne la recopie pas : une
 * seconde liste à tenir à jour aurait divergé au premier mot ajouté, et la
 * divergence se serait vue sur un devis, pas ici.
 */
const CIVILITES_CONNUES = Object.keys(CIVILITES_A_RETIRER);

/**
 * La pastille qu'UN mot désigne, lu dans un texte : « MME » et « Madame »
 * désignent Mme, « M. » et « MONSIEUR » Mr. `null` pour tout autre mot, et
 * pour les titres (Dr, Me), qui n'en désignent aucune.
 *
 * C'est la même liste que celle qui détache la civilité d'un nom dicté :
 * l'import de ses anciens devis (`src/lib/import-pieces.ts`) la lit par ici,
 * et une graphie apprise d'un côté l'est de l'autre.
 *
 * **`Object.hasOwn` et non `in`** : un mot du texte comme « constructor »
 * trouverait sinon une valeur dans le prototype de l'objet.
 */
export function pastilleDuMot(mot: string): Civilite | null {
  const cle = aplati(mot.trim().replace(/\.$/, ""));
  return Object.hasOwn(CIVILITES_A_RETIRER, cle) ? CIVILITES_A_RETIRER[cle] : null;
}

/**
 * Marqueurs de raison sociale. Courte à dessein : chaque entrée est un mot
 * qu'aucun patronyme français ne porte seul.
 */
const MARQUEURS_SOCIETE = [
  "sarl",
  "sas",
  "sasu",
  "sa",
  "eurl",
  "sci",
  "scp",
  "snc",
  "ei",
  "eirl",
  "scop",
  "gaec",
  "association",
  "asso",
  "syndic",
  "copropriete",
  "mairie",
  "commune",
  "ville",
  "societe",
  "entreprise",
  "etablissements",
  "ets",
  "cabinet",
  "groupe",
  "cie",
];

/** Sans accents, sans casse : « Rivière » et « RIVIERE » sont le même mot. */
function aplati(texte: string): string {
  return texte
    .normalize("NFD")
    // Les signes combinants écrits en clair : la même classe posée avec de
    // vrais accents ne se relit pas, et se casse au premier outil qui
    // normalise le fichier.
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Le nom porte-t-il DÉJÀ une civilité écrite à la main ?
 *
 * Séparée de la détection de société depuis le 13 août 2026, et ce n'est pas
 * un rangement : un choix explicite doit primer sur « ça ressemble à une
 * société », **jamais** sur « la civilité y est déjà ». Les deux questions
 * mêlées, toucher « Mme » sur « Mme Roux » écrivait « Mme Mme Roux ».
 */
export function aDejaUneCivilite(nom: string): boolean {
  const mots = aplati(nom.trim()).split(/[^0-9a-z]+/).filter(Boolean);
  if (mots.length === 0) return true;
  // La civilité ne compte que **devant** : « Jean-Marie » n'en est pas une, et
  // « Dupont Me Untel » non plus.
  return CIVILITES_CONNUES.includes(mots[0]);
}

/** Le nom porte-t-il déjà une civilité, ou est-ce une raison sociale ? */
export function porteDejaSonAppellation(nom: string): boolean {
  const mots = aplati(nom.trim()).split(/[^0-9a-z]+/).filter(Boolean);
  if (mots.length === 0) return true;
  if (aDejaUneCivilite(nom)) return true;

  // Un marqueur de société, lui, peut se trouver n'importe où — « Untel SARL »
  // se rencontre autant que « SARL Untel ».
  return mots.some((mot) => MARQUEURS_SOCIETE.includes(mot));
}

/**
 * CE CLIENT EST-IL UNE ENTREPRISE ? — la porte « Vos entreprises » et le
 * devis en sous-traitance (4 octobre 2026) posent la même question.
 *
 * **Son choix d'abord** : « Entreprise » coché, oui ; « Mr » ou « Mme », non,
 * même si le nom contient un mot de société (c'est lui qui sait). **Sans
 * choix**, le nom tranche, par les mêmes mots que ceux qui retirent déjà le
 * « Mr. » (SARL, Mairie…) : une même liste pour les deux questions, sinon
 * « SARL Untel » s'écrirait sans Mr et resterait rangé chez les particuliers.
 */
export function estUneEntreprise(nom: string | null | undefined, civilite?: CiviliteChoisie): boolean {
  if (civilite === "entreprise") return true;
  if (civilite) return false;
  // **Une collectivité n'est pas une entreprise** (22 octobre 2026) : « Mairie »
  // retire le Mr. comme « SARL », mais la mairie a sa porte à elle, et on ne
  // sous-traite pas pour elle. Avant, le bouton « Sous-traitance, sans TVA »
  // s'offrait sur la facture d'une « Mairie de… ».
  if (estUnClientPublic(nom, civilite)) return false;
  const mots = aplati((nom ?? "").trim()).split(/[^0-9a-z]+/).filter(Boolean);
  return mots.some((mot) => MARQUEURS_SOCIETE.includes(mot));
}

/**
 * SA FACTURE PASSE-T-ELLE PAR LA FACTURE ÉLECTRONIQUE ? Une entreprise établie
 * en France, et elle seule : la pièce qui part est alors une Factur-X, déposée
 * sur la plateforme quand il en a relié une.
 *
 * **Une entreprise à l'étranger, sa réponse A du 27 décembre 2026**
 * (`appli/soignee/entreprise-a-l-etranger.html`) : sa facture relève de
 * l'e-reporting, pas de la facture électronique (CGI, art. 290, I-1°-d ;
 * BOI-TVA-DECLA-20-30-50-10, § 50). Elle part en PDF : l'annuaire de la
 * plateforme la refuserait faute de SIRET, et la Factur-X écrirait la France
 * pour son pays. Une mairie passe par Chorus Pro : `estUneEntreprise` la laisse
 * déjà dehors.
 */
export function recoitLaFactureElectronique(client: {
  nom: string | null | undefined;
  civilite?: CiviliteChoisie;
  aLEtranger?: boolean | null;
}): boolean {
  return estUneEntreprise(client.nom, client.civilite) && client.aLEtranger !== true;
}

/**
 * Les mots d'une collectivité, quand il n'a rien choisi.
 *
 * **Séparée de `MARQUEURS_SOCIETE`, et c'est voulu.** Celle-là décide aussi du
 * « Mr. », et elle est confrontée mot pour mot à la migration 0036
 * (`scripts/test-civilite.ts`) : y ajouter « département » ferait diverger le
 * code des noms de chantiers que la migration a écrits. Celle-ci décide de la
 * catégorie, et retire le « Mr. » d'une collectivité nommée sans pastille
 * (`avecCivilite`, sa réponse du 27 décembre 2026) ; un chantier déjà créé
 * garde le nom écrit à sa création.
 */
const MARQUEURS_PUBLICS = [
  "mairie",
  "commune",
  "communes",
  "communaute",
  "ville",
  "departement",
  "region",
  "metropole",
  "agglomeration",
  "sivom",
  "sivu",
  "ccas",
  "prefecture",
  // Sa demande du 3 novembre 2026, pour l'import de ses anciennes pièces :
  // « les collectivités, les services publics, c'est pareil ». Le conseil
  // départemental ou régional, le syndicat intercommunal, l'école, le collège,
  // le lycée, l'hôpital, l'office public de l'habitat.
  "departemental",
  "regional",
  "intercommunal",
  "intercommunale",
  "ecole",
  "college",
  "lycee",
  "hopital",
  "public",
];

/**
 * Les formes juridiques d'une SOCIÉTÉ : une collectivité n'en porte jamais.
 *
 * Elles l'emportent sur les mots publics depuis que l'école et l'hôpital en
 * sont (3 novembre 2026) : « Auto-école Martin SARL » ou « Clinique de
 * l'Hôpital SAS » sont des entreprises, et rangées chez les services publics
 * elles auraient reçu les règles de Chorus Pro.
 */
export const FORMES_DE_SOCIETE = ["sarl", "sas", "sasu", "sa", "eurl", "sci", "scp", "snc", "ei", "eirl", "scop", "gaec"];

/**
 * LES TROIS LISTES DE SES CLIENTS — sa demande du 22 octobre 2026 : les
 * particuliers d'office, puis une porte « Vos entreprises » et une porte
 * « Services publics », toujours visibles, même vides.
 */
export type CategorieClient = "particulier" | "entreprise" | "public";

export function categorieDuClient(nom: string | null | undefined, civilite?: CiviliteChoisie): CategorieClient {
  if (estUnClientPublic(nom, civilite)) return "public";
  if (estUneEntreprise(nom, civilite)) return "entreprise";
  return "particulier";
}

/** Les mots de chaque liste : une table, pour que les trois écrans parlent pareil. */
export const MOTS_DE_LA_CATEGORIE: Record<
  CategorieClient,
  { titre: string; un: string; des: string; trouve: string; aucun: string }
> = {
  particulier: {
    titre: "Vos clients",
    un: "client",
    des: "clients",
    trouve: "trouvé",
    aucun: "Aucun client pour l'instant. Ils naissent avec vos chantiers.",
  },
  // « Vos partenaires » depuis sa planche soignée du 25 octobre 2026, retenue
  // le 29 : la catégorie reste « entreprise » en base, seul le nom change.
  entreprise: {
    titre: "Vos partenaires",
    un: "partenaire",
    des: "partenaires",
    trouve: "trouvé",
    aucun: "Aucun partenaire pour l'instant.",
  },
  public: {
    titre: "Services publics",
    un: "service public",
    des: "services publics",
    trouve: "trouvé",
    aucun: "Aucun service public pour l'instant.",
  },
};


/**
 * CE CLIENT EST-IL PUBLIC ? — mairie, département, communauté de communes :
 * celui qui paie par Chorus Pro. Son choix du 22 octobre 2026
 * (`appli/facture-mairie-chorus.html`) : une quatrième pastille, « Public ».
 *
 * **Son choix d'abord**, comme pour l'entreprise ; **sans choix**, le nom
 * tranche, pour que la « Mairie de… » d'avant la pastille trouve sa porte
 * toute seule.
 */
export function estUnClientPublic(nom: string | null | undefined, civilite?: CiviliteChoisie): boolean {
  if (civilite === "public") return true;
  if (civilite) return false;
  const mots = aplati((nom ?? "").trim()).split(/[^0-9a-z]+/).filter(Boolean);
  if (mots.some((mot) => FORMES_DE_SOCIETE.includes(mot))) return false;
  return mots.some((mot) => MARQUEURS_PUBLICS.includes(mot));
}

/**
 * « Martins » → « Mr. Martins », ou « Mme Martins » s'il l'a choisi.
 *
 * **Idempotente** : l'appliquer deux fois donne le même résultat. C'est ce qui
 * permet de la poser sur un nom déjà stocké sans risquer « Mr. Mr. Martins » —
 * cas réel, puisque les chantiers créés avant le 13 août 2026 portent leur nom
 * en base.
 *
 * **Un choix explicite prime sur tout le reste, y compris sur la détection.**
 * S'il a touché « Mme » pour une cliente que la liste des sociétés attrapait à
 * tort (« Mme Boulangerie du Bourg »), c'est lui qui a raison : la détection
 * n'existe que pour combler son silence, pas pour le contredire. Un nom qui
 * porte DÉJÀ sa civilité n'en reçoit pas une seconde, choix ou non — sans quoi
 * « Mme Roux » deviendrait « Mme Mme Roux » au premier appui.
 *
 * @param nom Ce que le patron a saisi. Vide ou absent : rien n'est fabriqué.
 * @param civilite Ce qu'il a CHOISI, ou `null`/`undefined` s'il n'a rien dit —
 *   auquel cas la règle d'avant le 13 août 2026 s'applique encore : civilité
 *   par défaut sur un patronyme nu, rien sur une société. C'est ce qui fait que
 *   les clients d'avant ne changent pas d'apparence du jour au lendemain.
 */
export function avecCivilite(nom: string | null | undefined, civilite?: CiviliteChoisie): string {
  const propre = nom?.trim() ?? "";
  if (propre === "") return "";
  if (aDejaUneCivilite(propre)) return propre;
  if (estUnePersonne(civilite)) return `${CIVILITES[civilite]} ${propre}`;
  // Une entreprise ou une mairie ne reçoit ni Mr ni Mme : c'est tout le sens du choix.
  if (civilite) return propre;
  if (porteDejaSonAppellation(propre)) return propre;
  // Une collectivité non plus, nommée sans pastille (sa réponse du 27 décembre
  // 2026 : *« ok, de toute façon il écrira MR si besoin »*). Ses mots restent
  // hors de `porteDejaSonAppellation`, que la migration 0036 partage.
  if (estUnClientPublic(propre, null)) return propre;
  return `${CIVILITE_PAR_DEFAUT} ${propre}`;
}

/**
 * « Monsieur Ludovic » → le nom « Ludovic », et la pastille « Mr ».
 *
 * **Sa demande du 7 septembre 2026**, devant la case du nom remplie par la
 * dictée : *« il ne faut jamais qu'il y ait marqué monsieur, madame ou quoi que
 * ce soit d'autre à part le nom dans cette case-là »*, et le mot entendu doit
 * *« venir sélectionner tout seul en haut soit le monsieur, soit le madame »*.
 *
 * **L'inverse exact d'`avecCivilite`** — et c'est pour cela que les deux vivent
 * dans le même fichier, sur la même liste de mots. Séparées, l'une aurait
 * appris une graphie que l'autre ignorerait : « Melle Roux » détachée ici, et
 * « Mr. » reposé devant là-bas.
 *
 * **Ce qu'elle ne fait PAS, et qui est délibéré :**
 *
 * - **Elle ne détache qu'en TÊTE.** « Jean-Marie Leme » garde son nom entier :
 *   une civilité au milieu d'un nom n'en est pas une.
 * - **Elle ne détache qu'UNE fois.** « Monsieur Monsieur » n'existe pas dans la
 *   bouche de personne, et boucler ferait disparaître un vrai patronyme le jour
 *   où l'un d'eux ressemble à une civilité.
 * - **Elle retire « Docteur » et « Maître » SANS allumer de pastille**, parce
 *   qu'il l'a tranché : *« seulement les noms de famille ! »*. Le titre
 *   disparaît donc, et le document portera « Mr. » par défaut — le prix est
 *   écrit sur `CIVILITES_A_RETIRER`, et il l'a payé en connaissance de cause.
 * - **Elle ne sait pas qu'une enseigne peut s'appeler « Monsieur ».** « Monsieur
 *   Bricolage » rendrait « Bricolage » avec la pastille « Mr ». Le patron relit
 *   la fiche avant de créer le chantier — c'est l'arrêt du parcours qui rattrape
 *   ce cas-là, et il ne se paie qu'en une correction visible.
 *
 * Le nom rendu est **coupé dans la chaîne d'origine**, jamais reconstruit : sa
 * casse et ses accents sont ceux qui ont été dictés. Le reconstruire à partir
 * des mots aplatis aurait rendu « riviere » pour « Rivière ».
 */
export function detacherCivilite(nom: string | null | undefined): {
  nom: string;
  civilite: Civilite | null;
} {
  const propre = nom?.trim() ?? "";
  // Le premier mot, son point d'abréviation éventuel, et ce qui l'en sépare.
  // Le point est hors du groupe : « M. » et « M » sont le même mot.
  //
  // **`\p{L}` et non `\w` : « Maître » se serait arrêté à « Ma ».** En
  // JavaScript, `\w` reste l'alphabet anglais même sous le drapeau `u` — le
  // « î » y est un séparateur. Le seul titre accentué de la liste passait donc
  // au travers, et c'est le contrôle qui l'a montré.
  const tete = propre.match(/^(\p{L}+)\.?(?:[\s,]+|$)/u);
  if (!tete) return { nom: propre, civilite: null };

  // **`in` et non une valeur vraie** : « Docteur » est dans la liste AVEC la
  // valeur `null` — il se retire sans rien allumer. Tester la valeur aurait
  // confondu « je ne connais pas ce mot » et « ce mot ne désigne aucune
  // pastille », et le titre serait resté dans le nom.
  const mot = aplati(tete[1]);
  if (!(mot in CIVILITES_A_RETIRER)) return { nom: propre, civilite: null };
  const civilite = CIVILITES_A_RETIRER[mot];

  return { nom: propre.slice(tete[0].length).trim(), civilite };
}

/**
 * Le nom et la pastille que sa fiche montre en s'ouvrant (« Ses coordonnées »),
 * et pendant qu'il tape le nom (`pastilleVue`).
 *
 * **Son choix d'abord**, puis le titre resté dans le nom des fiches d'avant la
 * colonne (« M. Bernard » s'ouvre sur « Mr », nom « Bernard » :
 * `detacherCivilite`), puis **ce que le nom dit d'une société ou d'une
 * collectivité**. Sa réponse A du 27 décembre 2026, *« Ok pour la A »*
 * (`appli/soignee/societe-sans-pastille.html`) : « SARL Les Tilleuls » s'ouvre
 * sur « Entreprise », « Collège Jules Verne » sur « Public », leurs cases
 * ouvertes. Sans elle, la case SIRET que sa facture réclame au 1er septembre
 * 2027 restait cachée sur la fiche où « Compléter » le mène.
 *
 * « Enregistrer » l'écrit, « Mr » ou « Mme » la remplace. Elle ne change rien
 * à ses pièces : sa catégorie et son nom imprimé lisaient déjà le nom
 * (`categorieDuClient`, `avecCivilite`).
 */
export function ficheAOuvrir(client: { nom: string | null | undefined; civilite: CiviliteChoisie }): {
  nom: string;
  civilite: CiviliteClient | null;
} {
  const lu = detacherCivilite(client.nom);
  if (client.civilite) return { nom: lu.nom, civilite: client.civilite };
  if (lu.civilite) return lu;
  return { nom: lu.nom, civilite: pastilleDeLaCategorie(categorieDuClient(lu.nom, null)) };
}

/**
 * LA PASTILLE QUE L'ÉCRAN MONTRE PENDANT QU'IL TAPE LE NOM : sa règle du
 * 29 décembre 2026, *« si il écrit sarl que la pastille s'allume en entreprise
 * mais s'il veut la passer sur mr ou mme qu'il puisse »*.
 *
 * C'est celle que sa fiche ouvrirait (`ficheAOuvrir`) : la sienne d'abord,
 * touchée ou enregistrée, sinon ce que le nom dit.
 *
 * **Pendant la frappe, le dernier mot ne compte qu'une fois fermé** (un espace,
 * une ponctuation, ou la case quittée) : « M » commence « Martin » avant d'être
 * un « M. », « Sa » commence « Sabatier », « Ville » « Villeneuve ». Lue à
 * chaque lettre, la pastille et la rangée du SIRET s'allumaient puis
 * s'éteignaient sous ses doigts (la revue du 29 décembre 2026).
 */
export function pastilleVue(
  client: { nom: string; civilite: CiviliteChoisie },
  enFrappe: boolean
): CiviliteClient | null {
  const nom = enFrappe ? client.nom.replace(/[^\s.,;:()'’-]+$/u, "") : client.nom;
  return ficheAOuvrir({ nom, civilite: client.civilite }).civilite;
}

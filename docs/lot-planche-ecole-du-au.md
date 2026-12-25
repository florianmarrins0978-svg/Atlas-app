# Planche : Du, Au, un seul calendrier (25 décembre 2026)

## La demande

> Quand on sélectionne les dates pour les jours de présence à l'école pour les apprentie dans du au du quand je clique sur le calendrier je doit pouvoir sur le même calendrier sélectionner les dates de début et si je clique sur une autre date plus loin sa défini la dzte. De fin comme quand on sélectionne ses date pour prendre un billet d'avion aller retour ou un séjour à l'hôtel
>
> Pas de rustine pas de doublon tout corriger à la racine et rien de casser ailleurs

Puis sa réponse, le même jour :

> Oui la À mais il faut pouvoir ajouter plusieurs période d'un coup sans que ça ferme on clique le 8 puis le 15 puis le 23 et le 27 ensuite on clique ajouter et ça ajoute les deux période d'un coup
>
> Mais j'ai l'impression que c déjà ce qu'il ce passe sur le calendrier

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Du » et « Au » ouvrent deux calendriers | **vrai** | `src/app/reglages/FicheApprenti.tsx:255` et `:268` (les deux `<input`) : deux `<input type="date">`, chacun ouvre le calendrier du téléphone |
| un calendrier du mois existe déjà dans la fiche | **vrai** | `MoisDEcole`, `FicheApprenti.tsx:310` (« Sur le calendrier ») : c'est lui que A ouvre sous la ligne, pas un troisième dessin |
| une demande de geste se dessine d'abord | **planche faite** | `CLAUDE.md` §3 bis ; `appli/soignee/ecole-du-au.html`, en tête de `appli/essais.html` |
| « c'est déjà ce qui se passe sur le calendrier » | **non** | « Sur le calendrier » bascule un jour à la fois (`basculerUnJour`, `src/lib/jours-d-ecole.ts:123`, appelé par `FicheApprenti.tsx:168`) : toucher le 8 puis le 15 met deux jours, pas la semaine. Il faut toucher chaque jour |
| plusieurs périodes d'un coup | **ajouté à la planche** | variante « A, plusieurs d'un coup », celle qui s'ouvre en premier |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

## Ce que la planche montre

Posée sur la vraie fiche de Léa, figée sur la base de démonstration
(`appli/scripts/ecole-du-au/figer.mjs`, `composer.mjs`).

| État | Le geste |
|---|---|
| Par périodes, aujourd'hui | « Du » et « Au » : deux calendriers du téléphone |
| **A, un seul calendrier** | « Du » ou « Au » ouvre le mois sous la ligne ; premier jour touché : « Du » ; le suivant plus loin : « Au », les jours entre s'allument, le mois se referme. Un jour avant « Du » le remplace ; le même jour deux fois : un seul jour. « Ajouter une période » ouvre le mois tout de suite |
| **A, plusieurs d'un coup** (son choix) | « Ajouter une période » ouvre le mois sous la liste, qui reste ouvert. Chaque paire de touchers fait une période (8 puis 15, 25 puis 29) ; un jour d'une période en attente, touché, la retire ; un toucher seul fait un jour. Le bouton dit ce qu'il pose (« Ajouter les 2 périodes ») et les pose d'un coup ; sans rien en attente, il dit « Fermer ». Les jours déjà enregistrés sont allumés et ne se touchent pas. « Du » ou « Au » d'une ligne corrige ses deux dates, comme A. « Sur le calendrier » ne change pas |
| Sur le calendrier, aujourd'hui | chaque jour se touche un à un |
| **B, A et ici aussi** | A, et sur la grille : un jour libre ouvre une période, un second plus loin la ferme ; un jour pris, touché, s'en retire |

Les deux vues partagent le même brouillon ; tout se touche.

## Son choix : A, plusieurs d'un coup

Il a choisi A, avec plusieurs périodes d'un coup. B est écarté et reste sur la
planche (`CLAUDE.md` §3 bis).

## Ce que je recommandais avant sa réponse : A

- A est exactement le geste demandé, à l'endroit demandé.
- B change aussi « Sur le calendrier » : un jour isolé y demande deux touchers
  au lieu d'un. Un calendrier de CFA est fait de semaines, donc B y gagne ; un
  jour de rattrapage isolé y perd. Confiance moyenne : si ses calendriers sont
  surtout des semaines, B.

## Ce que le code devra trancher (le lot suivant)

- **Pas de troisième grille** : le mois de A est `MoisDEcole`, qui prendra un
  mode « de… à… ». Une seconde grille existe déjà ailleurs
  (`src/components/atlas/Calendrier.tsx`, le choix des dates du devis) ; le lot
  regardera si les deux se fondent, sans l'élargir d'office.
- **La règle du geste** (premier toucher, second toucher, jour avant le début)
  ira dans `src/lib/jours-d-ecole.ts`, fonction pure éprouvée sans navigateur,
  à côté de `basculerUnJour`.
- **Les jours passés, le week-end et le férié ne se touchent pas**, comme dans
  `MoisDEcole` aujourd'hui (`FicheApprenti.tsx:372`) ; les saisir n'est plus
  possible par « Du » et « Au » non plus. La relecture (`relirePeriodesDEcole`)
  ne change pas.
- Le lot en attente vit dans la fiche, pas dans le brouillon : rien n'entre
  dans les lignes avant « Ajouter », rien au planning avant « Valider ».
- Un début touché sans fin, puis « Ajouter » : un jour.

## Ce que la correction a supprimé

Rien : aucune ligne de `src/` n'a bougé, c'est une planche. Le code supprimera
les deux `<input type="date">` de `LignePeriode`.

## Les contrôles

- Sa séquence jouée sur « A, plusieurs d'un coup » : 8, 15, 25, 29 janvier,
  puis « Ajouter les 2 périodes » : deux lignes, 08/01 au 15/01 et 25/01 au
  29/01, le mois refermé. 3 février touché puis retouché : retiré. Un jour
  déjà enregistré touché : rien. Un jour seul puis « Ajouter » : 20/01 au
  20/01. « Au » corrigé : 14/01. « Sur le calendrier » montre le même brouillon.

- `node scripts/planche-figee/parcourir.mjs` : 0 geste sans mot ni réponse,
  aucune erreur.
- Parcours joué (Playwright, 390 px) : A écrit 11/01/2027 puis 15/01/2027 et
  se referme ; 27, puis 20 (avant), puis 20 : une période d'un jour, le 20 ;
  B : 25 puis 29 ajoute 25 au 29, toucher le 13 coupe 11-15 en 11-12 et 14-15 ;
  la croix retire une ligne ; aucune erreur dans la page.

## Ce qui reste ouvert, et qui le tranche

- **Lui** : la variante « A, plusieurs d'un coup » telle que posée, pour qu'elle soit codée.
- **Lui** : les absences d'Équipe ont le même « Du », « Au » à deux calendriers
  (`src/app/reglages/AbsencesEquipe.tsx:407` et `:420`). Même geste là aussi ?

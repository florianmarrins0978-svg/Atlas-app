# Planche : Du, Au, un seul calendrier (25 décembre 2026)

## La demande

> Quand on sélectionne les dates pour les jours de présence à l'école pour les apprentie dans du au du quand je clique sur le calendrier je doit pouvoir sur le même calendrier sélectionner les dates de début et si je clique sur une autre date plus loin sa défini la dzte. De fin comme quand on sélectionne ses date pour prendre un billet d'avion aller retour ou un séjour à l'hôtel
>
> Pas de rustine pas de doublon tout corriger à la racine et rien de casser ailleurs

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Du » et « Au » ouvrent deux calendriers | **vrai** | `src/app/reglages/FicheApprenti.tsx:255` et `:268` (les deux `<input`) : deux `<input type="date">`, chacun ouvre le calendrier du téléphone |
| un calendrier du mois existe déjà dans la fiche | **vrai** | `MoisDEcole`, `FicheApprenti.tsx:310` (« Sur le calendrier ») : c'est lui que A ouvre sous la ligne, pas un troisième dessin |
| une demande de geste se dessine d'abord | **planche faite** | `CLAUDE.md` §3 bis ; `appli/soignee/ecole-du-au.html`, en tête de `appli/essais.html` |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

## Ce que la planche montre

Posée sur la vraie fiche de Léa, figée sur la base de démonstration
(`appli/scripts/ecole-du-au/figer.mjs`, `composer.mjs`).

| État | Le geste |
|---|---|
| Par périodes, aujourd'hui | « Du » et « Au » : deux calendriers du téléphone |
| **A, un seul calendrier** | « Du » ou « Au » ouvre le mois sous la ligne ; premier jour touché : « Du » ; le suivant plus loin : « Au », les jours entre s'allument, le mois se referme. Un jour avant « Du » le remplace ; le même jour deux fois : un seul jour. « Ajouter une période » ouvre le mois tout de suite |
| Sur le calendrier, aujourd'hui | chaque jour se touche un à un |
| **B, A et ici aussi** | A, et sur la grille : un jour libre ouvre une période, un second plus loin la ferme ; un jour pris, touché, s'en retire |

Les deux vues partagent le même brouillon ; tout se touche.

## Ce que je recommande : A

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
- B seulement : un début touché sans fin, puis « Valider », compte pour un jour.

## Ce que la correction a supprimé

Rien : aucune ligne de `src/` n'a bougé, c'est une planche. Le code supprimera
les deux `<input type="date">` de `LignePeriode`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` : 0 geste sans mot ni réponse,
  aucune erreur.
- Parcours joué (Playwright, 390 px) : A écrit 11/01/2027 puis 15/01/2027 et
  se referme ; 27, puis 20 (avant), puis 20 : une période d'un jour, le 20 ;
  B : 25 puis 29 ajoute 25 au 29, toucher le 13 coupe 11-15 en 11-12 et 14-15 ;
  la croix retire une ligne ; aucune erreur dans la page.

## Ce qui reste ouvert, et qui le tranche

- **Lui** : A, B, ou autre chose.
- **Lui** : les absences d'Équipe ont le même « Du », « Au » à deux calendriers
  (`src/app/reglages/AbsencesEquipe.tsx:407` et `:420`). Même geste là aussi ?

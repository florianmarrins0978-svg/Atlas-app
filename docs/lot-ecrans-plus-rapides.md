# Un écran attend moins la base

**7 décembre 2026.** Sa phrase : *« quand je clique pour passer de page en
page, il y a presque une demi-seconde à chaque fois »*. Puis : *« code la
correction et surtout teste-la avant de me proposer de lancer la batterie »*.

## En une ligne

**Codé et éprouvé ici, pas en ligne.** Terminés passe de 117 allers vers la
base à 55, et d'environ 390 à 235 ms ; tous les écrans gagnent l'entrée. La
batterie et les suites navigateur attendent son « oui ».

## Ce qui change, point par point

| Point | Verdict | Où |
|---|---|---|
| Chaque lecture ouvrait sa transaction et revérifiait l'adhésion (cinq allers pour une lecture) | **corrigé** : les lectures d'un écran partagent une transaction en lecture seule, vérifiée une fois | `src/server/db/with-entreprise.ts` (`lireLEcran`) |
| La session relue par la garde, puis par la page (six allers de plus par écran) | **corrigé** : une fois par rendu | `src/server/session-ctx.ts` (`cache()`) |
| L'accès et la carte, lus dans deux transactions à l'entrée de chaque écran | **regroupés** | `src/server/garde-page.ts` |
| Terminés : une douzaine de lectures en file | **regroupées** (la relève de l'Urssaf reste dehors : elle appelle l'extérieur et écrit) | `src/app/termines/page.tsx` |
| Chantiers | **essayé, laissé tel quel** : voir plus bas | |
| Les dépôts (les fonctions qui lisent la base) | **inchangés** | |

## Mesuré

Version bâtie, base de démonstration, à travers un relais qui fait payer
environ deux millisecondes par aller (`scripts/relais-latence-base.mjs`),
quatre tours, du toucher à l'écran (`scripts/mesurer-changement-d-ecran.mts`).

| Écran | Allers avant | Allers après | Avant | Après |
|---|---|---|---|---|
| Terminés | 117 à 121 | 55 à 59 | 375 à 420 ms | 225 à 247 ms |
| Réglages | 60 à 72 | 44 | 248 à 272 ms | 149 à 191 ms |
| Planning | 99 à 100 | 89 à 90 | 235 à 297 ms | 191 à 254 ms |
| Paysage | 38 à 42 | 28 à 32 | 154 à 169 ms | 133 à 173 ms |
| Chantiers | 130 | 120 | 207 à 264 ms | 185 à 237 ms |

**Ce que ces chiffres ne disent pas** : la vraie distance jusqu'à la base en
ligne, le processeur d'en ligne (0,5 vCPU), le réseau du téléphone. Le gain
réel se lit sur son téléphone.

## Ce qui a été fait autrement que prévu

- **Chantiers n'est pas regroupé.** Ses dix-neuf lectures partent ensemble sur
  plusieurs connexions. Regroupées, elles passent l'une après l'autre sur une
  seule : 52 allers au lieu de 120, mais **197 à 276 ms au lieu de 185 à 237**.
  Plus lent, donc retiré. J'avais écrit « Terminés et Chantiers d'abord » :
  c'était faux pour Chantiers, et la mesure l'a montré avant de livrer.
- **Ma première détection d'une erreur avalée était insuffisante.** Elle lisait
  l'état que Postgres annonce après une erreur ; cet état arrive dans le
  message suivant, parfois après que la lecture a rendu la main. Une version
  cassée exprès l'a montré : sur deux exécutions, une écriture avalée s'est
  perdue une fois. Corrigé avant livraison : un témoin sur chaque requête de la
  transaction partagée voit l'erreur avant la lecture.
- **La suite de contrôle avait deux trous**, trouvés en cassant exprès le
  mécanisme : elle ne distinguait pas « la même personne dans son autre
  entreprise », ni le cas de l'état pas encore arrivé. Les deux cas sont
  ajoutés ; la suite rougit maintenant sur les sept versions cassées.

## Ce qui ne peut pas arriver, et ce qui le tient

`scripts/test-lecture-d-ecran-db.ts`, 20 cas, sous le rôle de l'application
(la RLS s'applique) :

| | |
|---|---|
| lire une autre entreprise, même la sienne, sous le contexte de l'écran | elle a sa propre transaction |
| une autre personne qui passerait sans vérification | son adhésion est vérifiée, et refusée |
| perdre une écriture, même avalée | elle est rejouée dans sa propre transaction, et s'écrit |
| une lecture qui échoue emporte ses voisines | chacune est rejouée et rend sa réponse |
| la connexion rendue pendant qu'une lecture y travaille | l'écran attend la dernière |
| un essai terminé qui écrirait | `LectureSeuleError`, comme avant |
| les tables d'une personne ouvertes aux lectures suivantes | le réglage qui les ouvre n'est jamais posé dans une transaction d'entreprise (relu dans `src/`) |

## Éprouvé ici

| Contrôle | Résultat |
|---|---|
| Types, lint | verts |
| `test-lecture-d-ecran-db` | 20/20 ; rouge sur 7 versions cassées sur 7 |
| Suites voisines : isolation, essai en lecture seule, compte fermé, impayé, rôles, actions gardées, authentification, couches, pansements, code mort, routes gardées | 11/11 vertes |
| Construction de production | verte |
| Écrans regardés (Terminés, Chantiers, Réglages) | affichés ; Terminés vide parce que la démonstration n'a aucun chantier terminé (même réponse dans et hors de la transaction) |

## Ce qui reste, et qui le tranche

| | |
|---|---|
| **La batterie** (`npm run verifier:avant-livraison`, niveau 3 : `src/server/db/` et la sécurité) | **son « oui »** |
| Les suites navigateur de la garde et de Terminés (`test-acces-salarie-e2e`, `test-onglets-termines-e2e`, `test-essai-e2e`, `test-garder-ses-factures-e2e`, `test-coupure-sessions-e2e`…) | refusées ici sans son accord ; elles sont dans la batterie |
| Planning (89 allers) | un lot suivant, s'il le veut |
| Les deux étapes du compte en tête de chaque écran (dix allers) | un lot suivant, s'il le veut |
| L'ouverture de 5 à 10 secondes | le serveur qui s'endort : sa réponse du 7 décembre, « Non, pas maintenant » |

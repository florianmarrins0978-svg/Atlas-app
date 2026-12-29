# Planche : le prix de l'étiquette

Le 29 décembre 2026, sur `main`. La planche : `appli/soignee/prix-de-l-etiquette.html`,
figée et composée par `appli/scripts/prix-de-l-etiquette/`. Rien n'est codé.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « pouvoir cliquer sur le prix, là, 35,90, prix sur l'étiquette » | **possible** : la feuille connaît déjà le prix public lu, elle ne le montre qu'en note | `prixPublicTtc` (`src/lib/etiquette-lue.ts:35`), la note (`FournisseursPartenaires.tsx:1832`) |
| La case de la feuille | elle attend son prix **hors taxes** (« Votre prix hors taxes, par pièce »), mais l'écran ne l'écrit nulle part : seul un lecteur d'écran l'entend. L'étiquette, elle, imprime un TTC | `nomDeLaCase`, `FournisseursPartenaires.tsx:1828` ; `aria-label`, `src/components/atlas/FeuilleDuTaux.tsx:164` |
| 35,90 € TTC en hors taxes | dépend de sa TVA : 32,64 € à 10 %, 29,92 € à 20 %, 34,03 € à 5,5 %, 35,90 € sans TVA ; sans TVA touchée, il ne se ramène à rien | `ttcAuTaux` (`src/lib/reduction-devis.ts:134`), joué par `parcourir.mjs` |
| Son choix du 27 décembre (« Je choisis la A ») | le prix public restait une note : « le prendre serait inventer son prix d'achat ». Ici c'est lui qui le touche : son geste, pas une supposition de l'appli | `src/lib/etiquette-lue.ts:12-18` |
| La planche | **faite** sur la vraie feuille de l'étiquette, figée : « Aujourd'hui », A et B | `appli/soignee/prix-de-l-etiquette.html` |

## La demande

> Ça serait bien de pouvoir cliquer sur le prix, là, 35,90, prix sur l'étiquette, si jamais c'est le prix qu'on a envie d'afficher. On clique dessus et il s'affiche. Enfin, il se met en tant que prix.

Sa capture : la feuille du photinia lu chez un pépiniériste, « Sur l'étiquette : 35,90 € TTC, prix public. », aucune TVA touchée.

## Ce qui a été fait autrement que prévu, et pourquoi

- **Deux façons de le poser, à ton choix.** La case est hors taxes, l'étiquette est TTC : soit le prix se ramène à sa TVA dans la case (A : 32,64), soit la case passe en TTC et le prend tel quel (B : 35,90). Ta phrase (« il se met en tant que prix ») va vers B ; la session conseille A : la case garde un seul sens, le même que la feuille d'un prix touché sur la fiche, et 35,90 € TTC se lit juste dessous.
- **« € HT » écrit dans la case, en A et en B.** Sans lui, 32,64 apparaissant après avoir touché 35,90 aurait l'air faux. C'est un texte, pas une place (`CLAUDE.md` §3).
- **Sans TVA touchée, le prix attend.** En A, il est « Pris » et se pose au premier taux touché ; en B, il est dans la case mais rien ne s'ajoute avant la TVA. Le taux n'est jamais deviné (`CLAUDE.md` §4) ; pendant une tournée, la TVA de l'étiquette d'avant reste choisie (`tvaDesEtiquettes`), et le prix se pose alors d'un seul toucher.
- **En A, changer de TVA recalcule la case** tant qu'il n'y a rien tapé par dessus ; tapé à la main, le prix de l'étiquette n'est plus « Pris ».

## Pour le code, pas à toi

Le hors taxes se garde au centime (`prix_achat.prix_ht`, `numeric(12, 2)`, `src/server/db/schema.ts:5220`), et ce qu'il paie se recalcule depuis lui. Pour un TTC sur onze à 10 %, l'aller et retour donne un centime d'écart : 10,50 € TTC devient 9,55 € HT, puis 10,51 € TTC (de 10 à 50 €, 364 prix sur 4 001). 35,90 € n'en est pas. Le code devra garder 35,90 exact, en A comme en B : la session le règle une fois ton choix fait, et l'éprouve sur ces prix-là.

## Ce qui est vrai, ce qui est inventé

La fiche et la feuille de l'étiquette sont les vraies, figées par `appli/scripts/prix-de-l-etiquette/figer.mjs` sur le compte de démonstration, la lecture par un faux modèle (comme `appli/scripts/tva-du-prix-d-achat/figer.mjs`). Inventés : le fournisseur (« Pépinière du Val ») et ses deux prix. L'étiquette est celle de ta capture (photinia, pot de 10 L, 100 à 125 cm, 35,90 € TTC), sa référence remplacée par un code d'essai.

## Les contrôles

- `node appli/scripts/prix-de-l-etiquette/parcourir.mjs <planche> <images>` : les trois variantes ; 12 boutons touchés (4 par variante) ; puis le prix pris à 10 %, passé à 20 %, 5,5 % et sans TVA, retapé, pris sans TVA puis à 10 %, et les deux boutons dans chaque cas ; 25 montants et phrases comparés à l’attendu. 0 écart, 0 muet, 0 erreur. Les boutons de la fiche, sous la feuille, ne se touchent pas chez toi non plus : comptés à part, jamais touchés de force.
- Trouvé en parcourant, corrigé avant publication : le prix de l'étiquette se lisait « NaN » (la virgule d'après « TTC » prise pour une décimale) ; les deux boutons du bas étaient verts en « Aujourd'hui », quand l'appli les éteint case vide ; la phrase des variantes, trop longue, coupait le titre de la feuille.
- Les images regardées : « Aujourd'hui » est ta capture ; A à 10 % (32,64, « Vous payez 35,90 € TTC ») ; A pris sans TVA ; B pris sans TVA, puis à 10 % (« Soit 32,64 € HT »).
- Le badge « 1 Issue » du serveur de développement, au moment de figer : « eval() is not supported in this environment », la politique de sécurité de la page en développement ; rien chez toi, et le badge n'entre pas dans la planche.
- `npm run niveau` : niveau 1, « rien qui s'exécute », aucun contrôle exigé.

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| ~~A (la case reste hors taxes, 35,90 ramené à sa TVA) ou B (la case passe en TTC)~~ | tranché le 29 décembre 2026 : *« Il faut la A mais faut aussi que la case le dise explicitement que c'est HT »* |
| ~~Puis le code : le prix touché, « € HT » dans la case, 35,90 gardé exact au centime, ses suites~~ | codé le 29 décembre 2026 : `docs/lot-prix-de-l-etiquette.md` |

## La mesure

- trouvé par la revue : 0 (une planche ne passe pas la revue de code ; ses gestes sont joués par `parcourir.mjs`)
- trouvé par le patron après livraison : 0

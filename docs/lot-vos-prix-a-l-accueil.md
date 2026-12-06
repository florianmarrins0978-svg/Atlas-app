# La carte « Vos prix » sur l'accueil : verdict du lot

6 décembre 2026. Ton idée, après ton premier devis dicté sur un compte neuf : *« un petit message qui s'affiche en expliquant, et qui mène vers ce raccourci : remplissez vos prix pour pouvoir commencer à faire vos devis à la dictée »*. Ta planche, puis ton oui : *« tu peux coder la planche vos prix à l'accueil »*.

## En bref

| | |
|---|---|
| **La carte** | codée, mots et places de la planche |
| **Ce que j'attends de toi** | rien ; seulement si « Plus tard » te gêne (voir plus bas) |
| **Batterie** | **verte**, 6 décembre 2026 : 656/656 suites base, 229/229 suites navigateur, connexion derrière un proxy réussie, jouée une seule fois avec le lot du devis sur un compte neuf. Livrée sur `main` |
| **L'écran** | joué par sa suite navigateur : la carte au-dessus de la visite, à 12 px, « Remplir mes prix », « Plus tard », le tarif qui l'éteint |

## Point par point

| Point de ta planche | Verdict | Le fichier |
|---|---|---|
| Une carte « Vos prix » au-dessus de la visite guidée | fait, même grammaire que la visite ; les deux se serrent à 12 px comme sur la planche | `src/app/CarteVosPrix.tsx`, `src/app/EcranChantiers.tsx` |
| « Remplir mes prix » ouvre Mes tarifs | fait (`/reglages/tarifs`, qui mène aussi à Mes prix) | `src/app/CarteVosPrix.tsx` |
| Elle se montre tant qu'aucun prix n'est posé | fait : ni tarif, ni case de grille | `src/server/repositories/prix-poses.ts` |
| « Plus tard » la cache jusqu'à la prochaine ouverture | fait : le navigateur s'en souvient jusqu'à sa fermeture | `src/lib/carte-vos-prix.ts`, `src/app/page.tsx` |
| Un prix posé l'éteint pour de bon | fait, sans geste de plus | `src/server/repositories/prix-poses.ts` |

## Ce que j'ai décidé, et pourquoi

| | |
|---|---|
| **Au patron seul** | Mes tarifs est réservé au patron ; un salarié verrait une carte qui mène à un écran fermé |
| **« Remplir mes prix » ne l'éteint pas** | ouvrir Mes tarifs puis revenir sans rien saisir laisse la question entière ; c'est ton premier prix qui l'éteint |
| **Une case de grille apprise d'un devis compte** | c'est ton prix, pris sur un devis que tu as écrit |
| **Le prix d’une autre entreprise ne compte jamais** | gardé deux fois : par la sécurité de la base, et dans la requête elle-même |

## Ce qui reste incertain

**« La prochaine ouverture »**, c'est la fermeture du navigateur. Sur un téléphone, une appli installée peut s'en souvenir plusieurs jours (Chrome qui rouvre ses onglets). La carte resterait alors cachée plus longtemps qu'une ouverture. Si ça te gêne, on la fait revenir le lendemain : c'est toi qui tranches.

## Les tests

| | |
|---|---|
| **Ajoutés** | `test-prix-poses-db.ts` : compte neuf sans prix ; le prix d'un voisin ne l'éteint pas ; un tarif l'éteint et le retirer la rallume ; une case de grille l'éteint |
| | `test-carte-vos-prix-e2e.ts` : un compte neuf la voit au-dessus de la visite ; « Remplir mes prix » ouvre Mes tarifs sans l'éteindre ; « Plus tard » tient au rechargement et revient à une nouvelle ouverture ; un tarif posé l'éteint |
| **Adaptés** | les deux mesures de la place de « Créer un devis » posent un tarif, pour mesurer l'accueil de tous les jours, sans la carte |
| **Joués ici, au vert** | types, style, mémoire du dépôt, et les contrôles de forme (tirets, flèches, pansements, couches, code mort, nom Cause, chartes) |
| **Joués dans la batterie** | les deux suites ci-dessus, au vert |

## Ce qui reste

1. Ta décision sur « Plus tard », seulement si la carte reste cachée trop longtemps sur ton téléphone.

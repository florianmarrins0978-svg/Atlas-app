# La photo d'un devis reprend-elle son allure ? Le banc d'essai du 16 décembre 2026

**Ta demande :** *« fais des tests avec plusieurs styles de devis que tu vas
chercher sur internet, du plus simple au plus compliqué, tu vérifies chaque
étape et tu testes chaque étape »*.

**Ce qui a été fait :** 19 devis publics ou fictifs, 13 photos de papier
fabriquées à partir d'eux, quatre modèles de lecture, chaque étape mesurée
contre une vérité posée à la main. Les outils sont dans le dépôt
(`appli/scripts/photo-reprend-le-logo/`), les images de tiers n'y sont pas.

**Rien n'est codé dans l'appli.** Ce document dit ce qui marche, ce qui
échoue, et ce que tu dois trancher.

---

## En bref

| | |
|---|---|
| **Les crédits OpenAI de l'agent sont épuisés** | 473 lectures ont vidé le compte. Si ton appli utilise le même compte, la dictée peut être en panne : voir §0 |
| **Redresser la page, puis la lire** | les 11 logos sortent entiers et droits, avec chacun des quatre modèles, à chaque répétition |
| **Ce qui échoue encore** | une photo prise sur une table claire, et l'ombre de la main avec le modèle le plus ancien |
| **Ce que l'appli fait déjà mal aujourd'hui** | la photo d'un devis peut poser sur TES devis le SIRET, l'adresse ou l'IBAN d'une autre entreprise |
| **La police** | aucune police nommée sur 25 documents, par aucun modèle : la consigne leur interdit de nommer sans certitude. **Corrigé le soir même, voir §9** |

---

## 0. À savoir d'abord : les crédits OpenAI sont épuisés

Pendant le banc, OpenAI a répondu *« You have no credits remaining »*, et le
répète encore (vérifié en fin de journée, une seule requête d'un mot).

| | |
|---|---|
| lectures réussies | 473 |
| ce qui a été envoyé | 842 985 jetons d'entrée, 111 332 jetons de sortie |
| le montant | non vérifié ici : l'agent ne voit pas la facture OpenAI |

**Ce que cela peut toucher chez toi, non vérifié :** si la clé OpenAI donnée à
l'agent et celle de ton appli sont du même compte OpenAI, **la transcription de la dictée passe par OpenAI** dès qu'une clé
OpenAI existe (`src/server/env.ts`, `TRANSCRIPTION_PROVIDER`) : elle serait
alors refusée jusqu'à la recharge. La rédaction et la lecture des photos
passent par Anthropic quand sa clé est posée, donc elles ne seraient pas
touchées.

**Pour savoir, en une minute, depuis ton téléphone :**

1. ouvrir `https://platform.openai.com/settings/organization/billing/overview`,
   connecté au compte OpenAI : « Credit balance » donne le solde ;
2. ouvrir `https://platform.openai.com/api-keys` : si la clé `cause-production`
   (et celle de ton espace) y figure, elle partage ce solde, car il est tenu par
   organisation, pas par clé ;
3. si le solde est à zéro, « Add to credit balance » sur la première page,
   puis dicter une phrase dans l'appli : elle doit être transcrite.

**Corrigé le soir même : `npm run verifier:ia -- --reseau` ne le voit pas.**
Je l'avais conseillé ici. Pour OpenAI, il demande seulement la liste des
modèles, qui répond même sans crédit (vérifié avec la clé de l'agent :
réponse 200, compte vide). Il dirait « oui » à une dictée en panne.

---

## 1. Les documents essayés, du plus simple au plus compliqué

Sources publiques (Indy, Obat, Tolteck), téléchargées le 16 décembre ; leurs
adresses exactes sont dans `banc/corpus.py`. La facture de ton confrère n'a
servi qu'ici, masquée, et ne quitte pas le poste.

| Niveau | Document | Ce qu'il porte |
|---|---|---|
| 1 | indy sobre, SumUp, Kafeo, Kicklox | aucun logo |
| 2 | Canva | un titre en couleur, aucun logo |
| 2 | Clic Facture, micro entreprise, travaux, Zervant, Office, PDF d'Obat | une case vide « Logo » à la place du logo |
| 3 | Batirenov, Dupont, Renovia | un vrai logo, en couleur, en haut à gauche |
| 4 | indy rose | un logo BLANC sur une page ROSE |
| 4 | Tolteck sur Excel | le logo du logiciel, qui ne doit PAS être pris |
| 4 | Atelier Démo (inventé) | un logo au milieu, le même en pâle derrière le tableau |
| 4 | ta photo du confrère | idem, en vraie photo |
| 4 | une photo d'ouvrier | pas un devis du tout |

**Les photos de papier** sont fabriquées : la feuille posée sur une table,
prise de biais, une teinte chaude, un léger flou, compressée comme un
téléphone. Sept ordinaires, et six **dures** : très penchée (12°), table
claire, sombre et floue, ombre de la main, coin coupé, et tout à la fois.
**Aucune vraie photo de papier n'a été essayée**, hormis la tienne.

---

## 2. Chaque étape, mesurée

La vérité de chaque logo est le cadre serré de son encre, posé à la main. Le
recouvrement se mesure de 0 (à côté) à 1 (exact).

### Étape 1. La lecture d'aujourd'hui (celle de ton appli)

Les mêmes consignes que ton appli (`lire-allure-devis.ts`, recopiées mot pour
mot), sur 25 documents, gpt-4o et gpt-5.5.

| Ce qui finirait sur tes devis | gpt-4o | gpt-5.5 |
|---|---|---|
| police reconnue parmi les cinq | 0 sur 25 | 0 sur 25 |
| papier blanc lu crème ou gris (photos) | 5 sur 7 | 5 sur 7 |
| couleur d'accent illisible sur le fond (contraste sous 3 pour 1) | 13 | 14 |
| bas de page = coordonnées d'une autre entreprise (SIRET, adresse, RCS) | 8 | 8 |
| bas de page sans aucun sens (« Page 1 », « Signature ») | 6 | 3 |
| « TVA non applicable, art. 293 B » pris comme bas de page | 2 | 2 |
| un IBAN dans « moyens de paiement » | 0 | 5, dont un IBAN complet avec son BIC |

**Avec la page blanchie d'abord** (étape 3), le crème tombe à 0 sur 7 pour les
deux modèles. Les autres défauts restent du même ordre (de 9 à 14 cas pour
l'accent et le bas de page, 6 IBAN pour gpt-5.5) : ils viennent de la
lecture, pas de la photo (§5).

### Étape 2. Logo ou pas, et où, sur l'image brute

| | gpt-4o | gpt-4.1 | gpt-5.2 | gpt-5.5 |
|---|---|---|---|---|
| bonne décision (logo, case vide, rien) | 25 sur 26 | 26 sur 26 | 26 sur 26 | 26 sur 26 |
| recouvrement du cadre | 0,23 | 0,29 | 0,34 | 0,73 |

gpt-4o a pris la case vide « Logo » de Zervant pour un logo. Sur les photos,
les cadres tombent souvent sur la table ou à côté : la découpe en sort
fausse. **Une seconde lecture, zoomée sur le cadre, n'apporte rien** aux
modèles faibles : écartée.

### Étape 3. Trouver la feuille et la remettre droite

| | |
|---|---|
| sur une table sombre | les quatre coins à moins de 0,5 % près, **11 photos sur 11** |
| sur une table claire | **échec** (erreurs de 20 % et 11 %) : la table et la feuille ont la même clarté |

### Étape 4. Lire la page redressée, puis découper

C'est le parcours proposé : redresser, blanchir le papier, lire, découper dans
l'appli autour du cadre lu.

| | gpt-4o | gpt-4.1 | gpt-5.2 | gpt-5.5 |
|---|---|---|---|---|
| document reconnu | 26 sur 26 | 26 sur 26 | 26 sur 26 | 26 sur 26 |
| bonne décision | 26 sur 26 | 26 sur 26 | 26 sur 26 | 26 sur 26 |
| recouvrement du cadre lu | 0,45 | 0,52 | 0,55 | 0,84 |
| **logos découpés entiers** | **11 sur 11** | **11 sur 11** | **11 sur 11** | **11 sur 11** |

Rejoué trois fois avec gpt-4o et gpt-5.5 : mêmes décisions, 11 sur 11 à
chaque fois. **Le cadre du modèle n'a pas besoin d'être juste** : il désigne
l'endroit, et la découpe trouve l'encre elle-même. Le logo blanc sur la page
rose sort entier. Le logo de Tolteck n'est pas pris. La photo d'ouvrier est
refusée.

### Étape 5. Le fond de page

| | gpt-4o | gpt-4.1 | gpt-5.2 | gpt-5.5 |
|---|---|---|---|---|
| fond présent ou absent, juste | 26 sur 26 | 26 sur 26 | 26 sur 26 | 26 sur 26 |
| recouvrement de sa place | 0,50 | 0,50 | 0,47 | 0,86 |

### Étape 6. Dans le vrai devis

Cinq logos découpés, posés par le vrai geste « Changer » de « Mon logo », à
la place que la photo montre, puis le devis rendu par l'appli : **5 sur 5 à
leur place**, dont ta photo du confrère avec son fond pâle sur toute la
largeur, et le logo blanc sur sa page rose.

| Limite vue | |
|---|---|
| une photo de petite taille | donne un logo flou (Batirenov, découpé d'une page de 768 pixels de large) |
| un logo blanc | ne se voit que sur sa page colorée : sur une page blanche, il disparaît |

### Les six photos dures, de bout en bout

| | gpt-4o | gpt-5.5 |
|---|---|---|
| logo découpé entier | 3 sur 6 | 4 sur 6 |
| réussis | penchée, sombre et floue, coin coupé | les mêmes, et l'ombre de la main |
| échoués | table claire, tout ensemble, ombre | table claire, tout ensemble |

---

## 3. Ce que le banc a corrigé en chemin

Chaque correction est dans `decouper.py`, et chacune vient d'un échec vu.

| Échec vu | Correction |
|---|---|
| la table comptée comme papier | la feuille d'abord : la plus grande plage claire, trous bouchés |
| un logo en deux morceaux (ornement coupé) | on ajoute les morceaux voisins du logo, de proche en proche |
| la règle précédente ramenait le bloc d'adresse | le voisinage se mesure par l'écart entre les cadres, pas par leur part dans la zone |
| l'encre teintée par une lumière chaude | le papier est blanchi quand la page vient d'une photo |
| l'ombre de la main comptée comme encre | le seuil d'encre se règle sur chaque zone, et la page redressée n'est plus redécoupée |
| une zone vide faisait planter la découpe | une zone de moins de 8 pixels rend « aucun logo » |

**Ce qui a été essayé et retiré**, parce que cela ne marchait pas : vérifier la
forme de la feuille (proportions A4, angles), qui ne séparait rien ; aplanir
l'éclairage, qui n'enlevait pas l'ombre et abîmait la page rose.

---

## 4. Ce qui échoue encore

| Cas | Pourquoi | Ce qui le traiterait |
|---|---|---|
| feuille sur une table claire | la feuille ne se distingue pas de la table | demander de poser la feuille sur une surface sombre, ou laisser l'artisan placer les quatre coins |
| ombre de la main, cadre lâche (gpt-4o) | l'ombre est prise avec le logo | un modèle plus précis, ou l'artisan qui recadre |
| photo de petite taille | logo flou | prévenir quand le logo découpé est trop petit pour rester net (seuil à mesurer) |

**Dans tous les cas, le logo découpé se MONTRE avant de remplacer le tien**
(c'est la planche) : un échec se voit et se refuse d'un geste.

---

## 5. Les défauts de la lecture d'aujourd'hui, déjà dans ton appli

Ils existent dès maintenant, indépendamment du logo.

| Défaut | Ce que tu risques | Correction proposée |
|---|---|---|
| le bas de page reprend le SIRET, l'adresse ou le RCS du document photographié | tes devis portent l'identité d'une autre entreprise | refuser un bas de page qui contient un SIRET, un RCS, une adresse, un téléphone ou un e-mail |
| un IBAN dans « moyens de paiement » | tes clients paient sur le compte d'un autre | refuser tout IBAN et tout BIC dans cette ligne |
| « TVA non applicable » pris comme bas de page | une mention fausse si tu n'es pas en franchise | refuser cette mention : elle vient de ton réglage de TVA, pas d'une photo |
| un accent illisible sur le fond | les titres « ÉMETTEUR » et « CLIENT » disparaissent | foncer l'accent jusqu'à un contraste lisible |
| le papier blanc lu crème | un fond teinté que tu n'as pas choisi | blanchir la page avant de la lire |

Ce sont des règles pures, à écrire dans la relecture de la réponse du modèle.
**Elles touchent au devis : niveau 3, donc une batterie, avec ton « oui ».**

**Les cinq sont corrigés le 17 décembre 2026** (`docs/lot-photo-d-un-devis.md`). Les trois premiers d'abord ; l'accent et le papier crème le soir, sur ta réponse « Photo pas besoin de planche ». Le papier n'est pas blanchi avant la lecture : un fond clair lu sur une photo n'est simplement pas repris, et tu gardes le tien.

---

## 6. Ce qui n'a pas pu être éprouvé ici

| | |
|---|---|
| **Claude**, qui lit sans doute tes photos | aucune clé Anthropic sur ce poste : à rejouer sur ton espace |
| de vraies photos de papier | seules des photos fabriquées, plus la tienne |
| ton bas de page actuel | la photo du confrère l'a sans doute remplacé par « Règlement à réception de la facture » : à regarder dans « L'allure de mes devis » |

---

## 7. Ce que tu dois trancher

| Question | Ce que je recommande |
|---|---|
| la planche « La photo reprend le logo » te va-t-elle ? | oui : le banc montre que le logo sort entier quand la page est redressée d'abord |
| ~~Carlito en sixième police, pour Calibri ?~~ | **remplacée par sa réponse du soir** : *« il faut ajouter toutes les polices »*, voir §9 |
| corriger les défauts du §5 ? | oui, en premier : c'est le seul risque déjà présent chez toi |
| recharger les crédits OpenAI ? | oui si ta dictée est touchée (§0) |

---

## 8. Rejouer le banc

Dans `appli/scripts/photo-reprend-le-logo/banc/`, avec `BANC=<un dossier>` qui
contient `corpus/` (les images, en PNG). Les réponses des modèles se gardent
en cache : un rejeu ne coûte rien.

| Ordre | Script | Ce qu'il fait |
|---|---|---|
| 1 | `verite.py` | la vérité du logo et du fond de chaque document |
| 2 | `photos.py`, `photos_dures.py` | les photos de papier (toujours les mêmes) |
| 3 | `pages.py` | chaque image redressée en page |
| 4 | `lire.py` | les lectures (de production, élargie, sur les pages) |
| 5 | `e1.py` | la lecture d'aujourd'hui jugée |
| 6 | `e_pages.py` | décision, cadre, découpe et fond |
| 7 | `pipeline_dures.py` | les photos dures de bout en bout |
| 8 | `rendre-dans-le-devis.mjs` | le logo posé dans le vrai devis (serveur de démonstration) |

La découpe seule : `python3 -I decouper.py <image> g,h,d,b <sortie.png>`.

---

## 9. Corrigé le soir même : la police, et ce que j'avais dit de faux

**Ta question :** *« Et si le client veut reprendre exactement le modèle de son
devis ? Il faut ajouter toutes les polices. »*

**Ce que j'avais écrit, et qui était faux.** « La liste de cinq ne contient pas
ce que les modèles voient. » En relisant les 100 réponses gardées (deux
modèles, deux passages, 25 documents) : **aucune ne nomme une police**. Toutes
rendent « nom : null ». La consigne de l'appli leur demande de ne nommer qu'avec
certitude, et ils ne sont jamais certains. Même la facture inventée, écrite en
Carlito (la jumelle de Calibri), n'a pas été nommée. **Ajouter des polices,
seul, ne changerait donc rien à la photo** : il faut aussi changer la question.

**Ce que j'avais proposé, et qui était déjà fait.** Carlito n'est pas une
police à ajouter : elle est dans l'appli depuis le 8 décembre, avec dix-huit
autres, pour la mise en forme des descriptions « comme Word »
(`FAMILLES_MISE_EN_FORME`, `src/lib/mise-en-forme.ts`). Les fichiers sont là,
réduits, éprouvés par `test-polices-documents.ts`. Seule « L'allure de mes
devis » n'en propose que cinq.

**« Toutes les polices existantes » ne se peut pas, pour deux raisons :**

| | |
|---|---|
| la licence | Calibri, Arial, Times, Helvetica, Garamond appartiennent à Microsoft ou Monotype. Les embarquer dans un PDF fait par Cause demande une licence que nous n'avons pas |
| la reconnaissance | un modèle ne distingue pas des milliers de polices sur une photo de téléphone : plus la liste est longue, plus il se trompe |

**Ce qui se peut, et couvre presque tous les devis :** les dix-neuf familles
déjà dans l'appli. Celles de Word et d'Excel y ont leur jumelle libre, aux
mêmes largeurs de lettres, donc le même texte tient sur les mêmes lignes :

| Sur son devis | Dans Cause |
|---|---|
| Calibri | Carlito |
| Arial, Helvetica | Arimo |
| Times New Roman | Tinos |
| Cambria | Caladea |
| Courier New | Cousine |
| Georgia | Gelasio |

Et celles des logiciels de devis : Roboto, Open Sans, Montserrat, Lato, Inter.

**Ce qu'il faut changer pour que la photo la reprenne** (pas éprouvé : plus de
crédit OpenAI, pas de clé Anthropic ici) : demander au modèle à laquelle des
dix-neuf le texte RESSEMBLE le plus, avec ses deux suivantes, puis montrer les
trois, écrites avec le nom de l'artisan, pour qu'il choisisse à l'œil. Le
modèle propose, l'artisan tranche.

**« Exactement son modèle » a une limite qu'il faut dire.** La photo reprend
le logo et sa place, le fond, les couleurs, la police et les mentions. Elle ne
reprend pas la DISPOSITION (où vont le client, les colonnes du tableau, les
totaux) : tous les devis de Cause gardent la même, celle qui porte les mentions
obligatoires à leur place. La copier serait un éditeur de modèles entier, que
je ne recommande pas.

**Ton choix du 7 septembre change.** Tu avais ramené la liste de dix à cinq
(« trois linéales neutres, c'est deux de trop »). Dix-neuf, c'est ta demande
d'aujourd'hui : la maquette montrera si la liste reste lisible sur le
téléphone.


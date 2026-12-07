# Glisser une ligne du devis, la B : verdict du lot

7 décembre 2026. Ta demande : *« si on reste appuyé sur les lignes du devis, qu'on puisse les déplacer… je reste appuyé sur la ligne du milieu et hop, je peux la slider en bas ou en haut »*. Ta planche, puis ton choix : *« Code la B pas de batterie »*.

## En bref

| | |
|---|---|
| **Le geste** | codé sur le vrai devis, comme la B de la planche |
| **Ce que j'attends de toi** | ton « oui » pour la batterie ; sans elle, rien ne part sur `main` |
| **Batterie** | **pas jouée**, comme tu l'as demandé. Le devis est un niveau 3 : elle est obligatoire avant `main` |
| **L'écran** | joué à la souris et au doigt sur l'écran de ton iPhone, captures regardées pendant le glissé |

## Point par point

| Point de ta planche | Verdict | Le fichier |
|---|---|---|
| Rester appuyé soulève la ligne | fait : 500 ms, la ligne grossit un peu et prend son ombre, sa place reste teintée dans le tableau | `src/components/atlas/useGlisserLesLignes.ts` |
| Glisser la place, en haut ou en bas | fait : les voisines glissent pour lui faire de la place, la page défile toute seule près des bords | `src/components/atlas/useGlisserLesLignes.ts` |
| B : jusque dans l'autre TVA, elle en prend le taux | fait : sous-totaux et TVA suivent pendant le glissé, la ligne s'éclaire en arrivant | `src/lib/glisser-une-ligne.ts`, `DevisCompletClient.tsx` |
| Relâcher sans glisser ouvre « Déplacer cette ligne » | fait, comme avant : avec plusieurs TVA ; avec une seule, rien | `DevisCompletClient.tsx` |
| Un glissé rapide fait défiler la page | fait : un doigt qui part avant 500 ms ne soulève rien | `src/components/atlas/useGlisserLesLignes.ts` |
| Au rechargement, tout est où tu l'as lâché | fait : l'ordre et le taux sont écrits en base | `src/server/repositories/lignes-prix.ts` |

## Ce que j'ai décidé, et pourquoi

| | |
|---|---|
| **Une seule règle pour l'écran et la base** | l'écran dessine la ligne où elle va, le serveur rejoue la même règle ; deux calculs auraient fini par la poser à deux endroits |
| **L'ordre entier s'écrit** | sinon, faire partir la première ligne du devis vers 10 % pouvait mettre la TVA à 10 % au-dessus de celle à 20 % au rechargement |
| **Revenue au taux du devis, elle n'a plus de taux à elle** | comme la feuille « Déplacer cette ligne » : si tu changes le taux du devis, elle le suit |
| **Les champs de saisie gardent l'appui long du téléphone** | dans une case, rester appuyé sert à sélectionner et coller ; on saisit la ligne par ses intitulés ou ses marges |
| **En franchise ou en sous-traitance** | une seule catégorie à l'écran : la ligne change de place, jamais de taux |
| **« Moins d'animations » sur le téléphone** | la ligne suit le doigt sans grossir, les voisines se placent d'un coup |

## Ce que j'ai trouvé en le jouant, et corrigé

**Passée dans l'autre TVA, la ligne restait derrière.** L'écran recrée une ligne qui change de bloc ; le doigt traînait l'ancienne, invisible, pendant que la vraie restait posée. Le geste la retrouve maintenant après chaque changement. Le test qui le prouve a rougi sans la correction.

**Ma première suite glissait trop court.** Une ligne de devis fait plus de 200 px sur ton téléphone ; glisser « à l'œil » posait la ligne devant sa voisine. Les distances se mesurent maintenant sur les lignes.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La batterie, avant `main` | toi : un « oui » |
| La carte soulevée touche le bord droit de l'écran, comme sur la planche (la croix de la ligne y prend sa place) | toi, si ça te gêne |
| `reordonnerLignesPrix` n'est appelée par aucun écran (deux suites s'en servent) | hors du lot, laissée telle quelle |

## Les tests

| | |
|---|---|
| `test-glisser-une-ligne.ts` | 12 cas de la règle, sans base : vert |
| `test-glisser-une-ligne-e2e.ts` | 7 cas, souris et doigt (iPhone émulé), base, rechargement, éclat sans défilement : vert ; vu rouge sans chacune des trois corrections |
| `test-tva-multiple-e2e.ts` | l'appui long d'avant, 8 cas : vert |
| Suites des lignes du devis, jouées seules contre un serveur local | 7 vertes sur 8 : devis complet, ligne ouverte, saisie qui ne retire pas, supprimer, prix accordé, détail sous la ligne, texte coupé |
| `test-mise-en-page-apercu-e2e.ts` | **pas vérifiable ici** : l'aperçu PDF refuse de se composer, la base de démonstration désigne une attestation décennale dont le fichier n'existe pas dans ce conteneur. Le lot ne touche pas à l'aperçu ; la batterie la rejouera |
| Garde-fous | tirets, flèches, pansements, code mort, couches, mode d'emploi, nom Cause, chartes : verts |

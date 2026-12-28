# Revérifier la visite guidée

`appli/visite-guidee.html` se joue au doigt, de bout en bout, sans serveur ni
base : rien ici ne demande son « oui ».

```bash
node appli/scripts/visite-guidee/parcourir.mjs                 # tout, à 320, 390, 1024 et 1280 points (une dizaine de minutes)
node appli/scripts/visite-guidee/parcourir.mjs --vite          # son écran seulement, 390 × 664
node appli/scripts/visite-guidee/parcourir.mjs --seulement chrono
node appli/scripts/visite-guidee/parcourir.mjs --adresse https://florianmarrins0978-svg.github.io/Atlas-app/visite-guidee.html
```

Il sort en erreur et nomme l'étape dès qu'un contrôle tombe.

| Contrôle | Ce qu'il tient | La remarque qui l'a fait naître |
|---|---|---|
| `visite` | chaque étape mène à la suivante ; la cible n'est jamais sous le guide ni hors de l'écran ; rien ne déborde ; chaque rubrique du sommaire des Réglages s'ouvre et revient ; faire défiler replie le guide ; l'anneau doré vit dans le plan de son bouton (la page, ou le calque fixe pour une feuille fixe), et son halo ne sort jamais de l'écran sans être coupé par `overflow: hidden` ; la croix quitte à toute étape, après « Quitter la visite ? » ; une case figée touchée ne prend pas la main (l'iPhone zoomerait) | « la petite barre noire cache les informations » (21 novembre) ; « la zone n'est pas vraiment centrée par rapport au bouton » (22 novembre, sur son iPhone) ; « la page de réglage se balade de droite à gauche » (22 novembre) |
| `essais` | les boutons à essayer du devis et de la facture s'enchaînent sans Retour ; Suivant fait avancer ; ceux des travaux en plus de la facture s'essaient, Annuler ou Retirer y ramène, et ce qu'un essai posé doit montrer (`voir`) est à l'écran en arrivant | « on est obligé de faire retour pour essayer les autres » (21 novembre) ; « je peux pas ajouter un travail ou un règlement reçu » (22 novembre) |
| `portes` | dans les Réglages libres, chaque porte de chaque rubrique (et des pages qu'elle ouvre) mène à un écran, dit ce qu'elle ferait, ou ramène | « n'importe quelle porte dans la page réglage » (21 novembre) |
| `muets` | chaque bouton des écrans d'essai répond | `CLAUDE.md` §3 bis, 2 quater. **Il compte un guide qui tremble comme une réponse** : il n'a donc pas vu « Ajouter un travail » muet. Un bouton qui doit OUVRIR quelque chose se tient dans `essais` |
| `chrono` | à chaque étape, le guide est là, opaque et immobile, en moins de 600 ms, processeur ralenti quatre fois | « on reste sur la page plusieurs secondes » (21 novembre) : 3 546 ms pendant que la fiche du client s'écrivait seule |

**Chaque contrôle a été vu rouge** sur le défaut qu'il tient, avant la
correction. Le `chrono` a même dû être repris : sa première version comptait
comme présent un guide qui commençait à s'effacer, et passait au vert sur la
visite fautive.

**Ce qu'il ne voit pas : Safari sur un iPhone.** Ce poste n'a que Chromium.
La visite pose `cursor: pointer` sur chaque cible, sans quoi Safari n'envoie
aucun appui hors d'un bouton. Et Safari 26 décale ses éléments fixes de
quelques points quand sa barre bouge (WebKit 297779) : un anneau posé dans un
calque fixe au-dessus d'un bouton de la page y tombait à côté. Le contrôle
`visite` tient la règle (l'anneau dans le plan de son bouton), pas le décalage
lui-même, que Chromium ne fait ## Refaire toute la visite : `histoire.mjs` (28 décembre 2026)

Tous les écrans de la visite se refigent d'une commande, depuis l'appli
d'aujourd'hui, **sur la base de démonstration locale qu'il réensemence**
(`atlas_test`, jamais la sienne). L'histoire se joue en novembre 2026, et la
base ET l'appli vivent au jour de chaque scène (`faketime`) : chaque date de
chaque écran est vraie, rien n'est redaté après coup en SQL. Il arrête et relance
la base locale à chaque scène : rien d'autre ne s'y joue pendant ce temps (il
refuse de partir sous une batterie, mais ne voit pas une suite lancée à la main).

```bash
source scripts/monter-base-locale.sh
ATLAS_DIST_DIR=.next NODE_ENV=production npx next build
export LLM_PROVIDER=openai OPENAI_API_KEY=sk-proxy-injected NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt   # l'IA, dans une session distante
ATLAS_IMAGES_HISTOIRE=/tmp/histoire node appli/scripts/visite-guidee/histoire.mjs   # fige et pose ; l'image et le texte de chaque écran dans /tmp/histoire
node appli/scripts/visite-guidee/histoire.mjs --jusqu-a 24c-fiche-decret            # s'arrête après cet écran, sans rien poser
node appli/scripts/visite-guidee/parcourir.mjs                                      # puis on vérifie
```

| Le jour | Ce qui s'y joue |
|---|---|
| 2 novembre | le jeu de démonstration, rendu fictif (`donnees.ts debut` : numéros de l'ARCEP, example.com, la civilité hors du nom), l'équipe, ses tarifs de paysagiste ; le devis de Mme Costa part, elle l'accepte pour le 10 |
| 10 novembre | la facture de Mme Costa part |
| 21 novembre | l'accueil, l'assistant, les clients, le dernier devis repris ; M. Lefèvre, dicté, chiffré, ses essais (chacun défait, et vérifié défait), l'aperçu et ses coupures, deux dates, l'envoi ; chez lui : il choisit le 25 et signe ; le planning, l'équipe, la fiche de sécurité ouverte (`donnees.ts remplir-la-fiche` la remplit) |
| 25 novembre | le croquis, la fiche signée (`signer`), son PDF ; le soir, le retour du jour |
| 26 novembre | Terminés et les retours ; la facture créée, ses essais (« Facture acquittée » et son moyen, « Modifier la facture » : un travail, la main d'œuvre, une TVA, un règlement), l'envoi ; chez lui : « J'ai bien reçu » |
| 27 novembre | la banque reliée et son virement (`banque`), la TVA (un achat tapé, un ticket scanné), le comptable jusqu'au dossier rangé, les Réglages : une idée, les fournisseurs (`fournisseurs`) et leur hausse annulée, les véhicules (`vehicules`) et leur rappel, puis chaque porte de chaque rubrique, lue sur la page (une rubrique neuve y entre seule) |

À la fin, il remplace les écrans de la visite, retire ceux que l'appli n'a plus,
pose les règles de style qui manquent (`data-visite-feuille="histoire"`), et
met à jour ce que l'histoire a mesuré (le total avec le dessouchage, le reste
après l'acompte, le véhicule). Il refuse de poser une visite dont une étape
nomme un écran qu'il n'a pas figé.

| | ce qu'il fait |
|---|---|
| `histoire.mjs` | joue l'histoire et fige ; un relais local sert l'IA à l'heure vraie, vérification du certificat comprise (l'appli vit en novembre, le certificat d'api.openai.com est daté d'après) ; la clé de la banque de démonstration posée le temps du 27, puis retirée |
| `donnees.ts` | ce qui ne se joue pas geste par geste, phase par phase, le jour de sa scène |
| `ticket.py` | le ticket de carburant INVENTÉ qu'on scanne le 27 |
| `_poser.mjs` | figer une page, trouver les règles de style que les écrans posés emploient et que la visite n'a pas, poser les écrans à leur place, un par ligne. Une page de PDF répétée ne s'écrit qu'une fois (`data-visite-image`) ; le guide la recopie au chargement (`data-visite-meme`) |

**Les pièges payés en le faisant :**

- l'appli et la base ne partagent un jour que par un DÉCALAGE calculé une fois
  par scène : un instant fixe donnait à chaque processus de la base sa propre
  horloge, et un décalage recalculé à chaque lancement les séparait d'une
  seconde (une ouverture de facture notée avant son envoi, refusée) ;
- le navigateur aussi vit au jour de la scène : il jugeait à son horloge une
  session datée de novembre, et la jetait ;
- un essai du devis se défait par sa croix, puis la page rouverte : depuis le
  28 décembre 2026, elle écrit le retrait laissé en partant (`useRetraits`).
  Avant, la page rechargée le perdait, et l'essai suivant partait d'un devis
  remisé ;
- les réponses d'après la signature (lectures, plan de prévention) ne
  s'écrivent pas avec la fiche : seulement après, par `completerLaFicheSignee` ;
- un écran sur plusieurs lignes laissait, à la recomposition ligne par ligne,
  ses restes hors de toute enveloppe : chaque écran tient sur une ligne, et
  `parcourir.mjs` refuse le moindre morceau échappé ;
- depuis que Chromium donne à toute règle de style une liste `cssRules`, vide
  le plus souvent, la comparaison des styles ne rendait plus aucune règle :
  une règle de style se compare entière ;
- `figer.mjs` ne garde pas le choix d'une liste déroulante qui n'a pas été
  relue depuis le serveur : chaque champ du règlement s'enregistre, puis la
  page se relit, avant le suivant.

**Et dans le guide lui-même** : l'anneau posé dans la page (`.v-plan`) ne doit
jamais la rallonger. Un anneau éteint reste placé où il était ; sans borne, il
agrandissait l'écran suivant, et la visite calait sa cible sur une page qui
n'existait plus. Le plan prend la hauteur de l'écran montré (`borner`), et coupe
par `overflow: hidden` : avec `overflow: clip`, Safari laissait le halo d'un
anneau collé au bord élargir toute la page, ce que Chromium ne montre pas.

Les scripts d'origine (20 au 22 novembre) sont restés sur la branche d'une
autre session, jamais sur `main` (`claude/focused-gates-9m90x9`,
`scripts/planche-figee/visite-guidee/`) : `histoire.mjs` reprend leurs gestes.

# La franchise de TVA : ce que disent les textes, avant de coder la A

**6 décembre 2026.** Sa demande : *« avant de la coder, j'aimerais que tu ailles
te renseigner sur Internet… pour qu'on soit sûr qu'on ne fait pas de bêtises et
que c'est comme ça qu'on doit faire quand on est en franchise »*.

Planche : https://florianmarrins0978-svg.github.io/Atlas-app/soignee/franchise-de-tva.html

## Le verdict, en une ligne

**La A est juste, à une correction près : sur le papier, les colonnes « TVA % »
(à 0) et « TOTAL TTC » s'en vont.** L'écran reste celui de la A.

## Point par point

| Question | Ce que disent les textes | Source | Confiance |
|---|---|---|---|
| Une facture en franchise peut-elle montrer une TVA ? | **Non.** « les bénéficiaires de la franchise ne peuvent faire apparaître la TVA sur les factures, ou sur tout autre document en tenant lieu » | BOFiP, BOI-TVA-DECLA-40-10-20, § 53, version du 1er juillet 2026 | haute |
| Et si elle en montre une ? | Elle est **due** : « l'indication de la TVA sur une facture par un assujetti bénéficiaire de la franchise lui confère la qualité de redevable de la taxe du seul fait de sa facturation », et le client ne la déduit pas | même page, § 60 | haute |
| Donc, aujourd'hui | Un compte en franchise qui envoie une facture à 20 % **doit ces 20 % aux impôts**. Le défaut est sérieux, pas cosmétique | | haute |
| La phrase obligatoire jusqu'au 31 décembre 2026 | « TVA non applicable, art. 293 B du CGI » | impots.gouv.fr, « En tant que micro-entrepreneur, puis-je être redevable de la TVA ? » (modifiée le 18 novembre 2026) ; BOFiP § 50 | haute |
| À partir du 1er janvier 2027 | « TVA non applicable, article L. 233-3 du CIBS ». L'article existe sur Légifrance, « à venir, version du 1er janvier 2027 », créé par l'ordonnance n° 2026-671 du 27 juillet 2026. **Cause le fait déjà** (`mentionFranchise`, `src/lib/franchise-tva.ts`) | Légifrance, LEGIARTI000054524584 | haute |
| « HT » sur les prix ? | **Permis.** Les textes officiels n'en disent rien ; le prix hors taxe EST le prix à payer, et les guides concordent (prix unitaire HT, total HT, la mention). La facture doit d'ailleurs porter un prix unitaire hors taxe | guides (Abby, Indy, Legalstart) ; aucun texte officiel lu ne l'interdit | moyenne |
| Une colonne « TVA % » à 0 ? | **À retirer.** Elle fait apparaître une TVA (§ 53), et « TVA 0 % » n'est pas la franchise : un taux de 0 n'existe pas pour ses travaux. Elle laisse croire à un taux, là où la loi veut la phrase | BOFiP § 53 ; guides | moyenne à haute |
| Une colonne « TOTAL TTC » ? | **À retirer.** « Toutes taxes comprises » dit qu'une taxe est comprise, et il n'y en a aucune | même raisonnement | moyenne à haute |
| La facture électronique (Factur-X) | Cause code déjà la franchise en catégorie « E » avec la phrase pour motif (`categorieDe`, `src/lib/facture-x.ts`). Elle redeviendra cohérente avec le papier dès que le taux sera juste. Le code `VATEX-FR-FRANCHISE` n'est attesté que par un prestataire (Indy), pas lu dans la norme officielle : à vérifier avant l'obligation d'émettre des micro-entreprises (1er septembre 2027) | ma-facture-electronique.org (Indy) | basse pour le code |
| Les plafonds | 37 500 € l'année d'avant, 41 250 € l'année en cours, pour les services ; inchangés. Cause les a déjà (`src/lib/franchise-plafond.ts`) | impots.gouv.fr, page modifiée le 14 octobre 2026 | haute |

## Ce qui a été trouvé de faux AILLEURS, et qu'il ne faut pas recopier

**impots.gouv.fr se contredit lui-même** sur le numéro de l'article de 2027 :

| Page | Ce qu'elle écrit |
|---|---|
| « Je suis micro-entrepreneur… ai-je des obligations déclaratives en matière de TVA ? » | L. **223**-3 |
| « En tant que micro-entrepreneur, puis-je être redevable de la TVA ? » (la plus récente) | L. **233**-3 |

L. 223-3 vient de l'ordonnance de décembre 2025, prévue pour le 1er septembre
2026. L'ordonnance du 27 juillet 2026 a reporté le passage au 1er janvier 2027
et **renuméroté** : la franchise vit désormais à L. 233-3 (Légifrance, version du
1er janvier 2027). **Une session future qui lirait la première page ne doit pas
« corriger » Cause vers L. 223-3.**

La date jusqu'à laquelle l'ancienne phrase (293 B) reste tolérée après 2026 diverge
selon les sources (31 décembre 2027 pour le commentaire de `franchise-tva.ts`,
30 juin 2028 selon un éditeur de logiciel, tous deux citant le BOFiP
BOI-RES-TVA-000253). Sans effet ici : Cause change de phrase au jour de la pièce.

## Ce qui n'a PAS pu être lu ici

| Texte | Pourquoi | Ce que ça change |
|---|---|---|
| L'arrêté du 24 janvier 2017 (devis de dépannage, réparation, entretien chez un particulier) | Légifrance sert la page sans son texte à cet outil | rien pour la A : le client lit « Total à payer », la somme qu'il paiera. À relire si un jour le devis doit écrire « HT » et « TTC » côte à côte |
| Les fiches « mentions d'une facture » et « devis » de service-public et economie.gouv.fr | refusées par le réseau de ce poste | rien de connu : les textes fiscaux, eux, ont été lus |
| BOI-RES-TVA-000253 | page introuvable à cet outil | la tolérance de l'ancienne phrase, voir plus haut |

## Ce que devient la A

| | La A de la planche | La A à coder |
|---|---|---|
| Écran du devis et de la facture | « TVA non applicable 0,00 € », « Total à payer » | « TVA non applicable, art. 293 B du CGI 0,00 € » (sa remarque : *« sur la facture il n'y a pas l'article »*), « Total à payer » |
| Papier, colonnes | Qté, Unité, P.U. HT, Total HT, **TVA %**, **Total TTC** | Qté, Unité, P.U. HT, Total HT |
| Papier, totaux | Total HT, Total à payer, Net à payer | inchangé |
| Papier, mention | « TVA non applicable, art. 293 B du CGI. » (L. 233-3 dès 2027) | inchangé |

La B garde la même conformité ; ce qui les sépare n'est plus que le mot « HT » et
la ligne « Total HT ». Les deux sont légales.

## Ce qui reste à trancher, et par qui

| | Qui |
|---|---|
| Coder la A ainsi corrigée (niveau 3, l'argent) | lui : un « oui » |
| La batterie du lot | lui : un « oui », le moment venu |
| Ajouter la question « HT ou TTC en franchise ? » à `docs/QUESTIONS.md` | lui |

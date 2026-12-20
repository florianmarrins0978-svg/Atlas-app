# Le dossier du comptable, rejoué après la correction

16 décembre 2026. Ta demande : *« maintenant que tu as corrigé les problèmes,
rejoue une série de tests pour vérifier que tout fonctionne correctement »*.

## Le verdict

**Aucun défaut trouvé.** Tout ce qui touche au dossier du comptable est vert
sur la version qui est sur `main`, et deux simulations neuves le confirment.

| Ce qui a été rejoué | Résultat |
|---|---|
| les 55 suites comptables (TVA, FEC, Excel, PDF, banque, Check up, achats, avoirs, acomptes, comptable) | **55 sur 55, 459 contrôles** |
| la simulation d'un mois (neuf ventes, six achats, un apport) | **19 sur 19** |
| la simulation de deux mois, neuve | **16 sur 16** |
| toutes les suites base de l'appli, pour livrer | **715 sur 715** |
| les suites navigateur du dossier, de Ma TVA, de la banque et du comptable, dans un vrai navigateur | **13 sur 13, 115 gestes** |

## Ce qui a été ajouté

### 1. Le format du FEC, relu sans le code qui l'écrit

Un contrôle neuf relit chaque FEC ligne par ligne, avec les règles de l'arrêté
du 29 juillet 2013 écrites en toutes lettres : les dix-huit colonnes dans leur
ordre, les fins de ligne, les dates, un seul intitulé par compte, un montant
d'un seul côté, chaque écriture d'un seul tenant, à une seule date et juste,
chaque lettrage soldé.

Il a été confronté à six FEC abîmés exprès (une colonne en moins, un débit
faux, un intitulé en double, une date hors du dossier, un en-tête faux, des
fins de ligne Linux) : **il les refuse tous**.

### 2. Deux mois d'un artisan, avec un arrêt entre les deux

Le cas de tout artisan qui n'a pas relié sa banque : **rien à la banque en novembre**.

| Novembre | |
|---|---|
| Mme Aubert, 1 200 € | payée par chèque, noté dans Cause |
| M. Bernard, 550 € | payé, moyen non dit |
| M. Colin, 960 € | 300 € par carte, le reste dû |

Le dossier de novembre se compose, ses trois fichiers sont relus, puis il
**s'arrête**.

| Décembre | |
|---|---|
| la banque apporte | la remise de la carte, la remise du chèque, le virement de M. Bernard |
| M. Colin | paie son reste par virement |
| Mme Dupuis, 240 € | payée en espèces, gardées en caisse |

Ce qui est vérifié :

- les trois remises se relient seules aux paiements notés en novembre, **sans
  en noter un second** ;
- sur les deux FEC réunis, les chèques, les cartes, le moyen non dit, les
  clients et la TVA en attente **reviennent à zéro** ;
- la banque des deux FEC est **exactement le relevé** (2 710 €) ;
- la TVA collectée des deux mois est celle des factures, au centime (450 €) ;
- le PDF de décembre n'encaisse que décembre (900 €) : les remises de novembre
  ne sont pas comptées deux fois ;
- l'Excel tient la balance du FEC, compte par compte, chaque mois.

Et deux autres entreprises :

| | |
|---|---|
| **TVA aux débits** | la TVA est due à la facture ; le chèque ne touche plus la TVA |
| **franchise** | aucune ligne de TVA dans le FEC ; la carte attend au 5115 |

## La preuve que ces contrôles voient un défaut

Un contrôle qui n'a jamais rougi ne prouve rien. J'ai donc cassé l'appli exprès,
deux fois, puis rejoué la simulation de deux mois :

| La casse | Ce que la suite a dit |
|---|---|
| la remise d'un chèque créditée au client au lieu du compte des chèques | **2 rouges** |
| le Check up ne relie plus les remises | **rouge**, la ligne de la carte attend sa pièce |

Le code d'origine a été remis après chaque essai.

## Ce qui reste

| | Qui |
|---|---|
| `test-le-client-s-est-trompe-e2e` rougit quand son jour tombe un 1ᵉʳ (lecture du « 1ᵉʳ ») ; il redevient vert seul vers le 19 décembre | à corriger dans la suite, déjà au `TODO.md` |
| la correction de l'outil des planches (les boutons coupés), qui attend ses contrôles, et la réparation des 60 autres planches | ta réponse |
| le devis Powens | ta réponse |

Les fichiers : `scripts/test-dossier-deux-mois-db.ts`,
`scripts/test-dossier-simule-db.ts`, `scripts/_simulation-du-dossier.ts`.

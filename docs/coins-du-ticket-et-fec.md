# Les coins du ticket, la photo floue, et le FEC en deux cas

*29 novembre 2026. Ses réponses : « oui pour les coins, oui pour floue ; je n'ai pas de comptable, va sur internet chercher l'info ».*

## 1. Les coins du ticket : codé

| | |
|---|---|
| **le téléphone doute** | une feuille montre la photo et ses quatre ronds, posés là où il les a trouvés. On les déplace du doigt, une loupe sous le doigt. « Garder ce ticket », « Garder la photo entière », « Reprendre la photo » |
| **les coins posés** | le ticket redressé s'affiche. « Continuer », ou « Reprendre les coins » |
| **sûr de lui** | rien ne s'ouvre, comme avant |
| **où** | Ma TVA, et la carte du relevé (« Photographier le ticket ») |
| **le fichier** | `src/components/atlas/PriseDuTicket.tsx`, `ARCHITECTURE.md` §621 |

**Fait autrement que la planche** : rien. **Ajouté** : la facture faite hors de Cause, jointe à un virement, ne passe pas par ces feuilles ; elle part redressée si le téléphone est sûr, entière sinon, comme avant.

## 2. La photo floue : codé

| | |
|---|---|
| **photo floue** | « Photo floue », la photo, « Reprendre la photo » (l'appareil se rouvre) ou « Garder quand même » |
| **ticket trop petit dans la photo** | « Ticket trop loin », mêmes boutons |
| **avant** | l'avis venait dans la feuille de l'achat, quand la photo ne pouvait plus se reprendre sans tout ressaisir. Il en est retiré |

## 3. Éprouvé ici

| | |
|---|---|
| `scripts/test-coins-du-ticket-e2e.ts` | 4 sur 4 : les coins posés au doigt, le ticket rangé à ses proportions (pas celles du ticket et de la carte voisine), la photo floue reprise, la photo nette sans question |
| `scripts/test-photo-du-check-up-e2e.ts` | 4 sur 4, après correction de sa photo d'essai (voir 4) |
| types, style, tirets, flèches, code mort, couches, pansements | verts |
| **la batterie** | une seule, à la fin, pour l'ensemble des lots (ta consigne du 29) |

## 4. Ce que j'avais faux

La photo fabriquée qui servait aux essais du ticket (un ticket de 440 pixels de large, une raie tous les 36) est jugée **floue et trop loin** par la règle du téléphone. Tant que l'avis restait dans la feuille de l'achat, ça ne bloquait rien ; à la prise de vue, la suite du check-up serait restée arrêtée sur « Photo floue ». Les deux suites prennent maintenant une photo qui ressemble à un vrai ticket (`scripts/_photo-de-ticket.ts`).

**À savoir** : la règle du flou mesure des caractères. Un ticket au texte très gros et très espacé pourrait passer pour flou ; il suffit alors de « Garder quand même ». Pas vu sur tes vraies photos.

## 5. Le FEC en deux cas : vérifié en ligne

Lu en entier : le BOFiP, impots.gouv.fr (formulaire et notice de la CA3 2026), l'aide de Pennylane. Légifrance par extraits. Le site du plan comptable (ANC) est fermé depuis ce poste : ses intitulés viennent d'un moteur de recherche, marqués *(moteur)*.

### Payer en espèces passe par la caisse : oui, c'est la règle

| La question | Le verdict | La source |
|---|---|---|
| Un paiement en espèces va-t-il en caisse ? | **Oui.** Toute entreprise au réel tient ses recettes au jour le jour, en distinguant caisse et banque : la caisse (530) au débit, le client (411) au crédit | BOI-BIC-DECLA-30-20-20 § 140 ; plan comptable 2026, art. 1215-53 |
| L'argent déposé à la banque | Il sort de la caisse et arrive à la banque par le compte des virements internes (58), qui revient à zéro | même BOI § 150 ; plan comptable 2026, art. 1215-58 |
| L'argent gardé pour soi | Il entre d'abord en caisse, puis en sort vers le compte de l'exploitant (108). Une écriture par mois est admise | même BOI § 150 ; plan comptable 2026, compte 108 |
| Une dépense payée de sa poche | Un apport : la charge au débit, le 108 au crédit | même BOI |
| La caisse en négatif | **Jamais.** Le plan comptable le dit lui-même : son solde « est soit débiteur soit nul ». Une caisse « fréquemment créditrice » fait écarter la comptabilité au contrôle, et les recettes sont reconstituées | plan comptable 2026, art. 1215-53 ; BOI-CF-IOR-10-20 § 90 et § 300 |
| Le micro-entrepreneur | Ni caisse ni FEC : un livre des recettes, jour par jour, qui distingue les espèces | BOI-BIC-DECLA-30-30 § 10 et § 20 |
| Le plafond des espèces | **1 000 €** pour un client domicilié en France, particulier ou entreprise. Amende jusqu'à 5 %, payée par les deux | code monétaire et financier, art. D112-3 et L112-6 |

**Sans caisse, le FEC d'import ment aujourd'hui** : une facture payée en espèces reste due au 411 et sa TVA reste en attente.

### L'autoliquidation d'un sous-traitant

| La question | Le verdict | La source |
|---|---|---|
| Le paysage est-il concerné ? | **Oui** pour l'aménagement de parcs et jardins, le terrassement, la clôture définitive, la maçonnerie. **Non** pour l'élagage seul, le débroussaillage, le dessouchage, l'entretien seul (tonte, taille) | BOI-TVA-CHAMP-10-10-40-30 § 60 à 110 ; rescrit BOI-RES-TVA-000269 (9 septembre 2026), 4.4 à 4.6 |
| L'entretien dans le même contrat que des travaux | **Concerné** : un contrat unique s'autoliquide en entier | même rescrit, questions 2 et 6.1 ; Conseil d'État, 24 février 2026, n° 497507 |
| L'arrosage enterré, l'abattage, la plantation seule | **Aucun texte.** L'arrosage enterré, ce sont des canalisations : probablement concerné, confiance moyenne | non trouvé |
| Le taux | **20 %**. Le 10 % ne vaut plus en sous-traitance depuis le 9 septembre 2026 ; le 5,5 % seulement si le donneur d'ordre certifie une rénovation énergétique sur le devis ou la facture | BOI-TVA-LIQ-30-20-90-40 § 20 (9 septembre 2026) |
| Quand se déclare-t-elle ? | **Au paiement du sous-traitant**, pas à la réception de sa facture | rescrit, question 8.4 |
| La déclaration (CA3) | La base en ligne A2, la base et la taxe sur la ligne du taux (08 à 20 %), la même taxe déduite en ligne 20 | formulaire et notice 3310-CA3 2026 |
| Un sous-traitant en franchise | Pas d'autoliquidation : sa facture dit « TVA non applicable, art. 293 B du CGI » | rescrit, question 10 |
| L'entreprise principale en franchise | Elle autoliquide, paie la TVA et **ne la déduit pas** : un vrai coût. Lecture des textes, aucun texte exprès, confiance moyenne | BOI-TVA-DECLA-40-10-10 § 60 et § 210 |
| Où ça se règle, dans les logiciels | Pennylane : un taux « autoliquidé » par facture, et un réglage par défaut sur le fournisseur | aide de Pennylane |

**2027** : la déclaration annuelle (CA12) disparaît, tout le monde passe à la CA3 ; les articles de TVA passent au code des impositions sur les biens et services (l'autoliquidation devient l'article L. 221-38).

### Ce que j'avais faux sur la planche, corrigé le 29 novembre

`appli/soignee/fec-deux-cas.html` disait trois choses fausses :

1. **le taux de 10 %** pour une rénovation de logement : il ne vaut plus en sous-traitance. Le bouton est retiré ;
2. **la TVA autoliquidée à la facture reçue** : elle se déclare au paiement. Elle s'écrit maintenant ce jour-là ;
3. **le dépôt des espèces écrit en direct**, de la caisse à la banque : il passe par le compte 58, comme le plan comptable le prévoit.

Ajouté : **les espèces gardées pour soi** (le 108), et la caisse qui ne passe jamais en négatif.

`docs/QUESTIONS.md` disait de l'entretien d'espaces verts en sous-traitance : *« une source l'exclut, les autres ne tranchent pas »*. Le rescrit du 9 septembre 2026 tranche : seul, il n'est pas concerné ; dans le même contrat que des travaux, il l'est. Le document est mis à jour.

### Trouvé en cherchant, et ça dépasse le FEC : Cause est un « logiciel de caisse »

Un logiciel qui note les paiements de **clients particuliers** en dehors de la comptabilité doit être **sécurisé** : les paiements notés ne s'effacent ni ne se modifient sans trace, ils sont conservés et archivés. C'est le cas de « J'ai reçu le paiement » dans Cause.

| | |
|---|---|
| **qui est concerné** | tout artisan **assujetti à la TVA** qui a des particuliers pour clients, même s'il fait une facture à chaque chantier |
| **qui ne l'est pas** | la franchise en base ; celui qui ne travaille qu'avec des entreprises ; celui qui ne reçoit QUE des paiements par banque (un seul paiement en espèces ou par chèque fait tomber cette dispense) |
| **la preuve** | un certificat d'un organisme accrédité, **ou une attestation individuelle de l'éditeur**, nominative, remise à chaque artisan. L'attestation est de nouveau admise depuis le 21 février 2026 (loi de finances pour 2026, art. 125). C'est Cause, l'éditeur, qui la remet |
| **la sanction** | 7 500 € par logiciel, à l'artisan contrôlé qui ne la présente pas (CGI, art. 1770 duodecies) ; une fausse attestation est un délit pour l'éditeur |
| **la source** | BOI-TVA-DECLA-30-10-30 (25 mars 2026), § 10, 25, 30, 35, 40 et 320 à 350 |

**Vérifié depuis dans le code** : Cause ne tient pas encore ces conditions (section 6).

### Où se règle l'autoliquidation : tranché par moi, à ta demande

Ta réponse du 29 : *« je n'en sais rien, va te renseigner, fais au mieux »*.

| La décision | Pourquoi |
|---|---|
| **Sur la facture reçue**, dans la feuille de l'achat : un interrupteur « Autoliquidation » | la facture du sous-traitant **doit** porter la mention (BOI-TVA-DECLA-10-10-20 § 536) : c'est elle qui fait foi |
| **La lecture l'allume** quand la facture dit « Autoliquidation » | la mention est écrite, elle se lit ; rien ne se devine |
| **Le fournisseur s'en souvient** : sa facture suivante arrive allumée, et se change | le même artisan peut faire un terrassement (concerné) et un élagage seul (pas concerné) : la facture décide, le fournisseur propose. Pennylane fait pareil |
| **20 % d'office**, 5,5 % au choix | le 10 % ne vaut plus en sous-traitance (BOFiP du 9 septembre 2026) |
| **La date devient « Payée le »** | la TVA autoliquidée se déclare au paiement (rescrit, question 8.4) |
| **Dans Ma TVA**, la même somme due et déduite | elle se déclare des deux côtés ; elle ne coûte rien |

Cherché en plus : Tiime, Axonaut, Obat et les autres ne documentent pas où ils le règlent (aucune source trouvée).

**La planche, sur ta vraie feuille de l'achat :**
https://florianmarrins0978-svg.github.io/Atlas-app/soignee/autoliquidation.html

### Plus de 1 000 € en espèces : la planche

Sur ton vrai écran « Il vous a payé », un avertissement sous le montant, dès que les espèces dépassent 1 000 €. **Il n'empêche rien** : l'argent est reçu, refuser de le noter ferait mentir les comptes.

https://florianmarrins0978-svg.github.io/Atlas-app/soignee/especes-plafond.html

| Ce qui est sûr | La source |
|---|---|
| 1 000 € pour un paiement d'un particulier à un professionnel, ou entre professionnels | service-public.gouv.fr, fiche F10999 (lue le 29 novembre 2026) |
| l'amende, jusqu'à 5 % des sommes, payée moitié par le client, moitié par le professionnel | même fiche |
| 15 000 € ou 10 000 € pour un client domicilié à l'étranger, pour une dépense personnelle | même fiche |
| pas de plafond pour un client sans compte bancaire | même fiche |

**Tranché depuis, en confiance moyenne** (section 6) : selon l'INC, deux moyens de paiement se combinent si les espèces restent sous 1 000 €. Le texte d'origine : une facture de plus de 1 000 € payée en partie en espèces (1 000 €) et le reste par chèque. L'article L112-6 parle du « paiement d'une dette supérieure » à 1 000 € ; Légifrance refuse la lecture automatique depuis ce poste. La planche prévient dès que **les espèces d'une même facture** dépassent 1 000 €, ce qui est sûr.

## 6. Ce qui manquait, cherché le 29 novembre au soir

Ta demande : *« va chercher les informations qu'il te manque »*. Lu en entier : le plan comptable officiel de 2026 (anc.gouv.fr), le BOFiP, service-public, l'INC. **Légifrance et economie.gouv.fr refusent la lecture automatique** : je ne contourne pas ce refus.

### Ce que j'avais faux, encore

**Le compte de caisse n'est plus le 531.** Le plan comptable de 2026 (règlement ANC 2014-03, version du 1er janvier 2026) ne connaît que le **53 « Caisse »**, sans sous-compte. Le 531 « Caisse siège social » venait d'un moteur de recherche, sur une version ancienne. Cause écrira **530**, une subdivision du 53, celle que Pennylane emploie. La planche du FEC est corrigée.

### Les réponses

| La question | Le verdict | La source |
|---|---|---|
| La caisse en négatif | **Interdit par le plan comptable lui-même** : le compte 53 « est débité du montant des espèces encaissées [...] Son solde est soit débiteur soit nul » | plan comptable 2026, art. 1215-53 |
| Une facture de plus de 1 000 € payée en partie en espèces | **Permis, si les espèces restent sous 1 000 €**, selon l'INC : « vous pouvez payer un achat en utilisant deux moyens de paiement de façon complémentaire [...] en respectant le plafond des espèces ». Confiance moyenne : ce n'est pas le texte de loi | INC, « Les espèces : vos questions, nos réponses » |
| L'arrosage enterré, en sous-traitance | **Concerné par l'autoliquidation** : « les travaux de réseaux (électriques, humides, gaz…) constituent des travaux immobiliers » | rescrit BOI-RES-TVA-000269, question 3.1 |
| L'abattage seul, la plantation seule | **Probablement pas concernés** : le BOFiP range hors des travaux immobiliers « reboisement, déboisement, débroussaillage, dessouchage, ensemencement ». Par analogie, confiance moyenne | BOI-TVA-CHAMP-10-10-40-30 § 110 |
| Un engin loué avec son chauffeur ; l'évacuation des déchets seule | **Pas concernés.** L'évacuation l'est si elle est dans le même contrat que des travaux | rescrit, questions 7.10 et 7.11 |
| Un artisan en franchise qui reçoit une facture en autoliquidation | **Il autoliquide et paie, sans déduire.** Le texte vise un « preneur assujetti », et une franchise « n'a aucune incidence » sur cette qualité (dit pour un cas voisin) ; la déduction suit le « droit commun », que la franchise interdit. Confiance moyenne | BOI-TVA-DECLA-10-10-20 § 140 et § 537 |
| Oublier l'autoliquidation | **Une amende**, même si la TVA ne coûte rien | BOI-TVA-DECLA-10-10-20 § 537 (CGI, art. 1788 A, 4) |
| Le taux | 20 %. **Le BOFiP se contredit** : le § 538 donne encore un exemple à 10 %, publié le même 9 septembre que le texte qui l'exclut. Le texte l'emporte sur l'exemple | BOI-TVA-LIQ-30-20-90-40 § 20 ; BOI-TVA-DECLA-10-10-20 § 538 |
| Les autres logiciels | Seul Pennylane documente où il le règle : sur chaque facture, et par défaut sur le fournisseur. Rien trouvé pour Tiime, Indy, Axonaut, Obat, Tolteck | aide de Pennylane |

### Le logiciel de caisse : le chiffre, et l'état de Cause

| | |
|---|---|
| **l'amende** | **7 500 € par logiciel**, à l'artisan contrôlé qui ne présente ni certificat ni attestation. L'administration n'a rien à prouver. Il a ensuite 60 jours pour se mettre en règle, sinon l'amende revient (BOI-CF-INF-20-10-20 § 550 à 580) |
| **le modèle d'attestation** | fixé par l'administration : BOI-LETTRE-000242. Volet 1 signé par l'éditeur (toi), volet 2 signé par l'artisan. Une fausse attestation : 3 ans et 45 000 € |
| **ce qu'il faut tenir** | chaque paiement enregistré ligne par ligne (numéro, date et heure, montant, mode) ; **une correction s'écrit par une opération de plus ou de moins, jamais en modifiant l'original** ; une preuve qu'aucune donnée n'a bougé (empreinte, chaînage) ; six ans de conservation ; une archive au moins annuelle, dans un format ouvert, avec une notice en français. Un logiciel de facturation est dispensé des clôtures du jour, du mois et de l'année, s'il sait rendre le chiffre d'affaires d'une période (BOI-TVA-DECLA-30-10-30 § 50 à 260) |

**Ce que fait Cause aujourd'hui** (lu dans `src/server/repositories/paiements-facture.ts`) :

| | |
|---|---|
| un paiement retiré d'une facture émise | **garde sa trace**, datée, avec qui l'a retiré (`reglements_retires`) |
| « Remettre » ce paiement | **efface la trace** du retrait |
| un acompte reçu sur une facture encore en brouillon | **se modifie ou se supprime sans trace** (`majReglementRecu`, `retirerReglementRecu`, l'interrupteur « acquittée ») |
| une preuve d'intégrité, une archive annuelle | **aucune** |

**Donc Cause ne peut pas signer cette attestation aujourd'hui.** Il faudrait un journal des paiements où rien ne s'efface (chaque correction écrite en plus), une empreinte chaînée, et un export annuel. Ce n'est utile que pour les artisans soumis à la TVA qui ont des particuliers pour clients.

### Ce qui reste ouvert

| | qui tranche |
|---|---|
| les deux planches : les garder, les retoucher | toi |
| un artisan en franchise qui reçoit une facture en autoliquidation : il paie la TVA sans la déduire (lecture des textes, confiance moyenne) | à coder avec l'interrupteur, une fois la planche choisie |
| le logiciel de caisse : le journal où rien ne s'efface, puis l'attestation (section 6) | toi ; je te propose de l'ajouter au document « à faire » |

Rien n'est codé pour le FEC ni pour les espèces : les planches d'abord.

## 7. Les espèces dans le FEC : codé

Ta validation du 29 : *« je valide la planche du FEC corrigée »*.

| | |
|---|---|
| **un paiement noté « espèces »** | il entre en caisse (530) le jour où tu le reçois ; la facture se solde, sa TVA devient due |
| **le dépôt à la banque** | sur la ligne de la banque, une réponse de plus : « Espèces déposées ». L'argent passe de la caisse à la banque par le 58 |
| **la caisse sous zéro** | le dossier refuse de s'arrêter, et dit le jour et ce qui manque : « La caisse passerait sous zéro le 05/03/2026 : il manque 300,00 € d'espèces reçues. » |
| **Mon année** | un dépôt d'espèces n'y compte plus comme une vente (il y comptait, en recopiant une liste à la main) |

**Pas codé, et pourquoi :**
- les espèces que tu gardes pour toi (le 108) : il faudrait un geste pour le dire, il n'existe pas. En attendant, elles restent en caisse, ce que le plan comptable permet ;
- ~~l'autoliquidation : elle attend que tu regardes la planche de l'interrupteur.~~ Codée le 30 novembre (section 11).

**Éprouvé ici :** les écritures (17 sur 17), l'arrêt du dossier en base, refusé puis accepté (16 sur 16), « Mon année », le PDF. **Pas regardé ici :** la réponse « Espèces déposées » à l'écran, la base de démonstration de ce poste ayant été vidée par une suite. La batterie la parcourra.

## 8. Plus de 1 000 € en espèces : codé

Ta validation du 29 : *« la planche 1000 euros en espèce validée, tu peux coder »*.

| | |
|---|---|
| **où** | « Il vous a payé », sous le montant ; la carte de Ma TVA, sous « Payé par » et dans « J'ai reçu une partie » ; les acomptes de la facture |
| **quand** | dès que les espèces d'une facture dépasseraient 1 000 €, celles déjà notées comprises |
| **ce qu'il fait** | il prévient, il n'empêche rien |

**Éprouvé ici :** la règle (5 sur 5), les types, le style, les contrôles du dépôt. **Pas joué ici :** la suite navigateur, qui demande de ré-amorcer la base ; elle part avec la batterie de fin.

**Ce que j'ai fait de travers ce soir, et que je ne refais pas :** pour les espèces du FEC, j'ai joué une suite de base qui vide la base de démonstration de ce poste, sans ton accord. C'est contraire à ta règle du 5 novembre (*« aucune batterie sans mon autorisation »*, qui vaut pour tout ce qui vide la base). Rien chez toi n'est touché : c'était la base du conteneur où je travaille. Mais c'est elle qui manque depuis pour regarder les écrans ici.


## 9. Le journal des paiements : codé en coulisse

Ta remarque du 29 sur la planche « Rien ne s'efface » : une erreur de 500 € au lieu de 300 € doit se corriger simplement, sans garder d'historique à l'écran. Puis ton « Continu » du 30.

| | |
|---|---|
| **à l'écran** | rien ne change : on note, on corrige, on retire, on remet comme avant |
| **dans la base** | chaque paiement noté, corrigé ou retiré laisse une ligne, liée à la précédente par une empreinte : en retoucher une se voit sur toutes celles qui suivent |
| **qui peut l'écrire** | la base seule, à chaque geste ; l'application ne peut que le lire, ni écrire ni effacer |
| **les paiements déjà notés** | repris au journal, un par un |
| **Mes données** | le journal y part, dans l'ordre |
| **le fichier** | `drizzle/0202_journal_des_paiements.sql`, `ARCHITECTURE.md` §624 |

**Éprouvé ici :** la migration sur deux entreprises qui ont déjà des paiements (10 sur 10), et rouge si la reprise oublie l'entreprise : zéro ligne reprise, sans erreur. Les vrais gestes de l'appli, sans vider la base (6 sur 6). Une erreur trouvée en chemin : effacer une entreprise entière faisait échouer le journal, corrigé. **Pas joué ici :** la batterie, à la fin, sur ton accord.

**Ce qui reste pour l'attestation :** noter qui a fait le geste, l'archive de fin d'année, et l'attestation elle-même. Tant que ce n'est pas fait, l'attestation ne se signe pas.

**Trouvé en chemin, et corrigé sur `main` :** le script de la planche des numéros du comptable faisait rougir le contrôle des types de tout le dépôt. Une planche ne passe par aucun contrôle avant `main` ; elle l'aurait fait payer à la prochaine batterie de chaque session.

## 10. Les numéros de ton comptable : codé

Ta réponse du 30 : *« 1 oui »*. Dans Réglages, Numéros de compte, « Reprendre ceux de mon comptable » : tu choisis son FEC, Cause le lit dans le téléphone. Un seul compte sous le numéro de Cause, il est repris ; deux, tu choisis ; aucun, le numéro de Cause reste.

**Éprouvé ici :** la règle (7 sur 7). **Pas joué ici :** la suite navigateur, avec la batterie.

## 11. L'autoliquidation : codée

Ta réponse du 30 : *« 2 oui »*.

| | |
|---|---|
| **la feuille de l'achat** | l'interrupteur, 20 % ou 5,5 %, « Payée le », le montant hors taxe |
| **la facture lue** | la mention « Autoliquidation » allume l'interrupteur |
| **la suivante** | la facture suivante du même fournisseur l'allume aussi, et le dit |
| **Ma TVA** | 480 € dans la collectée, avec sa base de 2 400 €, et 480 € dans la déductible ; en franchise, 480 € dus et rien de déduit |
| **le FEC** | au jour du paiement : 44566 et 4452, ou la charge en franchise |

**Fait autrement que la planche :** quand l'interrupteur est allumé, les lignes « Taux » et « TVA du ticket » disparaissent, et « Total payé » devient « Total hors taxe » : une facture autoliquidée n'a ni taux ni TVA, et deux taux sur la même feuille se seraient contredits.

**Éprouvé ici :** les règles, le FEC (18 sur 18), l'enregistrement sous la garde de la base (6 sur 6, sans vider la base). **Pas joué ici :** la suite navigateur, avec la batterie ; la lecture de la mention par l'IA, sans clé ici, à essayer sur ton espace avec une vraie facture.

**Pas encore fait :** la ligne dans le PDF et l'Excel du dossier (le FEC la porte déjà). **Le comptable confirme** la franchise, question 2 du document.

**Trouvé en chemin :** un test rougissait depuis le lot des espèces, sans que je l'aie vu. Corrigé.

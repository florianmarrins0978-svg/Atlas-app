# Les coins du ticket, la photo floue, et le FEC en deux cas

*29 novembre 2026. Ses réponses : « oui pour les coins, oui pour floue ; je n'ai pas de comptable, va sur internet chercher l'info ».*

## 1. Les coins du ticket : codé

| | |
|---|---|
| **le téléphone doute** | une feuille montre la photo et ses quatre ronds, posés là où il les a trouvés. On les déplace du doigt, une loupe sous le doigt. « Garder ce ticket », « Garder la photo entière », « Reprendre la photo » |
| **les coins posés** | le ticket redressé s'affiche. « Continuer », ou « Reprendre les coins » |
| **sûr de lui** | rien ne s'ouvre, comme avant |
| **où** | Ma TVA, et la carte du relevé (« Photographier le ticket ») |
| **le fichier** | `src/components/atlas/PriseDuTicket.tsx`, `ARCHITECTURE.md` §612 |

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
| **la batterie** | à jouer, sur ton « oui » |

## 4. Ce que j'avais faux

La photo fabriquée qui servait aux essais du ticket (un ticket de 440 pixels de large, une raie tous les 36) est jugée **floue et trop loin** par la règle du téléphone. Tant que l'avis restait dans la feuille de l'achat, ça ne bloquait rien ; à la prise de vue, la suite du check-up serait restée arrêtée sur « Photo floue ». Les deux suites prennent maintenant une photo qui ressemble à un vrai ticket (`scripts/_photo-de-ticket.ts`).

**À savoir** : la règle du flou mesure des caractères. Un ticket au texte très gros et très espacé pourrait passer pour flou ; il suffit alors de « Garder quand même ». Pas vu sur tes vraies photos.

## 5. Le FEC en deux cas : vérifié en ligne

Lu en entier : le BOFiP, impots.gouv.fr (formulaire et notice de la CA3 2026), l'aide de Pennylane. Légifrance par extraits. Le site du plan comptable (ANC) est fermé depuis ce poste : ses intitulés viennent d'un moteur de recherche, marqués *(moteur)*.

### Payer en espèces passe par la caisse : oui, c'est la règle

| La question | Le verdict | La source |
|---|---|---|
| Un paiement en espèces va-t-il en caisse ? | **Oui.** Toute entreprise au réel tient ses recettes au jour le jour, en distinguant caisse et banque : 531 au débit, le client (411) au crédit | BOI-BIC-DECLA-30-20-20 § 140 ; PCG 531 « Caisse siège social » *(moteur)* |
| L'argent déposé à la banque | Il sort de la caisse et arrive à la banque par le compte des virements internes (58), qui revient à zéro | même BOI § 150 ; PCG 945-58 *(moteur)* |
| L'argent gardé pour soi | Il entre d'abord en caisse, puis en sort vers le compte de l'exploitant (108). Une écriture par mois est admise | même BOI § 150 |
| Une dépense payée de sa poche | Un apport : la charge au débit, le 108 au crédit | même BOI |
| La caisse en négatif | **Jamais.** Une caisse « fréquemment créditrice » fait écarter la comptabilité au contrôle, et les recettes sont reconstituées | BOI-CF-IOR-10-20 § 90 et § 300 |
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
| **la sanction** | une amende à l'artisan contrôlé qui ne la présente pas (CGI, art. 1770 duodecies) ; une fausse attestation est un délit pour l'éditeur |
| **la source** | BOI-TVA-DECLA-30-10-30 (25 mars 2026), § 10, 25, 30, 35, 40 et 320 à 350 |

**Ce que je n'ai pas vérifié** : si Cause tient déjà ces quatre conditions aujourd'hui (un paiement noté peut-il s'effacer sans trace ?). C'est à regarder dans le code avant toute attestation.

### Ce qui reste ouvert

| | qui tranche |
|---|---|
| où se dit l'autoliquidation : sur la facture reçue, sur le fournisseur, ou les deux (proposé : les deux, comme Pennylane) | toi, sur la planche |
| prévenir quand un paiement en espèces dépasse 1 000 € | toi, sur une planche à faire |
| le logiciel de caisse : vérifier Cause, puis l'attestation à remettre aux artisans | toi ; je te propose de l'ajouter au document « à faire » |

Rien n'est codé pour le FEC : la planche d'abord.

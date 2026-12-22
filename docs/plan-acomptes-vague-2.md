# Les acomptes, vague 2 : le plan (22 décembre 2026)

Ses décisions : le 20 décembre, *« Elle doit rentrer au relevé de tva et son
justificatif c'est l'acompte »* ; le 20, « 4. Oui » (la facture d'acompte pour
ses clients professionnels) ; le 22, *« Où elle se fait la B mais il faut
pouvoir les envoyer aussi par le même chemin qu'une facture normale »*.
`TODO.md`, « LES ACOMPTES NOTÉS AU FIL DU CHANTIER ».

Migrations : 0255 et au-delà (0254 est pris par la session « 6 », « En
double »).

## Ce que le code fait aujourd'hui (lu, pas joué)

- Un acompte noté sur un chantier est une ligne de `paiements_facture` sans
  facture (`chantier_id`, migration 0238). Le relevé de TVA ne lit que les
  règlements d'une facture émise (`lireFacturesAvecPaiements`,
  `src/server/repositories/paiements-facture.ts:157`, `surUneFacture`) : un
  acompte noté, ou repris par une facture en brouillon, n'entre nulle part.
- À l'émission, il entre à sa date, peut-être dans un mois déjà déclaré, et sa
  part de TVA se calcule sur la facture (`partsDesReglements`,
  `src/lib/exigibilite-tva.ts:266`), pas sur le devis du jour où il a été reçu.
- Sa ligne de banque reste « à justifier » jusqu'à l'émission
  (`ligneAJustifier`, `src/server/repositories/pour-mon-comptable.ts:143`), et
  un dossier qui en a une ne s'arrête pas (`refusDuDossierCompose`).

## Trois lots, dans cet ordre

1. **La TVA de l'acompte, au mois où il est reçu.** Sa part de TVA se calcule
   au jour où il est noté, sur le devis qui fait foi, par taux, et se fige sur
   sa ligne (migration 0255, une colonne facultative : étendre seulement). Le
   relevé, la page par taux, les règlements du dossier
   (`ventes-du-dossier.ts`) et le FEC la lisent ;
   l'émission de la facture ne la recalcule plus, et aux débits l'entrée de
   l'émission retire ce que les acomptes ont déjà déclaré. Une seule règle de
   partage, dans `src/lib/`, que tous appellent.
2. **La ligne de banque justifiée par l'acompte.** « L'acompte du devis n° X »
   justifie la ligne, et le dossier s'arrête sans attendre la facture.
3. **La facture d'acompte (la B).** « La faire » sous un acompte d'un client
   professionnel : une pièce numérotée dans la suite des factures, figée, son
   PDF (le moteur de la facture), envoyée par « Envoyer à… » comme une
   facture ; la facture des travaux nomme chaque acompte qui en a une.

Chaque lot : isolé depuis `origin/main`, niveau calculé, ses suites sur une
base montée et habitée (`.claude/rules/migrations.md`), sa revue, son document.
Aucune batterie sans son oui ; `main` sur son go.

## Ses réponses du 22 décembre

- **Un acompte noté sans devis envoyé** : *« Oui ça me va »*. Il n'entre pas
  au relevé avec une TVA devinée ; Ma TVA le signale (« 1 acompte sans
  devis : sa TVA attend la facture ») et il entre à l'émission, comme avant.
- **Le FEC** : *« 1 »*. À l'acompte, la trésorerie au débit, le 4191 au
  crédit de sa base, le 44571 au crédit de sa TVA ; à la facture, la base
  quitte le 4191 pour le 411 et sa TVA n'est pas déclarée deux fois. Écrit
  comme question 12 à sa comptable (`appli/soignee/questions-au-comptable.html`).

Le lot 1 est codé : `docs/lot-acomptes-tva.md`.

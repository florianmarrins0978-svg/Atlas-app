# Planche : les annulations chez ta comptable (22 décembre 2026)

Rien dans `src/`.

## La demande

> 2 ok

2 : « L'écran où ta comptable ouvre le dossier ligne à ligne ne dit pas les
annulations. Ses trois fichiers les portent. Je te dessine une planche pour cet
écran ? »

## Ce que la planche propose

`appli/soignee/annulations-chez-la-comptable.html`, sur les deux vrais écrans
figés. L'acompte de 600,00 € par chèque de Mme Durand, rangé en novembre, a été
retiré en décembre.

| Écran | A | B |
|---|---|---|
| Dossier arrêté, ligne à ligne (`Verification.tsx`) | « Les annulations », sous les lignes : elle les lit, rien à valider | une ligne parmi les autres, à valider ou rejeter |
| Dossier en cours (`en-cours/page.tsx`) | dans « Ventes », sous les factures | une quatrième rangée, « Annulations » |

**Conseillé : A et A.** Le verdict d'une ligne porte sur une dépense ou une
entrée et sa pièce ; une annulation n'a pas de pièce à elle, elle défait une
écriture déjà vérifiée. B l'obligerait à la valider avant de signer, et
demanderait un endroit de plus en base pour ce verdict. Dans « Ventes », elle
est au même endroit que sur le PDF (son choix C).

## Ce que la planche a supprimé

Rien : elle est neuve.

## Ce que le code devra trancher

- La facture d'un dossier d'avant devra s'ouvrir depuis cette rangée : la route
  de la pièce ne sert que les rangs de la liste (`pieceDuRang`,
  `src/lib/acces-comptable.ts`).
- Les rangées se tireront de `annulationsAuRegistre`, celle du PDF.
- La recherche sur l'exercice (`rangsCherches`) lira aussi ces rangs.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| écrans de la comptable qui listent un dossier | `git grep -lE "lignesAVerifier\(\|rangsDuDossierEnCours\(" -- "src/app/**/page.tsx"` : son lien, son espace, le dossier en cours. Le lien et l'espace montrent le même écran | 3 |
| états de la planche | `grep -oE '<div data-planche="[a-z-]*"' appli/soignee/annulations-chez-la-comptable.html \| sort -u \| wc -l` | 10 |

## Les contrôles

- `scripts/planche-figee/parcourir.mjs` : treize gestes, chacun à l'état
  attendu ; aucun geste muet, aucune erreur ; 390 px sans débordement.
- Les images regardées : cinq états au téléphone, le dossier arrêté à 1180 px.
- Pas de revue indépendante : aucun code de l'application.

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

Rien : A et A choisis le 22 décembre 2026 (« Ok pour À les 2 »), codés dans
`docs/lot-annulations-chez-la-comptable.md`.

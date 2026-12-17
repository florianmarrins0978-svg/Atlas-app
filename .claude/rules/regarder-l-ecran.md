# Regarder l'écran

Importé par `CLAUDE.md` (invariant 10).

Aucune affirmation sur un écran (ce qu'il montre, ce qui n'y est plus, où est un
bouton) sans l'avoir ouvert :

```bash
npm run voir -- /planning            # l'image et le texte de l'écran
npm run voir -- /reglages --large    # l'écran entier
```

Le serveur doit tourner (`npm run dev`) ; l'image va dans `/tmp/atlas-vu`. Un
`grep` dit où chercher, il ne conclut pas : un repère se compose, un composant
se monte ailleurs, une recherche vide n'est pas une absence. Un écran qui ne
peut pas s'ouvrir ici : « pas vérifiable ICI ». Rappel automatique :
`scripts/rappel-regarder-l-ecran.mjs`.
Un code non nul de `voir` veut dire : l'écran n'a pas été vu (connexion
refusée, ou une autre adresse que celle demandée) ; ce n'est jamais un constat.

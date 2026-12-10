# Importer en PDF (8 décembre 2026)

Ses deux demandes du même jour, un seul sujet, une seule batterie à venir.

- *« Au moment d'apporter un devis, pouvoir importer en PDF et pouvoir aller dans Fichiers, même pour le logo. Va vérifier que partout où on importe, on peut prendre un PDF ou un fichier. »*
- *« Pour le ticket Ma TVA, c'est pareil. Si la facture nous a été envoyée en PDF, il faut pouvoir la joindre. »*

## 1. Ce qui prend maintenant un PDF

| Endroit | Verdict | Fichier |
|---|---|---|
| « Photographier mon devis » (l'allure de ses devis) | Prend un PDF, lu par l'IA tel quel. | `src/server/document-a-lire.ts` |
| L'assistant, quand il lui montre un document | Prend un PDF, 8 Mo au plus. | `src/app/assistant/actions.ts` |
| Son logo, et celui des services à la personne | Prend un PDF : le téléphone en peint la première page en PNG, recadrée sur le dessin, fond transparent. Le serveur ne reçoit toujours qu'un PNG. | `src/components/atlas/logo-pret.ts` |
| Le ticket de Ma TVA, et celui d'une ligne du relevé | Prend une facture reçue en PDF : lue par l'IA, rangée telle quelle. | `src/app/termines/tva/actions.ts` |
| Les factures de fournisseurs, la facture faite hors de Cause | Prenaient déjà un PDF. | |

**« Fichiers »** : ajouter le PDF au choix est ce qui ouvre « Fichiers » sur son téléphone, d'après son constat. **Pas vérifiable ici** : à juger sur son téléphone.

## 2. Le ticket en PDF, partout où il se montre

| Endroit | Ce qu'il fait d'un ticket PDF | Fichier |
|---|---|---|
| La feuille de l'achat | Dit « Facture en PDF » et ne demande plus de garder un papier qui n'existe pas. Mêmes places, mots changés. | `FeuilleAchat.tsx` |
| Le relevé | « Ouvrir la facture » au lieu de la photo. | `pieceDeLaLigne` |
| La page du comptable | Onglet « Facture d'origine ». | `comptable/[jeton]/page.tsx` |
| Le dossier du comptable | La facture prend sa page, « Voir la facture ». Dans un sixième de page, comme une photo de ticket, elle ne se lirait plus. | `dossier-comptable-pdf.ts` |
| L'assistant | L'ouvre dans la visionneuse. | `pieces-de-l-assistant.ts` |

**Ce qu'est un ticket se lit dans sa clé de rangement** (« .pdf »), à un seul endroit (`natureDeLaCle`). Aucune colonne neuve, donc aucune migration.

## 3. Ce qui a été fait autrement que demandé, et pourquoi

| Point | Décision |
|---|---|
| Les noms des boutons | Gardés (« Photographier mon devis », « Scanner un ticket »). Ta demande portait sur ce qu'ils acceptent, pas sur leurs mots : je ne change pas un texte que tu n'as pas vu. Dis-le si tu veux « Scanner ou joindre ». |
| Un PDF de plus de dix pages à lire | Refusé en le disant. Chaque page se paie à la lecture. |
| Le logo en PDF | Converti sur le téléphone, pas sur le serveur. Rien de nouveau ne s'ouvre côté serveur. |

## 4. Ce qui reste fermé au PDF

| Endroit | Pourquoi | Qui tranche |
|---|---|---|
| Le croquis d'arrosage | Un plan d'architecte en PDF demande sa propre lecture des métrés. Sous la règle de l'arrosage. | Toi |
| Le fond du croquis de la fiche de sécurité | Faisable avec la même peinture que le logo. Pas demandé. | Toi |

## 5. Une limite connue

Un PDF de **plus de 15 Mo** dépasse la taille qu'une action accepte avant que Cause puisse le refuser en mots : l'écran affiche alors une erreur sans explication. Une facture PDF fait rarement plus de 2 Mo. Le remède (refuser sur le téléphone avant l'envoi) est noté dans `TODO.md`, hors de ce lot.

## 6. Les contrôles

| Contrôle | Résultat ici |
|---|---|
| `test-document-a-lire.ts` | vert, 11 cas (rouge avant, 4 échecs) |
| `test-ticket-en-pdf.ts` | vert, 6 cas (rouge avant, 6 échecs) |
| `test-dossier-comptable-pdf.ts` | vert, 26 cas (le cas du ticket PDF rouge avant) |
| `test-logo-depuis-un-pdf.ts`, `test-logo-pdf-au-navigateur.ts` | verts |
| `test-photos-acceptees.ts` | vert, adapté : il exige toujours la constante partagée, ou sa variante « photos ou PDF » bâtie sur elle |
| Types, lint, règles du dépôt (tirets, flèches, code mort, pansements, couches) | verts |
| `test-coins-du-ticket-e2e.ts`, 4ᵉ cas : une facture PDF sans type, tirée de « Fichiers », rangée octet pour octet | **non joué ici** : il demande le serveur et la base, donc la batterie |
| La batterie entière (niveau 3, rayon de 98 points d'entrée) | **en attente de ton « oui »** |

Rien n'est sur `main` : tout attend sur la branche `claude/epic-turing-mocctu`.

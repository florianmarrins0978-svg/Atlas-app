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

## 5. Le FEC en deux cas

Recherche en cours sur les sources officielles (impots.gouv.fr, BOFiP, Plan comptable général). Cette partie se complète avant la batterie.

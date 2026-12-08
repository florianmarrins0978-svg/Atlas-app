# La case patron, son nom, et le « complet » qui compte les gens

Lot du 7 décembre 2026, joué dans la même batterie que le zoom à deux doigts
(session « 1. Amélioration de la page »), sur sa demande : *« fusionne avec la
session qui s'appelle 1 point et joue une seule batterie pour vous deux »*.

Branche : `claude/friendly-thompson-ym49j5`. **Pas encore sur `main`** : les
écrans n'ont pas été regardés (voir « Ce qui reste »).

## Ce qui a été fait, point par point

| Sa demande | Verdict | Où |
|---|---|---|
| « 2 jours n'y tient pas » à l'écran d'envoi | corrigé : « 2 jours n'y tiennent pas » | `phraseJourComplet`, `src/lib/jours-barres.ts` |
| « complet » alors qu'il reste quelqu'un (son collègue, 3 personnes pour 2 chantiers par jour) | règle codée, ses quatre cas tenus | `placesPrises`, `src/lib/equipes.ts` ; `ARCHITECTURE.md` §650 |
| une case pour le patron qui part sur les chantiers | codée : « Vous, sur les chantiers » dans Équipe, éteinte par défaut | migration 0216 ; `ARCHITECTURE.md` §651 |
| *« mettre son prénom plutôt que vous »* | codé : la ligne « Vous » est un champ ; vidé, il redevient « Vous » | migration 0217 ; `nommerLePatron` |
| *« oui je veux y figurer »* (fiches de sécurité et du chantier) | codé : coché, il y est en tête, sous son nom | `fiches-securite.ts`, `fiche-chantier-pdf.ts` |

## Ce qui a été fait autrement que demandé, et pourquoi

- **Le prénom tapé ne touche pas le nom du compte.** Le nom du compte signe
  les attestations fiscales ; le changer depuis le planning aurait changé une
  signature sans qu'il le voie. Le nom du planning vit à part
  (`entreprises.nom_du_patron_au_planning`).
- **Sur un papier, jamais « Vous ».** Une fiche lue par un client ou un
  contrôleur dit son nom : celui qu'il a tapé, sinon celui de son compte.
- **Un salarié qui lit le planning voit « Le patron »**, pas « Vous », tant
  qu'aucun nom n'est tapé.

## La batterie

| | |
|---|---|
| suites navigateur | **232 / 232** (dont `test-zoom-du-document-e2e`, 6/6 à son premier passage) |
| connexion derrière un proxy | verte |
| suites base, premier passage | 660 / 664 |
| suites base, après correction | **663 / 664** |

**Les quatre rouges, et ce qu'ils étaient :**

| Contrôle | Ce qui était faux | Fait |
|---|---|---|
| `test-patron-sur-les-chantiers-db` | le contrôle, écrit pour ce lot et jamais joué avant : il cochait le matin seul d'un chantier d'une journée, qui commence alors l'après-midi, donc le jour reste offert à bon droit | corrigé, vert |
| `test-preparation-envoi` | le contrôle : deux salariés cochés dans une entreprise réglée à zéro salarié, ce que l'écran ne permet pas ; la nouvelle règle ne les compte plus | corrigé, vert |
| `test-mode-emploi` | la fiche d'aide « planning-couleurs » citait une fonction retirée et disait « un absent compte comme un chantier » ; elle dit maintenant « comme quelqu'un de pris » | corrigé, vert |
| `test-une-seule-recherche` | quatre planches d'une autre session (`appli/soignee/ajouter-au-jour.html` et trois « durée ») | **rouge aussi sur `main`**, prouvé par `verifier-rouge-prealable` ; pas touché |

**Un rouge de passage, au rejeu :** `test-fermeture-compte-db` a rougi une
fois, joué à 23 h 59 UTC. C'est le défaut déjà inscrit dans `TODO.md` (il
rougit entre minuit et une heure, heure de Paris). Rejoué cinq fois ensuite :
vert. Rien à voir avec ce lot.

**Ce qui n'était pas éprouvé avant la batterie, et qu'il faut savoir :** la
règle du « complet » l'était sur ses fonctions pures seulement, et le
contrôle base de la case patron avait été écrit sans être joué (une suite
base vide la base, elle attendait ton « oui »). C'est la batterie qui a montré
que deux contrôles du chemin des dates proposées au client posaient des
situations impossibles. Le produit était juste ; ces contrôles, non.

## Ce qui reste

| Reste | Qui |
|---|---|
| regarder l'écran Équipe (le champ « Vous »), le planning avec un prénom tapé, et l'aperçu PDF pincé. Il faut amorcer la base de démonstration et ouvrir un serveur dans le conteneur : refusé sans ton « oui » | **toi**, un « oui » ; puis la session |
| pousser sur `main` : seulement après ce regard, et après avoir rejoué ce que `main` a apporté depuis | la session, sans te redemander (batterie verte) |
| `test-une-seule-recherche` rouge sur `main` (planches d'une autre session) | la session qui a posé ces planches |
| `test-fermeture-compte-db` rouge entre minuit et une heure | déjà dans `TODO.md` |

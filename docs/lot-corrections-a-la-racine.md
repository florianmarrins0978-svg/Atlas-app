# Ce qui restait, corrigé à la racine

16 décembre 2026. Ta consigne : *« Oui corrige à la racine. Et s'il y a
d'autres problèmes, corrige-les. N'attends pas que je te demande. »*

## Le verdict

| Problème | Verdict | Où était la racine |
|---|---|---|
| La fiche d'entretien disait **« Bonjour Mr. »** à une cliente | **corrigé** | la liste des clients de la fiche n'avait pas leur civilité |
| Un test échouait les jours où sa date tombait un 1er | **corrigé** | le test devinait le nom du jour au lieu de le demander à l'écran |
| Du code jamais utilisé dans l'écran du brouillon | **retiré** | une fonction exposée que personne n'appelait |
| Le titre de la semaine du planning dépendait d'une valeur voisine | **corrigé** | il dépend maintenant de la date qu'il lit vraiment |
| Trois lignes mortes dans le fichier commun des PDF | **prêt, pas livré** | voir plus bas |

Contrôle du lot : **718 suites base sur 718, 42 suites navigateur sur 42**,
dont la fiche d'entretien (14 sur 14) et le test du 1er, joué aujourd'hui sur
le lundi 1er février (4 sur 4).

## Le défaut que tes clients voyaient

Tu ouvres une fiche d'entretien sans client, puis tu choisis le client. Son
téléphone et son e-mail arrivaient avec lui, sa civilité non. Le message
partait alors avec la civilité par défaut, c'est-à-dire **« Bonjour Mr. »**,
même à une cliente.

Le test a d'abord rougi, avec le message réellement composé :
*« Bonjour Mr. Chantier E2E Fiche »* pour une cliente enregistrée « Mme ». La
civilité arrive maintenant avec le client, comme son téléphone. C'était le seul
écran construit ainsi.

## Ce qui n'est pas livré, et pourquoi

Trois lignes d'import inutiles dans le fichier qui fabrique tous tes PDF. Les
retirer ne change rien à ce que tu vois, mais ce fichier sert à 112 écrans :
la règle exige alors la batterie complète (environ une heure), et tu as
interdit qu'on la lance sans ton « oui ». C'est noté dans `TODO.md`.

## Ce qui reste ouvert ailleurs, et qui demande ton choix

Les cas du paiement noté pas encore traités (plusieurs chèques en une remise,
la commission de la carte, une remise ambiguë) changent des écrans : ils
passent par une planche d'abord. Ils sont dans `TODO.md`.

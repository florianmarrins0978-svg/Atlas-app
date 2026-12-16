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

Le lot est sur `main`. Pendant son contrôle, un test du logo est tombé deux
fois sans venir de lui : rejoué seul, sur `main` comme sur le lot, il passe. Il ne tombe que quand
les suites base ont tourné juste avant ; la cause n'est pas trouvée, elle est
notée dans `TODO.md` avec la marche à suivre.

## Le défaut que tes clients voyaient

Tu ouvres une fiche d'entretien sans client, puis tu choisis le client. Son
téléphone et son e-mail arrivaient avec lui, sa civilité non. Le message
partait alors avec la civilité par défaut, c'est-à-dire **« Bonjour Mr. »**,
même à une cliente.

Le test a d'abord rougi, avec le message réellement composé :
*« Bonjour Mr. Chantier E2E Fiche »* pour une cliente enregistrée « Mme ». La
civilité arrive maintenant avec le client, comme son téléphone. C'était le seul
écran construit ainsi.

## Le second lot : deux contrôles qui disaient faux

| Problème | Verdict | Où était la racine |
|---|---|---|
| Un test échouait entre minuit et une heure du matin | **corrigé** | il datait le paiement en temps universel et la facture à l'heure de Paris |
| Le contrôle rapide d'avant fusion ne préparait pas sa base d'essai | **corrigé** | il reprend maintenant l'étape de la batterie au lieu de l'ignorer |
| Trois entrées de `TODO.md` annonçaient des défauts déjà réglés | **rayées** | chacune avec le commit qui la règle |

Le test de minuit a d'abord échoué sous une horloge posée à 0 h 55 (heure de
Paris), puis il est passé sous la même horloge et à l'heure réelle (28 sur 28).
Ce n'était pas l'appli : elle refusait, à juste titre, un paiement daté d'avant
sa facture.

## Le troisième lot : la photo d'un devis (attend ton « oui »)

**Le défaut le plus sérieux trouvé ce soir.** Quand tu photographies un devis
pour reprendre son allure, l'appli écrivait directement dans tes réglages le
bas de page et les moyens de paiement lus sur la photo. Sur 25 vrais documents
essayés, 8 bas de page portaient le SIRET, l'adresse ou le RCS de l'entreprise
photographiée, et 5 lignes de paiement un IBAN. Tes devis auraient porté
l'identité d'un autre, et tes clients auraient payé sur le compte d'un autre.

| Ce que la photo lit | Ce que l'appli en fait désormais |
|---|---|
| un IBAN, un BIC, un RIB ou un numéro de compte dans les moyens de paiement | pas repris, et l'écran le dit |
| un SIRET, un RCS, une adresse, un téléphone ou un e-mail au bas de page | pas repris, et l'écran le dit |
| « TVA non applicable, art. 293 B » au bas de page | pas repris : cette mention suit ton réglage de TVA |
| « Page 1 », « Signature », « Lu et approuvé » | ignoré : ce n'est pas un bas de page |
| « Bien à vous », « Merci de votre confiance » | repris tel quel |

Les cas d'essai ont d'abord échoué (4 sur 4), puis ils sont passés. Il touche
au devis : la règle exige la batterie complète, avec ton « oui ». Le retrait
des trois lignes mortes du PDF partira dans la même batterie.

## Ce qui n'est pas livré, et pourquoi

Trois lignes d'import inutiles dans le fichier qui fabrique tous tes PDF. Les
retirer ne change rien à ce que tu vois, mais ce fichier sert à 112 écrans :
la règle exige alors la batterie complète (environ une heure), et tu as
interdit qu'on la lance sans ton « oui ». C'est noté dans `TODO.md`.

## Ce qui reste ouvert ailleurs, et qui demande ton choix

Les cas du paiement noté pas encore traités (plusieurs chèques en une remise,
la commission de la carte, une remise ambiguë) changent des écrans : ils
passent par une planche d'abord. Ils sont dans `TODO.md`.

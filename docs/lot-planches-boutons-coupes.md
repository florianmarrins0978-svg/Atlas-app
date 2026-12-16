# Les boutons coupés des planches, réparés partout

16 décembre 2026. Ta capture : *« Les boutons sont coupés »*. Ta réponse :
*« Oui la 1, 2 non »*.

## Le verdict

| Point | Verdict | Où |
|---|---|---|
| L'outil qui fabrique les planches | **corrigé** : il garde maintenant la zone du bas de l'iPhone | `scripts/planche-figee/composer.mjs` |
| Les planches déjà publiées | **55 réparées**, une ligne chacune, par la même règle que l'outil | `appli/` |
| Le contrôle | **neuf** : il relit chaque planche publiée et refuse celle qui coupe ses boutons | `scripts/test-planche-figee-barre.ts` |
| Le devis Powens | **refusé**, ton « non » est écrit | `docs/A-FAIRE.md` §13 |

## Ce qui se passait

Sur ton iPhone, la barre du bas (Chantiers, Planning, Terminés…) est plus
haute qu'à l'ordinateur : elle s'allonge pour laisser la place au trait
d'accueil. L'appli le sait et se règle seule. Une planche, elle, garde la
hauteur mesurée le jour où elle a été fabriquée, sans ce trait. Ce qui se pose
sur la barre (une capsule de boutons, une barre d'enregistrement) passait
34 px dessous.

## Ce qui a été vérifié

Chaque planche ouverte à la taille d'un iPhone, trait d'accueil simulé
(34 px), en mesurant la barre et la place que la planche lui laisse :

| | Avant | Après |
|---|---|---|
| place trop courte de 34 px | **52 planches** | **0** |
| place égale à la barre (au demi-pixel près) | 2, qui remesurent leur barre elles-mêmes | **54** |
| pas de barre sur le premier écran | 1 | 1, réparée pour ses autres écrans |

Le contrôle a été vu **rouge sur les 55**, puis vert après réparation.

## Ce qui n'a pas été touché, et pourquoi

| | |
|---|---|
| 5 planches sans le réglage « plein écran » de l'iPhone | la barre ne s'y allonge pas : rien à réparer |
| 3 planches où la hauteur est écrite dans une règle de style | la feuille de l'appli la remplace déjà par la bonne |
| les écrans montrés dans un cadre, à l'intérieur d'une planche | un cadre n'a pas de trait d'accueil |

## Ce qui reste

Rien sur ce sujet. Une planche fabriquée demain sort juste, et le contrôle
refuserait une planche qui reviendrait à l'ancienne valeur.

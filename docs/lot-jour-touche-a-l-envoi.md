# Le jour touché à l'écran d'envoi : absences et agenda

8 décembre 2026. Branche `claude/nifty-clarke-fq1w8z`, **pas sur `main`**,
commit à part. Sa consigne : *« corrige le défaut, pas de batterie »*.

## Le défaut

Sur la feuille d'envoi d'un devis, le calendrier barrait un jour pris par une
équipe absente ou par un rendez-vous de l'agenda. Mais toucher ce jour le
disait libre, sans avertir qu'il était complet.

## Où il partait

| | |
|---|---|
| le calendrier | une carte complète : chantiers, absences, agenda (`preparerEnvoi`) |
| le jour touché | une seconde lecture sur dix-huit mois, `contrainteSurHorizon`, qui ne comptait que les chantiers |

Deux lectures de la même règle, et l'une avait oublié la moitié.

## La correction, à la racine

- **Il n'y a plus qu'une lecture.** `preparerSurUneCarte` rend la préparation
  et la carte d'où elle est tirée. Le calendrier la lit sur douze mois, comme
  avant ; le jour touché la lit sur dix-huit.
- **`contrainteSurHorizon` est supprimée.** Ajouter les absences dedans aurait
  laissé deux lectures prêtes à diverger encore, et appelé l'agenda deux fois à
  chaque appui.
- **Rien ne change pour le client** : la carte ne quitte jamais le serveur.

## Ce qui a été éprouvé, et ce qui ne l'a pas été

| | |
|---|---|
| types, lint | verts |
| le cas du défaut | **écrit, pas joué** : `test-preparation-envoi.ts`, « une équipe absente, à dix jours comme à treize mois ». C'est une suite base, elle vide la base : il faut ton « oui » |
| l'agenda extérieur | même chemin, **pas éprouvable ici** sans identifiants |
| batterie | **pas jouée**, ta consigne |

## Ce qui reste

- Jouer ce cas sur l'ancien code (il doit rougir), puis sur le nouveau (vert).
- La batterie (niveau 3 : devis), puis `main`.

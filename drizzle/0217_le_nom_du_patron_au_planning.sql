-- LE NOM DU PATRON SUR LE PLANNING (sa demande du 7 décembre 2026).
--
-- *« Si, admettons, l'utilisateur a envie de mettre son prénom plutôt que
-- vous, c'est possible ? Il faut que ça le soit. »* La ligne « Vous » des
-- réglages devient un champ, comme celles des salariés : ce qu'il y tape
-- remplace « Vous » sur ses demi-journées, et « Le patron » chez ses salariés.
--
-- **Une colonne à part, et pas le prénom du compte.** `users.prenom` signe ses
-- attestations fiscales (intervenant n° 0, `patronDans`) : y écrire « Flo »
-- pour le planning changerait le nom d'un papier remis aux impôts. Le nom du
-- planning est un surnom d'atelier ; celui du compte reste son état civil.
--
-- **Sur `entreprises`, pas sur `equipes`** : cette table porte des SALARIÉS,
-- numérotés de 1 à 20, et le patron n'y a délibérément aucune ligne (0216).
--
-- NULL est l'état normal : « Vous » pour lui, « Le patron » pour les autres,
-- exactement l'écran d'avant. **Rien n'est relu ni écrit** : un ADD COLUMN
-- sans défaut ne dépend d'aucune ligne, et rien n'est à voir sous FORCE RLS
-- (`.claude/rules/migrations.md`). L'ancien code ignore la colonne.

ALTER TABLE "entreprises"
  ADD COLUMN "nom_du_patron_au_planning" text;

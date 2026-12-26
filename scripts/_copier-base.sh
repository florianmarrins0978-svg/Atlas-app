#!/usr/bin/env bash
# Copier la base dans un fichier, et ne le garder que s'il est complet.
#
#     bash scripts/_copier-base.sh <fichier.sql> <url-de-la-base>
#
# Rend 0 et laisse le fichier si la copie est entière ; rend 1 et EFFACE le
# fichier sinon, en disant pourquoi. Un fichier qui reste sous un nom qui promet
# une sauvegarde doit en être une.
#
# Deux appelants, un seul contrôle : le banc (`sauvegarder-banc.sh`, à la main)
# et la copie horaire de la production (`serveur-sauvegarde.mjs`). Les contrôles
# avaient été écrits pour le premier ; le second en a besoin plus encore,
# puisque personne ne regarde ses fichiers avant le jour où il en faut un.
#
# **Pourquoi un instantané partagé (26 décembre 2026).** Le dernier contrôle
# compare chaque table du fichier à la base vivante. Pris après la copie, ce
# compte voit aussi ce qui s'est écrit PENDANT la copie : en production, un
# artisan qui enregistre une ligne au mauvais moment ferait jeter une copie
# saine, et sonner une alerte pour rien. La copie et le compte lisent donc le
# MÊME état de la base : une session ouvre une transaction et exporte son
# instantané (`pg_export_snapshot`), `pg_dump --snapshot` le reprend, le compte
# aussi, et la session tient la transaction ouverte jusqu'à la fin.
set -uo pipefail

FICHIER="${1:?fichier de sortie attendu}"
URL="${2:?adresse de la base attendue}"
CD="$(cd "$(dirname "$0")/.." && pwd)"
ERREURS="$(mktemp)"

# La session qui tient l'instantané. Elle vit en arrière-plan (`coproc`) : psql
# lit ses ordres sur une entrée qu'on garde ouverte, et répond sur une sortie
# qu'on lit. Sa transaction est en lecture seule : cette copie n'écrit rien.
coproc INSTANTANE { psql "$URL" -qtAX -v ON_ERROR_STOP=1 2>&1; }
fermer_l_instantane() {
  if [ -n "${INSTANTANE_PID:-}" ]; then
    echo "COMMIT;" >&"${INSTANTANE[1]}" 2>/dev/null
    exec {INSTANTANE[1]}>&- 2>/dev/null
    wait "$INSTANTANE_PID" 2>/dev/null
  fi
  rm -f "$ERREURS"
}
trap fermer_l_instantane EXIT

echo "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SELECT pg_export_snapshot();" >&"${INSTANTANE[1]}"
if ! read -r -t 30 -u "${INSTANTANE[0]}" INSTANTANE_ID || ! [[ "$INSTANTANE_ID" =~ ^[0-9A-F-]+$ ]]; then
  echo "❌ La base n'a pas ouvert de session pour la copie."
  echo "   Ce qu'elle a répondu : ${INSTANTANE_ID:-rien en 30 secondes}"
  exit 1
fi

# ─────────────────────────────────────────────────────────────────────────────
# **LE CHEMIN SANS SUPERUTILISATEUR — celui de Scaleway.**
#
# Un PostgreSQL géré ne donne PAS de superutilisateur. Or `pg_dump` désactive la
# RLS par défaut et refuse la copie dès qu'une politique s'applique : sur
# Scaleway, la sauvegarde d'Atlas serait donc tout simplement IMPOSSIBLE.
#
# La parade, mesurée le 27 août 2026 et qui ne demande aucun privilège spécial :
#   1. un rôle dédié `atlas_sauvegarde`, sans superutilisateur ni BYPASSRLS ;
#   2. une politique de LECTURE posée par le propriétaire des tables :
#        CREATE POLICY sauvegarde_lit_tout ON <table>
#          FOR SELECT TO atlas_sauvegarde USING (true);
#   3. `--enable-row-security`, pour que pg_dump accepte de copier.
#
# **ET LA VÉRIFICATION DES COMPTES DEVIENT VITALE.** Dans ce mode, pg_dump
# n'échoue plus : il copie ce que le rôle voit. Sans la politique de l'étape 2,
# il rendrait un fichier plausible amputé de 28 % — code 0, bonne taille, pas un
# mot. C'est `_compter-lignes-sauvegarde.sh` qui l'attrape, et lui seul.
if [ "${ATLAS_SAUVEGARDE_RLS:-}" = "1" ]; then
  OPTIONS_DUMP=(--enable-row-security)
  echo "→ Mode sans superutilisateur (--enable-row-security)."
  echo "   Les comptes seront confrontés à la base : c'est ce mode qui l'exige."
else
  OPTIONS_DUMP=()
fi

echo "→ Copie de la base en cours…"
if ! pg_dump --snapshot="$INSTANTANE_ID" "${OPTIONS_DUMP[@]}" "$URL" > "$FICHIER" 2> "$ERREURS"; then
  echo "❌ La copie a échoué. Ce que PostgreSQL a répondu :"
  sed 's/^/   /' "$ERREURS" | head -5
  rm -f "$FICHIER"
  exit 1
fi

# **Un fichier de zéro octet n'est pas une sauvegarde.** Le contrôle existe
# parce qu'une commande qui « ne plante pas » n'a jamais prouvé qu'elle a écrit
# quelque chose.
TAILLE=$(wc -c < "$FICHIER")
if [ "$TAILLE" -lt 1000 ]; then
  echo "❌ Le fichier fait $TAILLE octets — ce n'est pas une base, c'est un accident."
  rm -f "$FICHIER"
  exit 1
fi

# ─────────────────────────────────────────────────────────────────────────────
# **ET LA TAILLE NE SUFFIT PAS. Mesuré le 27 août 2026.**
#
# Une sauvegarde prise sous un rôle qui ne traverse pas la RLS s'arrête sur
# `ERROR: query would be affected by row-level security policy` — mais elle a
# DÉJÀ écrit son en-tête : 867 octets, un `COPY public.clients (…) FROM stdin;`
# parfaitement crédible, et pas une ligne de données. Le seuil de 1 000 octets
# est passé de justesse ; le schéma seul d'Atlas, lui, le dépasse largement.
#
# Autrement dit : le contrôle de taille attrape le fichier vide, et laisse
# passer le fichier PLAUSIBLE ET VIDE DE DONNÉES — celui qu'on découvre le jour
# où on en a besoin.
#
# On compte donc les lignes de données. `COPY … FROM stdin;` est suivi des
# lignes, puis d'un `\.` seul sur sa ligne : ce qui est entre les deux, ce sont
# les données. Zéro partout, c'est une sauvegarde qui ne sauvegarde rien.
LIGNES_DONNEES=$(awk '
  /^COPY .* FROM stdin;$/ { dedans = 1; next }
  /^\\\.$/             { dedans = 0; next }
  dedans                  { n++ }
  END                     { print n + 0 }
' "$FICHIER")

if [ "$LIGNES_DONNEES" -eq 0 ]; then
  echo "❌ La sauvegarde ne contient AUCUNE ligne de données."
  echo
  echo "   Le fichier fait pourtant $TAILLE octets : c'est le SCHÉMA, sans les données."
  echo
  # **On n'accuse PAS le rôle ici, et c'est réfléchi.** Un rôle qui ne traverse
  # pas la RLS fait ÉCHOUER pg_dump (code 1), ce qui est attrapé plus haut. Si
  # l'on arrive jusqu'ici, c'est que pg_dump a réussi : le rôle était bon, et
  # dire le contraire enverrait chercher au mauvais endroit. La première version
  # de ce message faisait exactement cette faute (27 août 2026).
  echo "   La copie a RÉUSSI : le rôle employé était donc le bon. Il reste"
  echo "   deux causes, et une seule est grave :"
  echo "     · la base est réellement vide — normal sur une installation neuve ;"
  echo "     · la copie n'a pris que le schéma (option --schema-only quelque part)."
  echo
  echo "   Dans les deux cas, ce fichier ne protège de rien : il est effacé"
  echo "   plutôt que d'être gardé sous un nom qui promet une sauvegarde."
  rm -f "$FICHIER"
  exit 1
fi

# **ET ON CONFRONTE AU VIVANT, TABLE PAR TABLE.**
#
# Le compte global ci-dessus attrape le fichier VIDE. Il n'attrape pas le
# fichier AMPUTÉ, et c'est le cas dangereux — mesuré le 27 août 2026 :
# `pg_dump --enable-row-security` sous un rôle qui ne voit qu'une partie des
# lignes rend un fichier de 223 Ko, code de sortie 0, **136 lignes sur 189**.
# Bonne taille, bon code, 28 % des données en moins, et pas un mot.
#
# Le seul contrôle qui le voit compare chaque table à la base vivante.
if ! bash "$CD/scripts/_compter-lignes-sauvegarde.sh" "$FICHIER" "$URL" "$INSTANTANE_ID"; then
  echo
  echo "   Le fichier est effacé plutôt que gardé sous un nom qui promet"
  echo "   une sauvegarde."
  rm -f "$FICHIER"
  exit 1
fi

echo "  ✓ Copie faite : $LIGNES_DONNEES ligne(s) de données, $TAILLE octets."
exit 0

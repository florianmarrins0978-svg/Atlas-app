#!/usr/bin/env bash
# COMPARER CE QU'UNE SAUVEGARDE CONTIENT À CE QUE LA BASE CONTIENT.
#
# ═════════════════════════════════════════════════════════════════════════════
# **POURQUOI CE CONTRÔLE EXISTE — mesuré le 27 août 2026, et c'est le défaut le
# plus grave trouvé dans ce lot.**
#
# `pg_dump` désactive la RLS pendant la copie et REFUSE de continuer si une
# politique s'applique — c'est un bon réflexe, il ne ment pas. Mais on peut le
# lui interdire avec `--enable-row-security`, et il devient alors OBÉISSANT :
# il copie ce que le rôle a le droit de voir, sans un mot.
#
# Trois mesures sur la même base, le même jour :
#
# | Ce qu'on fait | code | lignes copiées |
# |---|---|---|
# | superutilisateur | 0 | **189** |
# | rôle de sauvegarde + politique de lecture + `--enable-row-security` | 0 | **189** |
# | **le même rôle SANS la politique** | **0** | **136** |
#
# Le dernier cas rend un fichier de 223 Ko, code de sortie 0, et **il manque
# 28 % des données**. Ni la taille, ni le code de sortie, ni « au moins une
# ligne » ne l'attrapent. C'est exactement la sauvegarde qu'on découvre le jour
# où on en a besoin.
#
# **Le seul contrôle qui l'attrape est celui-ci : compter table par table, et
# comparer à la base vivante.**
#
#   bash scripts/_compter-lignes-sauvegarde.sh <fichier.sql> <url-de-la-base> <instantané>
#
# Rend 0 si tout concorde, 1 sinon, et DIT les tables qui divergent. Une
# question à la base qui échoue rend 1 aussi : ne pas savoir n'est pas concorder.
#
# L'instantané (`pg_export_snapshot`, voir `_copier-base.sh`, seul appelant)
# fait compter la base telle que la copie l'a lue : sans lui, une ligne écrite
# pendant la copie ferait diverger un fichier sain.

set -uo pipefail
# `join` exige deux relevés triés dans le MÊME ordre. Dans une langue qui
# ignore le « _ » en triant, `devis` et `devis_lignes` se croisent, et `join`
# saute des paires : des tables sortiraient de la comparaison sans un mot.
export LC_ALL=C
FICHIER="${1:?fichier de sauvegarde attendu}"
URL="${2:?adresse de la base attendue}"
INSTANTANE="${3:?instantané de la copie attendu}"
# Un dossier à soi : deux copies sur la même machine (deux sessions, le banc et
# une suite) s'écrasaient leurs relevés dans des chemins fixes de /tmp.
TRAVAIL="$(mktemp -d)"
trap 'rm -rf "$TRAVAIL"' EXIT
RELEVE_FICHIER="$TRAVAIL/fichier.tsv"
RELEVE_BASE="$TRAVAIL/base.tsv"
ERREURS="$TRAVAIL/erreurs"

# **Une question qui échoue arrête tout (26 décembre 2026).** Le contrôle des
# droits jetait les erreurs de psql : une requête refusée rendait un texte vide,
# et le vide se lisait « aucune table aveugle », le faux vert du 27 août. Ce que
# psql répond va au journal privé de la copie, jamais à la réponse du serveur.
demander() {
  local quoi="$1"
  shift
  if ! psql "$URL" -qtAX -v ON_ERROR_STOP=1 "$@" 2> "$ERREURS"; then
    echo "❌ La base n'a pas répondu à la question : $quoi. Rien n'est conclu." >&2
    sed 's/^/   /' "$ERREURS" | head -3 >&2
    return 1
  fi
}

# ═════════════════════════════════════════════════════════════════════════════
# **D'ABORD : AI-JE LE DROIT DE COMPTER ?**
#
# **Ce garde-fou est né d'un faux vert de ce script même, le 27 août 2026.**
# Il comparait le fichier à la base en interrogeant la base AVEC LE MÊME RÔLE
# qui avait fait la copie. Sous un rôle qui ne voit qu'une partie des lignes,
# les deux comptes tombaient d'accord — 136 dans le fichier, 136 vus en base —
# et il annonçait « autant qu'en base, table par table » sur une sauvegarde
# amputée de 28 %. Un aveugle qui se compare à lui-même conclut toujours qu'il
# voit tout.
#
# On ne peut donc pas se contenter de la CONSÉQUENCE (les comptes). Il faut
# vérifier la CONDITION : ce rôle voit-il réellement toutes les lignes ?
#
# Deux façons d'y avoir droit, et une seule suffit :
#   · le rôle traverse la RLS (superutilisateur ou BYPASSRLS) ;
#   · chaque table sous RLS porte une politique de lecture pour ce rôle —
#     c'est le chemin sans superutilisateur, celui de Scaleway.
DROIT=$(demander "le rôle traverse-t-il la RLS" -c "SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user") || exit 1

if [ "$DROIT" != "t" ]; then
  AVEUGLES=$(demander "quelles tables ce rôle ne lit pas en entier" -c "
    SELECT string_agg(c.relname, ', ' ORDER BY c.relname)
      FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relrowsecurity
       AND NOT EXISTS (
         SELECT 1 FROM pg_policies p
          WHERE p.tablename = c.relname
            AND p.cmd IN ('SELECT', 'ALL')
            AND p.qual = 'true'
            AND current_user = ANY(p.roles)
       )") || exit 1

  if [ -n "$AVEUGLES" ]; then
    echo "❌ CE RÔLE NE VOIT PAS TOUTE LA BASE — la sauvegarde serait amputée."
    echo
    echo "   Il ne traverse pas la RLS, et ces tables ne lui accordent aucune"
    echo "   politique de lecture complète :"
    echo "     $(echo "$AVEUGLES" | fold -s -w 66 | sed 's/^/     /')"
    echo
    echo "   Comparer les comptes ne servirait à RIEN ici : la base lui"
    echo "   répondrait la même chose tronquée qu'au moment de la copie, et"
    echo "   les deux tomberaient d'accord sur une sauvegarde incomplète."
    echo
    echo "   La parade, sans superutilisateur :"
    echo "     CREATE POLICY sauvegarde_lit_tout ON <table>"
    echo "       FOR SELECT TO <role> USING (true);"
    exit 1
  fi
fi

# Ce que le FICHIER porte, table par table. Le format de `pg_dump` est stable :
# `COPY public.<table> (…) FROM stdin;`, les lignes, puis `\.` seul.
awk '
  /^COPY public\.[a-z0-9_]+ .* FROM stdin;$/ {
    t = $2; sub(/^public\./, "", t); dedans = 1; if (!(t in n)) n[t] = 0; next
  }
  /^\\\.$/ { dedans = 0; next }
  dedans   { n[t]++ }
  END      { for (k in n) print k "\t" n[k] }
' "$FICHIER" | sort > "$RELEVE_FICHIER"

# **REFUS DE CONCLURE SUR RIEN — et ce garde-fou est né d'un vrai faux vert.**
# La première version de l'awk ci-dessus portait une faute de frappe. Il
# rendait une erreur de syntaxe, zéro table, et ce script annonçait alors
# « 0 ligne(s) copiée(s) — autant qu'en base » : un VERT PARFAIT sur une mesure
# qui n'avait pas eu lieu. Exactement ce que ce lot combat.
if [ ! -s "$RELEVE_FICHIER" ]; then
  echo "❌ Aucun bloc de données lu dans le fichier."
  echo "   Ce contrôle n'a RIEN mesuré — ce n'est pas un succès."
  echo "   Soit le fichier ne contient aucune donnée, soit sa lecture a échoué."
  exit 1
fi
# Un bloc que le motif ne lit pas (un nom de table qu'il ne reconnaît pas)
# sortirait de la comparaison sans un mot : toute la table échapperait au
# contrôle.
BLOCS=$(grep -c '^COPY .* FROM stdin;$' "$FICHIER")
LUS=$(wc -l < "$RELEVE_FICHIER")
if [ "$BLOCS" -ne "$LUS" ]; then
  echo "❌ Aucun bloc de données lu pour $((BLOCS - LUS)) table(s) du fichier, sur $BLOCS."
  echo "   Ces tables échapperaient à la comparaison. Ce n'est pas un succès."
  exit 1
fi

# Ce que la BASE porte, pour chaque table du fichier (pg_dump écrit un bloc
# même pour une table vide), dans l'instantané de la copie.
#
# **Une seule session pour toutes les tables (26 décembre 2026).** Une
# connexion par table, c'était 149 connexions à chaque copie, et cinq secondes
# sur six de la copie entière, mesurées au banc. Désormais une transaction
# reprend l'instantané une fois et compte tout.
REQUETES="$TRAVAIL/comptes.sql"
{
  echo "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;"
  echo "SET TRANSACTION SNAPSHOT '$INSTANTANE';"
  while IFS=$'\t' read -r TABLE _; do
    echo "SELECT '$TABLE', count(*) FROM public.\"$TABLE\";"
  done < "$RELEVE_FICHIER"
  echo "COMMIT;"
} > "$REQUETES"
demander "combien de lignes dans chaque table" -F $'\t' -f "$REQUETES" | sort > "$RELEVE_BASE" || exit 1

# **Un compte qui manque arrête tout (26 décembre 2026).** Avant, une table
# dont le compte échouait était sautée en silence : absente du relevé de la
# base, elle sortait de la comparaison, et un instantané refusé faisait sauter
# TOUTES les tables pour un « autant qu'en base » sans rien avoir compté.
MANQUANTS=$(join -t $'\t' -v 1 "$RELEVE_FICHIER" "$RELEVE_BASE" | cut -f1 | head -5 | tr '\n' ' ')
ILLISIBLES=$(awk -F'\t' '$2 !~ /^[0-9]+$/ { print $1 }' "$RELEVE_BASE" | head -5 | tr '\n' ' ')
if [ -n "$MANQUANTS$ILLISIBLES" ]; then
  echo "❌ Le compte de la table ${MANQUANTS}${ILLISIBLES}a échoué : rien n'est conclu."
  echo "   Ce contrôle n'a pas mesuré la base. Ce n'est pas un succès."
  exit 1
fi

ECARTS=$(join -t $'\t' "$RELEVE_FICHIER" "$RELEVE_BASE" \
  | awk -F'\t' '$2 != $3 { print "     · " $1 " : " $2 " copiée(s), " $3 " en base" }')

TOTAL_FICHIER=$(awk -F'\t' '{s+=$2} END {print s+0}' "$RELEVE_FICHIER")
TOTAL_BASE=$(awk -F'\t' '{s+=$2} END {print s+0}' "$RELEVE_BASE")

if [ -n "$ECARTS" ]; then
  echo "❌ LA SAUVEGARDE EST INCOMPLÈTE — et elle n'en a pas l'air."
  echo
  echo "   $TOTAL_FICHIER ligne(s) copiée(s) pour $TOTAL_BASE en base."
  echo "   Les tables qui divergent :"
  echo "$ECARTS"
  echo
  echo "   La cause la plus fréquente : le rôle employé ne voit qu'une PARTIE"
  echo "   des lignes à cause de la RLS, et pg_dump a obéi sans se plaindre"
  echo "   (option --enable-row-security). Un fichier de bonne taille, un code"
  echo "   de sortie 0, et des données manquantes."
  exit 1
fi

echo "  ✓ $TOTAL_FICHIER ligne(s) copiée(s) — autant qu'en base, table par table."
exit 0

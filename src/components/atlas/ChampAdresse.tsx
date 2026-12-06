"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { colors, font, smallCaps } from "@/lib/design-tokens";
import { styleValeurReglage } from "./reglages/LigneReglage";
import { memeAdresse, meriteUneRecherche, type SuggestionAdresse } from "@/lib/suggestions-adresse";

/**
 * Un champ d'adresse qui propose, comme sur les sites de commande.
 *
 * Le patron, le 7 août 2026 : *« on commence à taper l'adresse et il nous
 * propose tout un tas de listes, et plus on écrit, plus l'adresse se réduit ;
 * ensuite il n'y a plus qu'à cliquer sur notre adresse et ça la valide. »*
 *
 * Trois exigences, tirées de sa description et de ses conditions d'usage :
 *
 * 1. **Le champ reste libre.** La liste aide, elle n'enferme pas : un chemin de
 *    campagne, un lieu-dit, un chantier « derrière la scierie » ne figurent
 *    dans aucune base. Refuser ce que la base ignore rendrait l'application
 *    inutilisable là où il travaille.
 * 2. **Une panne de la liste ne casse rien.** Réseau coupé, service en panne,
 *    réponse illisible : le champ redevient un champ ordinaire, en silence.
 *    Une aide qui tombe ne doit pas emporter la saisie avec elle.
 * 3. **On n'interroge pas à chaque lettre.** Une pause dans la frappe suffit —
 *    sinon on envoie huit requêtes pour taper « 20 rue de la Paix », et la
 *    liste clignote plus qu'elle n'aide.
 */
export default function ChampAdresse({
  label,
  placeholder,
  value,
  onChange,
  onChoisir,
  apparence = "carte",
  sansLibelle = false,
  surPlusieursLignes = false,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  /**
   * L'adresse TOUCHÉE dans la liste, avec sa position quand la base la donne.
   * La carte du point GPS s'y déplace (sa demande du 15 octobre 2026 : *« il
   * faut pouvoir écrire l'adresse »*) ; ailleurs, seul le texte compte.
   */
  onChoisir?: (suggestion: SuggestionAdresse) => void;
  /**
   * L'étiquette ne se DESSINE plus, elle se dit au lecteur d'écran.
   *
   * **Sa règle du 25 août 2026** — *« mets le moins de mots possible, retire
   * les phrases inutiles qui expliquent »* — appliquée le 30 août pour faire
   * tenir la fiche client dans un écran : « Adresse du chantier » écrit
   * au-dessus d'une case qui propose déjà « 12 rue des Lilas, Nantes » coûte
   * vingt-sept pixels et n'apprend rien. Le nom reste, en `aria-label` : le
   * retirer vraiment fermerait l'écran à qui l'écoute.
   */
  sansLibelle?: boolean;
  /**
   * Deux habillages, UNE seule logique de suggestion.
   *
   * `"carte"` — le champ posé sur une plage crème, celui de la fiche client
   * depuis le 7 août.
   *
   * `"ligne"` — la valeur seule, en serif, posée dans une ligne de réglage
   * (`LigneReglage`) qui porte le libellé et le filet : la grammaire de « Mon
   * entreprise » (`IdentiteClient`). Posé le 14 août, quand le patron a demandé
   * la même aide sur SON adresse de siège ; passé le 26 octobre 2026 à
   * l'allure des Réglages soignés, où le libellé s'écrit en toutes lettres et
   * passe en ambre quand l'adresse manque, ce qu'il ne pouvait pas faire
   * dessiné ici en petites capitales. Le nom reste dit au lecteur d'écran.
   * Recopier le composant pour changer son allure aurait dupliqué la règle des
   * suggestions — celle qui n'interroge pas à chaque lettre, se tait quand le
   * réseau tombe et n'enferme jamais la saisie (`CLAUDE.md` §3).
   */
  apparence?: "carte" | "ligne";
  /**
   * **L'adresse se lit en entier : la case grandit avec ce qu'elle porte.**
   * Sa planche « A » du 6 décembre 2026 (`appli/soignee/fiche-client-plus-jolie.html`,
   * *« tu peux coder la A »*) : une adresse de chantier réelle, numéro, rue
   * et ville, se coupait au bord de la case et l'on ne relisait plus la
   * ville. Une seule ligne tant qu'elle suffit, donc la même hauteur qu'avant.
   *
   * **La fiche client seulement** : ailleurs, la case vit dans une ligne de
   * réglage ou sur une carte, dont la hauteur ne doit pas bouger.
   *
   * Une adresse reste UNE ligne de texte, que la case replie seulement :
   * « Entrée » n'y ouvre pas de ligne, comme dans une case simple, et un
   * retour collé devient une espace.
   */
  surPlusieursLignes?: boolean;
}) {
  // Les suggestions portent la saisie à laquelle elles répondent. Sans cela,
  // celles d'« 20 rue de la p » resteraient affichées pendant qu'on tape la
  // suite, et l'on pourrait toucher une adresse qui ne correspond plus à ce
  // qu'on lit dans le champ. C'est aussi ce qui évite de vider la liste à la
  // main : elle s'efface d'elle-même dès que la saisie change.
  const [resultat, setResultat] = useState<{ pour: string; liste: SuggestionAdresse[] }>({ pour: "", liste: [] });
  const [ouverte, setOuverte] = useState(false);
  const identifiant = useId();

  // Ce que le patron vient de CHOISIR ne doit pas relancer une recherche : sans
  // cela, toucher une suggestion remplit le champ, ce qui déclenche une requête,
  // qui rouvre la liste sous son doigt — sur l'adresse qu'il vient de valider.
  const choisi = useRef<string | null>(null);

  /**
   * ─── LA VALEUR D'ARRIVÉE N'EST PAS UNE RECHERCHE ─────────────────────────
   *
   * **Le patron, le 4 septembre 2026 :** *« je suis arrivé sur la page de la
   * fiche client […] ce n'est pas la même que lorsque j'ai cliqué sur nouveau
   * chantier »*. Elle l'était pourtant — le même composant, la même règle. Ce
   * qui différait, c'est que **la liste des suggestions s'était ouverte toute
   * seule** : la fiche rouverte depuis le devis remplit l'adresse du chantier,
   * cette valeur arrive par les propriétés, et l'effet ci-dessous la traitait
   * comme une frappe. Six adresses recouvraient alors les photos, l'anneau de
   * la note vocale et « Je rédige à la main » — mesuré : 672 px de haut à la
   * création, **1099 px** à la reprise.
   *
   * **Le champ ne savait pas distinguer ce qu'il a REÇU de ce qu'il a LU sous
   * les doigts.** C'est la racine, et c'est ici qu'elle se répare : une valeur
   * posée au montage ne se cherche jamais. Ce qui bouge ENSUITE, si — une
   * dictée qui remplit l'adresse est un geste qu'il vient de faire, et une
   * adresse dictée mérite d'être confirmée.
   *
   * **Cette valeur ne se met jamais à jour.** La garder figée est le but : elle
   * ne désigne pas « la dernière valeur vue » mais « celle qui n'a jamais été
   * demandée ».
   */
  const valeurRecue = useRef(value);

  useEffect(() => {
    if (value === valeurRecue.current) return;
    if (choisi.current === value) return;
    if (!meriteUneRecherche(value)) return;

    // La pause : 250 ms sans frappe. Assez court pour que la liste paraisse
    // suivre les doigts, assez long pour ne pas interroger à chaque lettre.
    const minuteur = setTimeout(async () => {
      try {
        const reponse = await fetch(`/api/adresses?q=${encodeURIComponent(value)}`, {
          signal: AbortSignal.timeout(5_000),
        });
        if (!reponse.ok) return;
        const donnees = (await reponse.json()) as { suggestions?: SuggestionAdresse[] };
        setResultat({ pour: value, liste: Array.isArray(donnees.suggestions) ? donnees.suggestions : [] });
        setOuverte(true);
      } catch {
        // Silence volontaire : voir l'exigence 2 ci-dessus. On ne retient rien,
        // et la liste reste fermée puisqu'elle ne répond à rien.
        setResultat({ pour: value, liste: [] });
      }
    }, 250);

    return () => clearTimeout(minuteur);
  }, [value]);

  // La hauteur suit le texte, à la frappe comme à l'arrivée d'une valeur
  // dictée ou reprise, et au changement de largeur (le téléphone qu'on tourne).
  // Avant la peinture : sinon la case s'affiche un instant tronquée, puis saute.
  const zone = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = zone.current;
    if (!el) return;
    const ajuster = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    ajuster();
    window.addEventListener("resize", ajuster);
    return () => window.removeEventListener("resize", ajuster);
  }, [value]);

  function retenir(suggestion: SuggestionAdresse) {
    choisi.current = suggestion.libelle;
    onChange(suggestion.libelle);
    onChoisir?.(suggestion);
    setOuverte(false);
  }

  // La liste ne s'affiche que si elle répond à ce qui est ÉCRIT en ce moment.
  //
  // **Et une proposition qui répète la saisie est ÉCARTÉE.** Sa question du
  // 24 août 2026 devant son siège : « pourquoi l'adresse est marquée 2 fois de
  // suite ? » — le champ portait son écriture, la proposition la même adresse
  // en forme officielle. Une liste qui répète ce qui est déjà écrit ne propose
  // rien : elle occupe la place et fait douter de la saisie.
  const suggestions = (resultat.pour === value ? resultat.liste : []).filter(
    (s) => !memeAdresse(s.libelle, value)
  );
  const listeVisible = ouverte && suggestions.length > 0;

  const enLigne = apparence === "ligne";
  // En ligne, c'est la `LigneReglage` autour qui écrit le libellé.
  const libelleDessine = !sansLibelle && !enLigne;

  function saisir(texte: string) {
    choisi.current = null;
    onChange(texte);
  }

  // Ce que la case simple et la case qui se replie partagent : une seule
  // écriture, sans quoi l'une finirait par proposer ce que l'autre tait.
  const communs = {
    id: identifiant,
    placeholder,
    value,
    onFocus: () => setOuverte(true),
    // `off` seul ne suffit pas sur iOS : c'est `autoCorrect` qui y
    // remplace « Bd » par « Bd. » pendant la frappe, et la suggestion ne
    // correspond alors plus à ce qui est cherché.
    autoComplete: "off",
    autoCorrect: "off",
    autoCapitalize: "off",
    spellCheck: false,
    role: "combobox",
    "aria-label": libelleDessine ? undefined : label,
    "aria-expanded": listeVisible,
    "aria-autocomplete": "list" as const,
    "aria-controls": `${identifiant}-liste`,
    // **La case vient de `.atlas-case`** (`globals.css`), pas d'un style
    // écrit ici : elle était en double avec `Field`, et deux écritures de
    // la même case divergent au premier ajustement (`CLAUDE.md` §3).
    // C'est aussi ce qui lui donne son état au doigt posé, qu'un style en
    // ligne ne sait pas exprimer.
    className: enLigne ? "block w-full border-0 bg-transparent p-0 outline-none" : "atlas-case",
    // 18 px en ligne, 16 en carte (posé par `.atlas-case`) — jamais
    // moins : en dessous de 16, iOS agrandit la page à la mise au point
    // et l'écran saute.
    style: enLigne ? styleValeurReglage : { fontFamily: font.body },
  };

  return (
    <div className={libelleDessine ? "relative flex flex-col gap-1.5" : "relative"}>
      <label className={libelleDessine ? "flex flex-col gap-1.5" : "block"} htmlFor={identifiant}>
        {libelleDessine && (
          <span className={smallCaps} style={{ color: colors.muted }}>
            {label}
          </span>
        )}
        {surPlusieursLignes && !enLigne ? (
          <textarea
            {...communs}
            ref={zone}
            rows={1}
            onChange={(e) => saisir(e.target.value.replace(/\s*[\r\n]+\s*/g, " "))}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
            // `resize-none` et `overflow-hidden` : c'est la frappe qui donne la
            // hauteur, jamais une poignée ni une barre de défilement. Interligne
            // de 1,35 : sur une ligne, la case garde ses 44 px.
            className="atlas-case block resize-none overflow-hidden leading-[1.35]"
          />
        ) : (
          <input {...communs} type="text" onChange={(e) => saisir(e.target.value)} />
        )}
      </label>

      {listeVisible && (
        <ul
          id={`${identifiant}-liste`}
          role="listbox"
          aria-label="Adresses proposées"
          // `z-30` est la couche de la bulle de l'assistant, fixée en bas à
          // droite (`AssistantSidebar.tsx`). Sans ce cran au-dessus, elle
          // recouvre la troisième proposition et le doigt touche la bulle au
          // lieu de l'adresse — vu sur une capture, jamais par un test.
          className="relative z-40 overflow-hidden rounded-[4px]"
          style={{ backgroundColor: colors.card, border: `1px solid ${colors.rustTint}` }}
        >
          {suggestions.map((suggestion) => (
            <li key={suggestion.libelle} role="option" aria-selected={false}>
              {/* `onMouseDown` plutôt que `onClick` : le champ perd le focus
                  avant qu'un clic n'aboutisse, la liste se fermerait sous le
                  doigt et le choix serait perdu une fois sur deux. */}
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  retenir(suggestion);
                }}
                // 48 px de haut : une ligne plus fine se touche mal sur un
                // téléphone tenu d'une main, et le patron s'en sert dehors.
                className="w-full px-4 py-3 text-left"
                style={{ minHeight: 48, color: colors.ink }}
              >
                <span className="block text-[15px] leading-snug">{suggestion.libelle}</span>
                {suggestion.contexte && (
                  <span className="block text-[12px]" style={{ color: colors.muted }}>
                    {suggestion.contexte}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

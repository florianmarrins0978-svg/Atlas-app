"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEcranAllume } from "@/components/atlas/useEcranAllume";

/**
 * Le magnétophone — écrit UNE fois, pour les deux endroits qui enregistrent.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi ce fichier existe.** Le 11 août 2026, le patron a demandé que
 * l'anneau de la note vocale soit au centre de la fiche **dès l'arrivée**,
 * qu'on ait touché quoi que ce soit ou non — et qu'un appui suffise à dicter :
 *
 *   *« l'anneau qui est en plein milieu et dès qu'on arrive sur la page, il y
 *   est en fait, qu'on ait cliqué dessus ou non. C'est ça que je veux. »*
 *
 * L'écran de dictée savait déjà capter le son. Recopier ces trente lignes dans
 * l'anneau, c'était s'assurer qu'un jour l'un corrige un défaut que l'autre
 * garde — ce que `CLAUDE.md` §3 interdit. Le magnétophone vit donc ici, et les
 * deux écrans l'appellent.
 *
 * **Ce qu'il fait, et rien de plus** : il capte, il compte, il rend un `Blob`.
 * Ce qu'on en fait ensuite — l'envoyer, changer d'écran, rafraîchir — regarde
 * l'appelant. Un module qui déciderait aussi de la suite ne servirait qu'un
 * seul des deux.
 */
export function useMagnetophone() {
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const morceauxRef = useRef<Blob[]>([]);
  /**
   * **Le son, dès que le magnétophone s'arrête, quelle qu'en soit la cause** —
   * sa panne du 28 décembre 2026 : le téléphone s'est mis en veille pendant
   * qu'il dictait, il l'a rouvert, a continué de parler, et « Envoyer » a tourné
   * sans fin. La veille coupe le micro ; le navigateur arrête alors
   * l'enregistrement de lui-même, et son unique événement de fin passait sans
   * personne pour l'entendre. `arreter` attendait ensuite un second événement
   * que `stop()` ne rend jamais sur un enregistrement déjà arrêté. La fin
   * s'écoute donc dès le départ, une seule fois, et `arreter` la lit.
   */
  const finRef = useRef<Promise<Blob> | null>(null);
  /** Posé par `arreter` et `jeter` : un arrêt qui n'en vient pas est subi. */
  const arretVoulu = useRef(false);
  /** Le chrono, lu par l'événement de fin posé au départ (son rendu à lui est figé). */
  const secondesRef = useRef(0);
  const [enregistre, setEnregistre] = useState(false);
  /** L'enregistrement s'est arrêté sans lui : le son d'avant la coupure reste à envoyer ou à jeter. */
  const [coupe, setCoupe] = useState(false);
  const [secondes, setSecondes] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);

  // ─── Le volume réellement capté ─────────────────────────────────────────
  //
  // **Mesuré, jamais simulé.** La maquette faisait respirer son onde au hasard,
  // faute de micro ; ici le son existe. Une onde tirée au sort serait un décor,
  // et c'est exactement le reproche que le patron a déjà fait à un anneau qui
  // battait sans rien lire (`AnneauNoteVocale.tsx`).
  const analyseur = useRef<AnalyserNode | null>(null);
  const contexteRef = useRef<AudioContext | null>(null);
  // Le tampon est typé sur un `ArrayBuffer` NON partagé : depuis TypeScript 5.7,
  // `getByteTimeDomainData` refuse un `Uint8Array<ArrayBufferLike>`, qui pourrait
  // reposer sur un `SharedArrayBuffer`.
  const tamponRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const brancherLEcoute = useCallback((stream: MediaStream) => {
    try {
      const Contexte =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Contexte) return;
      const contexte = new Contexte();
      const noeud = contexte.createAnalyser();
      noeud.fftSize = 256;
      // **On ne rebranche RIEN vers la sortie ici**, contrairement à la lecture :
      // renvoyer le micro vers les haut-parleurs ferait un larsen sur un
      // chantier. On écoute pour mesurer, pas pour entendre.
      contexte.createMediaStreamSource(stream).connect(noeud);
      analyseur.current = noeud;
      contexteRef.current = contexte;
      // `new Uint8Array(n)` rend un `Uint8Array<ArrayBufferLike>`, que la
      // signature de `getByteTimeDomainData` refuse depuis TypeScript 5.7 : elle
      // exige un tampon qui ne soit pas partagé. On le construit donc sur un
      // `ArrayBuffer` explicite.
      tamponRef.current = new Uint8Array(new ArrayBuffer(noeud.fftSize));
      void contexte.resume();
    } catch {
      analyseur.current = null;
      contexteRef.current = null;
    }
  }, []);

  const fermerLEcoute = useCallback(() => {
    void contexteRef.current?.close().catch(() => {});
    contexteRef.current = null;
    analyseur.current = null;
    tamponRef.current = null;
  }, []);

  /**
   * L'amplitude de l'instant, entre 0 et 1 — ou `null` si rien ne l'écoute.
   *
   * `null` et 0 ne disent PAS la même chose : le premier veut dire « on ne sait
   * pas », le second « c'est le silence ». Un appelant qui les confondrait
   * dessinerait une onde plate sur un navigateur sans Web Audio, au lieu de
   * garder un dessin vraisemblable.
   */
  const niveau = useCallback((): number | null => {
    const noeud = analyseur.current;
    const tampon = tamponRef.current;
    if (!noeud || !tampon) return null;
    noeud.getByteTimeDomainData(tampon);
    // L'écart quadratique moyen autour du zéro : c'est le volume perçu, et non
    // le pic, qui ferait sauter l'onde sur un simple claquement.
    let somme = 0;
    for (const v of tampon) {
      const ecart = (v - 128) / 128;
      somme += ecart * ecart;
    }
    return Math.min(1, Math.sqrt(somme / tampon.length) * 3.2);
  }, []);

  useEffect(() => {
    // Le compteur suit la dictée, et rien d'autre ne l'arrête : **la pause a
    // été retirée le 31 août 2026, à sa demande** (voir `basculerSuspension`
    // plus bas, qui n'existe plus).
    // Une dictée coupée ne compte plus : sa durée est celle du son gardé.
    if (!enregistre || coupe) return;
    const t = setInterval(() => setSecondes((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [enregistre, coupe]);

  useEffect(() => {
    secondesRef.current = secondes;
  }, [secondes]);

  // Il dicte sans toucher le téléphone : la veille ne doit pas couper le micro.
  useEcranAllume(enregistre && !coupe);

  /**
   * **Le micro se relâche même si l'écran disparaît.** Sans cela, le voyant
   * d'enregistrement du téléphone reste allumé après qu'on a quitté la fiche —
   * une application qui écoute encore alors qu'on croit l'avoir quittée.
   */
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((piste) => piste.stop());
    };
  }, []);

  const demarrer = useCallback(async () => {
    setErreur(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      morceauxRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) morceauxRef.current.push(e.data);
      };
      arretVoulu.current = false;
      finRef.current = new Promise<Blob>((resolve) => {
        recorder.addEventListener(
          "stop",
          () => {
            resolve(new Blob(morceauxRef.current, { type: recorder.mimeType || "audio/webm" }));
            // Un ancien enregistrement jeté juste avant celui-ci ne parle pas pour lui.
            if (arretVoulu.current || recorderRef.current !== recorder) return;
            setCoupe(true);
            // **Coupé avant la première seconde, l'avion ne part pas** : il
            // refuse une note de moins d'une seconde (le double appui de la
            // dictée B). Lui dire « Envoyez » serait lui tendre un geste qui ne
            // fait rien ; la poubelle, elle, rend le micro.
            setErreur(
              secondesRef.current < 1
                ? "Le micro s'est coupé. Jetez, puis redictez."
                : "Le micro s'est coupé. Envoyez ce qui a été dit, ou jetez."
            );
          },
          { once: true }
        );
      });
      recorder.start();
      recorderRef.current = recorder;
      brancherLEcoute(stream);
      setSecondes(0);
      setCoupe(false);
      setEnregistre(true);
      return true;
    } catch {
      setErreur("Impossible d'accéder au micro. Vérifiez les autorisations.");
      return false;
    }
  }, [brancherLEcoute]);

  /**
   * **`basculerSuspension` A ÉTÉ RETIRÉE LE 31 AOÛT 2026, à sa demande** —
   * *« supprime le rond avec le carré dedans pour me mettre pause »*. Elle
   * appelait `MediaRecorder.pause()` et gardait la session ouverte, ce qui
   * était juste ; ce n'est pas un défaut qui l'a fait partir, c'est un choix
   * d'écran.
   *
   * **Elle n'est pas gardée « au cas où »** (`CLAUDE.md` §3) : un geste que
   * plus aucun écran n'emploie finit rebranché au hasard, et la pause a une
   * conséquence qu'il faut assumer devant lui — un enregistrement suspendu ne
   * se voit pas. Si elle revient, elle revient avec son bouton et son dessin.
   *
   * **Le piège, si on la remet :** ne jamais l'écrire en `arreter()` puis
   * `demarrer()`. Cela produirait deux enregistrements, et le second
   * écraserait le premier — il perdrait la moitié de ce qu'il a dit sans le
   * savoir.
   */

  /**
   * Jette : on arrête tout, et **rien ne part**.
   *
   * **C'est le garde-fou du 30 août 2026.** Jusque-là, arrêter valait envoyer :
   * celui qui s'était trompé de mot, ou qui avait laissé courir le micro dans
   * sa voiture, envoyait quand même. La poubelle relâche le micro et oublie les
   * morceaux — il n'y a plus de `Blob` à envoyer, donc plus rien à envoyer par
   * mégarde.
   */
  const jeter = useCallback(() => {
    const recorder = recorderRef.current;
    arretVoulu.current = true;
    try {
      if (recorder && recorder.state !== "inactive") {
        // Le `Blob` ne sera pas réclamé : on coupe l'écoute avant l'arrêt pour
        // qu'aucun morceau ne s'ajoute pendant qu'on range.
        recorder.ondataavailable = null;
        recorder.stop();
      }
    } catch {
      // Un magnétophone déjà arrêté n'a rien à jeter — ce n'est pas une panne.
    }
    morceauxRef.current = [];
    streamRef.current?.getTracks().forEach((piste) => piste.stop());
    streamRef.current = null;
    recorderRef.current = null;
    finRef.current = null;
    fermerLEcoute();
    setSecondes(0);
    if (coupe) setErreur(null);
    setCoupe(false);
    setEnregistre(false);
  }, [coupe, fermerLEcoute]);

  /** Arrête et rend le son capté, ou `null` si rien ne tournait. */
  const arreter = useCallback(async (): Promise<{ blob: Blob; secondes: number } | null> => {
    const recorder = recorderRef.current;
    const fin = finRef.current;
    if (!recorder || !fin) return null;
    const dureeFinale = secondes;

    arretVoulu.current = true;
    if (recorder.state !== "inactive") recorder.stop();
    const blob = await fin;
    streamRef.current?.getTracks().forEach((piste) => piste.stop());
    streamRef.current = null;
    recorderRef.current = null;
    finRef.current = null;
    fermerLEcoute();
    // La coupure dite ne survit pas au son qu'elle concernait.
    if (coupe) setErreur(null);
    setCoupe(false);
    setEnregistre(false);
    return { blob, secondes: dureeFinale };
  }, [secondes, coupe, fermerLEcoute]);

  return {
    enregistre,
    secondes,
    erreur,
    setErreur,
    demarrer,
    arreter,
    jeter,
    niveau,
  };
}

/**
 * Emballe le son capté pour l'action serveur.
 *
 * **L'extension suit le type réel, jamais une supposition.** Safari rend du
 * `mp4`, Firefox de l'`ogg`, Chrome du `webm` : un nom figé ferait refuser le
 * fichier par le contrôle de format, sur un son parfaitement valable.
 *
 * **Une seule forme depuis le 3 novembre 2026** : le complément de l'écran
 * Note vocale, qui partait sans durée et sous un autre nom, est retiré avec
 * lui. Ne reste que la dictée de l'anneau, toujours entière.
 */
export function formulaireDeNote(blob: Blob, dureeSecondes: number): FormData {
  const extension = blob.type.includes("ogg") ? "ogg" : blob.type.includes("mp4") ? "m4a" : "webm";
  const fd = new FormData();
  fd.set("fichier", blob, `note.${extension}`);
  fd.set("dureeSecondes", String(dureeSecondes));
  return fd;
}

/**
 * LA NOTE D'UN CHANTIER : le même son, et l'identifiant de son envoi.
 *
 * Le même à chaque appui sur une note gardée : le serveur reconnaît un envoi
 * déjà reçu au lieu de le réécrire (`note-vocale-entrante.ts`, 6 novembre
 * 2026). **À part de `formulaireDeNote`**, que la dictée d'une idée emploie
 * aussi (`UneIdee.tsx`, arrivée sur `main` le même jour) : sa transcription
 * revient en texte à relire, elle ne s'enregistre pas, et n'a donc pas de
 * doublon à craindre. Exiger l'identifiant partout l'aurait réclamé à qui
 * n'en a pas l'usage.
 */
export function formulaireDEnvoiDeNote(blob: Blob, dureeSecondes: number, envoiId: string): FormData {
  const fd = formulaireDeNote(blob, dureeSecondes);
  fd.set("envoiId", envoiId);
  return fd;
}

import type { FournisseurTranscription, ResultatTranscription } from "./interface";
import { erreurIA } from "../../errors";
import { appelerLeFournisseur } from "../appel-fournisseur";
import { getConfigIA } from "../../config";
import { construireIndiceDictee } from "@/lib/vocabulaire-dictee";
import { reconnaitreAudio, MIME_PAR_FORMAT, EXTENSION_PAR_FORMAT, MESSAGE_AUDIO_NON_RECONNU } from "@/lib/signature-audio";

// Fournisseur réel, prêt pour la production. Non fonctionnel dans cet
// environnement de développement : api.openai.com n'est pas accessible depuis
// le réseau sandbox (confirmé : 403 host_not_allowed), et aucune clé n'y est
// configurée. Fonctionnera normalement une fois déployé avec un accès réseau
// standard et OPENAI_API_KEY définie.
export const fournisseurTranscriptionOpenAI: FournisseurTranscription = {
  nom: "openai",
  async transcrire(octets: Buffer, _mimeType: string, indice?: string): Promise<ResultatTranscription> {
    const cle = getConfigIA().openaiApiKey;
    if (!cle) {
      return { succes: false, erreur: erreurIA("cle_api_absente", "OPENAI_API_KEY n'est pas configurée.") };
    }

    // **Le nom du fichier sort du format LU dans les octets**, comme à la
    // porte (`decrireAudioEntrant`). Une table à deux cases (webm, mp4)
    // refaisait ici l'extension depuis le type annoncé : un ogg de Firefox,
    // un mp3 ou un wav importés partaient en « note.audio », et OpenAI les
    // refusait (HTTP 400) alors que Cause venait de les accepter.
    // Ce qui n'est pas du son ne part pas : OpenAI le refuserait d'un HTTP
    // 400, que `appel-fournisseur.ts` nomme `fournisseur_indisponible`. Le
    // refus garde ce nom, celui d'un appel que le fournisseur n'a pas traité,
    // et ne se compte donc pas à l'artisan (`rienNEstFacture`).
    const format = reconnaitreAudio(octets);
    if (!format) {
      return { succes: false, erreur: erreurIA("fournisseur_indisponible", MESSAGE_AUDIO_NON_RECONNU) };
    }
    const formData = new FormData();
    formData.set(
      "file",
      new Blob([new Uint8Array(octets)], { type: MIME_PAR_FORMAT[format] }),
      `note${EXTENSION_PAR_FORMAT[format]}`
    );
    formData.set("model", "whisper-1");
    formData.set("language", "fr");
    /**
     * **Le vocabulaire du métier, soufflé AVANT l'écoute.**
     *
     * Whisper accepte un texte d'amorce et s'en sert pour départager les mots
     * proches : c'est exactement ce qui manquait quand « désherbage » sortait
     * en « herbages » (28 août 2026). Il ne force rien — il penche.
     *
     * Le plafond du service est tenu en amont (`construireIndiceDictee`) :
     * au-delà, Whisper ne garde que la fin de l'indice, sans prévenir.
     */
    // **Et quand personne ne souffle rien, le MÉTIER part quand même.** Sa
    // colère du 28 août 2026 : *« pourquoi dans une appli SPÉCIFIQUE pour
    // l'espace vert elle comprend pas ? »* Un indice posé chemin par chemin
    // s'oublie sur le chemin suivant ; posé ici, aucun appel ne peut plus
    // écouter sans savoir de quel métier on parle.
    formData.set("prompt", indice?.trim() || construireIndiceDictee());

    const r = await appelerLeFournisseur(
      "OpenAI",
      "transcription",
      `${getConfigIA().openaiBaseUrl}/v1/audio/transcriptions`,
      { headers: { Authorization: `Bearer ${cle}` }, body: formData },
      30_000
    );
    if (!r.ok) return { succes: false, erreur: r.erreur };
    const donnees = r.donnees as { text?: string };
    if (!donnees.text) {
      return { succes: false, erreur: erreurIA("reponse_invalide", "Réponse du service de transcription invalide.") };
    }
    return { succes: true, texte: donnees.text };
  },
};

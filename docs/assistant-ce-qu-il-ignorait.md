# Ce que l'assistant ignorait, et ce qu'il sait maintenant

*15 décembre 2026. Branche `claude/hopeful-fermi-tlu0vz`, pas encore sur `main`.*

Ta demande : *« si un utilisateur a la moindre question, il doit pouvoir se
retourner sur lui »*.

L'assistant répond aux questions sur l'appli en récitant des **fiches** :
une par geste, chacune vérifiée contre le code. Le jour où un bouton change
de nom, le contrôle rougit au lieu de laisser l'assistant enseigner un geste
mort.

## Le verdict

| | Avant | Maintenant |
|---|---|---|
| Fiches | 359 | **459** |
| Écrans sans aucune fiche | **19** | 0 (3 exceptions déclarées) |
| Fiches qui décrivaient un écran disparu ou changé | 16 | 0 connue |
| Questions éprouvées | 421 | **556** |

## Ce qu'il a appris : 100 fiches

| Zone | Fiches | Ce qu'elles couvrent |
|---|---|---|
| Pour mon comptable, Ma banque, TVA | 34 | justifier une ligne (ticket, facture, ticket perdu, « C'est autre chose »), Check up, relevés, catégories, arrêter et ranger le dossier, Mes dossiers justifiés, l'envoyer au comptable, ses corrections, son attestation, le bilan, inviter le comptable et lui retirer l'accès, jours travaillés, relier la banque et ce qu'elle permet, virement reçu, numéros de compte (et ceux du comptable par son FEC), autoliquidation d'un achat, facture fournisseur en PDF, plafond des espèces, attestation de caisse, paiements intacts, fin de l'année comptable |
| L'entreprise dans les réglages | 24 | Mon année (chiffre d'affaires, objectif, sur Terminés, vos prix), Véhicules (ajout, papiers, rappel du contrôle, accident, retrait), Organigramme, Fournisseurs (ajout, prix d'achat, marge), Équipe (vous sur les chantiers, apprenti, zones, jours travaillés), Placer mon logo (logo, texte arqué, fond de page), Abonnement (outils de paysage, crédits IA) |
| Le devis et la facture | 16 | lier et délier un forfait (devis et facture), mise en forme, mise en forme dictée, signature du client, commencer avant le délai (chez vous et chez le client), sauts de page, zoom du PDF, prix d'achat fournisseur, augmenter un devis repris, sous-traitance (devis et facture), franchise de TVA, « Il m'a payé » |
| Le terrain | 26 | planning (couleurs, fériés, école, goutte, dates du mois à envoyer, client facturé ailleurs), arrosage (enregistrer, Mes dossiers, PDF, renommer, nourrice et robinet en 3D, pièces, second regard), fiche de chantier signée, importer sur la fiche d'un client, hivernage, dictée sans réseau, crédit d'impôt (déclarer, la case, les heures, les attestations) et avance immédiate (relier l'Urssaf, inscrire un client, envoyer la facture) |

## Ce qu'il disait de faux : 16 fiches corrigées

| Fiche | Ce qu'elle disait | Ce qu'elle dit |
|---|---|---|
| L'hébergement | aucun hébergeur choisi | Scaleway, et le chiffrement des disques n'est pas écrit dans les conditions |
| Le chiffre d'affaires | pas d'écran, demander à l'assistant | Réglages, « Mon année » |
| Le dossier du comptable | le téléchargement de vos données | Terminés, « Pour mon comptable », « Mes dossiers justifiés » |
| Ce que lit l'assistant | clients, devis, factures | aussi la banque, les tickets, les factures fournisseurs, les bilans, les papiers des véhicules |
| Le contrat d'entretien | s'arrêtait avant l'envoi | « Envoyer à », la signature au doigt, les passages qui arrivent le 20 |
| La double authentification | le téléphone seul | aussi « Utiliser un code de secours » |
| Le ticket de caisse | une photo | une photo ou une facture en PDF |
| La carte « J'ai vu » | un jour d'écart sur le contrôle technique | le jour exact, vérifié dans le calcul |
| L'acceptation du devis | une coche et un bouton | la feuille « Votre signature », au doigt |
| Les notes du devis | rien sur le client | le client les lit avant « J'accepte ce devis » |
| « Autre chose » au planning | matin ou après-midi | aussi adresse, téléphone, travaux, et rien n'est facturable |
| Cocher l'équipe | sans vous | comment vous cocher vous-même |
| Les absences | sans raison | Congé, Maladie, Sans solde, Déplacement, Formation, Autre |
| La formule | sans confirmation | « Confirmer » après « Passer à » |
| Mon entreprise | taper chaque champ | le SIRET remplit le reste |
| Équipe | trois réglages | les accès, les jours travaillés, les zones |

## Pour que ça ne recommence pas

Rien ne reliait un écran neuf à ce que sait l'assistant : une session ajoutait
un écran et oubliait la fiche. **Maintenant, un écran sans fiche fait rougir
les contrôles**, et le lot ne peut plus partir sur `main`. Trois pages en sont
dispensées, raison écrite : les maquettes, l'écran des idées reçues (pour
l'éditeur seul) et une vieille redirection.

Ce qu'il ne voit pas : un bouton neuf ajouté à un écran qui a déjà ses
fiches. Celui-là reste à la session qui l'ajoute.

## Ce qui a été joué, et ce qui ne l'a pas été

| | |
|---|---|
| Contrôle des fiches | 39 sur 39 : chaque preuve trouvée dans le code, chacune de tes questions ramène la bonne fiche en tête |
| Types, lint, tirets, nom Cause, flèches, code mort, couches, pansement | verts |
| `test-assistant-explique-l-appli` | verte, dans la batterie |
| La batterie | **verte**, sur ton « oui » : 711 sur 711 suites base, 245 sur 245 navigateur, connexion derrière un proxy |
| Les écrans | **pas regardés** : les fiches sont vérifiées contre le code, pas contre l'écran peint |
| Les vraies réponses de l'assistant | pas vérifiable ICI (pas de clé) ; à essayer sur ton espace |

**Corrigé avant livraison** : une fiche neuve disait « allumez « Vous allez
sur les chantiers » ». Ce texte n'est lu que par les lecteurs d'écran ; tu lis
« Sur les chantiers ». Toutes les fiches neuves ont été repassées pour ce
défaut : c'était la seule.

## Ce qui reste ouvert

| Point | Qui tranche |
|---|---|
| Le contrat de sous-traitance des données, à faire rédiger | toi |

## Après ta réponse du 15 décembre

**« Ajouter sans son accord » : écrit**, sur ton « oui ». La fiche dit
maintenant : un particulier qui se rétracte dans ses 14 jours ne te doit rien
pour le travail fait sans son accord ; avec son accord, il paie ce qui est
fait. C'est l'article L221-25 du Code de la consommation, relu sur
service-public.gouv.fr (fiche F10485, vérifiée le 1er janvier 2026) ;
Légifrance refuse les lectures automatiques. L'assistant le dit aussi à la
question « si je commence sans son accord et qu'il se rétracte, il me doit
quelque chose ».

**Le téléphone : pas mis, et voici pourquoi.** Ton numéro est déjà dans
l'article 1, comme éditeur de Cause. Le trou est sur la ligne de
**l'hébergeur**, et la loi demande là le numéro de Scaleway, pas le tien : y
mettre le tien serait une information fausse. Or Scaleway ne publie **aucun**
téléphone dans ses propres mentions légales (lues le 15 décembre sur
scaleway.com) : un courrier, et l'assistance par ticket. Je n'invente pas le
numéro.

**Ta décision, le même jour : fait.** Les conditions générales passent en
version 7, et seule la ligne de l'hébergeur change : nom, adresse et RCS de
Scaleway, comme Scaleway les publie. Elle s'impose le 15 janvier 2027, après
les trente jours de préavis de l'article 15 ; chaque compte l'accepte alors.
La même ligne perd aussi son « Téléphone à compléter » dans les mentions
légales du site de vente. Il ne reste qu'un [À COMPLÉTER] : le contrat de
sous-traitance des données.

## Ce que `main` a apporté pendant ce temps

En reprenant `main` avant la batterie, le contrôle des fiches a rougi tout
seul : « Dossier en cours » devient « Prochain dossier » juste après un arrêt.
La fiche des relevés le dit maintenant. Et `main` a ajouté un réglage à
« Votre comptable » : « Tout, au fil des jours » lui montre aussi le dossier en
cours. La fiche de ce qu'il voit le dit aussi, avec une question de plus.

Puis, juste avant de pousser, le lot WhatsApp : il a mis ses fiches à jour lui
même (« SMS, e-mail ou WhatsApp »), et le contrôle des fiches est resté vert.

## La batterie, sur ton « oui »

**La première a rougi une fois, et c'était moi.** 708 sur 709 suites base : la
fiche de la franchise recopiait la phrase « TVA non applicable, art. 293 B du
CGI ». Cette phrase ne doit vivre qu'à un seul endroit, parce qu'elle change le
1er janvier 2027 ; recopiée dans une fiche, l'assistant aurait dit l'ancienne
après cette date. La fiche dit maintenant ce que la ligne fait (elle cite
l'article 293 B, le total s'appelle « Total à payer »), sans la recopier.

**La seconde est verte** : 709 sur 709 suites base, 244 sur 244 navigateur,
connexion derrière un proxy. Entre les deux, `main` a ajouté la fin
d'exercice : un dossier ne la passe plus, et la date proposée s'y arrête. La
fiche « arrêter le dossier » le dit, avec une question de plus (556).

**La troisième aussi** : 711 sur 711 suites base, 245 sur 245 navigateur,
connexion derrière un proxy. Elle a été rejouée parce que le lot WhatsApp
avait touché les mêmes fiches (devis, facture) ; dans ce cas, le contrôle
exige la batterie entière, et il a raison : deux lots écrivaient le même
fichier.

## Les fichiers

`src/lib/fiches-mode-emploi/` (comptable, entreprise, crédit d'impôt, devis,
facture, planning, paysage, chantier, réglages, fonctionnement) ;
`scripts/test-mode-emploi.ts` ; `scripts/_questions-mode-emploi.ts` ;
`docs/assistant-questions-reponses.md` (la liste des 556 questions et de ses
réponses) ; `ARCHITECTURE.md` §703.

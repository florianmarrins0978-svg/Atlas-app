# Le canal WhatsApp, comme le SMS et l'e-mail

15 décembre 2026. Ta planche : `appli/envoyer-par-whatsapp.html`. Ta consigne :
*« Je veux que tout fonctionne du premier coup. Comme avec le SMS ou le mail
envoyé. »*

## Ce qui marche maintenant

| Où | Ce que tu vois |
|---|---|
| Nouveau chantier | trois capsules : SMS, E-mail, WhatsApp |
| Devis, « Envoyer le devis » | WhatsApp s'ouvre vers son numéro, le lien du devis dans le texte |
| Devis, relance et changement de canal | « Rouvrir WhatsApp », « Plutôt par WhatsApp » |
| Fiche du client | le devis parti par WhatsApp y est rangé, comme par SMS |
| Facture et avoir | la capsule WhatsApp, et « Envoyer par WhatsApp » |
| Contrat d'entretien | « Par WhatsApp » au pied de l'envoi |
| Dates du mois (planning) | « Par WhatsApp » au pied de l'envoi |
| Fiche de chantier | « Envoyé par » SMS, E-mail ou WhatsApp, puis « Envoyer par WhatsApp » |
| Ancien IBAN, « Prévenir » | « Par SMS », « Par WhatsApp », « Par e-mail » |
| Attestation fiscale | « Par WhatsApp, comme ses factures. » |

Chaque envoi est noté en base avec le canal WhatsApp, comme les deux autres.

## Trois défauts évités avant toi

Sans ce lot, WhatsApp serait parti **vers l'adresse e-mail** du client à trois
endroits : la préparation de l'envoi du devis, la demande d'accord du planning,
et le devis complet. Le code disait « SMS, sinon e-mail ». Les deux premiers ont
chacun un test, vu rouge sur l'ancien code (« WhatsApp part vers
lemaire@exemple.fr »), vert sur le nouveau.

Et la capsule WhatsApp aurait porté le repère de l'e-mail : son repère se
devinait sur son libellé. Il se lit maintenant sur son canal.

## Trouvé en regardant les écrans

| | Corrigé |
|---|---|
| « Prévenir » (ancien IBAN) : avec trois boutons, « Envoyer par SMS » passait sur deux lignes | le bouton dit « Par SMS », comme ses voisins, et aucun libellé ne se coupe plus. Un test mesure la rangée à 390 px (rouge avant, 72 px) et à 360 px, un petit Android (rouge encore sur « Par SMS », 69 px, puis vert) |
| quatre fiches d'aide ne citaient que SMS et e-mail (ancien IBAN, avoir, client sans coordonnée) | elles citent WhatsApp |
| fiche de chantier, « Envoyé par » : sur un iPhone, WhatsApp passe à la ligne sous SMS et E-mail | laissé : la rangée était faite pour aller à la ligne, et SMS et E-mail restent à leur place |

## Fait autrement que prévu, et pourquoi

| Prévu | Fait | Pourquoi |
|---|---|---|
| lien `https://wa.me/33…` | lien `whatsapp://send?phone=33…` | `wa.me` remplace la page de Cause par celle de WhatsApp ; `whatsapp://` ouvre l'application et Cause reste là, comme avec le SMS |
| devis et facture | aussi contrat, dates du mois, fiche de chantier, ancien IBAN, attestations | ta consigne : « comme avec le SMS ou le mail » |
| `"sms" \| "email"` recopié | une seule liste, `src/lib/canal-client.ts` | une quarantaine de fichiers la recopiaient ; c'est ce qui fabriquait les trois défauts |

Le numéro part en international : 06 devient 336, et l'outre-mer prend son
indicatif (0690 devient 590690, 0692 devient 262692). Un numéro illisible :
WhatsApp s'ouvre et te demande le contact, le message prêt.

## Refusé

Ajouter « whatsapp » aux mots de l'assistant : inutile, une question sur
WhatsApp passe déjà. Retiré.

## Ce qui a été éprouvé

| | |
|---|---|
| types, lint, garde-fous du dépôt | verts |
| suites pures (canal, numéro, message, coordonnée, fiches d'aide) | vertes |
| suites base des envois, du contrat, des dates du mois, des attestations, de la fiche client | vertes |
| migration 0234 sur une base habitée sous RLS | verte, et rouge quand une table est oubliée |
| `test-envoi-whatsapp-e2e.ts`, ton chemin entier, du chantier à l'ancien IBAN | 9 sur 9 |
| 17 suites navigateur des écrans touchés | 16 du premier coup ; la dix-septième comptait une seule bascule « Plutôt par », il y en a deux désormais : corrigée, verte |
| les écrans, regardés à la largeur d'un iPhone | nouveau chantier, date du devis, facture, fiche du client, contrat, fiche de chantier, « Prévenir » |
| la batterie complète (niveau 3), sur ton « oui » | 711 sur 711 suites base, 245 sur 245 navigateur, connexion derrière un proxy, au vert |

## Pas vérifiable ici

Que WhatsApp s'ouvre vraiment sur ton iPhone. Aucun navigateur d'ici n'a
l'application : on lit l'adresse touchée pour toi.

**À essayer chez toi, une fois sur `main`** : un client avec ton numéro,
capsule WhatsApp, « Envoyer le devis ». WhatsApp doit s'ouvrir sur ta
conversation, le message prêt, puis la fiche du client doit porter le devis.

## Ce qui reste

| | Qui |
|---|---|
| l'essai sur ton iPhone (plus haut) | toi |
| « Envoyer en PDF » : une facture pas encore envoyée s'envoie avant de sortir | lot suivant |

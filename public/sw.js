// LE SERVICE WORKER DE CAUSE, et il ne fait QU'UNE chose : afficher les
// notifications sur le téléphone (sa planche du 8 décembre 2026, codée le 9).
//
// Il ne garde rien en cache : Cause n'a pas de mode hors ligne, et la fiche
// du mode d'emploi le dit (`atlas-internet`). Un cache posé ici servirait des
// écrans périmés à un artisan qui croirait voir son planning du jour.
//
// Le message arrive chiffré pour ce téléphone (`src/server/notifications/
// web-push.ts`) : { titre, corps, lien }. Le chantier et le client, jamais ce
// que le client a écrit (`messageDeLaCarte`).

self.addEventListener("push", (event) => {
  let message = null;
  try {
    message = event.data ? event.data.json() : null;
  } catch (erreur) {
    // Un message illisible s'affiche quand même, sous un titre neutre : sur
    // l'iPhone, un message reçu sans notification fait retirer l'autorisation.
    console.error("Notification illisible", erreur);
  }
  const titre = message && typeof message.titre === "string" ? message.titre : "Cause";
  const corps = message && typeof message.corps === "string" ? message.corps : "";
  // Seulement un chemin de Cause : « /… », jamais « //ailleurs ».
  const lien = message && typeof message.lien === "string" && /^\/(?!\/)/.test(message.lien) ? message.lien : "/";
  event.waitUntil(
    self.registration.showNotification(titre, {
      body: corps,
      icon: "/icones/icone-192.png",
      data: { lien },
    })
  );
});

// Toucher la notification ouvre Cause sur l'accueil, où la carte est en tête.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const lien = new URL((event.notification.data && event.notification.data.lien) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const ouverte = fenetres.find((f) => new URL(f.url).origin === self.location.origin);
      if (!ouverte) return self.clients.openWindow(lien);
      await ouverte.focus();
      if ("navigate" in ouverte) {
        try {
          await ouverte.navigate(lien);
        } catch (erreur) {
          // Une page ouverte avant ce service worker ne se laisse pas diriger :
          // elle est au premier plan, et c'est déjà ce qu'il fallait.
          console.error("Navigation refusée", erreur);
        }
      }
      return undefined;
    })()
  );
});

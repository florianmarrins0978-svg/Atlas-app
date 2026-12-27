// Le script de la planche « Reprendre son devis », lu par `composer.mjs` et
// posé dans la page après le script commun. `RP` le précède : les phrases lues
// sur chaque devis, le logo de la démo.
//
// Chaque geste qu'il prend s'arrête ici (`arreter`) : le script commun dirait
// sinon « Dans l'appli : ouvre… ».
(() => {
  const arreter = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
  // Le message passe par le script commun, son minuteur à lui : un bouton
  // caché porte la phrase, son clic remonte jusqu'à lui.
  const dire = (phrase) => {
    const b = document.createElement("button");
    b.hidden = true;
    b.dataset.dit = phrase;
    document.body.append(b);
    b.click();
    b.remove();
  };
  const sur = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  // Les interrupteurs : l'allumé et l'éteint, recopiés des vrais.
  const basculer = (bouton, oui) => {
    bouton.setAttribute("aria-checked", String(oui));
    bouton.style.backgroundColor = oui ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
    bouton.firstElementChild.style.transform = oui ? "translateX(20px)" : "none";
  };

  // Ce que la page en cases lit de « Placer mon logo » sur cette forme : le
  // logo, les phrases, le filigrane. `maj` la repeint.
  const SUR_LE_TABLEAU = { logo: { x: 352, t: 30, w: 200 }, phrases: RP.phrases["placer-tableau"], fond: false, maj: () => {} };

  // ── PLACER MON LOGO ─────────────────────────────────────────────────────
  // Toutes les phrases lues, une ligne chacune avec son interrupteur : la
  // garder ou la retirer, et la remettre. Les outils du texte (police,
  // taille, couleur) se posent sous la phrase choisie.
  document.querySelectorAll('[data-planche^="placer"]').forEach((ecran) => {
    const nom = ecran.dataset.planche;
    const page = ecran.querySelector('[data-atlas="placer-page"]');
    const k = parseFloat(page.style.height) / 841.89;
    const phrases = RP.phrases[nom];
    const auTableau = nom === "placer-tableau";
    const logo = page.querySelector('[data-atlas="placer-logo"]');
    const signaler = () => {
      if (!auTableau) return;
      SUR_LE_TABLEAU.logo = { x: parseFloat(logo.style.left) / k, t: parseFloat(logo.style.top) / k, w: parseFloat(logo.style.width) / k };
      SUR_LE_TABLEAU.maj();
    };

    // Les phrases sur la page, en texte : elles se réécrivent sous le doigt.
    page.querySelector('[data-atlas="placer-texte"]')?.remove();
    const police = (p, taille) => (p.italique ? "italic " : "") + (p.gras ? "700 " : "400 ") + taille + 'px "' + p.famille + '", Georgia, serif';
    const pieces = [];
    const poser = (p, i) => {
      const el = document.createElement("div");
      el.className = "rp-phrase";
      el.dataset.atlas = "placer-texte";
      el.dataset.rpI = String(i);
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", "La phrase " + (i + 1));
      el.textContent = p.texte;
      Object.assign(el.style, { font: police(p, p.taille * k), color: p.couleur, top: p.t * k + "px", left: (p.x ?? 0) * k + "px" });
      if (!p.visible) el.style.display = "none";
      page.append(el);
      pieces[i] = el;
    };
    phrases.forEach(poser);
    // Une phrase centrée sur son devis se centre quand la page se montre : sa
    // largeur n'existe qu'à l'écran.
    new ResizeObserver(() => {
      phrases.forEach((p, i) => {
        if (p.x == null && pieces[i].offsetWidth) {
          p.x = 595.28 / 2 - pieces[i].offsetWidth / 2 / k;
          pieces[i].style.left = p.x * k + "px";
        }
      });
      placerPoignee();
    }).observe(page);

    // Les deux onglets du vrai écran, « Le logo » et « Le texte ».
    const ongletLogo = ecran.querySelector('[data-atlas="placer-choisir-1"]');
    const ongletTexte = ecran.querySelector('[data-atlas="placer-choisir-texte"]');
    // L'allure de l'onglet pris et de l'autre, lue sur l'écran figé.
    const [pris, libre] = ongletTexte.getAttribute("aria-pressed") === "true" ? [ongletTexte, ongletLogo] : [ongletLogo, ongletTexte];
    const styleOui = pris.getAttribute("style"), styleNon = libre.getAttribute("style");
    const onglet = (surLeLogo) => {
      ongletLogo.setAttribute("style", surLeLogo ? styleOui : styleNon);
      ongletTexte.setAttribute("style", surLeLogo ? styleNon : styleOui);
      ongletLogo.setAttribute("aria-pressed", String(surLeLogo));
      ongletTexte.setAttribute("aria-pressed", String(!surLeLogo));
    };
    // La poignée du vrai écran, au coin de ce que le doigt a pris : tirée, elle
    // agrandit le logo, ou la phrase par sa taille de police (sa demande du 27
    // décembre : « comme c'est déjà le cas avec notre devis »).
    const poignee = document.createElement("span");
    poignee.className = "rp-poignee";
    poignee.setAttribute("aria-label", "Agrandir");
    page.append(poignee);
    const aide = ecran.querySelector('[data-atlas="placer-aide"]');
    let prise = null;
    const placerPoignee = () => {
      const voit = !!prise && prise.style.display !== "none" && prise.offsetWidth > 0;
      poignee.hidden = !voit;
      if (!voit) return;
      poignee.style.left = prise.offsetLeft + prise.offsetWidth + "px";
      poignee.style.top = prise.offsetTop + prise.offsetHeight + "px";
    };
    const prendre = (el) => {
      prise = el;
      [logo, ...pieces].forEach((p) => p.toggleAttribute("data-rp-pris", p === el));
      onglet(el === logo);
      placerPoignee();
      if (aide) {
        aide.textContent = el === logo ? "Glissez le logo. Tirez son coin pour l’agrandir." : "Glissez le texte. Tirez son coin pour l’agrandir.";
        aide.style.opacity = "1";
      }
    };

    // Les lignes des phrases, faites sur la vraie ligne « Un texte ».
    const modele = ecran.querySelector('[data-atlas="bascule-placer-texte"]').parentElement;
    const outils = ecran.querySelector('[data-atlas="placer-texte-valeur"]').closest(".flex-col");
    const champ = outils.querySelector("textarea");
    const lignes = [];
    const ajout = document.createElement("div");
    ajout.className = "rp-ajout-rangee";
    ajout.innerHTML = '<button type="button" class="rp-ajouter-texte">Ajouter un texte</button>';
    modele.after(ajout);
    const ligne = (p, i) => {
      const l = modele.cloneNode(true);
      l.dataset.rpLigne = String(i);
      const mot = l.querySelector("span");
      mot.classList.add("rp-mot");
      mot.textContent = p.texte;
      Object.assign(mot.style, { fontFamily: '"' + p.famille + '", Georgia, serif', fontStyle: p.italique ? "italic" : "normal", fontWeight: p.gras ? "700" : "400", color: p.couleur });
      const bouton = l.querySelector('[data-atlas="bascule-placer-texte"]');
      bouton.setAttribute("aria-label", "Garder la phrase " + (i + 1));
      basculer(bouton, p.visible);
      if (!p.visible) mot.style.opacity = "0.45";
      ajout.before(l);
      lignes[i] = l;
    };
    phrases.forEach(ligne);
    modele.remove();

    let choisie = -1;
    const choisir = (i) => {
      choisie = i;
      const p = phrases[i];
      prendre(pieces[i]);
      lignes.forEach((l, j) => {
        l.classList.toggle("rp-ligne-choisie", j === i);
        l.querySelector('[data-atlas="placer-arquer"]').hidden = j !== i;
      });
      lignes[i].after(outils);
      outils.hidden = !p.visible;
      champ.value = p.texte;
      Object.assign(champ.style, { fontFamily: '"' + p.famille + '", Georgia, serif', fontStyle: p.italique ? "italic" : "normal", fontWeight: p.gras ? "700" : "400", color: p.couleur, textAlign: p.centree ? "center" : "left" });
      // Les outils disent le style de la phrase choisie, comme dans l'appli.
      const nomPolice = outils.querySelector(".tx-nom-police");
      nomPolice.textContent = p.famille;
      nomPolice.style.fontFamily = '"' + p.famille + '"';
      outils.querySelector(".tx-nombre").textContent = String(p.taille);
      outils.querySelector(".tx-trait").style.background = p.couleur;
      const presse = (atlas, oui) => outils.querySelector('[data-atlas="' + atlas + '"]').setAttribute("aria-pressed", String(oui));
      presse("placer-texte-gras", p.gras);
      presse("placer-texte-italique", p.italique);
      presse("placer-texte-gauche", !p.centree);
      presse("placer-texte-centre", p.centree);
      presse("placer-texte-droite", false);
    };

    // Tirer le logo ou une phrase.
    page.addEventListener("pointerdown", (ev) => {
      const el = ev.target.closest('.rp-phrase, [data-atlas="placer-logo"]');
      if (!el) return;
      arreter(ev);
      if (el === logo) prendre(logo);
      else choisir(Number(el.dataset.rpI));
      const x0 = ev.clientX, y0 = ev.clientY, g0 = parseFloat(el.style.left), h0 = parseFloat(el.style.top);
      const bouger = (e) => { el.style.left = g0 + e.clientX - x0 + "px"; el.style.top = h0 + e.clientY - y0 + "px"; placerPoignee(); };
      const lacher = () => {
        removeEventListener("pointermove", bouger);
        removeEventListener("pointerup", lacher);
        if (el !== logo) {
          const p = phrases[Number(el.dataset.rpI)];
          p.x = parseFloat(el.style.left) / k;
          p.t = parseFloat(el.style.top) / k;
          // Tirée du doigt, elle n'est plus centrée : elle reste où il l'a mise.
          p.centree = false;
          choisir(Number(el.dataset.rpI));
        }
        signaler();
      };
      addEventListener("pointermove", bouger);
      addEventListener("pointerup", lacher);
    });

    // Tirer la poignée : le coin haut gauche reste, le reste grandit avec le doigt.
    poignee.addEventListener("pointerdown", (ev) => {
      arreter(ev);
      const el = prise, x0 = ev.clientX;
      if (!el) return;
      let bouger;
      if (el === logo) {
        const w0 = parseFloat(el.style.width), proportion = parseFloat(el.style.height) / w0;
        bouger = (e) => {
          const w = Math.max(30 * k, Math.min(500 * k, w0 + e.clientX - x0));
          el.style.width = w + "px";
          el.style.height = w * proportion + "px";
          placerPoignee();
        };
      } else {
        const p = phrases[Number(el.dataset.rpI)], t0 = p.taille, w0 = el.offsetWidth;
        bouger = (e) => {
          p.taille = Math.max(6, Math.min(48, Math.round((t0 * (w0 + e.clientX - x0)) / w0)));
          el.style.font = police(p, p.taille * k);
          if (p.centree) {
            p.x = 595.28 / 2 - el.offsetWidth / 2 / k;
            el.style.left = p.x * k + "px";
          }
          outils.querySelector(".tx-nombre").textContent = String(p.taille);
          placerPoignee();
        };
      }
      const lacher = () => { removeEventListener("pointermove", bouger); removeEventListener("pointerup", lacher); signaler(); };
      addEventListener("pointermove", bouger);
      addEventListener("pointerup", lacher);
    });

    ecran.addEventListener("click", (ev) => {
      if (ev.target.closest('[data-atlas="placer-choisir-1"]')) { arreter(ev); prendre(logo); return; }
      if (ev.target.closest('[data-atlas="placer-choisir-texte"]')) {
        arreter(ev);
        const i = choisie >= 0 ? choisie : phrases.findIndex((p) => p.visible);
        if (i >= 0) choisir(i);
        return;
      }
      const l = ev.target.closest("[data-rp-ligne]");
      if (l) {
        const i = Number(l.dataset.rpLigne);
        const bouton = ev.target.closest('[data-atlas="bascule-placer-texte"]');
        if (bouton) {
          // Garder ou retirer : la ligne reste, pour la remettre.
          arreter(ev);
          const p = phrases[i];
          p.visible = !p.visible;
          basculer(bouton, p.visible);
          pieces[i].style.display = p.visible ? "" : "none";
          l.querySelector(".rp-mot").style.opacity = p.visible ? "" : "0.45";
          choisir(i);
          signaler();
          return;
        }
        if (ev.target.closest(".rp-mot")) { arreter(ev); choisir(i); }
        return;
      }
      if (ev.target.closest(".rp-ajouter-texte")) {
        arreter(ev);
        const p = { texte: "Votre texte", famille: "Archivo Narrow", taille: 14, couleur: "#1c1c1a", italique: false, gras: false, centree: false, x: 40, t: 200, visible: true };
        phrases.push(p);
        poser(p, phrases.length - 1);
        ligne(p, phrases.length - 1);
        choisir(phrases.length - 1);
        champ.focus();
        champ.select();
        signaler();
      }
    });
    champ.addEventListener("input", () => {
      if (choisie < 0) return;
      const p = phrases[choisie], el = pieces[choisie];
      p.texte = el.textContent = champ.value;
      // Une phrase centrée le reste quand elle s'allonge.
      if (p.centree) {
        p.x = 595.28 / 2 - el.offsetWidth / 2 / k;
        el.style.left = p.x * k + "px";
      }
      lignes[choisie].querySelector(".rp-mot").textContent = champ.value;
      placerPoignee();
      signaler();
    });

    // Le filigrane : le logo en grand, pâle, derrière les lignes.
    const surFond = ecran.querySelector('[data-atlas="bascule-placer-fond"]');
    let fond = null;
    surFond?.addEventListener("click", (ev) => {
      const oui = surFond.getAttribute("aria-checked") !== "true";
      basculer(surFond, oui);
      // Allumé, le script commun dit ce qu'est le filigrane ; éteint, rien.
      if (oui) surFond.dataset.dit = "Le filigrane : votre logo en grand, pâle, derrière les lignes. Votre devis n’en avait pas.";
      else arreter(ev);
      if (oui) {
        const w = 360, h = w / 1.6;
        fond = document.createElement("img");
        fond.src = logo.querySelector("img").src;
        fond.alt = "";
        Object.assign(fond.style, { position: "absolute", left: ((595.28 - w) / 2) * k + "px", top: (440 - h / 2) * k + "px", width: w * k + "px", height: h * k + "px", opacity: "0.12", pointerEvents: "none" });
        page.querySelector('[data-atlas="placer-logo"]').before(fond);
      } else {
        fond?.remove();
        fond = null;
      }
      SUR_LE_TABLEAU.fond = auTableau ? oui : SUR_LE_TABLEAU.fond;
      signaler();
    });

    if (phrases.some((p) => p.visible)) choisir(phrases.findIndex((p) => p.visible));
  });

  // ── CE QUE REÇOIT SON CLIENT ────────────────────────────────────────────
  // La page de « Placer mon logo », copiée telle que le doigt l'a laissée au
  // moment de « Valider le devis » : ce qui a été retiré n'y est pas.
  const copier = (copie) => {
    const source = document.querySelector('[data-planche="' + copie.dataset.rpCopie + '"] [data-atlas="placer-page"]');
    const w = source.offsetWidth, h = source.offsetHeight;
    if (!w) return;
    const double = source.cloneNode(true);
    double.querySelectorAll("[data-rp-pris]").forEach((n) => n.removeAttribute("data-rp-pris"));
    double.querySelectorAll(".rp-poignee").forEach((n) => n.remove());
    [double, ...double.querySelectorAll("[data-atlas]")].forEach((n) => n.removeAttribute("data-atlas"));
    Object.assign(double.style, { margin: "0", width: w + "px", height: h + "px", pointerEvents: "none", transformOrigin: "0 0", boxShadow: "none" });
    copie.replaceChildren(double);
    copie.dataset.largeur = String(w);
    copie.dataset.hauteur = String(h);
    mesurer(copie);
  };
  const mesurer = (copie) => {
    const w = Number(copie.dataset.largeur), h = Number(copie.dataset.hauteur);
    if (!w || !copie.clientWidth) return;
    const s = copie.clientWidth / w;
    copie.firstElementChild.style.transform = "scale(" + s + ")";
    copie.style.height = h * s + "px";
  };
  const echelleCopie = new ResizeObserver((vus) => vus.forEach((v) => mesurer(v.target)));
  document.querySelectorAll("[data-rp-copie]").forEach((c) => echelleCopie.observe(c));
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-va]");
    const copie = b && document.querySelector('[data-planche="' + b.dataset.va + '"] [data-rp-copie]');
    if (copie) copier(copie);
  }, true);

  // ── SON TABLEAU ─────────────────────────────────────────────────────────
  // Ses demandes du 26 et du 27 décembre : l'outil comprend que son devis est
  // un tableau et combien il a de colonnes ; tout s'y modifie, les mesures et
  // les intitulés (« s'il s'est trompé sur prix hors taxe [...] qu'il puisse
  // cliquer et réécrire »), jamais les lignes du devis : elles viennent de
  // l'appli, comme la dictée et les prix fournisseurs les ont faites.
  const editeur = document.querySelector("[data-rp-editeur]");
  if (!editeur) return;
  // Les lignes du devis de la démo, telles que l'appli les compose. La faïence
  // vient d'un prix fournisseur : elle porte sa référence (sa question du 27
  // décembre, « si la réf il y a un numéro comment on fait ? ») ; le travail
  // n'en a pas, sa case reste vide.
  const LIGNES = [
    { reference: "", designation: "Main d’œuvre, 2 hommes × 2 jours", quantite: "1", unite: "u", pu: "1 120,00 €", montant: "1 120,00 €", tva: "20", ttc: "1 344,00 €" },
    { reference: "", designation: "Dépose carrelage, 8 m²", quantite: "1", unite: "u", pu: "144,00 €", montant: "144,00 €", tva: "20", ttc: "172,80 €" },
    { reference: "", designation: "Pose faïence, 8 m²", quantite: "1", unite: "u", pu: "360,00 €", montant: "360,00 €", tva: "20", ttc: "432,00 €" },
    { reference: "FAI2020", designation: "Faïence murale blanche 20 × 20", quantite: "8", unite: "m²", pu: "32,00 €", montant: "256,00 €", tva: "20", ttc: "307,20 €" },
    { reference: "", designation: "Forfait déplacement", quantite: "1", unite: "u", pu: "35,00 €", montant: "35,00 €", tva: "20", ttc: "42,00 €" },
  ];
  // Ce que chaque partie peut montrer : la donnée de l'appli, son nom dans la
  // feuille, son intitulé dans l'appli.
  const DONNEES = {
    cases: [["numero", "Le numéro", "Numéro"], ["date", "La date", "Date"], ["validite", "La validité", "Valable jusqu’au"], ["titre", "Le titre du devis", "Objet"]],
    lignes: [["reference", "La référence", "Réf."], ["designation", "La désignation", "Désignation"], ["quantite", "La quantité", "Qté"], ["unite", "L’unité", "Unité"], ["pu", "Le prix unitaire HT", "P.U. HT"], ["montant", "Le total HT", "Total HT"], ["tva", "Le taux de TVA", "TVA %"], ["ttc", "Le total TTC", "Total TTC"]],
    tva: [["base", "La base HT", "Base HT"], ["taux", "Le taux", "Taux"], ["montant", "La TVA", "TVA"]],
    totaux: [["ht", "Le total HT", "Total HT"], ["tva", "La TVA", "TVA"], ["ttc", "Le total TTC", "Total TTC"], ["acompte", "L’acompte", "Acompte"], ["mo", "Dont main d’œuvre HT", "Dont main d’œuvre"]],
  };
  const VALEURS = {
    cases: { numero: "2026-000001", date: "25/07/2026", validite: "24/08/2026", titre: "Salle de bain" },
    // Une ligne par taux : la démo n'en a qu'un.
    tva: { base: "1 915,00 €", taux: "20 %", montant: "383,00 €" },
    // L'acompte : ses 30 % des conditions, sur le total TTC.
    totaux: { ht: "1 915,00 €", tva: "383,00 €", ttc: "2 298,00 €", acompte: "689,40 €", mo: "1 120,00 €" },
  };
  // Ce qu'un devis doit porter : la dernière colonne qui le montre reste.
  // La case TVA par taux n'a rien d'obligatoire : la TVA est dans les totaux,
  // elle se retire tout entière (sa demande du 27 décembre) et se remet.
  const OBLIGATOIRES = { cases: ["numero", "date"], lignes: ["designation", "quantite", "pu", "montant"], tva: [], totaux: ["ht", "tva", "ttc"] };
  // Ce que la lecture a compris de son devis (`RP.lu`, tiré de la page
  // donnée par `composer.mjs`) : quatre parties, leurs colonnes, leurs
  // intitulés tels qu'écrits et leurs largeurs, chacune rangée sous une donnée
  // de l'appli. La place des parties et leur hauteur sont celles de l'appli.
  const G = {
    cases: { x: 38, t: 262, h: 20, min: 14, max: 40, cols: RP.lu.cases },
    lignes: { x: 26, t: 318, h: 14, min: 10, max: 26, cols: RP.lu.lignes },
    tva: { x: 26, t: 512, h: 16, min: 12, max: 30, cols: RP.lu.tva, retiree: false },
    totaux: { x: 232, t: 512, h: 24, min: 18, max: 44, cols: RP.lu.totaux },
  };
  const NOMS_DES_PARTIES = { cases: "La case", lignes: "La colonne", tva: "La colonne", totaux: "La case" };
  const BAS_DES_LIGNES = 500, MIN = 22;
  // L'échelle de la bande : un peu plus grande que la page, et une partie
  // étroite (la case TVA) s'étale sur toute la largeur pour rester lisible.
  let B = 1.15;
  const NUMERIQUES = ["quantite", "pu", "montant", "ttc", "base"];
  const classe = (d) => (NUMERIQUES.includes(d) ? "n" : ["unite", "tva", "taux"].includes(d) ? "c" : "");
  const largeur = (g) => g.cols.reduce((s, c) => s + c.l, 0);
  const valeur = (partie, c, ligne = LIGNES[0]) => (!c.d ? "" : partie === "lignes" ? ligne[c.d] : VALEURS[partie][c.d]);
  const titreAppli = (partie, d) => (DONNEES[partie].find((x) => x[0] === d) || [])[2];
  // La partie choisie, et la colonne dont la feuille est ouverte (-1 : aucune).
  let choisie = "lignes", ouverte = -1;

  const grille = (cle, avecChoix, html) => {
    const g = G[cle];
    return '<table class="rp-p rp-p-' + cle + (avecChoix && cle === choisie ? " rp-choisie" : "") + '" data-rp-grille="' + cle + '" style="left:' + g.x + "px;top:" + g.t + "px;width:" + largeur(g) + 'px"><colgroup>' +
      g.cols.map((c) => '<col style="width:' + c.l + 'px">').join("") + "</colgroup>" + html + "</table>";
  };
  // L'intitulé dont la feuille est ouverte se marque sur la page : il se voit
  // changer pendant qu'il s'écrit.
  const enTetes = (cle, avecChoix) =>
    "<tr>" + G[cle].cols.map((c, i) => "<th" + (avecChoix && cle === choisie && i === ouverte ? ' class="rp-ouverte"' : "") + ">" + sur(c.titre) + "</th>").join("") + "</tr>";
  const caseDe = (partie, c) => "<td>" + sur(valeur(partie, c)) + "</td>";
  const pageHtml = (avecChoix, sansPieces) => {
    const L = G.lignes, n = LIGNES.length;
    const reste = Math.max(8, BAS_DES_LIGNES - L.t - 22 - 6 - n * L.h);
    const vides = (h) => '<tr style="height:' + h + 'px">' + L.cols.map(() => "<td></td>").join("") + "</tr>";
    const T = SUR_LE_TABLEAU;
    let html = "";
    if (!sansPieces && T.fond) html += '<img class="rp-p" src="' + RP.logo + '" alt="" style="left:117px;top:327px;width:360px;opacity:.12">';
    if (!sansPieces) html += '<img class="rp-p" src="' + RP.logo + '" alt="" style="left:' + T.logo.x + "px;top:" + T.logo.t + "px;width:" + T.logo.w + 'px">';
    html +=
      '<div class="rp-p rp-p-titre" style="left:38px;top:150px">DEVIS</div>' +
      '<div class="rp-p rp-p-client" style="left:372px;top:160px"><b>M. Faucher</b>8 impasse du Moulin<br>Rezé</div>' +
      grille("cases", avecChoix, enTetes("cases", avecChoix) + '<tr style="height:' + G.cases.h + 'px">' + G.cases.cols.map((c) => caseDe("cases", c)).join("") + "</tr>") +
      grille("lignes", avecChoix, enTetes("lignes", avecChoix) + vides(6) +
        LIGNES.map((l) => '<tr style="height:' + L.h + 'px">' + L.cols.map((c) => '<td class="' + classe(c.d) + '">' + sur(valeur("lignes", c, l)) + "</td>").join("") + "</tr>").join("") + vides(reste)) +
      (G.tva.retiree ? "" : grille("tva", avecChoix, enTetes("tva", avecChoix) + '<tr style="height:' + G.tva.h + 'px">' + G.tva.cols.map((c) => '<td class="' + classe(c.d) + '">' + sur(valeur("tva", c)) + "</td>").join("") + "</tr>")) +
      grille("totaux", avecChoix, enTetes("totaux", avecChoix) + '<tr style="height:' + G.totaux.h + 'px">' + G.totaux.cols.map((c) => caseDe("totaux", c)).join("") + "</tr>") +
      '<div class="rp-p rp-p-notes" style="left:38px;top:590px;width:300px"><b>NOTES / CONDITIONS</b>Acompte de 30% à la signature, solde à réception des travaux.<b>MODALITÉS DE PAIEMENT</b>Paiement par virement bancaire<br>IBAN : FR76 3000 1000 0000 0000 0000 000</div>' +
      '<div class="rp-p rp-p-notes" style="left:38px;top:672px;width:300px">Devis établi par Atelier Démo. Bon pour accord précédé de la mention manuscrite, daté et signé par le client.</div>' +
      '<div class="rp-p rp-p-signature" style="left:372px;top:606px;width:196px;height:62px"></div>' +
      '<div class="rp-p rp-p-sous-signature" style="left:372px;top:673px;width:196px">Bon pour accord, signature du client</div>' +
      '<div class="rp-p rp-p-pied" style="top:766px"><div style="font-size:9.5px">10 rue des Artisans, Nantes, 02 40 00 00 00</div><div style="font-size:7px">contact@atelier-demo.fr, SIRET 123 456 789 00012</div></div>';
    if (!sansPieces) {
      T.phrases.filter((p) => p.visible).forEach((p) => {
        const place = p.centree ? "left:0;right:0;text-align:center" : "left:" + p.x + "px";
        html += '<div class="rp-p rp-p-phrase" style="' + place + ";top:" + p.t + "px;font:" + (p.italique ? "italic " : "") + (p.gras ? "700 " : "400 ") + p.taille + 'px &quot;' + p.famille + '&quot;, Georgia, serif;color:' + p.couleur + '">' + sur(p.texte) + "</div>";
      });
    }
    return html;
  };

  const pageDeLEditeur = editeur.querySelector("[data-rp-page]");
  const autresPages = [...document.querySelectorAll("[data-rp-page-finale], [data-rp-page-mini]")];
  const fondDuPlacer = document.querySelector("[data-rp-page-placer]");
  const peindre = () => {
    pageDeLEditeur.innerHTML = pageHtml(true, false);
    autresPages.forEach((p) => (p.innerHTML = pageHtml(false, false)));
    if (fondDuPlacer) fondDuPlacer.innerHTML = pageHtml(false, true);
  };
  SUR_LE_TABLEAU.maj = peindre;
  // La page se dessine à sa taille de papier et se réduit à sa boîte, mesurée
  // quand l'état devient visible.
  const echelle = new ResizeObserver((vus) => vus.forEach((v) => v.target.firstElementChild.style.setProperty("--s", v.contentRect.width / 595)));
  document.querySelectorAll(".rp-feuille").forEach((f) => echelle.observe(f));

  // La bande : la partie choisie en grand, ses intitulés, ses traits, sa barre.
  const bande = editeur.querySelector("[data-rp-bande]");
  const boutonAjouter = editeur.querySelector("[data-rp-ajouter]");
  const boutonPartie = editeur.querySelector("[data-rp-retirer-partie]");
  const hauteurDuModele = () => Math.max(32, G[choisie].h * 2.6);
  const majMesures = () => {
    const g = G[choisie];
    bande.querySelectorAll("col").forEach((c, i) => (c.style.width = g.cols[i].l * B + "px"));
    bande.style.width = bande.querySelector("table").style.width = largeur(g) * B + "px";
    let x = 0;
    bande.querySelectorAll(".rp-trait").forEach((t, i) => { x += g.cols[i].l; t.style.left = x * B + "px"; });
    bande.querySelector("tr.rp-modele").style.height = hauteurDuModele() + "px";
    bande.querySelector(".rp-hauteur").style.top = 50 + hauteurDuModele() + "px";
    peindre();
  };
  const dessinerLaBande = () => {
    const g = G[choisie];
    B = Math.max(1.15, (bande.parentElement.clientWidth - 2) / largeur(g));
    bande.innerHTML =
      "<table><colgroup>" + g.cols.map(() => "<col>").join("") + "</colgroup><tr>" +
      g.cols.map((c, i) => '<th data-rp-col="' + i + '"><span>' + sur(c.titre) + "</span></th>").join("") +
      '</tr><tr class="rp-modele">' + g.cols.map((c) => '<td class="' + classe(c.d) + (c.d ? "" : " vide") + '">' + sur(valeur(choisie, c)) + "</td>").join("") + "</tr></table>" +
      g.cols.slice(0, -1).map((c, i) => '<div class="rp-trait" data-rp-trait="' + i + '" aria-label="Le trait entre ' + sur(c.titre) + " et " + sur(g.cols[i + 1].titre) + '"></div>').join("") +
      '<div class="rp-hauteur" aria-label="La hauteur"></div>';
    editeur.querySelectorAll("[data-rp-choisir]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rpChoisir === choisie)));
    boutonAjouter.textContent = choisie === "lignes" || choisie === "tva" ? "Ajouter une colonne" : "Ajouter une case";
    // La case TVA retirée : sa bande pâlit, seul « Remettre » la touche.
    const retiree = choisie === "tva" && G.tva.retiree;
    bande.classList.toggle("retiree", retiree);
    boutonAjouter.hidden = retiree;
    boutonPartie.hidden = choisie !== "tva";
    boutonPartie.textContent = retiree ? "Remettre la case TVA" : "Retirer la case TVA";
    boutonPartie.classList.toggle("rp-retirer", !retiree);
    majMesures();
  };
  const choisir = (cle) => {
    choisie = cle;
    bande.parentElement.scrollLeft = 0;
    dessinerLaBande();
  };

  bande.addEventListener("pointerdown", (ev) => {
    const trait = ev.target.closest(".rp-trait");
    const hauteur = ev.target.closest(".rp-hauteur");
    if (!trait && !hauteur) return;
    arreter(ev);
    const g = G[choisie], x0 = ev.clientX, y0 = ev.clientY;
    let bouger;
    if (trait) {
      // La colonne de gauche prend ce que sa voisine cède : la largeur de la
      // partie ne change pas.
      const i = Number(trait.dataset.rpTrait), a0 = g.cols[i].l, b0 = g.cols[i + 1].l;
      trait.classList.add("tire");
      bouger = (e) => {
        const d = Math.max(MIN - a0, Math.min(b0 - MIN, (e.clientX - x0) / B));
        g.cols[i].l = Math.round(a0 + d);
        g.cols[i + 1].l = a0 + b0 - g.cols[i].l;
        majMesures();
      };
    } else {
      const h0 = g.h;
      bouger = (e) => { g.h = Math.max(g.min, Math.min(g.max, Math.round(h0 + (e.clientY - y0) / 2.6))); majMesures(); };
    }
    const lacher = () => { trait?.classList.remove("tire"); removeEventListener("pointermove", bouger); removeEventListener("pointerup", lacher); };
    addEventListener("pointermove", bouger);
    addEventListener("pointerup", lacher);
  });

  // La feuille d'une colonne : son intitulé, ce qu'elle montre, la retirer.
  const voile = editeur.querySelector("[data-rp-voile]");
  const titreDeLaFeuille = editeur.querySelector("[data-rp-feuille-titre]");
  const champ = editeur.querySelector("[data-rp-titre]");
  const remettre = editeur.querySelector("[data-rp-remettre]");
  const donnees = editeur.querySelector("[data-rp-donnees]");
  const retirer = editeur.querySelector("[data-rp-retirer]");
  let titreAvant = "";
  const derniereObligatoire = (d) => OBLIGATOIRES[choisie].includes(d) && G[choisie].cols.filter((c) => c.d === d).length === 1;
  const majRemettre = () => {
    const c = G[choisie].cols[ouverte];
    const t = c.d && titreAppli(choisie, c.d);
    remettre.hidden = !t || c.titre === t;
    if (t) remettre.textContent = "Remettre « " + t + " »";
  };
  const ouvrir = (i) => {
    ouverte = i;
    const c = G[choisie].cols[i];
    titreAvant = c.titre;
    titreDeLaFeuille.textContent = NOMS_DES_PARTIES[choisie];
    retirer.textContent = "Retirer " + NOMS_DES_PARTIES[choisie].toLowerCase();
    champ.value = c.titre;
    donnees.innerHTML =
      DONNEES[choisie].map(([cle, nom]) => '<button type="button" data-rp-donnee="' + cle + '" aria-pressed="' + (c.d === cle) + '">' + nom + "</button>").join("") +
      '<button type="button" data-rp-donnee="" aria-pressed="' + !c.d + '">Rien<small>case vide</small></button>';
    majRemettre();
    voile.hidden = false;
    peindre();
    // La page remonte au-dessus de la feuille : ce qui change reste en vue.
    pageDeLEditeur.parentElement.scrollIntoView({ block: "start" });
  };
  const fermer = () => {
    const c = G[choisie].cols[ouverte];
    // Un intitulé vide ne s'imprime pas : celui d'avant revient.
    if (c && !c.titre.trim()) c.titre = titreAvant;
    voile.hidden = true;
    ouverte = -1;
    dessinerLaBande();
  };
  editeur.addEventListener("click", (ev) => {
    const nom = ev.target.closest("[data-rp-choisir]");
    const surLaPage = ev.target.closest("[data-rp-page] [data-rp-grille]");
    if (nom || surLaPage) {
      arreter(ev);
      choisir(nom ? nom.dataset.rpChoisir : surLaPage.dataset.rpGrille);
      // Un intitulé touché sur la page s'ouvre aussi : il se réécrit là où il se lit.
      const intitule = surLaPage && ev.target.closest("th");
      if (intitule) ouvrir(intitule.cellIndex);
      return;
    }
    const th = ev.target.closest("[data-rp-col]");
    if (th) { arreter(ev); ouvrir(Number(th.dataset.rpCol)); return; }
    const d = ev.target.closest("[data-rp-donnee]");
    if (d) {
      arreter(ev);
      const c = G[choisie].cols[ouverte], neuve = d.dataset.rpDonnee || null;
      if (c.d !== neuve && derniereObligatoire(c.d)) { dire("Obligatoire sur un devis : elle reste."); return; }
      c.d = neuve;
      donnees.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === d)));
      majRemettre();
      peindre();
      return;
    }
    if (ev.target.closest("[data-rp-remettre]")) {
      arreter(ev);
      const c = G[choisie].cols[ouverte];
      c.titre = champ.value = titreAppli(choisie, c.d);
      majRemettre();
      peindre();
      return;
    }
    if (ev.target.closest("[data-rp-ok]")) { arreter(ev); fermer(); return; }
    if (ev.target.closest("[data-rp-retirer-partie]")) {
      arreter(ev);
      G.tva.retiree = !G.tva.retiree;
      dessinerLaBande();
      return;
    }
    if (ev.target.closest("[data-rp-retirer]")) {
      arreter(ev);
      const g = G[choisie], c = g.cols[ouverte];
      if (derniereObligatoire(c.d)) { dire("Obligatoire sur un devis : elle reste."); return; }
      if (g.cols.length < 2) { dire(choisie === "tva" ? "Pour l’enlever, retirez la case TVA." : "La dernière reste."); return; }
      g.cols.splice(ouverte, 1);
      g.cols.reduce((a, x) => (x.l > a.l ? x : a)).l += c.l;
      voile.hidden = true;
      ouverte = -1;
      dessinerLaBande();
      return;
    }
    if (ev.target.closest("[data-rp-ajouter]")) {
      arreter(ev);
      const g = G[choisie];
      const libre = DONNEES[choisie].find(([cle]) => !g.cols.some((c) => c.d === cle));
      const large = g.cols.reduce((a, x) => (x.l > a.l ? x : a));
      const l = Math.min(56, large.l - MIN);
      large.l -= l;
      g.cols.push({ titre: libre ? libre[2] : "Nouvelle", d: libre ? libre[0] : null, l });
      dessinerLaBande();
      bande.parentElement.scrollLeft = bande.parentElement.scrollWidth;
      ouvrir(g.cols.length - 1);
      return;
    }
    if (ev.target === voile) { arreter(ev); fermer(); }
  });
  champ.addEventListener("input", () => {
    G[choisie].cols[ouverte].titre = champ.value;
    majRemettre();
    peindre();
  });

  dessinerLaBande();
})();

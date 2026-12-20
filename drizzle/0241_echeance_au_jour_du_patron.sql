-- L'ANNÉE D'UNE PIÈCE SE COMPTE CHEZ LE PATRON — la base suit l'écran.
--
-- `echeance_de_conservation` (0210) lisait l'année d'une pièce en temps
-- universel. Une facture émise le 1er janvier à 0 h 30, heure de Paris, est
-- encore le 31 décembre en UTC : son terme reculait d'un an, et l'archive d'un
-- compte fermé pouvait partir avant que la loi le permette. Trouvé le 20
-- décembre 2026, en relisant les années tirées d'un instant
-- (`src/lib/conservation.ts`, qui lit désormais par `moisDuPatron`).
--
-- Une date sans heure (`date_emission`, `date_paiement`), passée en
-- `timestamptz` sous le fuseau de la session, tombe à minuit de ce jour-là, et
-- garde son année à Paris : rien ne change pour elle.
--
-- Le terme ne peut que reculer d'un an vers plus tard, jamais avancer : la
-- garde `refuser_archive_effacee_trop_tot` ne refuse que davantage. Aucune
-- ligne n'est lue ni réécrite, et le fichier se rejoue sans rien changer.
CREATE OR REPLACE FUNCTION echeance_de_conservation(p_depuis timestamptz) RETURNS date
  LANGUAGE sql IMMUTABLE AS $$
  SELECT make_date(extract(year FROM (p_depuis AT TIME ZONE 'Europe/Paris'))::int + 11, 12, 31);
$$;

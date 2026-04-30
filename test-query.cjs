const db = require('better-sqlite3')('clinic.db');
try {
  const query = `SELECT
          m.nom,
          COALESCE(m.forme, '') as forme,
          COALESCE(m.dosage, '') as posologie,
          COALESCE(m.presentation, m.unite_detail, '') as unite,
          COALESCE(m.prix_labo, m.prix_achat_reference, 0) as prix_labo,
          COALESCE(m.prix_vente_defaut, 0) as prix_cmmi,
          COALESCE((SELECT SUM(CASE WHEN sm.type_mouvement = 'entree' THEN sm.quantite_unites_equivalent ELSE -sm.quantite_unites_equivalent END) FROM stock_mouvements sm WHERE sm.medicament_id = m.id), 0) as restant,
          SUM(vi.quantite) as qte_vendu,
          SUM(vi.quantite * vi.prix_unitaire) as montant
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN medicaments m ON vi.medicament_id = m.id
        WHERE date(v.date_vente) = ? AND v.statut != 'annulee'
        GROUP BY m.id
        ORDER BY m.nom`;
  console.log(db.prepare(query).all('2026-04-12'));
} catch(e) {
  console.error("SQL ERROR:", e.message);
}

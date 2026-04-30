import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Download, Activity } from 'lucide-react';
import { clinicApi } from '../services/api.service';
import type { VenteHistoriqueLigne } from '../types/clinic';

export const SalesHistory: React.FC = () => {
  const { data: sales, isLoading, error } = useQuery<VenteHistoriqueLigne[]>({
    queryKey: ['sales-history'],
    queryFn: () => clinicApi.getVentesHistorique(),
  });

  const exportToCSV = () => {
    if (!sales || sales.length === 0) return;
    const headers = ['Date', 'Produit', 'Quantité', 'Prix Unitaire', 'Total', 'Stock Restant'];
    const rows = sales.map(s => [
      new Date(s.date_vente).toLocaleDateString('fr-FR'),
      `"${s.medicament_nom}"`,
      s.quantite_journaliere || s.quantite,
      s.prix_unitaire,
      s.montant_total_vendu_ar || s.montant_ligne,
      s.reste_en_vente ?? 0,
    ]);
    const csv = "\uFEFF" + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ventes_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-3 py-10 text-text-secondary">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-accent border-t-transparent" />
        <span className="text-sm">Chargement de l'historique…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/5 px-4 py-6 text-sm text-rose-300">
        <AlertCircle className="h-5 w-5 shrink-0" />
        Impossible de charger l'historique des ventes.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* En-tête avec compteur et export */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-text-secondary">
          <Activity className="h-4 w-4 text-brand-accent" />
          <span className="text-xs font-medium">{sales?.length ?? 0} ligne(s) récente(s)</span>
        </div>
        <button
          id="btn-export-sales"
          onClick={exportToCSV}
          className="flex items-center gap-1.5 rounded-lg border border-brand-border/50 px-3 py-1 text-xs font-medium text-text-secondary transition hover:text-brand-accent hover:border-brand-accent/40"
        >
          <Download className="h-3 w-3" /> Exporter CSV
        </button>
      </div>

      {/* Tableau */}
      <div className="max-h-[400px] overflow-auto rounded-lg border border-brand-border/30">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-brand-secondary/95 backdrop-blur-sm">
            <tr className="border-b border-brand-border/40">
              <th className="py-2.5 px-3 text-left text-xs font-semibold text-text-secondary">Date</th>
              <th className="py-2.5 px-3 text-left text-xs font-semibold text-text-secondary">Produit</th>
              <th className="py-2.5 px-3 text-center text-xs font-semibold text-text-secondary">Qté</th>
              <th className="py-2.5 px-3 text-right text-xs font-semibold text-text-secondary">PU (Ar)</th>
              <th className="py-2.5 px-3 text-right text-xs font-semibold text-text-secondary">Total (Ar)</th>
              <th className="py-2.5 px-3 text-center text-xs font-semibold text-text-secondary">Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border/15">
            {sales?.map((sale) => (
              <tr key={sale.id} className="group hover:bg-brand-accent/[0.03] transition-colors">
                <td className="py-2 px-3 font-mono text-xs text-text-secondary whitespace-nowrap">
                  {new Date(sale.date_vente).toLocaleDateString('fr-FR')}
                </td>
                <td className="py-2 px-3 font-medium text-text-primary text-sm">
                  {sale.medicament_nom}
                </td>
                <td className="py-2 px-3 text-center font-mono text-text-primary">
                  {sale.quantite_journaliere || sale.quantite}
                </td>
                <td className="py-2 px-3 text-right font-mono text-xs text-text-secondary">
                  {Number(sale.prix_unitaire).toLocaleString('fr-FR')}
                </td>
                <td className="py-2 px-3 text-right font-mono font-semibold text-text-primary">
                  {Number(sale.montant_total_vendu_ar || sale.montant_ligne).toLocaleString('fr-FR')}
                </td>
                <td className="py-2 px-3 text-center">
                  <span className={`font-mono text-xs font-semibold ${
                    sale.reste_en_vente < 10 ? 'text-rose-400' : 'text-emerald-400'
                  }`}>
                    {sale.reste_en_vente ?? 0}
                  </span>
                </td>
              </tr>
            ))}
            {sales?.length === 0 && (
              <tr>
                <td colSpan={6} className="py-12 text-center text-sm text-text-secondary/50 italic">
                  Aucune donnée de vente disponible.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

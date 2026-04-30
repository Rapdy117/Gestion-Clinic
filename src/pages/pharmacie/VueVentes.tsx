import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../../services/api.service';
import { VenteJourLigne } from '../../types/clinic';
import { MetricCard } from '../../components/ui/MetricCard';
import { cn } from '../../lib/utils';
import { Package, DollarSign, AlertTriangle, Activity } from 'lucide-react';

type Props = {
  date: string;
  selMed: string | null;
  onMed: (nom: string) => void;
};

const ar = (n: number) =>
  Number.isFinite(n) && n > 0
    ? `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar`
    : '—';

const COLS = 'grid-cols-[2fr_1fr_0.8fr_0.8fr_0.8fr_1fr_1fr_0.8fr]';

const HEADERS = [
  'Médicament',
  'Forme / Posologie',
  'Stock init.',
  'Sortie',
  'Restant',
  'Prix Labo',
  'Prix CMMI',
  'Vendu (Ar)',
];

export const VueVentes = ({ date, selMed, onMed }: Props) => {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['ventes-jour', date],
    queryFn: () => clinicApi.getVentesJour(date),
    enabled: !!date,
    staleTime: 30_000,
  });

  const totalMontant = rows.reduce((s, r) => s + r.montant, 0);
  const nbVendus = rows.filter((r) => r.qte_vendu > 0).length;
  const dividendes = Math.round(totalMontant * 0.206);
  const alertes = rows.filter((r) => r.restant <= 1).length;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col h-full bg-brand-bg/30">
      {/* Métriques */}
      <div className="flex shrink-0 gap-2 border-b border-brand-border p-3">
        <MetricCard icon={DollarSign} label="Total vendu jour" value={ar(totalMontant)} tone="cyan" />
        <MetricCard icon={Package} label="Médicaments vendus" value={`${nbVendus} / ${rows.length}`} tone="emerald" />
        <MetricCard icon={Activity} label="Dividendes estimés" value={ar(dividendes)} tone="blue" />
        <MetricCard icon={AlertTriangle} label="Stock alertes" value={alertes} tone="amber" />
      </div>

      {/* En-tête tableau */}
      <div className={cn('grid shrink-0 border-b border-brand-border bg-black/40 px-3 py-1.5', COLS)}>
        {HEADERS.map((h) => (
          <span key={h} className="font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            {h}
          </span>
        ))}
      </div>

      {/* Lignes */}
      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-track-transparent scrollbar-thumb-brand-border hover:scrollbar-thumb-brand-accent/50">
        {isLoading && (
          <div className="flex h-full items-center justify-center font-mono text-[10px] text-text-secondary">
            Chargement…
          </div>
        )}
        {!isLoading && rows.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 opacity-40">
            <span className="text-3xl">💊</span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-text-secondary">
              Aucune vente ce jour
            </span>
          </div>
        )}
        {rows.map((r: VenteJourLigne) => {
          const isAlerte = r.restant <= 1;
          const isVendu = r.qte_vendu > 0;
          const isSel = selMed === r.nom;
          return (
            <div
              key={r.nom}
              onClick={() => onMed(r.nom)}
              className={cn(
                'grid cursor-pointer border-b border-white/[0.04] px-3 py-2 transition-colors hover:bg-brand-accent/[0.04]',
                COLS,
                isSel && 'bg-brand-accent/[0.07]'
              )}
              style={{
                borderLeft: `3px solid ${
                  isAlerte ? '#ef4444' : isVendu ? '#10b981' : 'rgba(30,41,59,1)'
                }`,
              }}
            >
              <div>
                <div className={cn('font-semibold text-[12px]', isSel ? 'text-brand-accent' : 'text-text-primary')}>
                  {r.nom}
                </div>
                <div className="font-mono text-[9px] text-text-secondary">{r.unite}</div>
              </div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {r.forme} · {r.posologie}
              </div>
              <div className="self-center font-mono text-[12px] font-medium text-text-primary">
                {r.stock_init}
              </div>
              <div
                className={cn(
                  'self-center font-mono text-[12px] font-medium',
                  r.sortie > 0 ? 'text-amber-400' : 'text-text-secondary'
                )}
              >
                {r.sortie}
              </div>
              <div
                className={cn(
                  'self-center font-mono text-[12px] font-bold',
                  r.restant <= 0
                    ? 'text-rose-400'
                    : r.restant <= 1
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                )}
              >
                {r.restant}
              </div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {r.prix_labo.toLocaleString('fr-FR')} Ar
              </div>
              <div className="self-center font-mono text-[10px] text-brand-accent">
                {r.prix_cmmi.toLocaleString('fr-FR')} Ar
              </div>
              <div
                className={cn(
                  'self-center font-mono text-[12px] font-bold',
                  r.montant > 0 ? 'text-brand-accent' : 'text-text-secondary'
                )}
              >
                {r.montant > 0 ? r.montant.toLocaleString('fr-FR') : '—'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-between border-t border-brand-border bg-brand-secondary px-3 py-2">
        <span className="font-mono text-[8px] text-text-secondary">
          {rows.length} médicaments · {date}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded border border-brand-border px-3 py-1 font-mono text-[8px] uppercase text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Exporter
          </button>
          <button
            type="button"
            className="rounded border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[8px] uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]"
          >
            + Nouvelle vente
          </button>
        </div>
      </div>
    </div>
  );
};

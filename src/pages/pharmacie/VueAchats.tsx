import { useState } from 'react';
import { Purchase } from '../../types/clinic';
import { MetricCard } from '../../components/ui/MetricCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MiniBarChart } from './MiniBarChart';
import { cn } from '../../lib/utils';
import { ShoppingCart, ClipboardList, BarChart2, Calendar } from 'lucide-react';

type Props = {
  purchases: Purchase[];
  isLoading: boolean;
};

const COLS = 'grid-cols-[1fr_1.5fr_0.8fr_1fr_0.8fr]';
const HEADERS = ['Date', 'Code bon', 'Nb articles', 'Montant total', 'Statut'];

const ar = (n: number) =>
  Number.isFinite(n) ? `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar` : '0 Ar';

export const VueAchats = ({ purchases, isLoading }: Props) => {
  const [selId, setSelId] = useState<number | null>(null);

  const total = purchases.reduce((s, p) => s + (p.montant_total ?? 0), 0);
  const moy = purchases.length > 0 ? Math.round(total / purchases.length) : 0;
  const lastPurchase = purchases.at(-1);
  const barData = purchases.map((p) => p.montant_total ?? 0);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col h-full bg-brand-bg/30">
      {/* Métriques */}
      <div className="flex shrink-0 gap-2 border-b border-brand-border p-3">
        <MetricCard icon={ShoppingCart} label="Total achats" value={`${(total / 1000).toFixed(0)}K Ar`} tone="cyan" />
        <MetricCard icon={ClipboardList} label="Bons d'achat" value={purchases.length} tone="blue" />
        <MetricCard icon={BarChart2} label="Moy. par bon" value={`${(moy / 1000).toFixed(0)}K Ar`} tone="emerald" />
        <MetricCard
          icon={Calendar}
          label="Dernier achat"
          value={lastPurchase ? new Date(lastPurchase.date_achat).toLocaleDateString('fr-FR') : '—'}
          tone="amber"
        />
      </div>

      {/* Mini bar chart */}
      {barData.length > 0 && (
        <div className="shrink-0 border-b border-brand-border px-3 py-2">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            Volume achats par bon
          </div>
          <MiniBarChart data={barData} color="#a78bfa" height={48} />
          <div className="mt-1 flex justify-between">
            {purchases.map((p) => (
              <span key={p.id} className="font-mono text-[7px] text-text-secondary">
                {new Date(p.date_achat).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
              </span>
            ))}
          </div>
        </div>
      )}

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
        {purchases.map((p) => (
          <div
            key={p.id}
            onClick={() => setSelId(p.id)}
            className={cn(
              'grid cursor-pointer border-b border-white/[0.04] px-3 py-2.5 transition-colors hover:bg-brand-accent/[0.04]',
              COLS,
              selId === p.id && 'bg-brand-accent/[0.05]'
            )}
            style={{
              borderLeft: `3px solid ${selId === p.id ? '#00f2ff' : '#a78bfa'}`,
            }}
          >
            <div className="self-center font-mono text-[11px] font-semibold text-text-primary">
              {new Date(p.date_achat).toLocaleDateString('fr-FR')}
            </div>
            <div className="self-center font-mono text-[10px] text-text-secondary">
              {p.reference_document ?? `BON-${p.id}`}
            </div>
            <div className="self-center font-mono text-[12px] font-bold text-purple-400">
              {p.lignes_count ?? '—'}
            </div>
            <div className="self-center font-mono text-[12px] font-bold text-brand-accent">
              {ar(p.montant_total ?? 0)}
            </div>
            <div className="self-center">
              <StatusBadge value={p.statut} />
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-between border-t border-brand-border bg-brand-secondary px-3 py-2">
        <span className="font-mono text-[8px] text-text-secondary">
          {purchases.length} bons
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded border border-brand-border px-3 py-1 font-mono text-[8px] uppercase text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Voir détail
          </button>
          <button
            type="button"
            className="rounded border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[8px] uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]"
          >
            + Nouveau bon
          </button>
        </div>
      </div>
    </div>
  );
};

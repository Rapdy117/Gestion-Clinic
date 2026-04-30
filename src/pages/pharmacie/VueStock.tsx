import { Medicament } from '../../types/clinic';
import { MetricCard } from '../../components/ui/MetricCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { cn } from '../../lib/utils';
import { Package, AlertTriangle, Gem, CircleX } from 'lucide-react';

type Props = {
  medicaments: Medicament[];
  stockFilter: string;
  selMed: string | null;
  onMed: (nom: string) => void;
};

const COLS = 'grid-cols-[2fr_1.2fr_0.8fr_0.8fr_1fr_1fr_0.8fr]';
const HEADERS = ['Médicament', 'Forme', 'Stock actuel', 'Seuil alerte', 'Prix Labo', 'Prix CMMI', 'Statut'];

const getStatut = (m: Medicament): 'rupture' | 'alerte' | 'ok' => {
  const stock = m.stock_disponible ?? m.stock_actuel ?? 0;
  if (stock <= 0) return 'rupture';
  if (stock <= (m.seuil_alerte_unites ?? 0)) return 'alerte';
  return 'ok';
};

const STATUT_BADGE: Record<string, string> = {
  rupture: 'critique',
  alerte: 'warning',
  ok: 'created',
};

export const VueStock = ({ medicaments, stockFilter, selMed, onMed }: Props) => {
  const filtered = medicaments.filter((m) => {
    const s = getStatut(m);
    if (stockFilter === 'rupture') return s === 'rupture';
    if (stockFilter === 'alerte') return s !== 'ok';
    return true;
  });

  const nbOk = medicaments.filter((m) => (m.stock_disponible ?? m.stock_actuel ?? 0) > 0).length;
  const nbAlerte = medicaments.filter((m) => getStatut(m) !== 'ok').length;
  const nbRupture = medicaments.filter((m) => getStatut(m) === 'rupture').length;
  const valeurTotale = medicaments.reduce(
    (s, m) => s + (m.stock_disponible ?? m.stock_actuel ?? 0) * (m.prix_achat_reference ?? 0),
    0
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col h-full bg-brand-bg/30">
      {/* Métriques */}
      <div className="flex shrink-0 gap-2 border-b border-brand-border p-3">
        <MetricCard icon={Package} label="En stock" value={nbOk} tone="emerald" />
        <MetricCard icon={AlertTriangle} label="Alerte / rupture" value={nbAlerte} tone="amber" />
        <MetricCard icon={Gem} label="Valeur totale" value={`${(valeurTotale / 1000).toFixed(0)}K Ar`} tone="cyan" />
        <MetricCard icon={CircleX} label="Ruptures" value={nbRupture} tone="rose" />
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
        {filtered.map((m) => {
          const statut = getStatut(m);
          const stock = m.stock_disponible ?? m.stock_actuel ?? 0;
          const seuil = m.seuil_alerte_unites ?? 0;
          const pct = Math.min(100, (stock / Math.max(seuil * 3, 1)) * 100);
          const isSel = selMed === m.nom;

          return (
            <div
              key={m.id}
              onClick={() => onMed(m.nom)}
              className={cn(
                'grid cursor-pointer border-b border-white/[0.04] px-3 py-2 transition-colors hover:bg-brand-accent/[0.04]',
                COLS,
                isSel && 'bg-brand-accent/[0.07]'
              )}
              style={{
                borderLeft: `3px solid ${
                  statut === 'rupture' ? '#ef4444' : statut === 'alerte' ? '#f59e0b' : '#10b981'
                }`,
              }}
            >
              <div>
                <div className={cn('text-[12px] font-semibold', isSel ? 'text-brand-accent' : 'text-text-primary')}>
                  {m.nom}
                </div>
                <div className="mt-1 h-1 rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${pct}%`,
                      background:
                        statut === 'rupture' ? '#ef4444' : statut === 'alerte' ? '#f59e0b' : '#10b981',
                    }}
                  />
                </div>
              </div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {m.forme ?? '—'}
              </div>
              <div
                className={cn(
                  'self-center font-mono text-sm font-bold',
                  statut === 'rupture'
                    ? 'text-rose-400'
                    : statut === 'alerte'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                )}
              >
                {stock}
              </div>
              <div className="self-center font-mono text-[12px] text-text-secondary">{seuil}</div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {(m.prix_achat_reference ?? 0).toLocaleString('fr-FR')} Ar
              </div>
              <div className="self-center font-mono text-[10px] text-brand-accent">
                {(m.prix_vente_defaut ?? 0).toLocaleString('fr-FR')} Ar
              </div>
              <div className="self-center">
                <StatusBadge value={STATUT_BADGE[statut]} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-between border-t border-brand-border bg-brand-secondary px-3 py-2">
        <span className="font-mono text-[8px] text-text-secondary">
          {filtered.length} médicaments · dernier sync {new Date().toLocaleDateString('fr-FR')}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded border border-brand-border px-3 py-1 font-mono text-[8px] uppercase text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Exporter CSV
          </button>
          <button
            type="button"
            className="rounded border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[8px] uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]"
          >
            + Ajuster stock
          </button>
        </div>
      </div>
    </div>
  );
};

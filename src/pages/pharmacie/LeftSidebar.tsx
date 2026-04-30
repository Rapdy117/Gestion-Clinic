import { Purchase, Medicament } from '../../types/clinic';

type Tab = 'ventes' | 'stock' | 'achats';

type Props = {
  tab: Tab;
  dates?: string[];
  selDate?: string;
  onDate?: (d: string) => void;
  stockFilter?: string;
  onStockFilter?: (f: string) => void;
  medicaments?: Medicament[];
  dateFrom?: string;
  dateTo?: string;
  onDateFrom?: (d: string) => void;
  onDateTo?: (d: string) => void;
  purchases?: Purchase[];
};

const fmt = (d: string) => {
  const [, m, j] = d.split('-');
  return `${j}/${m}`;
};

export const LeftSidebar = ({
  tab,
  dates = [],
  selDate,
  onDate,
  stockFilter = 'tous',
  onStockFilter,
  medicaments = [],
  dateFrom = '',
  dateTo = '',
  onDateFrom,
  onDateTo,
  purchases = [],
}: Props) => {
  if (tab === 'stock') {
    const ruptures = medicaments.filter(
      (m) => (m.stock_disponible ?? m.stock_actuel ?? 0) <= 0
    ).length;
    const alertes = medicaments.filter((m) => {
      const s = m.stock_disponible ?? m.stock_actuel ?? 0;
      return s > 0 && s <= (m.seuil_alerte_unites ?? 0);
    }).length;
    const valeurTotale = medicaments.reduce(
      (s, m) => s + (m.stock_disponible ?? m.stock_actuel ?? 0) * (m.prix_achat_reference ?? 0),
      0
    );

    return (
      <div className="flex w-48 shrink-0 flex-col border-r border-brand-border bg-brand-secondary">
        <div className="border-b border-brand-border p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-brand-accent">
            État du stock
          </div>
          <div className="mb-2 rounded-md border border-brand-border bg-brand-bg p-2">
            <div className="font-mono text-[8px] text-text-secondary">Valeur totale</div>
            <div className="font-mono text-base font-bold text-brand-accent">
              {(valeurTotale / 1000).toFixed(0)}K Ar
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-md border border-rose-500/20 bg-rose-500/10 p-2 text-center">
              <div className="font-mono text-lg font-bold text-rose-400">{ruptures}</div>
              <div className="font-mono text-[7px] text-rose-400">Ruptures</div>
            </div>
            <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-2 text-center">
              <div className="font-mono text-lg font-bold text-amber-400">{alertes}</div>
              <div className="font-mono text-[7px] text-amber-400">Alertes</div>
            </div>
          </div>
        </div>
        <div className="p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            Filtres
          </div>
          <select
            className="w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={stockFilter}
            onChange={(e) => onStockFilter?.(e.target.value)}
          >
            <option value="tous">Tous les médicaments</option>
            <option value="alerte">⚠ En alerte</option>
            <option value="rupture">🔴 Rupture</option>
          </select>
        </div>
      </div>
    );
  }

  if (tab === 'achats') {
    const total = purchases.reduce((s, p) => s + (p.montant_total ?? 0), 0);

    return (
      <div className="flex w-48 shrink-0 flex-col border-r border-brand-border bg-brand-secondary">
        <div className="border-b border-brand-border p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-brand-accent">
            Résumé achats
          </div>
          <div className="mb-2 rounded-md border border-brand-border bg-brand-bg p-2">
            <div className="font-mono text-[8px] text-text-secondary">Total</div>
            <div className="font-mono text-base font-bold text-brand-accent">
              {(total / 1000).toFixed(0)}K Ar
            </div>
          </div>
          <div className="rounded-md border border-brand-border bg-brand-bg p-2">
            <div className="font-mono text-[8px] text-text-secondary">Bons d'achat</div>
            <div className="font-mono text-base font-bold text-purple-400">{purchases.length}</div>
          </div>
        </div>
        <div className="p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            Filtres
          </div>
          <input
            type="date"
            className="mb-2 w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={dateFrom}
            onChange={(e) => onDateFrom?.(e.target.value)}
          />
          <input
            type="date"
            className="w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={dateTo}
            onChange={(e) => onDateTo?.(e.target.value)}
          />
        </div>
      </div>
    );
  }

  // Onglet ventes
  return (
    <div className="flex w-48 shrink-0 flex-col border-r border-brand-border bg-brand-secondary min-h-0 h-full">
      <div className="shrink-0 border-b border-brand-border p-3">
        <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-brand-accent">
          Navigation dates
        </div>
        {selDate && (
          <input
            type="date"
            className="mb-2 w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={selDate}
            onChange={(e) => onDate?.(e.target.value)}
          />
        )}
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => {
              if (!selDate || !dates.length) return;
              const idx = dates.indexOf(selDate);
              if (idx < dates.length - 1) onDate?.(dates[idx + 1]);
            }}
            className="flex-1 rounded border border-brand-border px-2 py-1 font-mono text-[8px] text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            ← Veille
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selDate || !dates.length) return;
              const idx = dates.indexOf(selDate);
              if (idx > 0) onDate?.(dates[idx - 1]);
            }}
            className="flex-1 rounded border border-brand-border px-2 py-1 font-mono text-[8px] text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Lendemain →
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-track-brand-secondary scrollbar-thumb-brand-border hover:scrollbar-thumb-brand-accent/50">
        <div className="sticky top-0 bg-brand-secondary px-3 py-2 font-mono text-[7px] uppercase tracking-widest text-text-secondary shadow-sm">
          Journées avec ventes
        </div>
        {dates.map((date) => (
          <button
            key={date}
            type="button"
            onClick={() => onDate?.(date)}
            className="w-full border-l-2 px-3 py-1.5 text-left transition-colors hover:bg-brand-accent/5"
            style={{
              borderLeftColor: selDate === date ? 'rgb(0,242,255)' : 'transparent',
              background: selDate === date ? 'rgba(0,242,255,0.07)' : 'transparent',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="font-mono text-[11px] font-bold"
                style={{ color: selDate === date ? '#00f2ff' : undefined }}
              >
                {fmt(date)}
              </span>
            </div>
          </button>
        ))}
      </div>

      <div className="shrink-0 border-t border-brand-border p-3">
        <div className="font-mono text-[8px] text-text-secondary">↻ source: ventes réelles</div>
      </div>
    </div>
  );
};

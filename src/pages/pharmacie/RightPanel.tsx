import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../../services/api.service';
import { Medicament } from '../../types/clinic';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MiniBarChart } from './MiniBarChart';
import { cn } from '../../lib/utils';

type Props = {
  selMed: string | null;
  medicaments: Medicament[];
};

const ar = (n: number) =>
  Number.isFinite(n) && n > 0
    ? `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar`
    : '—';

export const RightPanel = ({ selMed, medicaments }: Props) => {
  const med = medicaments.find((m) => m.nom === selMed) ?? null;

  const { data: historique = [] } = useQuery({
    queryKey: ['ventes-medicament', selMed],
    queryFn: () => clinicApi.getVentesMedicament(selMed!),
    enabled: !!selMed,
    staleTime: 60_000,
  });

  if (!selMed || !med) {
    return (
      <div className="flex w-56 shrink-0 flex-col items-center justify-center gap-2 border-l border-brand-border bg-brand-secondary">
        <span className="text-3xl opacity-20">💊</span>
        <span className="text-center font-mono text-[9px] uppercase tracking-widest text-text-secondary">
          Cliquez un médicament
          <br />
          pour le détail
        </span>
      </div>
    );
  }

  const stock = med.stock_disponible ?? med.stock_actuel ?? 0;
  const seuil = med.seuil_alerte_unites ?? 0;
  const prixLabo = med.prix_labo ?? med.prix_achat_reference ?? 0;
  const prixCmmi = med.prix_vente_defaut ?? 0;
  const marge = prixCmmi > 0 ? Math.round(((prixCmmi - prixLabo) / prixCmmi) * 100) : 0;

  const statut = stock <= 0 ? 'rupture' : stock <= seuil ? 'alerte' : 'ok';
  const totalVendu = historique.reduce((s, r) => s + r.montant, 0);
  const totalQte = historique.reduce((s, r) => s + r.qte_vendu, 0);
  const barData = historique.map((r) => r.qte_vendu);

  const statutBadge = statut === 'rupture' ? 'critique' : statut === 'alerte' ? 'warning' : 'created';

  return (
    <div className="flex w-56 shrink-0 flex-col overflow-y-auto border-l border-brand-border bg-brand-secondary">
      {/* En-tête */}
      <div className="border-b border-brand-border bg-brand-accent/5 p-3">
        <div className="font-mono text-[7px] uppercase tracking-widest text-brand-accent">
          Fiche médicament
        </div>
        <div className="mt-1 text-[13px] font-bold leading-tight text-text-primary">{med.nom}</div>
        {med.forme && (
          <div className="font-mono text-[10px] text-text-secondary">{med.forme}</div>
        )}
        <div className="mt-2">
          <StatusBadge value={statutBadge} />
        </div>
      </div>

      {/* Stock */}
      <div className="border-b border-brand-border p-3">
        <div className="mb-2 font-mono text-[7px] uppercase tracking-widest text-text-secondary">
          Stock
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { label: 'En stock', value: stock, colored: true },
            { label: 'Seuil alerte', value: seuil, colored: false },
            { label: 'Prix Labo', value: `${prixLabo.toLocaleString('fr-FR')} Ar`, colored: false },
            { label: 'Prix CMMI', value: `${prixCmmi.toLocaleString('fr-FR')} Ar`, colored: false, cyan: true },
          ].map(({ label, value, colored, cyan }) => (
            <div key={label} className="rounded-md border border-brand-border bg-brand-bg p-2">
              <div className="font-mono text-[7px] text-text-secondary">{label}</div>
              <div
                className={cn(
                  'mt-0.5 font-mono text-[13px] font-bold',
                  colored
                    ? statut === 'rupture'
                      ? 'text-rose-400'
                      : statut === 'alerte'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                    : cyan
                    ? 'text-brand-accent'
                    : 'text-text-primary'
                )}
              >
                {value}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 rounded-md border border-brand-border bg-brand-bg p-2">
          <div className="font-mono text-[7px] text-text-secondary">Marge brute</div>
          <div className="mt-0.5 font-mono text-base font-bold text-purple-400">{marge}%</div>
        </div>
      </div>

      {/* Historique ventes */}
      <div className="border-b border-brand-border p-3">
        <div className="mb-2 font-mono text-[7px] uppercase tracking-widest text-text-secondary">
          Ventes historiques
        </div>
        {barData.length > 0 ? (
          <MiniBarChart data={barData} height={36} />
        ) : (
          <div className="py-2 text-center font-mono text-[9px] text-text-secondary opacity-50">
            Aucune vente
          </div>
        )}
        <div className="mt-2 flex justify-between">
          <div>
            <div className="font-mono text-[7px] text-text-secondary">Total vendu</div>
            <div className="font-mono text-[13px] font-bold text-brand-accent">{ar(totalVendu)}</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-[7px] text-text-secondary">Qtés total</div>
            <div className="font-mono text-[13px] font-bold text-emerald-400">{totalQte}</div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-3">
        <div className="flex flex-col gap-1.5">
          {[
            { label: 'Ajuster stock', accent: true },
            { label: 'Voir ordonnances', accent: false },
            { label: 'Historique complet', accent: false },
          ].map(({ label, accent }) => (
            <button
              key={label}
              type="button"
              className={cn(
                'w-full rounded-md border px-3 py-1.5 font-mono text-[9px] font-bold uppercase tracking-widest transition-all',
                accent
                  ? 'border-brand-accent bg-brand-accent/10 text-brand-accent hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]'
                  : 'border-brand-border text-text-secondary hover:border-brand-accent/30 hover:text-brand-accent'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

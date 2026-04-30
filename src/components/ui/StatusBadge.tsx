import { cn } from '../../lib/utils';

const toneMap: Record<string, string> = {
  active: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  completed: 'border-blue-500/20 bg-blue-500/10 text-blue-300',
  cancelled: 'border-rose-500/20 bg-rose-500/10 text-rose-300',
  planifie: 'border-slate-500/20 bg-slate-500/10 text-slate-300',
  confirme: 'border-cyan-500/20 bg-cyan-500/10 text-cyan-300',
  arrive: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
  converti: 'border-blue-500/20 bg-blue-500/10 text-blue-300',
  no_show: 'border-rose-500/20 bg-rose-500/10 text-rose-300',
  annule: 'border-rose-500/20 bg-rose-500/10 text-rose-300',
  annulee: 'border-rose-500/20 bg-rose-500/10 text-rose-300',
  brouillon: 'border-slate-500/20 bg-slate-500/10 text-slate-300',
  waiting: 'border-slate-500/20 bg-slate-500/10 text-slate-300',
  called: 'border-cyan-500/20 bg-cyan-500/10 text-cyan-300',
  in_progress: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
  done: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  validee: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  valide: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  partiellement_delivree: 'border-amber-500/25 bg-amber-500/10 text-amber-200',
  delivree: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-200',
  cloturee: 'border-blue-500/20 bg-blue-500/10 text-blue-300',
  payee: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  partiellement_payee: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
  critique: 'border-rose-500/20 bg-rose-500/10 text-rose-300',
  urgente: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
  routine: 'border-slate-500/20 bg-slate-500/10 text-slate-300',
  pending: 'border-amber-500/20 bg-amber-500/10 text-amber-200',
  created: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  not_required: 'border-slate-500/20 bg-slate-500/10 text-slate-400',
  planned: 'border-cyan-500/20 bg-cyan-500/10 text-cyan-200',
  skipped: 'border-slate-500/20 bg-slate-500/10 text-slate-400',
  entree: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  sortie: 'border-amber-500/20 bg-amber-500/10 text-amber-200',
  ajustement: 'border-cyan-500/20 bg-cyan-500/10 text-cyan-200',
  info: 'border-slate-500/25 bg-slate-500/10 text-slate-200',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  critical: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
};

const labelMap: Record<string, string> = {
  waiting: 'En attente',
  called: 'Appelé',
  no_show: 'Absent',
  partiellement_payee: 'Partielle',
  in_progress: 'En cours',
  done: 'Terminé',
  pending: 'En attente',
  partiellement_delivree: 'Part. délivrée',
  delivree: 'Délivrée',
  annulee: 'Annulée',
  validee: 'Validée',
  created: 'OK',
  not_required: 'N/A',
  planned: 'Planifié',
  entree: 'Entrée',
  sortie: 'Sortie',
  ajustement: 'Ajustement',
  info: 'Info',
  warning: 'Attention',
  critical: 'Critique',
};

export const StatusBadge = ({ value, className }: { value?: string | null; className?: string }) => {
  if (!value) return <span className="text-[11px] text-text-secondary">--</span>;
  return (
    <span className={cn('inline-flex rounded-full border px-2 py-1 text-[11px] font-medium capitalize', toneMap[value] || toneMap.brouillon, className)}>
      {labelMap[value] || value.replace(/_/g, ' ')}
    </span>
  );
};

import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

export const MetricCard = ({
  icon: Icon,
  label,
  value,
  tone = 'cyan',
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  tone?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'blue';
}) => {
  const tones = {
    cyan: 'border-cyan-500/20 bg-cyan-500/10 text-cyan-300',
    emerald: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
    amber: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
    rose: 'border-rose-500/20 bg-rose-500/10 text-rose-300',
    blue: 'border-blue-500/20 bg-blue-500/10 text-blue-300',
  };

  return (
    <div className="rounded-xl border border-brand-border bg-brand-secondary p-2 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.18em] text-text-secondary">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-text-primary">{value}</p>
        </div>
        <div className={cn('rounded-lg border p-2', tones[tone])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
};

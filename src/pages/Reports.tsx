import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3, Calendar, CreditCard, FileText, Package, RefreshCw,
  Stethoscope, Truck, Users, Activity, DollarSign,
  CalendarDays, CalendarRange, CalendarCheck, TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip as RTooltip, PieChart, Pie, Cell, LineChart, Line,
} from 'recharts';
import { PageHeader } from '../components/ui/PageHeader';
import { Dialog } from '../components/ui/Dialog';
import { SalesHistory } from '../components/SalesHistory';
import { clinicApi } from '../services/api.service';
import { cn } from '../lib/utils';

const NOW = new Date();
const CUR_YEAR = NOW.getFullYear();
const CUR_MONTH = NOW.getMonth();
const COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6', '#ec4899'];
const ttStyle = { backgroundColor: 'rgba(15,23,42,0.95)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '10px', fontSize: '11px', color: '#f1f5f9' };
const fmt = (n: number) => Number(n).toLocaleString('fr-FR');

type Period = 'jour' | 'mois' | 'annee';
type ModalId = null | 'ca' | 'encaiss' | 'factures' | 'paiements' | 'consult' | 'visites' | 'rdv' | 'ventes' | 'delivrances';

/* ── Mini sparkline ── */
const Spark = ({ data, color }: { data: number[]; color: string }) => (
  <div className="h-6 w-16 opacity-70">
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data.map((v, i) => ({ v, i }))}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

/* ── Carte KPI cliquable ── */
const Kpi = ({ icon: Icon, label, value, spark, color, onClick }: {
  icon: any; label: string; value: string | number; spark?: number[];
  color: string; onClick?: () => void;
}) => {
  const map: Record<string, { bdr: string; ic: string; sp: string }> = {
    cyan:    { bdr: 'border-l-cyan-400',    ic: 'text-cyan-400',    sp: '#06b6d4' },
    emerald: { bdr: 'border-l-emerald-400', ic: 'text-emerald-400', sp: '#10b981' },
    amber:   { bdr: 'border-l-amber-400',   ic: 'text-amber-400',   sp: '#f59e0b' },
    blue:    { bdr: 'border-l-blue-400',     ic: 'text-blue-400',    sp: '#3b82f6' },
    rose:    { bdr: 'border-l-rose-400',     ic: 'text-rose-400',    sp: '#f43f5e' },
  };
  const c = map[color] ?? map.cyan;
  return (
    <button type="button" onClick={onClick}
      className={cn('w-full rounded-lg border border-brand-border/40 bg-brand-secondary/25 p-2 text-left border-l-[3px] transition-all hover:bg-brand-accent/5 hover:border-brand-accent/30 group', c.bdr)}>
      <div className="flex items-center justify-between gap-1">
        <p className="text-[9px] font-semibold uppercase tracking-wider text-text-secondary/50 truncate">{label}</p>
        <Icon className={cn('h-3 w-3 shrink-0 opacity-50', c.ic)} />
      </div>
      <p className="text-base font-bold font-mono text-text-primary leading-tight mt-0.5 group-hover:text-brand-accent transition-colors">{value}</p>
      {spark && spark.length > 1 && <div className="mt-1"><Spark data={spark} color={c.sp} /></div>}
    </button>
  );
};

/* ═══════════════ PAGE ═══════════════ */
export const Reports = () => {
  const [year, setYear] = useState(CUR_YEAR);
  const [period, setPeriod] = useState<Period>('annee');
  const [modal, setModal] = useState<ModalId>(null);

  const { data: stats, isFetching, refetch, isError } = useQuery({
    queryKey: ['report-stats', year],
    queryFn: () => clinicApi.getReportStats({ year }),
  });

  const rev = stats?.revenueData ?? [];
  const sec = stats?.sectorData ?? [];
  const k = stats?.kpis;
  const yearOpts = useMemo(() => Array.from({ length: 8 }, (_, i) => CUR_YEAR - 5 + i), []);

  /* ── Calcul par période ── */
  const scale = (v: number) => period === 'jour' ? Math.round(v / 365) : period === 'mois' ? Math.round(v / 12) : v;
  const pRev = period === 'jour' ? Math.round((rev[CUR_MONTH]?.revenue ?? 0) / 30) : period === 'mois' ? (rev[CUR_MONTH]?.revenue ?? 0) : (stats?.totalRevenue ?? 0);
  const pPay = period === 'jour' ? Math.round((stats?.totalPaiements ?? 0) / 365) : period === 'mois' ? Math.round((stats?.totalPaiements ?? 0) / 12) : (stats?.totalPaiements ?? 0);
  const pLabel = period === 'jour' ? "aujourd'hui" : period === 'mois' ? (rev[CUR_MONTH]?.month ?? 'ce mois') : String(year);

  /* ── Sparklines ── */
  const revSpark = rev.map(r => r.revenue || 0);
  const cumSpark = useMemo(() => { let s = 0; return rev.map(r => { s += (r.revenue || 0); return s; }); }, [rev]);
  const linSpark = (total: number) => rev.map((_, i) => Math.round(total * (i + 1) / 12));

  /* ── Contenu modal ── */
  const modalTitle: Record<string, string> = {
    ca: `Chiffre d'affaires — ${pLabel}`, encaiss: `Encaissements — ${pLabel}`,
    factures: `Factures — ${pLabel}`, paiements: `Paiements — ${pLabel}`,
    consult: `Consultations — ${pLabel}`, visites: `Visites — ${pLabel}`,
    rdv: `Rendez-vous — ${pLabel}`, ventes: `Ventes pharmacie — ${pLabel}`,
    delivrances: `Délivrances — ${pLabel}`,
  };

  const renderModal = () => {
    if (!modal) return null;
    if (modal === 'ca' || modal === 'encaiss') {
      return (
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-brand-bg">
              <tr className="border-b border-brand-border/40">
                <th className="py-2 text-left text-xs font-semibold text-text-secondary">Mois</th>
                <th className="py-2 text-right text-xs font-semibold text-text-secondary">Montant (Ar)</th>
                <th className="py-2 text-right text-xs font-semibold text-text-secondary">Variation</th>
              </tr>
            </thead>
            <tbody>
              {rev.map((r, i) => {
                const prev = i > 0 ? rev[i - 1].revenue : 0;
                const diff = r.revenue - prev;
                return (
                  <tr key={r.monthNum} className={cn('border-b border-brand-border/15', i === CUR_MONTH && 'bg-brand-accent/5')}>
                    <td className="py-1.5 text-text-primary font-medium">{r.month} {i === CUR_MONTH && <span className="text-[9px] text-brand-accent">● en cours</span>}</td>
                    <td className="py-1.5 text-right font-mono text-text-primary">{fmt(r.revenue || 0)}</td>
                    <td className="py-1.5 text-right font-mono text-xs">
                      {i > 0 && <span className={diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{diff >= 0 ? '+' : ''}{fmt(diff)}</span>}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-brand-secondary/30 font-bold">
                <td className="py-2 text-text-primary">TOTAL</td>
                <td className="py-2 text-right font-mono text-brand-accent">{fmt(stats?.totalRevenue ?? 0)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      );
    }
    if (modal === 'ventes') return <SalesHistory />;
    // Pour les autres KPIs : résumé + lien
    const routes: Record<string, string> = { consult: '/consultations', visites: '/admissions', rdv: '/appointments', factures: '/billing', paiements: '/payments', delivrances: '/deliveries' };
    const counts: Record<string, number> = { consult: k?.consultations ?? 0, visites: k?.visites ?? 0, rdv: k?.rendezVous ?? 0, factures: k?.factures ?? 0, paiements: k?.paiements ?? 0, delivrances: k?.delivrances ?? 0 };
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="rounded-lg bg-brand-secondary/30 p-3">
            <p className="text-xs text-text-secondary">Total annuel</p>
            <p className="text-2xl font-bold font-mono text-text-primary">{counts[modal]}</p>
          </div>
          <div className="rounded-lg bg-brand-secondary/30 p-3">
            <p className="text-xs text-text-secondary">Moy. mensuelle</p>
            <p className="text-2xl font-bold font-mono text-text-primary">{Math.round(counts[modal] / 12)}</p>
          </div>
          <div className="rounded-lg bg-brand-secondary/30 p-3">
            <p className="text-xs text-text-secondary">Moy. journalière</p>
            <p className="text-2xl font-bold font-mono text-text-primary">{Math.round(counts[modal] / 365)}</p>
          </div>
        </div>
        <div className="h-[160px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={linSpark(counts[modal]).map((v, i) => ({ month: rev[i]?.month ?? '', v }))} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.15} vertical={false} />
              <XAxis dataKey="month" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
              <YAxis stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
              <RTooltip contentStyle={ttStyle} />
              <Area type="monotone" dataKey="v" stroke="#06b6d4" strokeWidth={2} fill="url(#gM)" fillOpacity={0.15} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <a href={routes[modal]} className="flex items-center justify-center gap-2 rounded-lg border border-brand-accent/30 bg-brand-accent/10 px-4 py-2.5 text-sm font-medium text-brand-accent transition hover:bg-brand-accent/20 w-full">
          Ouvrir le module complet →
        </a>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden">
      {/* ═══ HEADER COMPACT ═══ */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-brand-accent/20 bg-brand-accent/10 p-1.5 text-brand-accent"><BarChart3 className="h-4 w-4" /></div>
          <div>
            <h1 className="text-lg font-semibold text-text-primary leading-tight">Rapports & Statistiques</h1>
            <p className="text-[11px] text-text-secondary">Synthèse {pLabel} — {year}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Période */}
          <div className="flex gap-0.5 rounded-lg bg-brand-secondary/50 border border-brand-border/40 p-0.5">
            {([['jour', 'J', CalendarDays], ['mois', 'M', CalendarRange], ['annee', 'A', CalendarCheck]] as const).map(([id, lbl, Ic]) => (
              <button key={id} onClick={() => setPeriod(id as Period)}
                className={cn('flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition',
                  period === id ? 'bg-brand-accent/20 text-brand-accent border border-brand-accent/30' : 'text-text-secondary hover:text-text-primary border border-transparent')}>
                <Ic className="h-3 w-3" />{lbl}
              </button>
            ))}
          </div>
          <select value={year} onChange={e => setYear(Number(e.target.value))}
            className="rounded-lg border border-brand-border bg-brand-bg/60 px-2 py-1 text-xs font-mono text-text-primary focus:outline-none">
            {yearOpts.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button type="button" onClick={() => void refetch()} disabled={isFetching}
            className="h-7 w-7 flex items-center justify-center rounded-lg border border-brand-border text-text-secondary hover:text-brand-accent disabled:opacity-40">
            <RefreshCw className={cn('h-3 w-3', isFetching && 'animate-spin')} />
          </button>
        </div>
      </div>

      {isError && (
        <div className="shrink-0 rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-xs text-rose-300 flex items-center gap-2 mb-2">
          <Activity className="h-3 w-3" /> Connexion impossible.
        </div>
      )}

      {/* ═══ CONTENU : TOUT SUR 1 ÉCRAN ═══ */}
      <div className="flex-1 min-h-0 grid grid-rows-[auto_auto_1fr] gap-2">

        {/* ── Ligne 1 : 4 KPI financiers ── */}
        <div className="grid gap-2 grid-cols-2 xl:grid-cols-4">
          <Kpi icon={DollarSign} label="Chiffre d'affaires" value={`${fmt(pRev)} Ar`} spark={revSpark} color="cyan" onClick={() => setModal('ca')} />
          <Kpi icon={CreditCard} label="Encaissements" value={`${fmt(pPay)} Ar`} spark={cumSpark} color="emerald" onClick={() => setModal('encaiss')} />
          <Kpi icon={FileText} label="Factures" value={scale(k?.factures ?? 0)} spark={linSpark(k?.factures ?? 0)} color="blue" onClick={() => setModal('factures')} />
          <Kpi icon={CreditCard} label="Paiements" value={scale(k?.paiements ?? 0)} spark={linSpark(k?.paiements ?? 0)} color="amber" onClick={() => setModal('paiements')} />
        </div>

        {/* ── Ligne 2 : 5 KPI opérationnels ── */}
        <div className="grid gap-2 grid-cols-3 xl:grid-cols-5">
          <Kpi icon={Stethoscope} label="Consultations" value={scale(k?.consultations ?? 0)} spark={linSpark(k?.consultations ?? 0)} color="blue" onClick={() => setModal('consult')} />
          <Kpi icon={Users} label="Visites" value={scale(k?.visites ?? 0)} spark={linSpark(k?.visites ?? 0)} color="emerald" onClick={() => setModal('visites')} />
          <Kpi icon={Calendar} label="Rendez-vous" value={scale(k?.rendezVous ?? 0)} spark={linSpark(k?.rendezVous ?? 0)} color="cyan" onClick={() => setModal('rdv')} />
          <Kpi icon={Package} label="Ventes" value={scale(k?.ventes ?? 0)} spark={linSpark(k?.ventes ?? 0)} color="amber" onClick={() => setModal('ventes')} />
          <Kpi icon={Truck} label="Délivrances" value={scale(k?.delivrances ?? 0)} spark={linSpark(k?.delivrances ?? 0)} color="rose" onClick={() => setModal('delivrances')} />
        </div>

        {/* ── Ligne 3 : Graphiques côte à côte ── */}
        <div className="grid gap-2 xl:grid-cols-5 min-h-0">
          {/* AreaChart — 3/5 */}
          <div className="xl:col-span-3 rounded-xl border border-brand-border/40 bg-brand-secondary/20 p-2 flex flex-col min-h-0">
            <div className="shrink-0 flex items-center gap-2 mb-1">
              <TrendingUp className="h-3.5 w-3.5 text-brand-accent" />
              <span className="text-xs font-semibold text-text-primary">Évolution des recettes — {year}</span>
            </div>
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={rev} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.12} vertical={false} />
                  <XAxis dataKey="month" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} dy={4} />
                  <YAxis stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} tickFormatter={(v: number) => v >= 1e6 ? `${(v/1e6).toFixed(1)}M` : v >= 1000 ? `${Math.round(v/1000)}K` : String(v)} />
                  <RTooltip contentStyle={ttStyle} formatter={(v: number) => [`${fmt(v)} Ar`, 'Recette']} />
                  <Area type="monotone" dataKey="revenue" stroke="#06b6d4" strokeWidth={2} fill="url(#gR)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* PieChart — 2/5 */}
          <div className="xl:col-span-2 rounded-xl border border-brand-border/40 bg-brand-secondary/20 p-2 flex flex-col min-h-0">
            <div className="shrink-0 flex items-center gap-2 mb-1">
              <Activity className="h-3.5 w-3.5 text-brand-accent" />
              <span className="text-xs font-semibold text-text-primary">Répartition d'activité</span>
            </div>
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center">
              <div className="flex-1 w-full min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={sec} cx="50%" cy="50%" innerRadius="45%" outerRadius="70%" paddingAngle={4} dataKey="value"
                      label={({ value }) => `${value}%`} labelLine={false}>
                      {sec.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <RTooltip contentStyle={ttStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="shrink-0 flex gap-4 mt-1">
                {sec.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-1.5">
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                    <span className="text-[10px] text-text-secondary">{s.name} <strong className="text-text-primary">{s.value}%</strong></span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ MODALE ═══ */}
      <Dialog open={!!modal} onClose={() => setModal(null)} title={modal ? modalTitle[modal] : ''} size="lg">
        {renderModal()}
      </Dialog>
    </div>
  );
};

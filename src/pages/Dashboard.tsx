import { 
  Users, 
  Package, 
  TrendingUp, 
  AlertCircle,
  Activity,
  ArrowUpRight,
  Stethoscope,
  Clock,
  ShieldCheck,
  Server,
  Zap,
  LayoutDashboard,
  CalendarDays,
  UserCheck,
  Terminal
} from 'lucide-react';
import { motion } from 'motion/react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { useEffect, useState } from 'react';
import { useTheme } from '../components/shell/ThemeProvider';
import { useLanguage } from '../components/shell/LanguageProvider';
import { Tooltip } from '../components/ui/Tooltip';
import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../services/api.service';
import { cn } from '../lib/utils';

// Données fictives pour les courbes de tendance (Sparklines)
const sparklineData = [
  { v: 10 }, { v: 15 }, { v: 12 }, { v: 25 }, { v: 18 }, { v: 30 }, { v: 24 }
];

const chartData = [
  { day: 'Lun', patients: 12, sales: 850 },
  { day: 'Mar', patients: 18, sales: 1200 },
  { day: 'Mer', patients: 15, sales: 900 },
  { day: 'Jeu', patients: 25, sales: 2400 },
  { day: 'Ven', patients: 20, sales: 1800 },
  { day: 'Sam', patients: 10, sales: 500 },
  { day: 'Dim', patients: 5, sales: 300 },
];

export const Dashboard = () => {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => fetch('/api/stats/dashboard').then(res => res.json())
  });

  const { data: stockStats = [] } = useQuery({
    queryKey: ['stock-stats'],
    queryFn: () => fetch('/api/stats/stock').then(res => res.json())
  });

  const { data: patients = [] } = useQuery({
    queryKey: ['patients'],
    queryFn: () => clinicApi.getPatients()
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => fetch('/api/audit').then(res => res.json())
  });

  const dashboardStats = [
    { 
      title: 'REGISTRATION_NODE', 
      label: 'Total Patients',
      value: statsLoading ? '...' : stats?.patients || String(patients.length).padStart(3, '0'), 
      meta: { today: '+12', yesterday: '+8' },
      icon: Users, 
      color: 'blue',
      status: 'LINK_OK'
    },
    { 
      title: 'FINANCIAL_CORE', 
      label: t('daily_revenue'),
      value: statsLoading ? '...' : (stats?.revenue || '2.4M'), 
      meta: { target: '3.0M', drift: '+4.2%' },
      icon: TrendingUp, 
      color: 'emerald',
      status: 'STABLE'
    },
    { 
      title: 'INVENTORY_NODE', 
      label: 'Alertes Stock',
      value: statsLoading ? '...' : String(stats?.alerts || 0).padStart(2, '0'), 
      meta: { critical: stats?.alerts || 0, warnings: 5 },
      icon: Activity, 
      color: (stats?.alerts || 0) > 0 ? 'rose' : 'emerald',
      status: (stats?.alerts || 0) > 0 ? 'WARNING' : 'HEALTHY'
    },
    { 
      title: 'OPERATIONAL_FLOW', 
      label: 'RDV AUJOURD\'HUI',
      value: statsLoading ? '...' : '24', 
      meta: { new: 18, follow_up: 6 },
      icon: CalendarDays, 
      color: 'cyan',
      status: 'ACTIVE'
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1 }
  };

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-2"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
        {dashboardStats.map((stat, i) => (
          <motion.div 
            key={i}
            variants={itemVariants}
            className="led-border-wrapper rounded-xl group"
          >
            <div className="led-border-animation" />
            <div className="led-border-inner p-2 backdrop-blur-lg border border-brand-border/40">
              <div className="pointer-events-none absolute inset-0 opacity-[0.02] bg-[radial-gradient(#00f2ff_1px,transparent_1px)] [background-size:8px_8px]" />
              
              <div className="relative z-10 flex justify-between items-start mb-3">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-accent/70 font-mono">{stat.title}</span>
                  <span className="text-xs font-bold uppercase text-text-primary tracking-tight">{stat.label}</span>
                </div>
                <div className={cn(
                  "p-1.5 rounded-lg border flex items-center justify-center transition-transform group-hover:scale-110",
                  `bg-${stat.color}-500/10 border-${stat.color}-500/20 text-${stat.color}-500`
                )}>
                  <stat.icon size={16} />
                </div>
              </div>

              <div className="relative z-10 flex items-end justify-between">
                <h2 className="text-3xl font-black tracking-tighter text-text-primary group-hover:text-brand-accent transition-colors italic">
                  {stat.value}
                </h2>
                
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1.5">
                      <div className={cn("w-1.5 h-1.5 rounded-full", stat.status === 'WARNING' ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500')} />
                      <span className="text-[9px] font-mono font-bold text-text-secondary opacity-70">{stat.status}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* DEPARTMENT NODES - Joining the top stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
        {[
          { label: t('dept_consultation'), val: 65, color: 'blue', icon: Stethoscope },
          { label: t('dept_pharmacy'), val: 25, color: 'emerald', icon: Package },
          { label: t('dept_acts'), val: 10, color: 'cyan', icon: Activity },
        ].map((it, i) => (
          <motion.div 
            key={i}
            variants={itemVariants}
            className="led-border-wrapper rounded-xl group"
          >
            <div className="led-border-animation" />
            <div className="led-border-inner p-2 backdrop-blur-sm border border-brand-border/40">
              <div className="relative z-10 flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <it.icon size={12} className={`text-${it.color}-500`} />
                  <span className="text-[9px] font-black uppercase tracking-widest text-text-secondary">{it.label}</span>
                </div>
                <span className={`text-xs font-mono font-black text-${it.color}-500`}>{it.val}%</span>
              </div>
              <div className="relative z-10 h-1.5 w-full bg-brand-border/40 rounded-full overflow-hidden">
                <div className={cn("h-full transition-all duration-1000 shadow-[0_0_8px_rgba(0,242,255,0.3)]", `bg-${it.color}-500`)} style={{ width: `${it.val}%` }} />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Tactical Layout with Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
        {/* Left Section: Large Charts */}
        <div className="lg:col-span-2 space-y-2">
          <motion.div 
            variants={itemVariants}
            className="relative overflow-hidden rounded-2xl border border-brand-border bg-brand-bg/30 p-2 backdrop-blur-xl h-[45vh] min-h-[200px] flex flex-col"
          >
            <div className="pointer-events-none absolute inset-0 opacity-[0.03] bg-[radial-gradient(#00f2ff_1px,transparent_1px)] [background-size:16px_16px]" />
            <div className="relative z-10 flex justify-between items-center mb-6">
              <h3 className="text-xs font-black uppercase tracking-[0.3em] flex items-center gap-2 text-text-primary">
                <Activity className="w-4 h-4 text-brand-accent" />
                {t('activity_scanner')}: {t('patient_flow')}
              </h3>
              <div className="flex items-center gap-4">
                 <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    <span className="text-[9px] font-mono text-text-secondary uppercase">Patients</span>
                 </div>
                 <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-[9px] font-mono text-text-secondary uppercase">Revenue</span>
                 </div>
              </div>
            </div>
            <div className="flex-1 w-full min-w-0 relative z-10 min-h-[180px]">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%" debounce={100}>
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorPatients" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.1} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} />
                    <RechartsTooltip contentStyle={{ backgroundColor: '#0b1120', border: '1px solid rgba(0,242,255,0.1)', fontSize: '10px', borderRadius: '8px' }} />
                    <Area type="monotone" dataKey="patients" stroke="#3b82f6" strokeWidth={2} fill="url(#colorPatients)" isAnimationActive={false} />
                    <Area type="monotone" dataKey="sales" stroke="#10b981" strokeWidth={2} fill="url(#colorSales)" isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </motion.div>
        </div>

        {/* Right Section: Terminal Sidebar */}
        <div className="lg:col-span-1 space-y-4">
          {/* Live Patient Queue Monitor */}
          <motion.div 
            variants={itemVariants} 
            className="relative overflow-hidden rounded-2xl border border-brand-border bg-brand-bg/30 p-2 backdrop-blur-xl h-[45vh] min-h-[200px] flex flex-col"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2 text-text-primary">
                <Terminal className="w-4 h-4 text-brand-accent" />
                {t('live_queue_monitor')}
              </h3>
              <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[8px] font-black text-emerald-500 uppercase tracking-tighter">{t('sync_active')}</span>
              </div>
            </div>

            {/* Queue Headers */}
            <table className="w-full text-[9px] font-black uppercase tracking-widest text-text-secondary">
                <thead>
                  <tr className="text-left border-b border-brand-border/30">
                    <th className="pb-2 text-brand-accent/70 font-black">{t('rank')}</th>
                    <th className="pb-2 text-text-primary">{t('patient_identity')}</th>
                    <th className="pb-2 text-text-primary">{t('service')}</th>
                    <th className="pb-2 text-text-primary text-right">{t('door')}</th>
                  </tr>
                </thead>
            </table>

            <div className="flex-1 overflow-auto custom-scrollbar pr-1">
              {[
                { rank: '01', name: 'RAKOTO_JEAN', dept: 'OPD_CONSULT', door: 'P_03' },
                { rank: '02', name: 'RANDRIA_MARIE', dept: 'LAB_SCREEN', door: 'L_01' },
                { rank: '03', name: 'RASOA_MAMY', dept: 'PHARMA_DISP', door: 'D_02' },
                { rank: '04', name: 'ANDRI_FALY', dept: 'OPD_CONSULT', door: 'P_01' },
                { rank: '05', name: 'SOALALA_TINA', dept: 'XRAY_SCAN', door: 'X_01' },
                { rank: '06', name: 'MAMIN_IRENE', dept: 'LAB_SCREEN', door: 'L_02' },
                { rank: '07', name: 'ZAFY_PAUL', dept: 'OPD_CONSULT', door: 'P_02' },
                { rank: '08', name: 'RAVELO_HENRI', dept: 'LAB_SCREEN', door: 'L_03' },
                { rank: '09', name: 'ANDRIA_LALA', dept: 'OPD_CONSULT', door: 'P_04' },
                { rank: '10', name: 'RASOA_BETY', dept: 'PHARMA_DISP', door: 'D_01' },
              ].map((patient, i) => (
                <div key={i} className="grid grid-cols-8 gap-2 px-3 py-3 border-b border-brand-border/20 group hover:bg-brand-accent/[0.03] transition-colors items-center">
                   <span className="col-span-1 text-[11px] font-mono font-black text-brand-accent italic">#{patient.rank}</span>
                   <span className="col-span-3 text-[11px] font-bold text-text-primary uppercase truncate tracking-tighter">{patient.name}</span>
                   <span className="col-span-3 text-[11px] font-mono text-text-secondary opacity-70 uppercase font-bold truncate">{patient.dept}</span>
                   <span className="col-span-1 text-right text-[10px] font-mono font-black text-emerald-500 bg-emerald-500/5 px-1 rounded">{patient.door}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* MISSION CONTROL TECHNICAL FOOTER - Stacked Blocks with Cadrage */}
      <div className="mt-4 border-t border-brand-border/30 pt-4 pb-8 flex items-center justify-between gap-2 opacity-80 w-full">
        {[
          { label: t('system_version'), val: 'MISSION_CONTROL_V1', color: 'brand-accent' },
          { label: t('encryption'), val: t('secure_channel'), color: 'emerald-500' },
          { label: t('processor'), val: 'ANALYTICS_CORE / REALTIME_SQL / DEP: 04.24.26', color: 'text-primary' },
          { label: t('refresh_seq'), val: `${new Date().toLocaleTimeString()} [S:01]`, color: 'brand-accent' },
          { label: t('security_lvl'), val: t('root_access'), color: 'text-primary', icon: true },
        ].map((item, i) => (
          <div key={i} className="led-border-wrapper rounded-xl flex-1 min-w-0">
            <div className="led-border-animation" />
            <div className="led-border-inner p-2 border border-brand-border/40 backdrop-blur-sm flex flex-col gap-1">
              <span className="text-[8px] font-black uppercase tracking-[0.2em] text-text-secondary opacity-50 truncate">{item.label}</span>
              <div className="flex items-center gap-2 overflow-hidden w-full">
                <div className="overflow-hidden whitespace-nowrap w-full">
                  <span className={cn("inline-block text-[10px] font-black italic uppercase tracking-tight animate-marquee", item.color === 'text-primary' ? 'text-text-primary' : `text-${item.color}`)}>
                    {item.val} &nbsp;&nbsp; {item.val} &nbsp;&nbsp; {item.val}
                  </span>
                </div>
                {item.icon && <ShieldCheck className="text-emerald-500 shrink-0" size={14} />}
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

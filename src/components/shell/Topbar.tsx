import {
  Bell,
  Search,
  Sun,
  Moon,
  Maximize2,
  CloudCheck,
  AlertTriangle,
  Zap,
  Activity,
  Pill,
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useLanguage } from './LanguageProvider';
import { Tooltip } from '../ui/Tooltip';
import { cn } from '../../lib/utils';
import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../../services/api.service';

const PHARMA_TABS = [
  { key: 'ventes', label: '💊 Ventes' },
  { key: 'stock',  label: '📦 Stock' },
  { key: 'achats', label: '🛒 Achats' },
] as const;

export const Topbar = () => {
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isPharmacie = location.pathname === '/pharmacie';
  const activeTab = searchParams.get('tab') ?? 'ventes';

  const { data: medicaments = [] } = useQuery({
    queryKey: ['medicaments'],
    queryFn: () => clinicApi.getMedicaments(),
    staleTime: 60_000,
  });

  const { data: notificationStats } = useQuery({
    queryKey: ['notification-stats'],
    queryFn: () => clinicApi.getNotificationStats(),
    staleTime: 30_000,
  });

  const { data: snapshot, isSuccess: apiOk, isError: apiError } = useQuery({
    queryKey: ['flow-snapshot'],
    queryFn: () => clinicApi.getFlowSnapshot(),
    staleTime: 30_000,
  });

  const unread = notificationStats?.unread ?? 0;
  const critStock = medicaments.filter((m) => {
    const stock = m.stock_disponible ?? m.stock_actuel ?? 0;
    return stock <= 0;
  }).length;

  const requestFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      void document.exitFullscreen();
    }
  };

  return (
    <header className="glass-effect sticky top-0 z-30 flex h-12 items-center justify-between border-b border-brand-border px-4 transition-colors md:px-6">

      {/* Gauche : recherche OU titre+onglets pharmacie */}
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {isPharmacie ? (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-brand-accent" />
              <div>
                <div className="text-sm font-bold uppercase leading-none tracking-tight text-text-primary">
                  PHARMACIE
                </div>
                <div className="font-mono text-[7px] uppercase tracking-widest text-text-secondary">
                  Médicaments · Stock · Ventes
                </div>
              </div>
            </div>
            <div className="h-6 w-px bg-brand-border" />
            <div className="flex">
              {PHARMA_TABS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSearchParams({ tab: key })}
                  className={cn(
                    'flex items-center gap-1.5 border-b-2 px-3 py-3 font-mono text-[9px] font-bold uppercase tracking-widest transition-all',
                    activeTab === key
                      ? 'border-brand-accent text-brand-accent'
                      : 'border-transparent text-text-secondary hover:text-text-primary'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="group relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-accent" />
            <input
              type="text"
              placeholder={t('search_placeholder')}
              className="w-full rounded-lg border border-brand-border bg-brand-bg/50 py-1.5 pl-9 pr-4 text-[11px] font-medium text-text-primary transition-all placeholder:font-mono placeholder:text-[10px] placeholder:uppercase focus:border-brand-accent/50 focus:outline-none"
            />
            <div className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 gap-1">
              <span className="rounded border border-brand-accent/20 bg-brand-accent/10 px-1 font-mono text-[8px] uppercase text-brand-accent">
                AI_Search
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Centre : compteurs système */}
      <div className="hidden items-center gap-6 px-10 xl:flex">
        {[
          { label: 'Crit_Stock', val: critStock, icon: AlertTriangle, color: 'text-rose-500' },
          { label: 'Consult_J', val: snapshot?.waiting_consultation ?? 0, icon: Activity, color: 'text-brand-accent' },
          { label: 'Sys_Health', val: apiOk && !apiError ? '✓' : '!', icon: Zap, color: apiOk && !apiError ? 'text-emerald-500' : 'text-rose-500' },
        ].map((c, i) => (
          <div key={i} className="group flex cursor-help flex-col items-center">
            <div className="flex items-center gap-1.5">
              <c.icon className={cn('h-3 w-3 transition-transform group-hover:scale-110', c.color)} />
              <span className="font-mono text-[11px] font-black italic">{c.val}</span>
            </div>
            <span className="text-[7px] font-black uppercase tracking-widest text-text-secondary opacity-40 transition-opacity group-hover:opacity-100">
              {c.label}
            </span>
          </div>
        ))}
      </div>

      {/* Droite : actions */}
      <div className="flex items-center gap-2 sm:gap-3 md:gap-4">

        {isPharmacie && (
          <div className="hidden items-center gap-2 md:flex">
            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-1 font-mono text-[9px] font-bold uppercase text-text-secondary transition-colors hover:border-brand-accent/40 hover:text-brand-accent">
              🖨 Rapport
            </button>
            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[9px] font-bold uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]">
              + Action
            </button>
          </div>
        )}

        {/* Infos opérateur */}
        <div className="hidden items-center gap-3 border-r border-brand-border pr-4 lg:flex">
          <div className="text-right">
            <p className="text-[10px] font-black uppercase italic leading-tight text-text-primary">
              DR. RAPDY_SYS
            </p>
            <p className="font-mono text-[8px] uppercase tracking-tighter text-brand-accent">
              Administrateur Senior
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-brand-accent/30 bg-brand-accent/10 font-mono text-[10px] font-black text-brand-accent shadow-[0_0_10px_rgba(0,242,255,0.2)]">
            RA
          </div>
        </div>

        {/* Langue */}
        <div className="flex items-center rounded-lg border border-brand-border bg-brand-bg/50 p-0.5">
          <button
            type="button"
            onClick={() => setLanguage('fr')}
            className={cn(
              'rounded px-2 py-0.5 text-[9px] font-bold uppercase transition-all',
              language === 'fr' ? 'bg-brand-accent text-brand-bg shadow-[0_0_10px_rgba(0,242,255,0.3)]' : 'text-text-secondary hover:text-text-primary'
            )}
          >FR</button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={cn(
              'rounded px-2 py-0.5 text-[9px] font-bold uppercase transition-all',
              language === 'en' ? 'bg-brand-accent text-brand-bg shadow-[0_0_10px_rgba(0,242,255,0.3)]' : 'text-text-secondary hover:text-text-primary'
            )}
          >EN</button>
        </div>

        {/* Statut API */}
        <Tooltip content={apiOk && !apiError ? t('node_connected') : t('connection_error')}>
          <div className={cn(
            'hidden items-center gap-1.5 rounded-full border px-2 py-1 md:flex',
            apiOk && !apiError ? 'border-green-500/20 bg-green-500/5' : 'border-rose-500/20 bg-rose-500/5'
          )}>
            <CloudCheck className={cn('h-3 w-3', apiOk && !apiError ? 'text-green-500' : 'text-rose-500')} />
            <span className={cn('text-[10px] font-bold uppercase', apiOk && !apiError ? 'text-green-500/80' : 'text-rose-500/80')}>
              {apiOk && !apiError ? 'STABLE' : 'DEG'}
            </span>
          </div>
        </Tooltip>

        {/* Thème */}
        <Tooltip content={theme === 'dark' ? t('mode_light') : t('mode_dark')}>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-transparent p-1.5 transition-colors hover:border-brand-border hover:bg-white/5"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-orange-400" /> : <Moon className="h-4 w-4 text-blue-600" />}
          </button>
        </Tooltip>

        {/* Notifications */}
        <Tooltip content={t('notifications')}>
          <Link
            to="/notifications"
            className="relative rounded-lg border border-transparent p-1.5 text-text-secondary transition-colors hover:border-brand-border hover:bg-white/5 hover:text-text-primary"
          >
            <Bell className="h-4 w-4" />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-brand-bg bg-rose-500 px-1 text-[10px] font-semibold text-white shadow-[0_0_5px_rgba(244,63,94,0.5)]">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Link>
        </Tooltip>

        {/* Fullscreen */}
        <Tooltip content={t('fullscreen')}>
          <button
            type="button"
            onClick={requestFullscreen}
            className="rounded-lg border border-transparent p-1.5 text-text-secondary transition-colors hover:border-brand-border hover:bg-white/5"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </Tooltip>
      </div>
    </header>
  );
};

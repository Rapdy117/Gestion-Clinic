import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Bell,
  Boxes,
  Briefcase,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Database,
  DoorOpen,
  FileBarChart2,
  FilePenLine,
  Home,
  LayoutGrid,
  PackagePlus,
  Pill,
  ReceiptText,
  Settings,
  Shield,
  Stethoscope,
  Truck,
  Users,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { cn } from '../../lib/utils';
import { Tooltip } from '../ui/Tooltip';
import { useLanguage } from './LanguageProvider';
import { useTheme } from './ThemeProvider';
import { clinicApi } from '../../services/api.service';

type NavItem = { nameKey: string; path: string; icon: ComponentType<{ className?: string }> };
type SectionKey = 'nav_core' | 'nav_medical' | 'nav_management';

type MenuSection = {
  titleKey: SectionKey;
  icon: ComponentType<{ className?: string }>;
  items: NavItem[];
};

export const Sidebar = () => {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileForceExpand, setIsMobileForceExpand] = useState(false);
  const [openSection, setOpenSection] = useState<SectionKey>('nav_core');

  const { isSuccess, isError, isFetching } = useQuery({
    queryKey: ['flow-snapshot', 'sidebar-health'],
    queryFn: () => clinicApi.getFlowSnapshot(),
    staleTime: 30_000,
    retry: 1,
  });

  const menuSections: MenuSection[] = useMemo(
    () => [
        {
          titleKey: 'nav_core',
          icon: LayoutGrid,
          items: [
            { nameKey: 'dashboard', path: '/', icon: Home },
            { nameKey: 'admissions', path: '/admissions', icon: DoorOpen },
            { nameKey: 'appointments', path: '/appointments', icon: CalendarClock },
            { nameKey: 'patients', path: '/patients', icon: Users },
            { nameKey: 'consultations', path: '/consultations', icon: Stethoscope },
            { nameKey: 'prescriptions', path: '/prescriptions', icon: FilePenLine },
          ],
        },
        {
          titleKey: 'nav_medical',
          icon: Stethoscope,
          items: [
            { nameKey: 'medicaments', path: '/medicaments', icon: Pill },
            { nameKey: 'pharmacie', path: '/pharmacie', icon: Pill },
            { nameKey: 'deliveries', path: '/deliveries', icon: PackagePlus },
          ],
        },
        {
          titleKey: 'nav_management',
          icon: Briefcase,
          items: [
            { nameKey: 'users', path: '/users', icon: Shield },
            { nameKey: 'acts', path: '/acts', icon: ClipboardList },
            { nameKey: 'suppliers', path: '/suppliers', icon: Truck },
            { nameKey: 'purchases', path: '/purchases', icon: Boxes },
            { nameKey: 'billing', path: '/billing', icon: ReceiptText },
            { nameKey: 'reports', path: '/reports', icon: FileBarChart2 },
            { nameKey: 'audit', path: '/audit', icon: Database },
            { nameKey: 'notifications', path: '/notifications', icon: Bell },
            { nameKey: 'settings', path: '/settings', icon: Settings },
          ],
        },
      ],
    []
  );

  const activeSectionKey = useMemo<SectionKey>(() => {
    return menuSections.find((section) => section.items.some((item) => item.path === location.pathname))?.titleKey ?? 'nav_core';
  }, [location.pathname, menuSections]);

  useEffect(() => {
    const handleInitialLayout = () => {
      if (window.innerWidth < 1024) {
        setIsCollapsed(true);
      } else {
        setIsCollapsed(false);
      }
    };
    handleInitialLayout();
  }, []);

  useEffect(() => {
    setOpenSection(activeSectionKey);
  }, [activeSectionKey]);

  /* Même base que la colonne contenu (AppLayout) : pas de surcouche claire ni halo cyan */
  const sidebarClasses = cn(
    'relative z-20 flex h-screen shrink-0 flex-col overflow-hidden border-r border-brand-border transition-all duration-300',
    'bg-slate-100/95 dark:bg-[#0b1120]',
    isCollapsed && !isMobileForceExpand ? 'w-16 md:w-20' : 'w-64'
  );

  const connectionLabel = isFetching ? t('connection_checking') : isError ? t('connection_error') : t('connection_ok');
  const connectionOk = isSuccess && !isError;

  return (
    <aside className={sidebarClasses}>
      {/* Texture très légère (points gris), même logique que le fond global — pas de cyan pour rester au ton du contenu */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-[0.2] dark:opacity-[0.14]"
        style={{
          backgroundImage:
            theme === 'dark'
              ? 'radial-gradient(rgb(51 65 85 / 0.45) 1px, transparent 1px)'
              : 'radial-gradient(rgb(148 163 184 / 0.4) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />

      <div className="relative z-10 flex min-h-[67px] shrink-0 items-center justify-between border-b border-brand-border bg-slate-100/90 px-3 py-2.5 dark:bg-[#0b1120]">
        <div className="group flex min-w-0 items-center gap-3 overflow-hidden text-brand-accent">
          <div className="shrink-0 rounded-md border border-brand-border bg-slate-200/70 p-1.5 dark:bg-white/5">
            <Activity className="h-5 w-5 animate-pulse" />
          </div>
          {(!isCollapsed || isMobileForceExpand) && (
            <div className="animate-in fade-in slide-in-from-left-2 min-w-0 duration-300">
              <h1 className="truncate text-xs font-bold uppercase italic leading-none tracking-tighter text-text-primary">
                {t('brand_title')}
              </h1>
              <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.2em] text-text-secondary">{t('brand_subtitle')}</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (window.innerWidth < 1024) {
              setIsMobileForceExpand(!isMobileForceExpand);
            } else {
              setIsCollapsed(!isCollapsed);
            }
          }}
          className="inline-flex cursor-pointer select-none items-center justify-center rounded-lg border border-brand-border p-2 text-text-secondary transition-all duration-300 hover:bg-slate-200/80 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/25 dark:hover:bg-white/5"
          title={isCollapsed && !isMobileForceExpand ? 'Expand' : 'Collapse'}
        >
          {isCollapsed && !isMobileForceExpand ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      <nav className="custom-scrollbar relative z-10 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-2 py-4">
        {menuSections.map((section) => {
          const isSectionOpen = isCollapsed && !isMobileForceExpand ? true : openSection === section.titleKey;
          const isSectionActive = section.titleKey === activeSectionKey;
          const SectionIcon = section.icon;
          return (
            <div key={section.titleKey} className="sidebar-menu-section flex flex-col gap-0.5">
              <div>
                {!isCollapsed || isMobileForceExpand ? (
                  <button
                    type="button"
                    onClick={() => setOpenSection(section.titleKey)}
                    className={cn(
                      'group inline-flex w-full cursor-pointer select-none items-center gap-2.5 rounded-lg border py-[10px] pl-2 pr-2 text-left text-[9px] font-bold uppercase tracking-widest transition-all duration-500 ease-out active:scale-95',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
                      isSectionActive
                        ? 'border-brand-accent/50 bg-brand-accent/10 text-brand-accent shadow-[0_0_12px_rgba(0,242,255,0.12)]'
                        : 'border-brand-accent/20 bg-brand-accent/5 text-brand-accent/85 hover:border-brand-accent/40 hover:bg-brand-accent/10 hover:text-brand-accent'
                    )}
                  >
                    <span
                      className={cn(
                        'inline-flex h-4 w-4 shrink-0 items-center justify-center',
                        isSectionActive ? 'text-brand-accent' : 'text-brand-accent/80 group-hover:text-brand-accent'
                      )}
                      aria-hidden
                    >
                      <SectionIcon className="h-4 w-4" />
                    </span>
                    <span
                      className={cn(
                        'min-w-0 flex-1 truncate animate-in fade-in',
                        isSectionActive ? 'text-brand-accent' : 'text-brand-accent/90'
                      )}
                    >
                      {t(section.titleKey)}
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-3 w-3 shrink-0 transition-transform duration-300',
                        isSectionActive ? 'text-brand-accent' : 'text-brand-accent/70 group-hover:text-brand-accent',
                        isSectionOpen ? 'rotate-0' : '-rotate-90'
                      )}
                    />
                  </button>
                ) : (
                  <div
                    className={cn(
                      'mx-auto h-px w-8 rounded-full transition-all',
                      isSectionActive
                        ? 'bg-brand-accent opacity-90 shadow-[0_0_10px_rgba(0,242,255,0.45)]'
                        : 'bg-brand-accent/50 opacity-90'
                    )}
                  />
                )}
              </div>

              {isSectionOpen && (
                <div
                  className={cn(
                    'flex flex-col gap-0.5',
                    !isCollapsed || isMobileForceExpand
                      ? 'relative mt-0.5 pl-[16px]'
                      : 'mt-0.5'
                  )}
                >
                  {(!isCollapsed || isMobileForceExpand) && (
                    <div className="sidebar-tree-line-led" aria-hidden />
                  )}
                  {section.items.map((item) => {
                    const isActive = location.pathname === item.path;
                    const label = t(item.nameKey);
                    return (
                      <Tooltip key={item.path} content={label} position="right" disabled={!isCollapsed || isMobileForceExpand}>
                        <Link
                          to={item.path}
                          className={cn(
                            'group inline-flex w-full cursor-pointer select-none items-center gap-2 rounded-md border py-[7.5px] pl-1 pr-1.5 text-[10px] font-medium uppercase tracking-wide text-text-primary transition-all duration-500 ease-out active:scale-95',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/20',
                            isActive
                              ? 'border-brand-accent/30 bg-brand-accent/5 text-brand-accent/95'
                              : 'border-transparent text-text-secondary/90 hover:border-brand-accent/15 hover:bg-brand-accent/[0.04] hover:text-brand-accent/80',
                            isCollapsed && !isMobileForceExpand && 'justify-center py-[7.5px] pl-0 pr-0'
                          )}
                        >
                          <item.icon
                            className={cn(
                              'h-4 w-4 shrink-0 text-brand-accent/45 transition-transform duration-300 group-hover:scale-105 group-hover:text-brand-accent/75',
                              isActive && 'text-brand-accent/80',
                              isCollapsed && !isMobileForceExpand && 'mx-auto h-5 w-5'
                            )}
                          />
                          {(!isCollapsed || isMobileForceExpand) && (
                            <span className="min-w-0 flex-1 truncate text-left font-medium uppercase tracking-wide">
                              {label}
                            </span>
                          )}
                        </Link>
                      </Tooltip>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="relative z-10 shrink-0 space-y-2 border-t border-brand-border bg-slate-100/90 p-3 dark:bg-[#0b1120]">
        {(!isCollapsed || isMobileForceExpand) ? (
          <div className="group flex items-center gap-2.5 rounded-md border border-brand-border bg-slate-200/40 p-2 transition-all hover:border-brand-border dark:bg-white/[0.03]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-brand-border bg-slate-200/60 text-[10px] font-black text-text-primary dark:bg-white/5 dark:text-brand-accent">
              RS
            </div>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] font-black uppercase italic text-text-primary">RAPDY_SYS</p>
              <p className="truncate font-mono text-[8px] uppercase tracking-tighter text-text-secondary">Administrateur Senior</p>
              <div className="flex items-center gap-1">
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    connectionOk ? 'animate-pulse bg-green-500' : isFetching ? 'bg-amber-400' : 'bg-rose-500'
                  )}
                />
                <span className="truncate font-mono text-[8px] uppercase tracking-tighter text-text-secondary" title={connectionLabel}>
                  {connectionLabel}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-md border border-brand-border bg-slate-200/50 text-text-secondary shadow-inner dark:bg-slate-800/80">
            <Database className="h-4 w-4" />
          </div>
        )}

        <Link
          to="/settings"
          className="inline-flex w-full cursor-pointer select-none items-center justify-center gap-2 rounded-lg border border-transparent p-2 text-[9px] font-bold uppercase tracking-widest text-text-secondary transition-all duration-300 hover:border-brand-border hover:bg-brand-secondary hover:text-text-primary active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/25"
        >
          <Settings
            className={cn(
              'text-text-secondary transition-transform duration-500 group-hover:rotate-90',
              isCollapsed && !isMobileForceExpand ? 'h-6 w-6' : 'h-4 w-4'
            )}
          />
          {(!isCollapsed || isMobileForceExpand) && (
            <span className="animate-in fade-in text-[9px] font-bold uppercase tracking-[0.2em]">{t('config')}</span>
          )}
        </Link>
      </div>
    </aside>
  );
};

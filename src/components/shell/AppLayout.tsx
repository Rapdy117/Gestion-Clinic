import { Outlet, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { AnimatedBackground } from './AnimatedBackground';

/**
 * Shell Unique de l'Application
 * Design : Futuriste "Pro Blue", Haute Densité 1366x768
 */
export const AppLayout = () => {
  const { pathname } = useLocation();
  const consultationsFullWidth = pathname === '/consultations';
  const isPharmacie = pathname === '/pharmacie';
  const isDeliveries = pathname === '/deliveries';
  const isFullHeight = isPharmacie || isDeliveries;

  return (
    <div className="relative flex h-screen overflow-hidden bg-transparent text-text-primary font-sans antialiased selection:bg-brand-accent/30">
      <AnimatedBackground />

      <Sidebar />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col border-l border-brand-border bg-slate-100/95 dark:bg-[#0b1120]">
        <Topbar />

        <main className={cn(
          "custom-scrollbar flex-1 scroll-smooth p-2 lg:p-3",
          isFullHeight ? "flex flex-col overflow-hidden" : "overflow-y-auto"
        )}>
          <div
            className={cn(
              'mx-auto pb-2',
              consultationsFullWidth ? 'w-full max-w-none' : 'max-w-[1600px]',
              isFullHeight ? 'flex flex-col flex-1 h-full min-h-0 w-full max-w-none' : ''
            )}
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

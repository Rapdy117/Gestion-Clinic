import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export const WorkspacePanel = ({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) => {
  return (
    <section className={cn('bg-brand-secondary border border-brand-border rounded-xl overflow-hidden min-w-0', className)}>
      <div className="flex items-center justify-between gap-4 border-b border-brand-border px-2 py-1.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
          {subtitle ? <p className="text-[11px] text-text-secondary">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="p-2">{children}</div>
    </section>
  );
};

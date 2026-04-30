import { LucideIcon } from 'lucide-react';
import { ReactNode } from 'react';

export const PageHeader = ({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) => {
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-brand-accent/20 bg-brand-accent/10 p-2 text-brand-accent">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-text-primary">{title}</h1>
            <p className="text-sm text-text-secondary">{description}</p>
          </div>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
};

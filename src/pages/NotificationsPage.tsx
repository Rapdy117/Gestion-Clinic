import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bell, Inbox, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { MetricCard } from '../components/ui/MetricCard';
import { clinicApi } from '../services/api.service';
import { cn } from '../lib/utils';

const severityBorder: Record<string, string> = {
  critical: 'border-l-rose-500/60',
  warning: 'border-l-amber-500/50',
  info: 'border-l-cyan-500/35',
};

export const NotificationsPage = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const { data: stats } = useQuery({
    queryKey: ['notification-stats'],
    queryFn: () => clinicApi.getNotificationStats(),
  });

  const {
    data: notifications = [],
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['notifications', filter],
    queryFn: () => clinicApi.getNotifications({ filter, limit: 100 }),
  });

  const markRead = useMutation({
    mutationFn: (id: number) => clinicApi.markNotificationRead(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await queryClient.invalidateQueries({ queryKey: ['notification-stats'] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => clinicApi.markAllNotificationsRead(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await queryClient.invalidateQueries({ queryKey: ['notification-stats'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Bell}
        title="Centre de notifications"
        description="Fil d’événements applicatifs, alertes opérationnelles et suivi de lecture."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <span className="whitespace-nowrap">Affichage</span>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as 'all' | 'unread')}
                className="rounded-lg border border-brand-border bg-brand-bg/80 px-3 py-2 text-sm text-text-primary focus:border-brand-accent focus:outline-none focus:ring-1 focus:ring-brand-accent/30"
              >
                <option value="all">Toutes (récentes)</option>
                <option value="unread">Non lues uniquement</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2 text-sm font-medium text-text-primary transition hover:bg-white/5 disabled:opacity-60"
            >
              <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
              Actualiser
            </button>
            <Button
              size="sm"
              variant="secondary"
              type="button"
              disabled={markAllRead.isPending || (stats?.unread ?? 0) === 0}
              onClick={() => markAllRead.mutate()}
            >
              Tout marquer lu
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard icon={Inbox} label="Total (historique)" value={stats?.total ?? '—'} tone="blue" />
        <MetricCard icon={Bell} label="Non lues" value={stats?.unread ?? '—'} tone="amber" />
        <MetricCard icon={AlertTriangle} label="Non lues critiques" value={stats?.unreadCritical ?? '—'} tone="rose" />
      </div>

      <WorkspacePanel
        title="Journal"
        subtitle={`${notifications.length} notification(s) chargée(s) · tri : non lues d’abord, gravité, date.`}
      >
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full min-w-[720px] text-left high-density-table">
            <thead>
              <tr>
                <th>Gravité</th>
                <th>Type</th>
                <th>Statut</th>
                <th>Message</th>
                <th>Référence</th>
                <th>Reçu</th>
                <th className="w-[1%] text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {notifications.map((notification) => {
                const sev = notification.severite || 'info';
                return (
                  <tr
                    key={notification.id}
                    className={cn(
                      'border-b border-brand-border/40 border-l-4 hover:bg-white/5',
                      severityBorder[sev] || severityBorder.info,
                      notification.lu === 0 ? 'bg-brand-bg/30' : ''
                    )}
                  >
                    <td>
                      <StatusBadge value={sev} />
                    </td>
                    <td className="font-mono text-[11px] text-text-secondary">{notification.type_notification}</td>
                    <td>
                      <StatusBadge value={notification.lu === 1 ? 'completed' : 'arrive'} />
                    </td>
                    <td className="max-w-md text-sm text-text-primary">{notification.message}</td>
                    <td className="whitespace-nowrap font-mono text-[11px] text-text-secondary">
                      {notification.reference_type && notification.reference_id != null
                        ? `${notification.reference_type} #${notification.reference_id}`
                        : '—'}
                    </td>
                    <td className="whitespace-nowrap text-[11px] text-text-secondary">
                      {new Date(notification.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td className="text-right">
                      {notification.lu === 0 ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          type="button"
                          onClick={() => markRead.mutate(notification.id)}
                          disabled={markRead.isPending}
                        >
                          Lu
                        </Button>
                      ) : (
                        <span className="text-[11px] text-text-secondary">
                          {notification.read_at
                            ? `Lu ${new Date(notification.read_at).toLocaleString('fr-FR')}`
                            : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {notifications.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-text-secondary">
                    Aucune notification pour ce filtre.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </WorkspacePanel>
    </div>
  );
};

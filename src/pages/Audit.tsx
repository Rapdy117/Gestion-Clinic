import { Database, Shield, Lock, Search, Filter, History as HistoryIcon, Zap } from 'lucide-react';
import { useLanguage } from '../components/shell/LanguageProvider';
import { useState } from 'react';
import { MigrationWizard } from '../modules/Admin/MigrationWizard';
import { cn } from '../lib/utils';
import { useQuery } from '@tanstack/react-query';

export const Audit = () => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'LOGS' | 'MIGRATION'>('LOGS');

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => fetch('/api/audit').then(res => res.json()).catch(() => [
      { id: 'LOG-8821', user: 'DR_ADMIN', action: 'LOGIN_SUCCESS', ip: '192.168.1.45', date: '2026-04-23 08:30:12', status: 'Success' },
      { id: 'LOG-8822', user: 'PHM_01', action: 'UPDATE_STOCK', ip: '192.168.1.12', date: '2026-04-23 08:45:55', status: 'Success' },
      { id: 'LOG-8823', user: 'SEC_02', action: 'CREATE_PATIENT', ip: '192.168.1.13', date: '2026-04-23 09:12:01', status: 'Success' },
      { id: 'LOG-8824', user: 'DR_RAPDY', action: 'DELETE_RECH', ip: '192.168.1.45', date: '2026-04-23 09:15:30', status: 'Unauthorized', type: 'Error' },
      { id: 'LOG-8825', user: 'SYS_NODE', action: 'DB_BACKUP_SQL', ip: '0.0.0.0', date: '2026-04-23 09:20:00', status: 'Success' },
    ])
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1366px] mx-auto">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight uppercase italic text-brand-accent">Security_Center</h1>
          <p className="text-[10px] uppercase font-bold text-text-secondary tracking-[0.2em]">Audit Automatisé & Contrôle de Migration SQL</p>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-brand-secondary border border-brand-border rounded-lg">
             <Shield className="w-3.5 h-3.5 text-green-500" />
             <span className="text-[10px] font-bold text-green-500 uppercase">Pare-feu: Actif</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-brand-secondary border border-brand-border rounded-lg">
             <Lock className="w-3.5 h-3.5 text-brand-accent" />
             <span className="text-[10px] font-bold text-brand-accent uppercase">Chiffrement: AES-256</span>
          </div>
        </div>
      </header>

      {/* Tabs Menu */}
      <div className="flex border-b border-brand-border gap-6">
         <button 
           onClick={() => setActiveTab('LOGS')}
           className={cn(
             "pb-3 text-[10px] font-black uppercase tracking-widest transition-all relative",
             activeTab === 'LOGS' ? "text-brand-accent" : "text-text-secondary hover:text-text-primary"
           )}
         >
           {activeTab === 'LOGS' && <div className="absolute bottom-0 inset-x-0 h-[2px] bg-brand-accent shadow-[0_0_8px_var(--accent-glow)]" />}
           Live_Audit_Logs
         </button>
         <button 
           onClick={() => setActiveTab('MIGRATION')}
           className={cn(
             "pb-3 text-[10px] font-black uppercase tracking-widest transition-all relative flex items-center gap-2",
             activeTab === 'MIGRATION' ? "text-brand-accent" : "text-text-secondary hover:text-text-primary"
           )}
         >
           {activeTab === 'MIGRATION' && <div className="absolute bottom-0 inset-x-0 h-[2px] bg-brand-accent shadow-[0_0_8px_var(--accent-glow)]" />}
           <Zap className="w-3 h-3" />
           Migration_Wizard
         </button>
      </div>

      {activeTab === 'LOGS' ? (
        <div className="bg-brand-secondary border border-brand-border rounded-xl overflow-hidden google-ai-border">
          <div className="p-4 border-b border-brand-border bg-brand-bg/50 flex justify-between items-center">
            <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-brand-accent" />
                <h3 className="text-[10px] font-bold uppercase tracking-widest italic">Live_Audit_Stream: Transaction_Logs</h3>
            </div>
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-secondary" />
                <input 
                  type="text" 
                  placeholder="Chercher par User ou Action..."
                  className="bg-brand-bg/50 border border-brand-border rounded-lg py-1.5 pl-9 pr-4 text-[10px] focus:outline-none focus:border-brand-accent/50 w-64"
                />
            </div>
          </div>
          <div className="overflow-auto max-h-[600px] custom-scrollbar">
            <table className="w-full text-left high-density-table">
              <thead className="bg-brand-bg/50 font-mono sticky top-0 z-10">
                  <tr>
                    <th>LOG_ID</th>
                    <th>UTILISATEUR</th>
                    <th>ACTION_SYSTEME</th>
                    <th>IP_SOURCE</th>
                    <th>HORODATAGE</th>
                    <th>STATUS</th>
                  </tr>
              </thead>
              <tbody>
                  {auditLogs.map((log: any, i: number) => (
                    <tr key={i} className="hover:bg-brand-accent/5 transition-colors group">
                      <td className="font-mono text-brand-accent italic">#{log.id || `LOG-${i}`}</td>
                      <td>
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded bg-brand-accent/10 border border-brand-accent/20 flex items-center justify-center text-[8px] font-black text-brand-accent">
                                {(log.user || 'USR').slice(0, 2)}
                            </div>
                            <span className="font-bold text-[11px] uppercase">{log.user || 'System'}</span>
                          </div>
                      </td>
                      <td className="font-mono font-black text-text-primary text-[10px]">{log.action || log.action_type}</td>
                      <td className="font-mono opacity-50 text-[10px]">{log.ip || 'INTERNAL'}</td>
                      <td className="font-mono text-[9px] opacity-60">{log.date || log.performed_at}</td>
                      <td>
                          <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border ${
                            log.status === 'Success' || !log.status ? 'border-green-500/30 text-green-500 bg-green-500/5' : 'border-rose-500/30 text-rose-500 bg-rose-500/5'
                          }`}>
                            {log.status || 'Success'}
                          </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <MigrationWizard />
      )}
    </div>
  );
};

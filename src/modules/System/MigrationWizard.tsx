import { useState, useRef, useEffect } from 'react';
import { 
  Database, 
  Terminal, 
  Play, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ShieldCheck,
  ChevronRight,
  RefreshCcw,
  History as HistoryIcon
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface MigrationResult {
  success: boolean;
  logs: string[];
}

export const MigrationWizard = () => {
  const [step, setStep] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [isResetChecked, setIsResetChecked] = useState(true);
  const terminalRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const migrationSteps = [
    { id: 'validation', label: 'Validation Structurelle', desc: 'Vérification de l\'intégrité des tables SQLite' },
    { id: 'medicaments', label: 'Migration Médicaments', desc: 'ACHAT DE MEDICAMENT.csv ➔ medicaments' },
    { id: 'actes', label: 'Fusion des Actes', desc: 'ACTE 40% & 60% 2026.csv ➔ actes' },
    { id: 'ventes', label: 'Extraction Patients & Flux', desc: 'FEUILLE DE VENTE 2026.csv ➔ ventes' },
    { id: 'finalization', label: 'Finalisation & Audit', desc: 'Validation des clés et log d\'audit' }
  ];

  const { mutate: runMigration, isPending } = useMutation({
    mutationFn: async (reset: boolean) => {
      const response = await fetch('/api/system/migrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset })
      });
      if (!response.ok) throw new Error('Migration failed');
      return response.json() as Promise<MigrationResult>;
    },
    onSuccess: (data) => {
      setLogs(data.logs);
      setStep(migrationSteps.length);
      queryClient.invalidateQueries();
    },
    onError: (err) => {
      setLogs(prev => [...prev, `[CRITICAL] Error: ${err.message}`]);
    }
  });

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs]);

  const startMigration = () => {
    setLogs(['[SYSTEM] Initialisation de la séquence de migration...']);
    setStep(1);
    runMigration(isResetChecked);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-700">
      {/* Header Migration */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-brand-accent italic uppercase tracking-tighter flex items-center gap-3">
            <Database className="w-8 h-8 animate-pulse" />
            Migration_Wizard_v1.0
          </h2>
          <p className="text-[10px] font-mono text-text-secondary uppercase tracking-[0.3em] mt-1">Surgical Data Integration Process</p>
        </div>
        <div className="flex items-center gap-4">
           <label className="flex items-center gap-2 cursor-pointer group">
              <input 
                type="checkbox" 
                checked={isResetChecked} 
                onChange={(e) => setIsResetChecked(e.target.checked)}
                className="w-4 h-4 rounded border-brand-border bg-brand-bg text-brand-accent focus:ring-brand-accent"
              />
              <span className="text-[10px] font-bold text-text-secondary uppercase group-hover:text-text-primary transition-colors">Réinitialiser Tables</span>
           </label>
           <button 
             onClick={startMigration}
             disabled={isPending}
             className={cn(
               "group relative px-8 py-3 bg-brand-accent text-brand-bg rounded-xl font-black uppercase text-xs italic transition-all overflow-hidden",
               isPending ? "opacity-50 cursor-not-allowed" : "hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(0,242,255,0.4)]"
             )}
           >
              <div className="flex items-center gap-2 relative z-10">
                {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                Démarrer la Migration
              </div>
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Stepper Side */}
        <div className="lg:col-span-5 space-y-4">
           {migrationSteps.map((s, i) => {
             const isCurrent = step === i + 1;
             const isDone = step > i + 1;
             const isPendingStep = step < i + 1;
             
             return (
               <div 
                 key={s.id}
                 className={cn(
                   "p-4 rounded-2xl border transition-all duration-500",
                   isCurrent ? "bg-brand-accent/10 border-brand-accent shadow-[0_0_15px_rgba(0,242,255,0.1)]" : 
                   isDone ? "bg-emerald-500/5 border-emerald-500/20" : "bg-brand-secondary/50 border-brand-border"
                 )}
               >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-all",
                      isCurrent ? "bg-brand-accent text-brand-bg border-brand-accent animate-pulse" :
                      isDone ? "bg-emerald-500 text-white border-emerald-500" : "bg-brand-bg text-text-secondary border-brand-border opacity-50"
                    )}>
                       {isDone ? <CheckCircle2 size={16} /> : <span className="text-[12px] font-black">{i + 1}</span>}
                    </div>
                    <div className="min-w-0">
                       <h3 className={cn(
                         "text-[11px] font-black uppercase tracking-tight",
                         isCurrent ? "text-brand-accent" : isDone ? "text-emerald-500" : "text-text-secondary"
                       )}>{s.label}</h3>
                       <p className="text-[9px] text-text-secondary font-mono italic truncate opacity-60">{s.desc}</p>
                    </div>
                  </div>
               </div>
             )
           })}
           
           <div className="pt-6">
              <div className="bg-brand-secondary/30 border border-brand-border rounded-2xl p-4 flex items-start gap-3">
                 <ShieldCheck className="w-5 h-5 text-brand-accent shrink-0" />
                 <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase text-brand-accent tracking-widest">Intégrité_Garantie</p>
                    <p className="text-[9px] text-text-secondary leading-relaxed italic">
                       Le processus utilise un système de dédoublonnage basé sur la désignation labo et le code patient unique.
                       Les flux financiers sont recalculés selon la matrice 40/60 native.
                    </p>
                 </div>
              </div>
           </div>
        </div>

        {/* Terminal Side */}
        <div className="lg:col-span-7 flex flex-col h-[500px]">
           <div className="bg-[#0b1120] border border-brand-border rounded-2xl flex-1 flex flex-col overflow-hidden shadow-2xl relative group">
              <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-brand-accent/30 to-transparent" />
              
              <div className="px-4 py-2 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                 <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-brand-accent" />
                    <span className="text-[9px] font-mono text-text-secondary uppercase tracking-widest">Console_System_Logs</span>
                 </div>
                 <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-rose-500/50" />
                    <div className="w-2 h-2 rounded-full bg-amber-500/50" />
                    <div className="w-2 h-2 rounded-full bg-emerald-500/50" />
                 </div>
              </div>
              
              <div 
                ref={terminalRef}
                className="flex-1 p-6 font-mono text-[10px] overflow-y-auto custom-scrollbar space-y-1.5 scroll-smooth"
              >
                 <AnimatePresence>
                   {logs.length === 0 ? (
                     <div className="h-full flex items-center justify-center text-text-secondary/20 italic uppercase tracking-[0.5em] select-none">
                        Waiting_Request...
                     </div>
                   ) : (
                     logs.map((log, i) => {
                       const isError = log.includes('[CRITICAL]') || log.includes('ERREUR');
                       const isWarning = log.includes('[WARN]') || log.includes('[ALERTE]');
                       const isSuccess = log.includes('[SUCCESS]') || log.includes('[OK]');
                       
                       return (
                         <motion.div 
                           key={i}
                           initial={{ opacity: 0, x: -10 }}
                           animate={{ opacity: 1, x: 0 }}
                           className={cn(
                             "flex gap-2",
                             isError ? "text-rose-400" : 
                             isWarning ? "text-amber-400" : 
                             isSuccess ? "text-emerald-400" : "text-brand-accent/70"
                           )}
                         >
                            <span className="shrink-0 opacity-30 select-none">[{i.toString().padStart(3, '0')}]</span>
                            <span className="break-all">{log}</span>
                         </motion.div>
                       );
                     })
                   )}
                 </AnimatePresence>
                 {isPending && (
                   <div className="flex gap-2 text-brand-accent animate-pulse">
                      <span className="shrink-0 opacity-30">[{logs.length.toString().padStart(3, '0')}]</span>
                      <span>En cours d'exécution...</span>
                      <Loader2 className="w-3 h-3 animate-spin" />
                   </div>
                 )}
              </div>

              {/* Progress Detail */}
              {isPending && (
                <div className="p-4 bg-brand-accent/5 border-t border-brand-accent/20">
                   <div className="flex justify-between items-center mb-2">
                      <span className="text-[9px] font-black uppercase text-brand-accent tracking-widest italic">Migration_Flux: ACTIVE</span>
                      <span className="text-[9px] font-mono text-brand-accent">{Math.round((step / migrationSteps.length) * 100)}%</span>
                   </div>
                   <div className="h-1 bg-brand-border rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${(step / migrationSteps.length) * 100}%` }}
                        className="h-full bg-brand-accent shadow-[0_0_10px_var(--accent-glow)]"
                      />
                   </div>
                </div>
              )}
           </div>
           
           <div className="mt-4 flex gap-3">
              <div className="flex-1 bg-brand-secondary/50 border border-brand-border p-3 rounded-xl flex items-center gap-3 group hover:border-brand-accent/30 transition-all cursor-help">
                 <HistoryIcon className="w-4 h-4 text-text-secondary group-hover:text-brand-accent transition-colors" />
                 <div>
                    <p className="text-[9px] font-bold text-text-primary uppercase leading-tight italic">Audit_Tracer</p>
                    <p className="text-[8px] text-text-secondary font-medium uppercase mt-0.5 opacity-60">Dernière migration : {new Date().toLocaleDateString()}</p>
                 </div>
              </div>
              <button className="px-4 border border-brand-border rounded-xl text-text-secondary hover:text-text-primary hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed">
                 <RefreshCcw className="w-4 h-4" />
              </button>
           </div>
        </div>
      </div>
    </div>
  );
};

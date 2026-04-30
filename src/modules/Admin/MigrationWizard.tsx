import { useState, useRef, useEffect } from 'react';
import { 
  Database, 
  Terminal, 
  Play, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Zap,
  History as HistoryIcon,
  FileSpreadsheet
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface MigrationResult {
  success: boolean;
  logs: string[];
}

export const MigrationWizard = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [reset, setReset] = useState(true);
  const terminalRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { mutate: runImport, isPending, isSuccess } = useMutation({
    mutationFn: async (shouldReset: boolean) => {
      const response = await fetch('/api/import/all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset: shouldReset })
      });
      
      const data = await response.json().catch(() => ({ success: false, logs: ['[ERROR] Réponse serveur invalide (non-JSON)'] }));
      
      if (!response.ok) {
        throw new Error(data.logs?.[data.logs.length - 1] || `Erreur HTTP ${response.status}`);
      }
      return data as MigrationResult;
    },
    onSuccess: (data) => {
      setLogs(data.logs);
      queryClient.invalidateQueries();
    },
    onError: (err) => {
      setLogs(prev => [...prev, `[ERREUR CRITIQUE] ${err.message}`]);
    }
  });

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs]);

  const handleStart = () => {
    setLogs(['[SYSTEM] Préparation du moteur d\'importation...']);
    runImport(reset);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-700">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-brand-accent italic uppercase tracking-tighter flex items-center gap-3">
            <Zap className="w-8 h-8 animate-pulse text-brand-accent" />
            Moteur_Migration_CSV_v2.0
          </h2>
          <p className="text-[10px] font-mono text-text-secondary uppercase tracking-[0.3em] mt-1">Synchronisation Chirurgicale SQL</p>
        </div>
        
        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 cursor-pointer group">
            <input 
              type="checkbox" 
              checked={reset} 
              onChange={(e) => setReset(e.target.checked)}
              className="w-4 h-4 rounded border-brand-border bg-brand-bg text-brand-accent"
            />
            <span className="text-[10px] font-bold text-text-secondary uppercase group-hover:text-text-primary transition-colors italic">Vider les tables</span>
          </label>

          <button 
            onClick={handleStart}
            disabled={isPending}
            className={cn(
              "group relative px-10 py-4 bg-brand-accent text-brand-bg rounded-xl font-black uppercase text-sm italic transition-all overflow-hidden",
              isPending ? "opacity-50 cursor-not-allowed" : "hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(0,242,255,0.5)]"
            )}
          >
            <div className="flex items-center gap-3 relative z-10">
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
              LANCER LA SYNCHRONISATION
            </div>
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
         {[
           { icon: FileSpreadsheet, label: 'ACHATS', file: 'achat_medicament_detail.csv' },
           { icon: Database, label: 'ACTES_40', file: 'acte_40_detail.csv' },
           { icon: Database, label: 'ACTES_60', file: 'acte_60_detail.csv' },
           { icon: HistoryIcon, label: 'VENTES', file: 'vente_medicament_detail.csv' }
         ].map((f, i) => (
           <div key={i} className="bg-brand-secondary/50 border border-brand-border p-4 rounded-xl flex items-center gap-4 group hover:border-brand-accent/30 transition-all">
              <f.icon className="w-6 h-6 text-brand-accent/40 group-hover:text-brand-accent transition-colors" />
              <div>
                 <p className="text-[10px] font-black uppercase text-text-primary tracking-widest">{f.label}</p>
                 <p className="text-[8px] font-mono text-text-secondary uppercase truncate opacity-50">{f.file}</p>
              </div>
           </div>
         ))}
      </div>

      <div className="flex flex-col h-[400px]">
        <div className="bg-[#0b1120] border border-brand-border rounded-2xl flex-1 flex flex-col overflow-hidden shadow-2xl relative">
          <div className="px-4 py-2 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-brand-accent" />
              <span className="text-[9px] font-mono text-text-secondary uppercase tracking-widest text-[#64748b]">Console_Sync_Output</span>
            </div>
          </div>
          
          <div 
            ref={terminalRef}
            className="flex-1 p-6 font-mono text-[11px] overflow-y-auto custom-scrollbar space-y-1.5 scroll-smooth"
          >
            {logs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-text-secondary/10 italic uppercase tracking-[0.6em] select-none text-center">
                 DÉM_SYNC_REQUIS ➔ CLIQUEZ SUR LE BOUTON CI-DESSUS
              </div>
            ) : (
              logs.map((log, i) => {
                const isError = log.includes('[CRITICAL]') || log.includes('ERREUR');
                const isSuccess = log.includes('[SUCCESS]') || log.includes('[OK]');
                const isStep = log.includes('[STEP]');
                
                return (
                  <motion.div 
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={cn(
                      "flex gap-3",
                      isError ? "text-rose-400" : 
                      isSuccess ? "text-emerald-400" : 
                      isStep ? "text-brand-accent font-bold" : "text-brand-accent/60"
                    )}
                  >
                    <span className="shrink-0 opacity-20 select-none">[{i.toString().padStart(3, '0')}]</span>
                    <span className="break-all">{log}</span>
                    {isSuccess && i === logs.length - 1 && <CheckCircle2 className="w-3 h-3 self-center" />}
                  </motion.div>
                );
              })
            )}
            {isPending && (
              <div className="flex gap-3 text-brand-accent animate-pulse">
                <span className="shrink-0 opacity-20">[{logs.length.toString().padStart(3, '0')}]</span>
                <span>Traitement en cours...</span>
                <Loader2 className="w-3 h-3 animate-spin self-center" />
              </div>
            )}
          </div>
        </div>
      </div>
      
      <div className="p-4 bg-brand-accent/5 border border-brand-accent/20 rounded-2xl flex items-start gap-4">
         <AlertCircle className="w-5 h-5 text-brand-accent shrink-0" />
         <div className="space-y-1">
            <p className="text-[10px] font-black uppercase text-brand-accent tracking-tighter">Information_Sécurité</p>
            <p className="text-[9px] text-text-secondary italic leading-relaxed">
               Le script vérifie automatiquement les doublons : Médicaments via "Désignation", Patients via "Nom+Prénom". 
               Si un enregistrement existe déjà, il est ignoré pour éviter la pollution de la base de données.
            </p>
         </div>
      </div>
    </div>
  );
};

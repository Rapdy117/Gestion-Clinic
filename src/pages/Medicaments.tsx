import { Pill, Search, Filter, Plus, AlertCircle, TrendingUp, ArrowUpDown, ChevronRight, MapPin, ShieldAlert, PackageCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useLanguage } from '../components/shell/LanguageProvider';
import { Tooltip } from '../components/ui/Tooltip';
import { cn } from '../lib/utils';
import { Medicament } from '../types/clinic';
import { MedicamentForm } from '../modules/Medicaments/MedicamentForm';
import { clinicApi } from '../services/api.service';
import { AnimatePresence } from 'motion/react';

export const Medicaments = () => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [selectedMed, setSelectedMed] = useState<Medicament | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);

  const { data: medicaments = [], isLoading } = useQuery<Medicament[]>({
    queryKey: ['medicaments', { all: true }],
    queryFn: () => clinicApi.getMedicaments({ all: true }),
  });

  const filtered = medicaments.filter(m => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = `${m.nom} ${m.nom_generique || ''} ${m.code_medicament || ''} ${m.fabricant || ''} ${m.categorie_pharma || ''}`.toLowerCase().includes(term);
    const stock = Number(m.stock_disponible ?? m.stock_actuel ?? 0);
    if (filterType === 'CRITICAL') return matchesSearch && stock <= m.seuil_alerte_unites;
    if (filterType === 'NARCOTIC') return matchesSearch && Number(m.is_narcotic || 0) === 1;
    if (filterType === 'EXPIRY') return matchesSearch && Number(m.is_expiry_applicable ?? 1) === 1;
    return matchesSearch;
  });

  const totalStock = medicaments.reduce((sum, med) => sum + Number(med.stock_disponible ?? med.stock_actuel ?? 0), 0);
  const criticalCount = medicaments.filter((med) => Number(med.stock_disponible ?? med.stock_actuel ?? 0) <= med.seuil_alerte_unites).length;
  const narcoticCount = medicaments.filter((med) => Number(med.is_narcotic || 0) === 1).length;

  // Empty State Component
  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-20 bg-brand-secondary/20 border border-dashed border-brand-border rounded-2xl animate-in fade-in zoom-in duration-500">
      <Pill className="w-16 h-16 text-text-secondary opacity-20 mb-4" />
      <h3 className="text-sm font-bold uppercase tracking-widest text-text-secondary">Aucun Médicament Trouvé</h3>
      <p className="text-[10px] text-text-secondary mt-2 opacity-50 uppercase font-mono tracking-tighter">Initialisez le catalogue ou modifiez vos filtres</p>
      <button 
        onClick={() => setShowForm(true)}
        className="mt-6 px-4 py-2 bg-brand-accent/10 border border-brand-accent/30 text-brand-accent text-[10px] font-black uppercase rounded hover:bg-brand-accent/20 transition-all"
      >
        Ajouter Premier_Node
      </button>
    </div>
  );

  return (
    <>
      <div className="space-y-3 animate-in fade-in duration-500 max-w-[1366px] mx-auto">
        {/* Header with Stats */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight uppercase italic text-brand-accent">Catalog_Medicaments</h1>
            <p className="text-[10px] uppercase font-bold text-text-secondary tracking-[0.2em]">Indexation & Gestion des Références Pharmaceutiques</p>
          </div>
          <div className="flex gap-3">
             <div className="flex flex-col items-end px-4 border-r border-brand-border">
                <span className="text-[8px] font-bold text-text-secondary uppercase tracking-tighter">Total_Refs</span>
                <span className="text-lg font-mono font-light italic">{medicaments.length}</span>
             </div>
             <div className="flex flex-col items-end px-4 border-r border-brand-border">
                <span className="text-[8px] font-bold text-text-secondary uppercase tracking-tighter">Stock_Dispo</span>
                <span className="text-lg font-mono font-light italic">{totalStock.toLocaleString()}</span>
             </div>
             <button 
               onClick={() => { setSelectedMed(undefined); setShowForm(true); }}
               className="flex items-center gap-2 px-4 py-2 bg-brand-accent text-brand-bg rounded-lg text-[10px] font-black uppercase italic shadow-[0_0_15px_rgba(0,242,255,0.3)] hover:scale-105 transition-transform active:scale-95"
             >
              <Plus className="w-4 h-4" />
              Nouveau Medicament
            </button>
          </div>
        </header>

        {/* Control Bar */}
        <div className="bg-brand-secondary border border-brand-border rounded-xl p-1.5 flex flex-wrap gap-4 items-center justify-between shadow-sm">
          <div className="flex items-center gap-4 flex-1 min-w-[300px]">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
              <input 
                type="text" 
                placeholder="Rechercher par nom, forme, dosage..."
                className="w-full bg-brand-bg/50 border border-brand-border rounded-lg py-2 pl-10 pr-4 text-xs focus:outline-none focus:border-brand-accent/50 transition-all font-medium"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex bg-brand-bg/30 p-1 rounded-lg border border-brand-border">
               <button 
                 onClick={() => setFilterType('ALL')}
                 className={cn("px-4 py-1.5 text-[9px] font-black uppercase rounded-md transition-all", filterType === 'ALL' ? "bg-brand-accent text-brand-bg shadow-lg shadow-brand-accent/20" : "text-text-secondary hover:text-text-primary")}
               >Toute_La_Liste</button>
               <button 
                 onClick={() => setFilterType('CRITICAL')}
                 className={cn("px-4 py-1.5 text-[9px] font-black uppercase rounded-md transition-all", filterType === 'CRITICAL' ? "bg-rose-500 text-white shadow-lg shadow-rose-500/20" : "text-text-secondary hover:text-text-primary")}
               >Alertes_Stock</button>
               <button 
                 onClick={() => setFilterType('NARCOTIC')}
                 className={cn("px-4 py-1.5 text-[9px] font-black uppercase rounded-md transition-all", filterType === 'NARCOTIC' ? "bg-amber-500 text-white shadow-lg shadow-amber-500/20" : "text-text-secondary hover:text-text-primary")}
               >Narcotiques</button>
               <button 
                 onClick={() => setFilterType('EXPIRY')}
                 className={cn("px-4 py-1.5 text-[9px] font-black uppercase rounded-md transition-all", filterType === 'EXPIRY' ? "bg-blue-500 text-white shadow-lg shadow-blue-500/20" : "text-text-secondary hover:text-text-primary")}
               >Peremption</button>
            </div>
          </div>
          <div className="flex gap-2">
             <Tooltip content="Exporter CSV Catalog">
                <button className="p-2 border border-brand-border rounded-lg hover:border-brand-accent/50 transition-colors">
                  <ArrowUpDown className="w-4 h-4 text-text-secondary" />
                </button>
             </Tooltip>
             <button className="flex items-center gap-2 px-3 py-2 bg-brand-bg border border-brand-border rounded-lg text-[10px] font-bold uppercase hover:border-brand-accent transition-colors">
               <Filter className="w-3.5 h-3.5" />
               Plus de Filtres
             </button>
          </div>
        </div>

        {/* Grid of Results */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
             {[1,2,3,4,5,6].map(i => <div key={i} className="h-40 bg-brand-secondary/50 rounded-2xl border border-brand-border" />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
             {filtered.map((item) => (
               <div key={item.id} className="group bg-brand-secondary border border-brand-border rounded-2xl overflow-hidden hover:border-brand-accent/40 hover:shadow-xl hover:shadow-brand-accent/5 transition-all duration-300 relative google-ai-border">
                  {/* Visual Indicators */}
                  <div className="absolute top-3 right-3 flex gap-1.5">
                     {Number(item.stock_disponible ?? item.stock_actuel ?? 0) <= item.seuil_alerte_unites && (
                        <div className="w-2 h-2 bg-rose-500 rounded-full shadow-[0_0_8px_rgba(244,63,94,0.6)] animate-pulse" />
                     )}
                     <div className="w-2 h-2 bg-green-500 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
                  </div>

                  <div className="p-3">
                     <div className="flex items-start gap-4 mb-4">
                        <div className="p-3 bg-brand-accent/10 border border-brand-accent/20 rounded-xl group-hover:scale-110 transition-transform">
                            <Pill className="w-6 h-6 text-brand-accent" />
                        </div>
                        <div className="min-w-0 flex-1">
                           <h3 className="text-xs font-black text-text-primary uppercase truncate tracking-tight">{item.nom}</h3>
                           <p className="text-[9px] font-mono text-text-secondary uppercase mt-0.5">{item.forme || 'MODE_GENERIC'} | {item.dosage || 'STD_DS'}</p>
                           <p className="text-[9px] font-mono text-text-secondary/70 uppercase mt-0.5 truncate">{item.nom_generique || 'DCI_ND'} | {item.fabricant || 'FAB_ND'}</p>
                        </div>
                     </div>

                     <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="bg-brand-bg/40 border border-brand-border/30 rounded-lg p-2 flex flex-col">
                           <span className="text-[7px] font-bold text-text-secondary uppercase">Prix_Vente</span>
                           <span className="text-xs font-mono font-black text-brand-accent">{item.prix_vente_defaut.toLocaleString()} Ar</span>
                        </div>
                        <div className="bg-brand-bg/40 border border-brand-border/30 rounded-lg p-2 flex flex-col">
                           <span className="text-[7px] font-bold text-text-secondary uppercase">Stock_Dispo</span>
                           <span className={cn("text-xs font-mono font-black", Number(item.stock_disponible ?? item.stock_actuel ?? 0) <= item.seuil_alerte_unites ? "text-rose-400" : "text-emerald-400")}>{Number(item.stock_disponible ?? item.stock_actuel ?? 0).toLocaleString()}</span>
                        </div>
                     </div>

                     <div className="grid grid-cols-2 gap-2 mb-4 text-[8px] font-black uppercase">
                       <div className="flex items-center gap-1 rounded border border-brand-border/30 bg-brand-bg/30 px-2 py-1 text-text-secondary">
                         <MapPin className="h-3 w-3" />{item.rack_no || 'RACK_ND'}
                       </div>
                       <div className="flex items-center gap-1 rounded border border-brand-border/30 bg-brand-bg/30 px-2 py-1 text-text-secondary">
                         <PackageCheck className="h-3 w-3" />{item.abc_category || 'ABC_ND'} / {item.ved_category || 'VED_ND'}
                       </div>
                     </div>

                     <div className="flex items-center justify-between pt-3 border-t border-brand-border/30">
                        <div className="flex items-center gap-1.5">
                           <Tooltip content="Marge bénéficiaire estimée">
                              <div className="flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-[8px] font-black text-emerald-500 uppercase italic">
                                <TrendingUp size={10} />
                                {Math.max(0, item.prix_vente_defaut - item.prix_achat_reference).toLocaleString()} Ar
                              </div>
                           </Tooltip>
                           {Number(item.is_narcotic || 0) === 1 ? (
                             <div className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded text-[8px] font-black text-amber-400 uppercase italic">
                               <ShieldAlert size={10} />NARC
                             </div>
                           ) : null}
                        </div>
                        <button 
                          onClick={() => { setSelectedMed(item); setShowForm(true); }}
                          className="flex items-center gap-1 text-[9px] font-black text-brand-accent uppercase hover:gap-2 transition-all"
                        >
                           Modifier <ChevronRight size={12} />
                        </button>
                     </div>
                  </div>
               </div>
             ))}
          </div>
        )}
        
        {/* Footer context info */}
        <div className="bg-brand-accent/5 border border-brand-accent/20 rounded-xl p-4 flex items-start gap-4">
           <AlertCircle className="shrink-0 text-brand-accent w-5 h-5" />
           <div className="min-w-0">
              <p className="text-[10px] font-black uppercase text-brand-accent tracking-widest italic leading-tight">Information_Node: Mode_Indexation_SQL</p>
              <p className="text-[9px] text-text-secondary font-medium mt-1 leading-relaxed">
                 Les modifications apportées au catalogue sont immédiatement synchronisées sur les terminaux de vente et le module de consultation.
                 Toute modification de prix génère un audit de traçabilité automatique classé "System_Critical".
              </p>
           </div>
        </div>
      </div>
      <AnimatePresence>
        {showForm && (
          <MedicamentForm 
            onClose={() => setShowForm(false)} 
            medicament={selectedMed}
          />
        )}
      </AnimatePresence>
    </>
  );
};

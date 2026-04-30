import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, PackageCheck, Search, Trash2, Truck, User, Plus, Info, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { MetricCard } from '../components/ui/MetricCard';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { cn } from '../lib/utils';
import { clinicApi } from '../services/api.service';
import { Delivery, DeliveryItem, Medicament, PrescriptionDetail } from '../types/clinic';

const emptyDelivery = {
  patient_id: 0,
  prescription_id: 0,
  vente_id: 0,
  visit_id: 0,
  statut: 'brouillon' as Delivery['statut'],
  notes: '',
};

const emptyItem = {
  medicament_id: 0,
  quantite: 1,
  unite: 'unite' as 'boite' | 'unite',
  montant_ligne: 0,
  notes: '',
  prescription_item_id: 0,
};

const ar = (n: number) => (Number.isFinite(n) ? n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) : '0');

const medDisponible = (m: Medicament) => {
  const d = m.stock_disponible ?? m.stock_actuel ?? 0;
  const n = Number(d);
  return Number.isFinite(n) ? n : 0;
};

export const Deliveries = () => {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyDelivery);
  const [itemForm, setItemForm] = useState(emptyItem);
  const [listStatut, setListStatut] = useState('');
  const [listQ, setListQ] = useState('');
  const [listStock, setListStock] = useState<string>('');

  const listParams = useMemo(
    () => ({
      statut: listStatut || undefined,
      q: listQ.trim() || undefined,
      stock: (listStock as 'pending' | 'applied' | undefined) || undefined,
    }),
    [listStatut, listQ, listStock]
  );

  const { data: deliveries = [], isLoading: listLoading, refetch: refetchDeliveries } = useQuery({
    queryKey: ['deliveries', listParams],
    queryFn: () => clinicApi.getDeliveries(listParams),
  });

  const { data: patients = [] } = useQuery({ queryKey: ['patients'], queryFn: () => clinicApi.getPatients() });
  const { data: prescriptions = [] } = useQuery({ queryKey: ['prescriptions'], queryFn: () => clinicApi.getPrescriptions() });
  const { data: sales = [] } = useQuery({ queryKey: ['sales'], queryFn: () => clinicApi.getSales() });
  const { data: visits = [] } = useQuery({ queryKey: ['visits', 'all'], queryFn: () => clinicApi.getVisits('all') });
  const { data: medicaments = [] } = useQuery({ queryKey: ['medicaments'], queryFn: () => clinicApi.getMedicaments() });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['delivery-detail', selectedId],
    queryFn: () => clinicApi.getDeliveryDetail(selectedId as number),
    enabled: !!selectedId,
  });

  const selected = useMemo(() => deliveries.find((d) => d.id === selectedId) || null, [deliveries, selectedId]);

  const linkedPrescriptionId = selected?.prescription_id || 0;
  const { data: prescriptionForDelivery } = useQuery({
    queryKey: ['prescription-detail', linkedPrescriptionId],
    queryFn: () => clinicApi.getPrescriptionDetail(linkedPrescriptionId),
    enabled: !!selectedId && linkedPrescriptionId > 0,
  });

  const validatedCount = useMemo(() => deliveries.filter((d) => d.statut === 'validee').length, [deliveries]);
  const pendingStockCount = useMemo(() => deliveries.filter((d) => d.statut === 'validee' && Number(d.stock_applique) !== 1).length, [deliveries]);
  const totalMontant = useMemo(() => deliveries.reduce((s, d) => s + Number(d.montant_total ?? 0), 0), [deliveries]);

  useEffect(() => {
    if (!selected) {
      setForm(emptyDelivery);
      return;
    }
    setForm({
      patient_id: selected.patient_id,
      prescription_id: selected.prescription_id || 0,
      vente_id: selected.vente_id || 0,
      visit_id: selected.visit_id || 0,
      statut: selected.statut,
      notes: selected.notes || '',
    });
  }, [selected]);

  const saveDelivery = useMutation({
    mutationFn: async () => {
      const payload = {
        patient_id: form.patient_id,
        prescription_id: form.prescription_id || null,
        vente_id: form.vente_id || null,
        visit_id: form.visit_id || null,
        statut: form.statut,
        notes: form.notes,
      };
      if (selected) {
        await clinicApi.updateDelivery(selected.id, payload);
        return selected.id;
      }
      return clinicApi.createDelivery(payload);
    },
    onSuccess: async (id) => {
      toast.success(selected ? 'Délivrance mise à jour' : 'Délivrance créée');
      setSelectedId(id ?? null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['deliveries'] }),
        queryClient.invalidateQueries({ queryKey: ['delivery-detail'] }),
      ]);
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Erreur lors de l\'enregistrement'),
  });

  const addItem = useMutation({
    mutationFn: () => clinicApi.addDeliveryItem(selectedId as number, itemForm),
    onSuccess: async () => {
      toast.success('Ligne ajoutée');
      setItemForm(emptyItem);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['deliveries'] }),
        queryClient.invalidateQueries({ queryKey: ['delivery-detail', selectedId] }),
        queryClient.invalidateQueries({ queryKey: ['medicaments'] }),
      ]);
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Ajout impossible'),
  });

  const removeItem = useMutation({
    mutationFn: (id: number) => clinicApi.deleteDeliveryItem(id),
    onSuccess: async () => {
      toast.success('Ligne supprimée');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['deliveries'] }),
        queryClient.invalidateQueries({ queryKey: ['delivery-detail', selectedId] }),
      ]);
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Suppression impossible'),
  });

  const headerLocked = selected?.statut === 'validee';
  const linesLocked = headerLocked;
  const presc: PrescriptionDetail | undefined = prescriptionForDelivery;
  const itemMedicament = medicaments.find((m) => m.id === itemForm.medicament_id);

  return (
    <div className="flex h-full flex-col overflow-hidden text-text-primary font-sans">
      {/* HEADER */}
      <div className="flex shrink-0 items-center justify-between border-b border-brand-border bg-brand-secondary/50 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-accent/20 bg-brand-accent/10 shadow-[0_0_15px_rgba(0,242,255,0.15)]">
            <PackageCheck className="h-5 w-5 text-brand-accent" />
          </div>
          <div>
            <h1 className="text-sm font-black uppercase tracking-widest text-text-primary">Délivrances</h1>
            <p className="font-mono text-[9px] uppercase tracking-wider text-text-secondary">Sorties physiques • Modèle Dispensing</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => refetchDeliveries()} className="gap-2">
            <RefreshCw className="h-3 w-3" /> Actualiser
          </Button>
          <Button onClick={() => { setSelectedId(null); setForm(emptyDelivery); }} className="gap-2 bg-brand-accent text-brand-bg hover:bg-brand-accent/90 shadow-[0_0_15px_rgba(0,242,255,0.3)]">
            <Plus className="h-4 w-4" /> Nouvelle Délivrance
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT SIDEBAR : LIST */}
        <div className="flex w-[380px] shrink-0 flex-col border-r border-brand-border bg-brand-secondary/30">
          <div className="shrink-0 p-4 border-b border-brand-border space-y-3">
            <div className="group relative w-full">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-accent" />
              <input
                className="w-full rounded-lg border border-brand-border bg-brand-bg/50 py-1.5 pl-9 pr-4 text-[11px] font-medium text-text-primary transition-all placeholder:font-mono placeholder:text-[10px] placeholder:uppercase focus:border-brand-accent/50 focus:outline-none"
                placeholder="Patient, Code DEL..."
                value={listQ}
                onChange={(e) => setListQ(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {['', 'brouillon', 'validee', 'annulee'].map((s) => (
                <button
                  key={s || 'all'}
                  onClick={() => setListStatut(s)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest transition-all',
                    listStatut === s
                      ? 'bg-brand-accent/20 text-brand-accent border border-brand-accent/50'
                      : 'bg-brand-bg/50 text-text-secondary border border-transparent hover:border-brand-border hover:text-text-primary'
                  )}
                >
                  {s || 'Tous'}
                </button>
              ))}
            </div>
            <div className="flex gap-1 border-t border-white/5 pt-3">
              {[
                { id: '', label: 'Tous Stocks' },
                { id: 'pending', label: 'Non Appliqué' },
                { id: 'applied', label: 'Appliqué' },
              ].map(({ id, label }) => (
                <button
                  key={id || 'st-all'}
                  onClick={() => setListStock(id)}
                  className={cn(
                    'rounded-md px-2 py-1 text-[9px] font-bold uppercase transition-all flex-1',
                    listStock === id
                      ? 'bg-purple-500/20 text-purple-400 border border-purple-500/50'
                      : 'bg-brand-bg/50 text-text-secondary border border-transparent hover:border-brand-border hover:text-text-primary'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-track-transparent scrollbar-thumb-brand-border">
            {listLoading ? (
              <div className="p-8 text-center font-mono text-[10px] uppercase tracking-widest text-text-secondary">Chargement...</div>
            ) : deliveries.length === 0 ? (
              <div className="p-8 text-center font-mono text-[10px] uppercase tracking-widest text-text-secondary">Aucune délivrance</div>
            ) : (
              <div className="flex flex-col">
                {deliveries.map((d: Delivery) => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedId(d.id)}
                    className={cn(
                      'flex w-full flex-col gap-2 border-b border-white/[0.04] p-4 text-left transition-all hover:bg-brand-accent/[0.04]',
                      selectedId === d.id && 'bg-brand-accent/[0.08] border-l-2 border-l-brand-accent'
                    )}
                    style={{ borderLeftWidth: selectedId === d.id ? '2px' : '0px' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold tracking-wider text-brand-accent">{d.code_delivrance || `DEL-${d.id}`}</span>
                      <StatusBadge value={d.statut} />
                    </div>
                    <div className="text-xs font-semibold text-text-primary">{d.patient_nom} {d.patient_prenom}</div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] text-text-secondary">{new Date(d.date_delivrance).toLocaleDateString('fr-FR')}</span>
                      <span className="font-mono text-[10px] font-bold text-text-primary">{ar(Number(d.montant_total || 0))} Ar</span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-white/5">
                      <span className="text-[9px] uppercase tracking-widest text-text-secondary">{d.lignes_count || 0} lignes</span>
                      <span className={cn(
                        "text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded",
                        d.stock_applique === 1 ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"
                      )}>
                        Stock {d.stock_applique === 1 ? 'OK' : 'En attente'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT CONTENT : DETAILS & FORM */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-brand-bg/30">
          <div className="flex shrink-0 gap-2 border-b border-brand-border p-4">
            <MetricCard icon={Truck} label="Dossiers" value={deliveries.length} tone="blue" />
            <MetricCard icon={PackageCheck} label="Validées" value={validatedCount} tone="emerald" />
            <MetricCard icon={FileText} label="Stock non appliqué" value={pendingStockCount} tone="amber" />
            <MetricCard icon={Truck} label="Montant total" value={`${ar(totalMontant)} Ar`} tone="cyan" />
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-track-transparent scrollbar-thumb-brand-border p-6">
            <div className="mx-auto max-w-4xl space-y-6">
              
              {/* Entête */}
              <div className="rounded-xl border border-brand-border bg-brand-secondary/40 p-5 shadow-lg backdrop-blur-sm">
                <div className="mb-4 flex items-center justify-between border-b border-brand-border/50 pb-3">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-text-primary">
                    {selected ? `Délivrance ${selected.code_delivrance || `DEL-${selected.id}`}` : 'Nouvelle Délivrance'}
                  </h2>
                  {selected && <StatusBadge value={selected.statut} />}
                </div>

                <form className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); saveDelivery.mutate(); }}>
                  <label className="grid gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-text-secondary">Patient</span>
                    <select
                      className="rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-accent/50 transition-colors disabled:opacity-50"
                      value={form.patient_id}
                      onChange={(e) => setForm((c) => ({ ...c, patient_id: Number(e.target.value) }))}
                      required
                      disabled={headerLocked}
                    >
                      <option value={0}>Sélectionner un patient...</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>{p.nom} {p.prenom}</option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-text-secondary">Ordonnance Liée</span>
                    <select
                      className="rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-accent/50 disabled:opacity-50"
                      value={form.prescription_id}
                      onChange={(e) => setForm((c) => ({ ...c, prescription_id: Number(e.target.value) }))}
                      disabled={headerLocked}
                    >
                      <option value={0}>Aucune</option>
                      {prescriptions.map((pr) => (
                        <option key={pr.id} value={pr.id}>PR-{pr.id} · {pr.patient_nom}</option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-text-secondary">Visite</span>
                    <select
                      className="rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-accent/50 disabled:opacity-50"
                      value={form.visit_id}
                      onChange={(e) => setForm((c) => ({ ...c, visit_id: Number(e.target.value) }))}
                      disabled={headerLocked}
                    >
                      <option value={0}>Aucune</option>
                      {visits.map((v) => (
                        <option key={v.id} value={v.id}>{v.code_visite || `VIS-${v.id}`} · {v.patient_nom}</option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-text-secondary">Statut</span>
                    <select
                      className="rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-accent/50 disabled:opacity-50"
                      value={form.statut}
                      onChange={(e) => setForm((c) => ({ ...c, statut: e.target.value as Delivery['statut'] }))}
                      disabled={headerLocked}
                    >
                      <option value="brouillon">Brouillon</option>
                      <option value="validee">Validée (Décrémente Stock)</option>
                      <option value="annulee">Annulée</option>
                    </select>
                  </label>

                  <label className="grid gap-1.5 md:col-span-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-text-secondary">Notes</span>
                    <input
                      type="text"
                      className="rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-accent/50"
                      value={form.notes}
                      onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))}
                      placeholder="Notes internes..."
                    />
                  </label>

                  <div className="flex items-end justify-end gap-2 md:col-span-2 lg:col-span-3 pt-2">
                     <Button type="submit" disabled={saveDelivery.isPending || form.patient_id === 0} className="w-full sm:w-auto">
                        {selected ? 'Mettre à jour' : 'Enregistrer la délivrance'}
                     </Button>
                  </div>
                </form>
              </div>

              {/* Lignes */}
              {selectedId && (
                <div className="rounded-xl border border-brand-border bg-brand-secondary/40 shadow-lg overflow-hidden backdrop-blur-sm">
                  <div className="flex items-center justify-between border-b border-brand-border/50 bg-black/20 px-5 py-3">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-text-primary">Lignes Remises</h2>
                    <span className="font-mono text-xs font-bold text-brand-accent">{ar(detail?.montant_total ?? 0)} Ar</span>
                  </div>

                  {!linesLocked && (
                    <form className="grid gap-4 border-b border-brand-border bg-black/10 p-5 md:grid-cols-12" onSubmit={(e) => { e.preventDefault(); addItem.mutate(); }}>
                      {presc?.items?.length ? (
                        <div className="md:col-span-4">
                           <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-text-secondary">Ordonnance</span>
                           <select
                              className="w-full rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm"
                              value={itemForm.prescription_item_id}
                              onChange={(e) => {
                                 const lid = Number(e.target.value);
                                 if (!lid) { setItemForm((c) => ({ ...c, prescription_item_id: 0 })); return; }
                                 const line = presc?.items?.find((i) => i.id === lid);
                                 const medId = line?.equivalence_medicament_id || line?.medicament_id || 0;
                                 setItemForm((c) => ({ ...c, prescription_item_id: lid, medicament_id: medId, quantite: line && line.quantite ? Number(line.quantite) : c.quantite, unite: (line?.unite as 'boite' | 'unite') || c.unite }));
                              }}
                           >
                              <option value={0}>Saisie libre</option>
                              {presc.items.filter((i) => i.statut_ligne !== 'annulee').map((line) => (
                                 <option key={line.id} value={line.id}>{line.medicament_nom} · {line.quantite} {line.unite}</option>
                              ))}
                           </select>
                        </div>
                      ) : null}

                      <div className={presc?.items?.length ? 'md:col-span-4' : 'md:col-span-6'}>
                         <span className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-text-secondary">
                           Médicament 
                           {itemMedicament && <span className="text-emerald-400">Stock: {ar(medDisponible(itemMedicament))}</span>}
                         </span>
                         <select
                           className="w-full rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm"
                           value={itemForm.medicament_id}
                           onChange={(e) => setItemForm((c) => ({ ...c, medicament_id: Number(e.target.value) }))}
                         >
                           <option value={0}>Choisir...</option>
                           {medicaments.map((m) => (<option key={m.id} value={m.id}>{m.nom}</option>))}
                         </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3 md:col-span-3">
                         <div>
                            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-text-secondary">Qté</span>
                            <input type="number" min={1} className="w-full rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm" value={itemForm.quantite} onChange={(e) => setItemForm((c) => ({ ...c, quantite: Number(e.target.value) }))} />
                         </div>
                         <div>
                            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-text-secondary">Unité</span>
                            <select className="w-full rounded-lg border border-brand-border bg-black/40 px-3 py-2 text-sm" value={itemForm.unite} onChange={(e) => setItemForm((c) => ({ ...c, unite: e.target.value as 'boite' | 'unite' }))}>
                               <option value="unite">Unité</option><option value="boite">Boîte</option>
                            </select>
                         </div>
                      </div>

                      <div className="flex items-end justify-end md:col-span-1">
                         <Button type="submit" disabled={addItem.isPending || itemForm.medicament_id === 0} className="w-full flex justify-center py-2 px-0 bg-brand-accent text-brand-bg hover:bg-brand-accent/90">
                            <Plus className="h-5 w-5" />
                         </Button>
                      </div>
                    </form>
                  )}

                  <div className="p-0">
                     {detailLoading ? (
                        <div className="p-8 text-center text-sm text-text-secondary">Chargement...</div>
                     ) : !detail?.items?.length ? (
                        <div className="p-8 text-center text-sm text-text-secondary flex flex-col items-center gap-2">
                           <Info className="h-8 w-8 opacity-20" />
                           Aucune ligne ajoutée
                        </div>
                     ) : (
                        <table className="w-full text-left">
                           <thead className="bg-black/40 border-b border-brand-border">
                              <tr>
                                 <th className="px-5 py-3 font-mono text-[9px] uppercase tracking-widest text-text-secondary">Produit</th>
                                 <th className="px-5 py-3 text-right font-mono text-[9px] uppercase tracking-widest text-text-secondary">Quantité</th>
                                 <th className="px-5 py-3 text-right font-mono text-[9px] uppercase tracking-widest text-text-secondary">Montant</th>
                                 {!linesLocked && <th className="w-12"></th>}
                              </tr>
                           </thead>
                           <tbody className="divide-y divide-white/5 bg-black/20">
                              {detail.items.map((item: DeliveryItem) => (
                                 <tr key={item.id} className="transition-colors hover:bg-white/5">
                                    <td className="px-5 py-3">
                                       <div className="font-semibold text-text-primary text-sm">{item.medicament_nom}</div>
                                       {item.prescription_item_id && <div className="text-[10px] text-brand-accent mt-0.5 font-mono">Lien ord. #{item.prescription_item_id}</div>}
                                    </td>
                                    <td className="px-5 py-3 text-right">
                                       <span className="font-mono text-sm font-bold">{item.quantite}</span> <span className="text-[10px] text-text-secondary">{item.unite}</span>
                                    </td>
                                    <td className="px-5 py-3 text-right font-mono text-sm font-bold text-brand-accent">{ar(Number(item.montant_ligne))} Ar</td>
                                    {!linesLocked && (
                                       <td className="px-5 py-3 text-right">
                                          <button type="button" onClick={() => { if(window.confirm('Supprimer ?')) removeItem.mutate(item.id); }} className="rounded p-1.5 text-rose-400 hover:bg-rose-500/20 transition-colors">
                                             <Trash2 className="h-4 w-4" />
                                          </button>
                                       </td>
                                    )}
                                 </tr>
                              ))}
                           </tbody>
                        </table>
                     )}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


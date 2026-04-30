import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  FilePenLine,
  PanelLeft,
  Pill,
  Printer,
  Search,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { clinicApi } from '../services/api.service';
import { PrescriptionDetail, PrescriptionItem, PrescriptionStatut } from '../types/clinic';
import { useOperator } from '../hooks/useOperator';

const emptyItem = {
  medicament_id: 0,
  acte_id: 0,
  quantite: 1,
  unite: 'unite' as 'boite' | 'unite',
  dosage: '',
  route: '',
  frequence: '',
  planification: '',
  duree: 0,
  duree_unite: 'jours',
  date_debut: '',
  dose_max_journaliere: '',
  substitution_autorisee: 1,
  instructions: '',
  notes: '',
  indication: '',
  renouvellements: 0,
  prise_matin: 0,
  prise_midi: 0,
  prise_soir: 0,
  prise_nuit: 0,
};

function prisesLabel(p: any): string {
  if (!p) return '';
  const bits = [
    p.prise_matin ? 'M' : '',
    p.prise_midi ? 'Mi' : '',
    p.prise_soir ? 'S' : '',
    p.prise_nuit ? 'N' : '',
  ].filter(Boolean);
  return bits.length ? bits.join('·') : '';
}

const STATUT_FILTERS: { value: 'all' | PrescriptionStatut; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'brouillon', label: 'Brouillon' },
  { value: 'validee', label: 'Validée' },
  { value: 'partiellement_delivree', label: 'Part. délivrée' },
  { value: 'delivree', label: 'Délivrée' },
  { value: 'annulee', label: 'Annulée' },
];

export const Prescriptions = () => {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { currentOperator } = useOperator();
  const role = currentOperator?.role || '';
  const isMedecin = role === 'medecin' || role === 'admin' || role === 'superviseur';
  const isPharmacien = role === 'pharmacien' || role === 'admin' || role === 'superviseur';

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PrescriptionStatut>('all');
  const [editingMode, setEditingMode] = useState(false);
  const [itemForm, setItemForm] = useState(emptyItem);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);

  // Pharmacie actions
  const [pharmAction, setPharmAction] = useState<{
    itemId: number;
    type: 'annuler_ligne' | 'equivalence';
  } | null>(null);
  const [pharmMotif, setPharmMotif] = useState('');
  const [pharmEquivMed, setPharmEquivMed] = useState(0);

  const printRef = useRef<HTMLDivElement>(null);

  const prescQueryParams = useMemo(() => {
    const p: Record<string, string | number> = {};
    if (statusFilter !== 'all') p.status = statusFilter;
    const patientId = searchParams.get('patient_id');
    if (patientId) p.patient_id = Number(patientId);
    return p;
  }, [statusFilter, searchParams]);

  const { data: prescriptions = [] } = useQuery({
    queryKey: ['prescriptions', prescQueryParams],
    queryFn: () => clinicApi.getPrescriptions(prescQueryParams as any),
  });

  const { data: medicaments = [] } = useQuery({
    queryKey: ['medicaments'],
    queryFn: () => clinicApi.getMedicaments(),
  });

  const { data: detail } = useQuery({
    queryKey: ['prescription-detail', selectedId],
    queryFn: () => clinicApi.getPrescriptionDetail(selectedId as number),
    enabled: !!selectedId,
  });

  const filteredPrescriptions = useMemo(() => {
    const term = search.trim().toLowerCase();
    return prescriptions.filter((rx) => {
      const haystack = `${rx.patient_nom} ${rx.patient_prenom || ''} ${rx.prescripteur_nom || ''} ${rx.patient_code || ''} ${rx.id}`.toLowerCase();
      return !term || haystack.includes(term);
    });
  }, [prescriptions, search]);

  useEffect(() => {
    const pid = searchParams.get('patient_id');
    if (pid && filteredPrescriptions.length > 0) {
      setSelectedId(filteredPrescriptions[0].id);
    }
  }, [prescriptions, searchParams]);

  // ── MUTATIONS ──

  const updateHeader = useMutation({
    mutationFn: async (payload: any) => {
      if (!selectedId) return;
      await clinicApi.updatePrescription(selectedId, payload);
    },
    onSuccess: async () => {
      toast.success('Prescription mise à jour');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['prescriptions'] }),
        queryClient.invalidateQueries({ queryKey: ['prescription-detail'] }),
      ]);
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const addItem = useMutation({
    mutationFn: () => clinicApi.addPrescriptionItem(selectedId as number, itemForm),
    onSuccess: async () => {
      toast.success('Ligne ajoutée');
      setItemForm(emptyItem);
      setEditingItemId(null);
      await queryClient.invalidateQueries({ queryKey: ['prescription-detail'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const updateItem = useMutation({
    mutationFn: () => clinicApi.updatePrescriptionItem(editingItemId as number, itemForm),
    onSuccess: async () => {
      toast.success('Ligne mise à jour');
      setItemForm(emptyItem);
      setEditingItemId(null);
      await queryClient.invalidateQueries({ queryKey: ['prescription-detail'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const removeItem = useMutation({
    mutationFn: (itemId: number) => clinicApi.deletePrescriptionItem(itemId),
    onSuccess: async () => {
      toast.success('Ligne supprimée');
      setEditingItemId(null);
      setItemForm(emptyItem);
      await queryClient.invalidateQueries({ queryKey: ['prescription-detail'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const pharmPatch = useMutation({
    mutationFn: async () => {
      if (!pharmAction) return;
      const payload =
        pharmAction.type === 'annuler_ligne'
          ? { action: 'annuler_ligne', motif: pharmMotif.trim() }
          : { action: 'equivalence', motif: pharmMotif.trim(), equivalence_medicament_id: pharmEquivMed };
      await clinicApi.patchPrescriptionItemPharmacie(pharmAction.itemId, payload);
    },
    onSuccess: async () => {
      toast.success('Ligne pharmacie mise à jour');
      setPharmAction(null);
      setPharmMotif('');
      setPharmEquivMed(0);
      await queryClient.invalidateQueries({ queryKey: ['prescription-detail'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  // ── HANDLERS ──

  const handleValidate = async () => {
    if (!selectedId) return;
    updateHeader.mutate({ statut: 'validee' });
  };

  const handlePrint = async (id: number) => {
    try {
      const d = await clinicApi.getPrescriptionDetail(id);
      // Render print HTML
      const html = `
        <div style="padding: 40px; font-family: Arial, sans-serif; color: #000;">
          <h1 style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px;">Ordonnance #${d.id}</h1>
          <p><strong>Patient :</strong> ${d.patient_nom} ${d.patient_prenom || ''}</p>
          <p><strong>Code :</strong> ${d.patient_code || '—'}</p>
          <p><strong>Prescripteur :</strong> ${d.prescripteur_nom || '—'}</p>
          <p><strong>Date :</strong> ${new Date(d.date_prescription).toLocaleDateString('fr-FR')}</p>
          ${d.allergies_snapshot ? `<p style="border: 1px solid #c00; padding: 10px; color: #c00;"><strong>⚠️ Allergies :</strong> ${d.allergies_snapshot}</p>` : ''}
          <h3 style="margin-top: 30px;">Prescription</h3>
          <ul>
            ${d.items?.map((it) => `<li>${it.medicament_nom || it.acte_nom} — ${it.dosage || it.planification || '—'}, ${it.frequence || '—'}, ${it.quantite} ${it.unite}</li>`).join('')}
          </ul>
          ${d.patient_instructions ? `<p><strong>Consignes :</strong> ${d.patient_instructions}</p>` : ''}
        </div>
      `;
      const w = window.open('', '', 'width=800,height=600');
      if (w) {
        w.document.write(html);
        w.document.close();
        setTimeout(() => w.print(), 500);
      }
    } catch {
      toast.error('Impossible de charger pour impression');
    }
  };

  const selected = prescriptions.find((rx) => rx.id === selectedId);
  const canEditHeader = isMedecin && selected?.statut === 'brouillon';
  const canEditLines = isMedecin && selected?.statut === 'brouillon';
  const canPharmacyLine = (status: string) => isPharmacien && ['validee', 'partiellement_delivree', 'delivree'].includes(status);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col space-y-3 animate-in fade-in duration-500 max-w-[1600px] mx-auto p-4">
      {/* ── HEADER ── */}
      <header className="google-ai-border flex items-center justify-between rounded-xl border border-brand-border bg-brand-secondary/30 px-4 py-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight text-text-primary uppercase italic">
            <Pill className="h-4 w-4 text-brand-accent" />
            Ordonnances
          </h1>
          <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary">
            Consultation & gestion des plans de traitement
          </p>
        </div>
      </header>

      {/* ── METRICS ── */}
      <div className="grid gap-2 grid-cols-4">
        {[
          { label: 'Total', value: prescriptions.length, icon: FilePenLine, color: 'text-text-primary' },
          { label: 'Brouillons', value: prescriptions.filter((p) => p.statut === 'brouillon').length, icon: FilePenLine, color: 'text-slate-400' },
          { label: 'En attente', value: prescriptions.filter((p) => p.statut === 'validee').length, icon: CalendarRange, color: 'text-amber-400' },
          { label: 'Délivrées', value: prescriptions.filter((p) => p.statut === 'delivree').length, icon: CheckCircle2, color: 'text-emerald-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-lg border border-brand-border bg-brand-secondary px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-text-secondary">
              <span className="text-[10px] font-bold uppercase tracking-widest">{label}</span>
              <Icon className={cn('h-3.5 w-3.5', color)} />
            </div>
            <div className={cn('mt-1 text-xl font-bold', color)}>{value}</div>
          </div>
        ))}
      </div>

      {/* ── MAIN WORKSPACE ── */}
      <div className="flex min-h-[min(76vh,900px)] flex-1 gap-3 overflow-hidden">
        {/* ── LEFT SIDEBAR (List) ── */}
        <div className="flex w-80 shrink-0 flex-col overflow-hidden rounded-xl border border-brand-border bg-brand-bg/20 shadow-xl backdrop-blur-xl">
          <div className="shrink-0 space-y-2 border-b border-brand-border/50 p-3 bg-brand-secondary/20">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary" />
              <input
                className="w-full rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-1.5 pl-8 text-xs text-text-primary placeholder:text-text-secondary/40 focus:border-brand-accent/50 focus:outline-none"
                placeholder="Rechercher..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="w-full rounded-lg border border-brand-border bg-brand-bg/50 px-2 py-1 text-[10px] font-bold uppercase text-text-secondary"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
            >
              {STATUT_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>

          <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">
            {filteredPrescriptions.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center opacity-40">
                <Search className="h-8 w-8" />
                <p className="font-mono text-[10px] uppercase tracking-widest">Aucun résultat</p>
              </div>
            ) : (
              filteredPrescriptions.map((rx) => {
                const isSelected = selectedId === rx.id;
                return (
                  <button
                    key={rx.id}
                    onClick={() => {
                      setSelectedId(rx.id);
                      setEditingMode(false);
                    }}
                    className={cn(
                      'group w-full border-b border-brand-border/10 p-3 text-left transition-all hover:bg-brand-accent/[0.03]',
                      isSelected ? 'bg-brand-accent/10 border-l-4 border-l-brand-accent' : 'border-l-4 border-l-transparent'
                    )}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono text-[9px] text-text-secondary">
                        #{rx.id} · {new Date(rx.date_prescription).toLocaleDateString('fr-FR')}
                      </span>
                      <StatusBadge value={rx.statut} />
                    </div>
                    <p className={cn(
                      'mt-1 truncate text-xs font-bold uppercase tracking-tight',
                      isSelected ? 'text-brand-accent' : 'text-text-primary group-hover:text-brand-accent'
                    )}>
                      {rx.patient_nom} {rx.patient_prenom}
                    </p>
                    <div className="mt-1 text-[10px] text-text-secondary">
                      <span>{rx.nb_lignes || 0} ligne(s)</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="shrink-0 border-t border-brand-border bg-brand-sidebar/50 px-3 py-2">
            <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-text-secondary/60">
              {filteredPrescriptions.length} Ordonnance(s)
            </span>
          </div>
        </div>

        {/* ── RIGHT PANEL (Details) ── */}
        <div className="relative flex flex-1 flex-col overflow-hidden rounded-xl border border-brand-border bg-brand-bg/20 shadow-xl backdrop-blur-xl">
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 opacity-20">
              <Pill className="h-16 w-16" />
              <p className="font-mono text-xs uppercase tracking-widest">Sélectionnez une ordonnance</p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col min-h-0">
              {/* Toolbar */}
              <div className="flex shrink-0 items-center justify-between border-b border-brand-border bg-brand-secondary/40 px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <h2 className="text-sm font-bold uppercase tracking-tight text-brand-accent">
                    Ordonnance #{selectedId}
                  </h2>
                  {selected && <StatusBadge value={selected.statut} />}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" className="!px-2.5 !py-1 text-[10px]" onClick={() => handlePrint(selectedId)}>
                    <Printer className="h-3.5 w-3.5 mr-1.5" /> PDF
                  </Button>
                  {canEditHeader && !editingMode && (
                    <Button variant="secondary" className="!px-2.5 !py-1 text-[10px]" onClick={() => setEditingMode(true)}>
                      <FilePenLine className="h-3.5 w-3.5 mr-1.5" /> Modifier
                    </Button>
                  )}
                  {editingMode && (
                    <Button variant="secondary" className="!px-2.5 !py-1 text-[10px]" onClick={() => setEditingMode(false)}>
                      Annuler
                    </Button>
                  )}
                  {selected?.statut === 'brouillon' && isMedecin && !editingMode && (
                    <Button className="!px-2.5 !py-1 text-[10px]" onClick={handleValidate}>
                      Valider
                    </Button>
                  )}
                </div>
              </div>

              {/* Scrollable Content */}
              <div className="custom-scrollbar flex-1 overflow-auto p-4 space-y-6">
                {detail && (
                  <>
                    {/* Patient Info */}
                    <div className="grid gap-4 lg:grid-cols-3">
                      <div className="lg:col-span-2 space-y-4">
                        <div className="rounded-xl border border-brand-border bg-brand-secondary/30 p-4 shadow-sm">
                          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-text-secondary flex items-center gap-2">
                            <PanelLeft className="h-3 w-3" /> Patient & Prescripteur
                          </h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-[10px] uppercase text-text-secondary/60">Patient</p>
                              <p className="text-sm font-bold text-text-primary uppercase">{detail.patient_nom} {detail.patient_prenom}</p>
                              <p className="text-[10px] font-mono text-brand-accent">{detail.patient_code}</p>
                            </div>
                            <div>
                              <p className="text-[10px] uppercase text-text-secondary/60">Prescripteur</p>
                              <p className="text-sm font-medium text-text-primary">{detail.prescripteur_nom || '—'}</p>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-brand-border bg-brand-secondary/30 p-4 shadow-sm">
                          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-text-secondary flex items-center gap-2">
                            <Stethoscope className="h-3 w-3" /> Diagnostic & Instructions
                          </h3>
                          <div className="space-y-3">
                            <div>
                              <p className="text-[10px] uppercase text-text-secondary/60">Diagnostic</p>
                              <p className="text-xs text-text-primary">{detail.diagnostic_snapshot || 'Non spécifié'}</p>
                            </div>
                            {detail.patient_instructions && (
                              <div>
                                <p className="text-[10px] uppercase text-text-secondary/60">Consignes au patient</p>
                                <p className="text-xs text-brand-accent italic">"{detail.patient_instructions}"</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Dates & Validité */}
                      <div className="space-y-4">
                        <div className="rounded-xl border border-brand-border bg-brand-secondary/30 p-4 shadow-sm">
                          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-text-secondary flex items-center gap-2">
                            <CalendarRange className="h-3 w-3" /> Validité & Dates
                          </h3>
                          <div className="space-y-3">
                            <div>
                              <p className="text-[10px] uppercase text-text-secondary/60">Valide jusqu'au</p>
                              <p className="text-xs font-mono text-text-primary">
                                {detail.valid_until ? new Date(detail.valid_until).toLocaleDateString('fr-FR') : '—'}
                              </p>
                            </div>
                            <div className="grid grid-cols-2 gap-2 border-t border-brand-border/50 pt-2">
                              <div>
                                <p className="text-[10px] uppercase text-text-secondary/60">Début</p>
                                <p className="text-xs font-mono">{detail.date_debut || '—'}</p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase text-text-secondary/60">Fin</p>
                                <p className="text-xs font-mono">{detail.date_fin || '—'}</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        {detail.allergies_snapshot && (
                          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 shadow-sm animate-pulse">
                            <h3 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-rose-400 flex items-center gap-2">
                              <AlertTriangle className="h-3 w-3" /> Allergies
                            </h3>
                            <p className="text-xs font-medium text-rose-200">{detail.allergies_snapshot}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Items Section */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-text-primary flex items-center justify-between border-b border-brand-border pb-2">
                        <span className="flex items-center gap-2">
                          <Pill className="h-4 w-4 text-brand-accent" />
                          Lignes de Prescription
                        </span>
                        <span className="text-[10px] text-text-secondary opacity-60">{detail.items?.length || 0}</span>
                      </h3>

                      <div className="space-y-2">
                        {detail.items?.map((item) => (
                          <ItemRow
                            key={item.id}
                            item={item}
                            canPharmacy={canPharmacyLine(detail.statut)}
                            canEdit={canEditLines}
                            onEdit={() => {
                              setItemForm({
                                medicament_id: item.medicament_id || 0,
                                acte_id: item.acte_id || 0,
                                quantite: item.quantite,
                                unite: item.unite,
                                dosage: item.dosage || '',
                                route: item.route || '',
                                frequence: item.frequence || '',
                                planification: item.planification || '',
                                duree: item.duree ?? 0,
                                duree_unite: item.duree_unite || 'jours',
                                date_debut: item.date_debut || '',
                                dose_max_journaliere: item.dose_max_journaliere || '',
                                substitution_autorisee: item.substitution_autorisee === 0 ? 0 : 1,
                                instructions: item.instructions || '',
                                notes: item.notes || '',
                                indication: item.indication || '',
                                renouvellements: item.renouvellements ?? 0,
                                prise_matin: item.prise_matin || 0,
                                prise_midi: item.prise_midi || 0,
                                prise_soir: item.prise_soir || 0,
                                prise_nuit: item.prise_nuit || 0,
                              });
                              setEditingItemId(item.id);
                            }}
                            onDelete={() => removeItem.mutate(item.id)}
                            onPharmacy={(type) => {
                              setPharmAction({ itemId: item.id, type });
                              setPharmMotif('');
                              setPharmEquivMed(0);
                            }}
                          />
                        ))}
                      </div>

                      {canEditLines && (
                        <ItemForm
                          form={itemForm}
                          setForm={setItemForm}
                          medicaments={medicaments}
                          onSubmit={() => (editingItemId ? updateItem.mutate() : addItem.mutate())}
                          isEditing={editingItemId !== null}
                          isLoading={addItem.isPending || updateItem.isPending}
                          onCancel={() => {
                            setEditingItemId(null);
                            setItemForm(emptyItem);
                          }}
                        />
                      )}
                    </div>

                    {detail.notes && (
                      <div className="rounded-xl border border-brand-border bg-brand-secondary/30 p-4">
                        <h3 className="mb-2 text-[10px] font-bold uppercase tracking-widest">Notes</h3>
                        <p className="text-xs text-text-primary/80 whitespace-pre-wrap">{detail.notes}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── PHARMACIE MODALS ── */}
      {pharmAction && (
        <PharmacieActionModal
          action={pharmAction}
          motif={pharmMotif}
          setMotif={setPharmMotif}
          equivalenceId={pharmEquivMed}
          setEquivalenceId={setPharmEquivMed}
          medicaments={medicaments}
          onSubmit={() => pharmPatch.mutate()}
          onCancel={() => setPharmAction(null)}
          isLoading={pharmPatch.isPending}
        />
      )}
    </div>
  );
};

// ── COMPONENTS ──

function ItemRow({
  item,
  canPharmacy,
  canEdit,
  onEdit,
  onDelete,
  onPharmacy,
}: {
  item: PrescriptionItem;
  canPharmacy: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onPharmacy: (type: 'annuler_ligne' | 'equivalence') => void;
}) {
  return (
    <div
      className={cn(
        'group relative rounded-xl border border-brand-border bg-brand-secondary/20 p-4 transition-all hover:bg-brand-secondary/40',
        item.statut_ligne === 'annulee' && 'opacity-60 bg-rose-500/5 grayscale'
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {item.medicament_id ? (
              <Pill className="h-3.5 w-3.5 text-cyan-400" />
            ) : (
              <Stethoscope className="h-3.5 w-3.5 text-amber-400" />
            )}
            <h4 className="text-sm font-bold text-text-primary uppercase tracking-tight">
              {item.medicament_nom || item.acte_nom}
            </h4>
            {item.statut_ligne === 'annulee' && (
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[8px] font-bold uppercase text-rose-400">Annulée</span>
            )}
          </div>

          <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[9px] uppercase text-text-secondary/50 font-bold">Posologie</p>
              <p className="text-xs text-text-primary font-medium">{item.dosage || item.planification || '—'}</p>
            </div>
            <div>
              <p className="text-[9px] uppercase text-text-secondary/50 font-bold">Fréquence</p>
              <p className="text-xs text-text-primary font-medium">{item.frequence || 'Standard'}</p>
            </div>
            <div>
              <p className="text-[9px] uppercase text-text-secondary/50 font-bold">Quantité</p>
              <p className="text-xs text-text-primary font-medium">{item.quantite} {item.unite}</p>
            </div>
            <div>
              <p className="text-[9px] uppercase text-text-secondary/50 font-bold">Durée</p>
              <p className="text-xs text-text-primary font-medium">
                {item.duree ? `${item.duree} ${item.duree_unite || 'jours'}` : 'N/A'}
              </p>
            </div>
          </div>

          {item.instructions && (
            <p className="mt-2 text-[11px] text-brand-accent/80 italic">
              Note: {item.instructions}
            </p>
          )}

          {(item.equivalence_medicament_nom || item.annulation_motif) && (
            <div className="mt-3 rounded-lg border border-brand-border/50 bg-brand-bg/40 p-2 space-y-1">
              {item.equivalence_medicament_nom && (
                <p className="text-[10px] text-amber-300">
                  <span className="font-bold">Équivalence:</span> {item.equivalence_medicament_nom}
                </p>
              )}
              {item.annulation_motif && (
                <p className="text-[10px] text-rose-400">
                  <span className="font-bold">Annulation:</span> {item.annulation_motif}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
          {canEdit && (
            <button
              onClick={onEdit}
              className="rounded-lg bg-brand-accent/10 p-2 text-brand-accent transition hover:bg-brand-accent/20"
              title="Éditer"
            >
              <FilePenLine className="h-4 w-4" />
            </button>
          )}
          {canEdit && (
            <button
              onClick={onDelete}
              className="rounded-lg bg-rose-500/10 p-2 text-rose-400 transition hover:bg-rose-500/20"
              title="Supprimer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {canPharmacy && item.statut_ligne !== 'annulee' && (
            <>
              <button
                onClick={() => onPharmacy('equivalence')}
                className="rounded-lg bg-amber-500/10 p-2 text-amber-400 transition hover:bg-amber-500/20"
                title="Équivalence"
              >
                <Pill className="h-4 w-4" />
              </button>
              <button
                onClick={() => onPharmacy('annuler_ligne')}
                className="rounded-lg bg-rose-500/10 p-2 text-rose-400 transition hover:bg-rose-500/20"
                title="Annuler"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ItemForm({
  form,
  setForm,
  medicaments,
  onSubmit,
  isEditing,
  isLoading,
  onCancel,
}: any) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-xl border border-brand-border bg-brand-secondary/20 p-4 space-y-4"
    >
      <h4 className="text-xs font-bold uppercase tracking-widest text-text-primary">
        {isEditing ? 'Modifier la ligne' : 'Ajouter une ligne'}
      </h4>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase text-text-secondary/60">Médicament *</span>
          <select
            className="w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-sm"
            value={form.medicament_id}
            onChange={(e) => setForm((c: any) => ({ ...c, medicament_id: Number(e.target.value) }))}
            required
          >
            <option value={0}>Sélectionner...</option>
            {medicaments.map((m: any) => <option key={m.id} value={m.id}>{m.nom}</option>)}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase text-text-secondary/60">Dosage</span>
          <input
            className="w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-sm"
            placeholder="ex. 500mg"
            value={form.dosage}
            onChange={(e) => setForm((c: any) => ({ ...c, dosage: e.target.value }))}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase text-text-secondary/60">Fréquence</span>
          <input
            className="w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-sm"
            placeholder="ex. 2x/jour"
            value={form.frequence}
            onChange={(e) => setForm((c: any) => ({ ...c, frequence: e.target.value }))}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase text-text-secondary/60">Quantité</span>
          <input
            type="number"
            className="w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-sm"
            min={1}
            value={form.quantite}
            onChange={(e) => setForm((c: any) => ({ ...c, quantite: Math.max(1, Number(e.target.value)) }))}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase text-text-secondary/60">Durée</span>
          <input
            type="number"
            className="w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-sm"
            min={0}
            value={form.duree}
            onChange={(e) => setForm((c: any) => ({ ...c, duree: Number(e.target.value) || 0 }))}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase text-text-secondary/60">Instructions</span>
          <input
            className="w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-sm"
            placeholder="ex. à jeun"
            value={form.instructions}
            onChange={(e) => setForm((c: any) => ({ ...c, instructions: e.target.value }))}
          />
        </label>
      </div>

      <div className="flex gap-2 justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" disabled={isLoading || form.medicament_id === 0}>
          {isEditing ? 'Mettre à jour' : 'Ajouter'}
        </Button>
      </div>
    </form>
  );
}

function PharmacieActionModal({
  action,
  motif,
  setMotif,
  equivalenceId,
  setEquivalenceId,
  medicaments,
  onSubmit,
  onCancel,
  isLoading,
}: any) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in">
      <div className="w-full max-w-md rounded-xl border border-brand-border bg-brand-secondary p-6 shadow-xl space-y-4">
        <h3 className="text-base font-semibold text-text-primary">
          {action.type === 'annuler_ligne' ? 'Annuler la ligne' : 'Équivalence thérapeutique'}
        </h3>

        <label className="block space-y-1.5">
          <span className="text-[10px] font-bold uppercase text-text-secondary/60">Motif *</span>
          <textarea
            className="w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
            placeholder="Raison de cette action..."
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            rows={3}
          />
        </label>

        {action.type === 'equivalence' && (
          <label className="block space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-text-secondary/60">Médicament équivalent *</span>
            <select
              className="w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
              value={equivalenceId}
              onChange={(e) => setEquivalenceId(Number(e.target.value))}
            >
              <option value={0}>Sélectionner...</option>
              {medicaments.map((m: any) => <option key={m.id} value={m.id}>{m.nom}</option>)}
            </select>
          </label>
        )}

        <div className="flex gap-2 justify-end">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Annuler
          </Button>
          <Button
            type="button"
            disabled={isLoading || !motif.trim() || (action.type === 'equivalence' && equivalenceId <= 0)}
            onClick={onSubmit}
          >
            Confirmer
          </Button>
        </div>
      </div>
    </div>
  );
}

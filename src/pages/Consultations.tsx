import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ClipboardPen, FileText, FlaskConical,
  HeartPulse, LayoutList, PanelLeft, Pill, Printer, Send,
  ShieldAlert, Stethoscope,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Dialog } from '../components/ui/Dialog';
import { SearchSelect } from '../components/SearchSelect';
import { cn } from '../lib/utils';
import { clinicApi } from '../services/api.service';
import {
  Consultation, ConsultationDetail, ConsultationInput, ConsultationPriority, User,
} from '../types/clinic';
import { ConsultationPrintView } from '../modules/Consultation/ConsultationPrintView';
import { getConsultationPhaseLabel } from '../modules/Consultation/consultationViewStatus';
import { priorityLabel } from '../modules/Consultation/consultationLabels';

// ─── helpers ────────────────────────────────────────────────────────────────

const calcAge = (dateNaissance?: string | null) => {
  if (!dateNaissance) return null;
  const birth = new Date(dateNaissance);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
};

const computeBmi = (poids?: number | null, taille?: number | null) => {
  if (!poids || !taille) return null;
  const m = taille / 100;
  return Number((poids / (m * m)).toFixed(1));
};

const setNum = (v: string) => (v === '' ? null : Number(v));

const emptyForm: ConsultationInput = {
  patient_id: 0, visit_id: null, medecin_id: 0,
  motif: '', notes: '', statut: 'brouillon', priorite: 'routine',
  temperature: null, poids: null, taille: null, tension: '',
  diagnostic: '', orientation: '', chief_complaint: '',
  history_present_illness: '', review_systems: '', objective_exam: '',
  assessment_plan: '', instructions: '', allergies_snapshot: '',
  antecedents_snapshot: '', red_flags: '', clinical_orders: '',
  patient_education: '', pulse: null, respiratory_rate: '', spo2: null,
  pain_scale: null, bmi: null, followup_date: '', facture_mode: 'pending',
  vente_mode: 'pending', rendezvous_mode: 'not_required',
  examens_demandes: '', est_annule: 0,
};

const priorityRank: Record<ConsultationPriority, number> = { critique: 0, urgente: 1, routine: 2 };

function mapDetailToForm(d: Consultation | ConsultationDetail): ConsultationInput {
  return {
    patient_id: d.patient_id, visit_id: d.visit_id, medecin_id: d.medecin_id || 0,
    motif: d.motif || '', notes: d.notes || '', statut: d.statut, priorite: d.priorite,
    temperature: d.temperature ?? null, poids: d.poids ?? null, taille: d.taille ?? null,
    tension: d.tension || '', diagnostic: d.diagnostic || '', orientation: d.orientation || '',
    chief_complaint: d.chief_complaint || '', history_present_illness: d.history_present_illness || '',
    review_systems: d.review_systems || '', objective_exam: d.objective_exam || '',
    assessment_plan: d.assessment_plan || '', instructions: d.instructions || '',
    allergies_snapshot: d.allergies_snapshot || '', antecedents_snapshot: d.antecedents_snapshot || '',
    red_flags: d.red_flags || '', clinical_orders: d.clinical_orders || '',
    patient_education: d.patient_education || '', pulse: d.pulse ?? null,
    respiratory_rate: d.respiratory_rate || '', spo2: d.spo2 ?? null,
    pain_scale: d.pain_scale ?? null, bmi: d.bmi ?? null, followup_date: d.followup_date || '',
    facture_mode: d.facture_mode, vente_mode: d.vente_mode, rendezvous_mode: d.rendezvous_mode,
    examens_demandes: d.examens_demandes || '',
    est_annule: d.est_annule != null && Number(d.est_annule) === 1 ? 1 : 0,
  };
}

// ─── types ───────────────────────────────────────────────────────────────────

type LeftTab = 'file' | 'history';
type ClinicalTab = 'examen' | 'diagnostic' | 'actes';
type ListFilters = {
  statut: '' | 'brouillon' | 'validee' | 'cloturee';
  date_from: string; date_to: string; scope: 'all' | 'today';
};

// ─── component ───────────────────────────────────────────────────────────────

export const Consultations = () => {
  const queryClient = useQueryClient();

  // — UI state
  const [leftTab, setLeftTab] = useState<LeftTab>('file');
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [clinicalTab, setClinicalTab] = useState<ClinicalTab>('examen');
  const [form, setForm] = useState<ConsultationInput>(emptyForm);
  const [dialogPrint, setDialogPrint] = useState(false);
  const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false);
  const [prescriptionItems, setPrescriptionItems] = useState<any[]>([]);
  const [prescriptionItemForm, setPrescriptionItemForm] = useState<any>({
    type: 'medicament',
    medicament_id: 0,
    acte_id: 0,
    quantite: 1,
    unite: 'unite',
    dosage: '',
    frequence: '',
    duree: 0,
    duree_unite: 'jours',
    instructions: '',
  });
  const [listFilters, setListFilters] = useState<ListFilters>({
    statut: '', date_from: '', date_to: '', scope: 'all',
  });
  const [listSelectedId, setListSelectedId] = useState<number | null>(null);

  // — queries
  const { data: queue = [] } = useQuery({
    queryKey: ['queue', 'consultation'],
    queryFn: () => clinicApi.getQueue('consultation'),
    refetchInterval: 15_000,
  });
  const { data: services = [] } = useQuery({ queryKey: ['services'], queryFn: () => clinicApi.getServices() });
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => clinicApi.getUsers() });
  const { data: actes = [] } = useQuery({ queryKey: ['actes'], queryFn: () => clinicApi.getActes() });
  const { data: medicaments = [] } = useQuery({ queryKey: ['medicaments'], queryFn: () => clinicApi.getMedicaments() });

  const { data: consultationList = [], isLoading: listLoading } = useQuery({
    queryKey: ['consultations', 'list', listFilters],
    queryFn: () => clinicApi.getConsultations({
      scope: listFilters.date_from || listFilters.date_to ? undefined : listFilters.scope,
      statut: listFilters.statut || undefined,
      date_from: listFilters.date_from || undefined,
      date_to: listFilters.date_to || undefined,
    }),
    enabled: leftTab === 'history',
  });

  // — derived: current selection in file mode
  const selectedTicket = useMemo(
    () => queue.find((t) => t.id === selectedTicketId) || null,
    [queue, selectedTicketId],
  );
  const pharmacyService = services.find((s) => s.slug === 'pharmacie');
  const cashService = services.find((s) => s.slug === 'caisse');
  const medecins = users.filter((u: User) => u.role === 'medecin');

  // — visit + consultation for selected ticket
  const fileVisitId = leftTab === 'file' && selectedTicket ? selectedTicket.visit_id : null;
  const { data: fileVisitDetail } = useQuery({
    queryKey: ['visit-detail', fileVisitId],
    queryFn: () => clinicApi.getVisitDetail(fileVisitId!),
    enabled: !!fileVisitId,
  });

  const fileConsultationId = fileVisitDetail?.consultation?.id ?? null;
  const activeConsultationId = leftTab === 'file' ? fileConsultationId : listSelectedId;

  const { data: consultationDetail } = useQuery({
    queryKey: ['consultation-detail', activeConsultationId],
    queryFn: () => clinicApi.getConsultationDetail(activeConsultationId!),
    enabled: !!activeConsultationId,
  });

  const patientIdForSummary = fileVisitDetail?.patient_id ?? consultationDetail?.patient_id ?? null;
  const { data: patientSummary } = useQuery({
    queryKey: ['patient-clinical-summary', patientIdForSummary],
    queryFn: () => clinicApi.getPatientClinicalSummary(patientIdForSummary!),
    enabled: !!patientIdForSummary,
  });

  // — filtered queue: non-done tickets, sorted by priority then arrival
  const filteredQueue = useMemo(() =>
    queue
      .filter((t) => t.statut !== 'done')
      .sort((a, b) => {
        const p = priorityRank[a.priorite] - priorityRank[b.priorite];
        return p !== 0 ? p : new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }),
    [queue],
  );

  const filteredQueueRef = useRef(filteredQueue);
  useEffect(() => { filteredQueueRef.current = filteredQueue; }, [filteredQueue]);

  // — selected list row (history mode)
  const selectedListRow = useMemo(
    () => consultationList.find((c) => c.id === listSelectedId) ?? null,
    [listSelectedId, consultationList],
  );

  // — derived patient info
  const currentVisit = leftTab === 'file' ? fileVisitDetail : null;
  const patientAge = calcAge(
    currentVisit?.patient_date_naissance ?? consultationDetail?.patient_date_naissance,
  );
  const patientSexe = currentVisit?.patient_sexe ?? consultationDetail?.patient_sexe;
  const patientNom = currentVisit
    ? `${currentVisit.patient_nom} ${currentVisit.patient_prenom || ''}`.trim()
    : consultationDetail
      ? `${consultationDetail.patient_nom} ${consultationDetail.patient_prenom || ''}`.trim()
      : '';

  const isReadOnly = Boolean(
    Number(form.est_annule) === 1 ||
    Number(consultationDetail?.est_annule) === 1 ||
    form.statut === 'cloturee' ||
    consultationDetail?.statut === 'cloturee' ||
    leftTab === 'history',
  );

  const phaseLabel = leftTab === 'file'
    ? getConsultationPhaseLabel(consultationDetail?.statut || 'brouillon', {
        estAnnule: consultationDetail?.est_annule ?? form.est_annule,
        ticketStatut: selectedTicket?.statut,
      })
    : selectedListRow
      ? getConsultationPhaseLabel(selectedListRow.statut, { estAnnule: selectedListRow.est_annule })
      : '';

  // — effects
  useEffect(() => {
    // Auto-select first in_progress ticket
    if (!selectedTicketId && filteredQueue.length > 0) {
      const inProgress = filteredQueue.find((t) => t.statut === 'in_progress');
      setSelectedTicketId((inProgress ?? filteredQueue[0]).id);
    }
  }, [filteredQueue, selectedTicketId]);

  useEffect(() => {
    if (leftTab === 'file') {
      if (!fileVisitDetail) return;
      if (consultationDetail && fileConsultationId && consultationDetail.id === fileConsultationId) {
        setForm(mapDetailToForm(consultationDetail));
      } else {
        setForm((prev) => ({
          ...emptyForm,
          patient_id: fileVisitDetail.patient_id,
          visit_id: fileVisitDetail.id,
          priorite: fileVisitDetail.priorite,
          medecin_id: prev.medecin_id || 0,
        }));
      }
    } else if (leftTab === 'history' && consultationDetail && listSelectedId === consultationDetail.id) {
      setForm(mapDetailToForm(consultationDetail));
    }
  }, [leftTab, fileVisitDetail, consultationDetail, fileConsultationId, listSelectedId]);

  useEffect(() => {
    if (leftTab === 'history' && !listSelectedId) setForm(emptyForm);
  }, [leftTab, listSelectedId]);

  useEffect(() => {
    const bmi = computeBmi(form.poids, form.taille);
    if (bmi !== form.bmi) setForm((c) => ({ ...c, bmi }));
  }, [form.poids, form.taille, form.bmi]);

  // — mutations
  const consultationId = activeConsultationId;

  const saveConsultation = useMutation({
    mutationFn: async (status?: ConsultationInput['statut']) => {
      const payload = { ...form, statut: status || form.statut };
      if (consultationId) {
        await clinicApi.updateConsultation(consultationId, payload);
        return consultationId;
      }
      return clinicApi.createConsultation(payload);
    },
    onSuccess: async () => {
      toast.success(consultationId ? 'Consultation enregistrée' : 'Consultation créée');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['consultation-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['consultations'] }),
        queryClient.invalidateQueries({ queryKey: ['visit-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['queue'] }),
      ]);
    },
    onError: (e: { response?: { data?: { error?: string } }; message?: string }) => {
      toast.error(e?.response?.data?.error || e.message || 'Enregistrement impossible');
    },
  });

  const startTicket = useMutation({
    mutationFn: (id: number) => clinicApi.startQueueTicket(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['queue'] }),
  });

  const createPrescriptionWithItems = useMutation({
    mutationFn: async (action: 'caisse' | 'pharmacie' | 'service') => {
      if (!consultationId) throw new Error('Consultation not found');
      const rx = await clinicApi.createPrescription({
        patient_id: form.patient_id,
        consultation_id: consultationId!,
        visit_id: form.visit_id,
        notes: form.notes,
        diagnostic_snapshot: form.diagnostic || null,
        patient_instructions: form.instructions || form.patient_education || null,
        allergies_snapshot: form.allergies_snapshot || null,
      });
      // Add items to the prescription (in real implementation, should be in one transaction on backend)
      for (const item of prescriptionItems) {
        if (item.medicament_id) {
          await clinicApi.post(`/api/prescriptions/${rx.id}/items`, {
            medicament_id: item.medicament_id,
            quantite: item.quantite,
            unite: item.unite,
            dosage: item.dosage,
            frequence: item.frequence,
            duree: item.duree,
            duree_unite: item.duree_unite,
            instructions: item.instructions,
          });
        } else if (item.acte_id) {
          await clinicApi.post(`/api/prescriptions/${rx.id}/items`, {
            acte_id: item.acte_id,
            quantite: item.quantite,
            instructions: item.instructions,
          });
        }
      }
      return { rx, action };
    },
    onSuccess: async (data) => {
      toast.success('Ordonnance créée et transmise');
      setPrescriptionModalOpen(false);
      setPrescriptionItems([]);
      setPrescriptionItemForm({
        type: 'medicament',
        medicament_id: 0,
        acte_id: 0,
        quantite: 1,
        unite: 'unite',
        dosage: '',
        frequence: '',
        duree: 0,
        duree_unite: 'jours',
        instructions: '',
      });
      await queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      await queryClient.invalidateQueries({ queryKey: ['consultation-detail', consultationId] });

      // Redirect based on action
      if (data.action === 'caisse') {
        navigate('/payments');
      } else if (data.action === 'pharmacie') {
        navigate('/pharmacie');
      } else if (data.action === 'service') {
        // Stay in consultation or redirect to service management
        navigate('/consultations');
      }
    },
    onError: (e: any) => {
      toast.error(e?.message || 'Erreur lors de la création de l\'ordonnance');
    },
  });

  // Orientation: save + transfer/complete ticket in one action
  const orientAndClose = useMutation({
    mutationFn: async (dest: 'pharmacie' | 'caisse' | 'sortie') => {
      if (!consultationId || !selectedTicketId) throw new Error('Aucune consultation active');
      await clinicApi.updateConsultation(consultationId, { ...form, statut: 'validee' });
      if (dest === 'sortie') {
        await clinicApi.completeQueueTicket(selectedTicketId);
      } else {
        const svc = dest === 'pharmacie' ? pharmacyService : cashService;
        if (svc) {
          await clinicApi.transferQueueTicket(selectedTicketId, svc.id, `Orientation vers ${svc.nom}`);
        } else {
          await clinicApi.completeQueueTicket(selectedTicketId);
        }
      }
    },
    onSuccess: async (_, dest) => {
      const msg = { pharmacie: 'Patient orienté vers la pharmacie', caisse: 'Patient orienté vers la caisse', sortie: 'Patient sorti — consultation clôturée' }[dest];
      toast.success(msg);
      const next = filteredQueueRef.current.find((t) => t.id !== selectedTicketId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['queue'] }),
        queryClient.invalidateQueries({ queryKey: ['consultations'] }),
        queryClient.invalidateQueries({ queryKey: ['visit-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['consultation-detail'] }),
      ]);
      setSelectedTicketId(next?.id ?? null);
      setForm(emptyForm);
      setClinicalTab('examen');
    },
    onError: (e: { response?: { data?: { error?: string } }; message?: string }) => {
      toast.error(e?.response?.data?.error || 'Orientation impossible');
    },
  });

  const handleSelectTicket = useCallback((ticketId: number) => {
    setSelectedTicketId(ticketId);
    setClinicalTab('examen');
    const ticket = queue.find((t) => t.id === ticketId);
    if (ticket?.statut === 'called') startTicket.mutate(ticketId);
  }, [queue, startTicket]);

  // — stats
  const queueInProgress = filteredQueue.filter((t) => t.statut === 'in_progress').length;
  const queueWaiting = filteredQueue.filter((t) => t.statut === 'waiting' || t.statut === 'called').length;
  const queuePriority = filteredQueue.filter((t) => t.priorite !== 'routine').length;

  const priorityBorder = (p: string) =>
    p === 'critique' ? 'border-l-rose-500' : p === 'urgente' ? 'border-l-amber-500' : 'border-l-slate-600/30';

  const clinicalReady = !!consultationDetail && (
    leftTab === 'file' ? !!fileVisitDetail : listSelectedId === consultationDetail.id
  );

  const printData = useMemo(() => {
    if (!consultationDetail) return null;
    const currentMedecin = medecins.find((u) => u.id === form.medecin_id);
    return {
      patientName: patientNom,
      visitCode: fileVisitDetail?.code_visite || (consultationDetail.visit_id ? `VIS-${consultationDetail.visit_id}` : '—'),
      med: (consultationDetail as Consultation).medecin_nom?.trim() ||
        (currentMedecin ? `${currentMedecin.nom} ${currentMedecin.prenom || ''}`.trim() : '—'),
    };
  }, [consultationDetail, patientNom, fileVisitDetail, medecins, form.medecin_id]);

  // ─── render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col space-y-3 animate-in fade-in duration-500 max-w-[1600px] mx-auto">

      {/* ── HEADER ── */}
      <header className="google-ai-border flex items-center justify-between rounded-xl border border-brand-border bg-brand-secondary/30 px-4 py-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight text-text-primary uppercase italic">
            <Stethoscope className="h-4 w-4 text-brand-accent" />
            Consultations
          </h1>
          <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary">
            Station de travail médecin
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!!consultationId && (
            <Button onClick={() => setDialogPrint(true)} className="gap-2 text-[10px]">
              <Printer className="h-3.5 w-3.5" />
              Imprimer
            </Button>
          )}
        </div>
      </header>

      {/* ── STATS ── */}
      <div className="grid gap-2 grid-cols-3">
        {[
          { label: 'En consultation', value: queueInProgress, icon: Stethoscope, color: 'text-brand-accent' },
          { label: 'En attente', value: queueWaiting, icon: ClipboardPen, color: 'text-amber-400' },
          { label: 'Urgents / Critiques', value: queuePriority, icon: ShieldAlert, color: 'text-rose-400' },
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

      {/* ── MAIN ── */}
      <div className="flex min-h-[min(74vh,880px)] flex-1 gap-3">

        {/* ── LEFT PANEL ── */}
        <div className="flex w-72 shrink-0 flex-col overflow-hidden rounded-xl border border-brand-border bg-brand-bg/20 shadow-xl backdrop-blur-xl">

          {/* Left tabs */}
          <div className="flex shrink-0 border-b border-brand-border bg-brand-secondary/50">
            {([
              { key: 'file' as const, label: 'Mes patients', icon: PanelLeft },
              { key: 'history' as const, label: 'Historique', icon: LayoutList },
            ] as const).map(({ key, label, icon: Icon }) => (
              <button
                key={key} type="button" onClick={() => setLeftTab(key)}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 py-2.5 text-[9px] font-bold uppercase tracking-widest transition-all',
                  leftTab === key ? 'border-b-2 border-brand-accent text-brand-accent' : 'text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            ))}
          </div>

          {/* ── FILE tab: patient cards ── */}
          {leftTab === 'file' && (
            <>
              <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">
                {filteredQueue.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 p-8 text-center">
                    <CheckCircle2 className="h-8 w-8 text-emerald-400/40" />
                    <p className="font-mono text-[9px] uppercase italic tracking-widest text-text-secondary">
                      Aucun patient en attente
                    </p>
                  </div>
                ) : (
                  filteredQueue.map((ticket) => {
                    const isSelected = selectedTicket?.id === ticket.id;
                    const isActive = ticket.statut === 'in_progress';
                    return (
                      <button
                        key={ticket.id} type="button"
                        onClick={() => handleSelectTicket(ticket.id)}
                        className={cn(
                          'group w-full border-b border-brand-border/10 text-left transition-all duration-200 border-l-4 px-3 py-3',
                          priorityBorder(ticket.priorite),
                          isSelected
                            ? 'bg-brand-accent/10 shadow-[inset_10px_0_30px_rgba(0,242,255,0.08)]'
                            : isActive
                              ? 'bg-brand-secondary/30 hover:bg-brand-accent/[0.04]'
                              : 'opacity-60 hover:opacity-80 hover:bg-brand-accent/[0.03]',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className={cn(
                              'truncate text-[12px] font-bold uppercase tracking-tight',
                              isSelected ? 'text-brand-accent' : 'text-text-primary group-hover:text-brand-accent',
                            )}>
                              {ticket.patient_nom} {ticket.patient_prenom}
                            </p>
                            <p className="text-[9px] tracking-widest text-text-secondary opacity-80">
                              {ticket.statut === 'in_progress' ? '● En salle' : ticket.statut === 'called' ? '→ Appelé' : '⏳ En attente'}
                              {' · '}
                              {ticket.arrival_at
                                ? new Date(ticket.arrival_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
                                : '--:--'}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-0.5">
                            <StatusBadge value={ticket.priorite} />
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              <div className="shrink-0 border-t border-brand-border bg-brand-sidebar/50 px-3 py-1.5">
                <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-text-secondary/60">
                  {filteredQueue.length} patient(s) · auto-refresh 15s
                </span>
              </div>
            </>
          )}

          {/* ── HISTORY tab ── */}
          {leftTab === 'history' && (
            <>
              <div className="shrink-0 space-y-2 border-b border-brand-border/50 p-2">
                <select
                  value={listFilters.scope}
                  onChange={(e) => setListFilters((f) => ({ ...f, scope: e.target.value as 'all' | 'today' }))}
                  className="w-full rounded-lg border border-brand-border bg-brand-bg/50 px-2 py-1.5 text-[9px] font-bold uppercase text-text-secondary"
                >
                  <option value="all">Toutes périodes</option>
                  <option value="today">Aujourd&apos;hui</option>
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="date"
                    className="rounded-lg border border-brand-border bg-brand-bg/50 px-2 py-1.5 text-[9px] font-mono text-text-primary"
                    value={listFilters.date_from}
                    onChange={(e) => setListFilters((f) => ({ ...f, date_from: e.target.value }))} />
                  <input type="date"
                    className="rounded-lg border border-brand-border bg-brand-bg/50 px-2 py-1.5 text-[9px] font-mono text-text-primary"
                    value={listFilters.date_to}
                    onChange={(e) => setListFilters((f) => ({ ...f, date_to: e.target.value }))} />
                </div>
                <select
                  className="w-full rounded-lg border border-brand-border bg-brand-bg/50 px-2 py-1.5 text-[9px] font-bold uppercase text-text-secondary"
                  value={listFilters.statut}
                  onChange={(e) => setListFilters((f) => ({ ...f, statut: e.target.value as ListFilters['statut'] }))}
                >
                  <option value="">Statut · tous</option>
                  <option value="brouillon">Brouillon</option>
                  <option value="validee">Validée</option>
                  <option value="cloturee">Clôturée</option>
                </select>
              </div>
              <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">
                {listLoading ? (
                  <div className="animate-pulse p-6 text-center font-mono text-[9px] uppercase tracking-widest text-text-secondary">Chargement…</div>
                ) : consultationList.length === 0 ? (
                  <div className="p-6 text-center font-mono text-[9px] uppercase italic tracking-widest text-text-secondary">Aucun résultat</div>
                ) : (
                  consultationList.map((row) => (
                    <button key={row.id} type="button"
                      onClick={() => setListSelectedId(row.id)}
                      className={cn(
                        'group w-full border-b border-brand-border/10 text-left transition-all duration-200 border-l-4 px-3 py-3',
                        priorityBorder(row.priorite),
                        listSelectedId === row.id
                          ? 'bg-brand-accent/10 shadow-[inset_10px_0_30px_rgba(0,242,255,0.08)]'
                          : 'hover:bg-brand-accent/[0.04]',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className={cn('truncate text-[12px] font-bold uppercase tracking-tight',
                            listSelectedId === row.id ? 'text-brand-accent' : 'text-text-primary group-hover:text-brand-accent')}>
                            {row.patient_nom} {row.patient_prenom}
                          </p>
                          <p className="text-[9px] text-text-secondary opacity-80">
                            {new Date(row.date_consultation).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                          </p>
                        </div>
                        <StatusBadge value={row.statut} />
                      </div>
                    </button>
                  ))
                )}
              </div>
              <div className="shrink-0 border-t border-brand-border bg-brand-sidebar/50 px-3 py-1.5">
                <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-text-secondary/60">
                  {consultationList.length} résultat(s)
                </span>
              </div>
            </>
          )}
        </div>

        {/* ── RIGHT PANEL ── */}
        <div className="relative flex flex-1 flex-col overflow-hidden rounded-xl border border-brand-border bg-brand-bg/20 shadow-xl backdrop-blur-xl">
          <div className="pointer-events-none absolute inset-0 opacity-[0.03] bg-[radial-gradient(#00f2ff_1px,transparent_1px)] [background-size:16px_16px]" />

          {/* Empty state */}
          {leftTab === 'file' && !fileVisitDetail && (
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 p-8">
              <Stethoscope className="h-12 w-12 text-brand-accent/15" />
              <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary">
                Sélectionnez un patient
              </p>
            </div>
          )}
          {leftTab === 'history' && !listSelectedId && (
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 p-8">
              <FileText className="h-12 w-12 text-brand-accent/15" />
              <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary">
                Sélectionnez une consultation dans l&apos;historique
              </p>
            </div>
          )}

          {/* Consultation workspace */}
          {((leftTab === 'file' && fileVisitDetail) || (leftTab === 'history' && !!listSelectedId)) && (
            <fieldset disabled={isReadOnly} className="relative z-10 flex min-h-0 flex-1 flex-col border-0 p-0 disabled:opacity-70">

              {/* ── PATIENT HEADER STRIP ── */}
              <div className="shrink-0 border-b border-brand-border bg-brand-secondary/40 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {/* Avatar */}
                    <div className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase',
                      patientSexe === 'M' ? 'bg-blue-500/20 text-blue-400' : 'bg-pink-500/20 text-pink-400',
                    )}>
                      {patientNom[0]}
                    </div>
                    <div>
                      <div className="text-base font-bold uppercase tracking-tight text-text-primary">
                        {patientNom}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] text-text-secondary">
                        {patientAge != null && <span>{patientAge} ans</span>}
                        {patientSexe && (
                          <span className={patientSexe === 'M' ? 'text-blue-400' : 'text-pink-400'}>
                            {patientSexe === 'M' ? 'Homme' : 'Femme'}
                          </span>
                        )}
                        {fileVisitDetail?.code_visite && <span>{fileVisitDetail.code_visite}</span>}
                        {phaseLabel && <span className="text-brand-accent">{phaseLabel}</span>}
                      </div>
                      {/* Allergies pill */}
                      {form.allergies_snapshot && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] text-amber-300">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {form.allergies_snapshot.slice(0, 60)}{form.allergies_snapshot.length > 60 ? '…' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Médecin + priorité + status */}
                  <div className="flex flex-wrap items-center gap-2">
                    <SearchSelect
                      value={form.medecin_id || 0}
                      onChange={(id) => setForm((c) => ({ ...c, medecin_id: id }))}
                      options={medecins.map((u) => ({ id: u.id, nom: `${u.nom} ${u.prenom}` }))}
                      placeholder="Médecin…"
                      className="min-w-32"
                    />
                    <select
                      className="rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-[10px] focus:border-brand-accent/50 focus:outline-none"
                      value={form.priorite}
                      onChange={(e) => setForm((c) => ({ ...c, priorite: e.target.value as ConsultationPriority }))}
                    >
                      {(Object.keys(priorityLabel) as ConsultationPriority[]).map((k) => (
                        <option key={k} value={k}>{priorityLabel[k]}</option>
                      ))}
                    </select>
                    <StatusBadge value={consultationDetail?.statut || form.statut || 'brouillon'} />
                    {!!consultationId && (
                      <Link to="/prescriptions"
                        className="inline-flex items-center gap-1 rounded-md border border-brand-border px-2 py-1 text-[9px] text-text-secondary transition hover:border-brand-accent/50 hover:text-brand-accent">
                        <Pill className="h-3 w-3" />
                        Ordonnances
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {/* ── VITALS BAR ── */}
              <div className="shrink-0 border-b border-brand-border/60 bg-brand-secondary/20 px-4 py-2.5">
                <div className="grid grid-cols-7 gap-2">
                  {[
                    { label: 'Temp. °C', type: 'number', step: '0.1', value: form.temperature ?? '', onChange: (v: string) => setForm((c) => ({ ...c, temperature: setNum(v) })), placeholder: '37.0' },
                    { label: 'TA mmHg', type: 'text', value: form.tension || '', onChange: (v: string) => setForm((c) => ({ ...c, tension: v })), placeholder: '120/80' },
                    { label: 'SpO2 %', type: 'number', step: '0.1', value: form.spo2 ?? '', onChange: (v: string) => setForm((c) => ({ ...c, spo2: setNum(v) })), placeholder: '98' },
                    { label: 'Pouls /min', type: 'number', value: form.pulse ?? '', onChange: (v: string) => setForm((c) => ({ ...c, pulse: setNum(v) })), placeholder: '72' },
                    { label: 'Poids kg', type: 'number', step: '0.1', value: form.poids ?? '', onChange: (v: string) => setForm((c) => ({ ...c, poids: setNum(v) })), placeholder: '70' },
                    { label: 'Taille cm', type: 'number', value: form.taille ?? '', onChange: (v: string) => setForm((c) => ({ ...c, taille: setNum(v) })), placeholder: '170' },
                  ].map(({ label, type, step, value, onChange, placeholder }) => (
                    <label key={label} className="space-y-1">
                      <span className="block font-mono text-[8px] uppercase tracking-widest text-text-secondary">{label}</span>
                      <input
                        type={type} step={step} placeholder={placeholder}
                        value={value as string}
                        onChange={(e) => onChange(e.target.value)}
                        className="w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-center font-mono text-sm text-text-primary transition-colors focus:border-brand-accent/60 focus:outline-none"
                      />
                    </label>
                  ))}
                  {/* IMC auto */}
                  <label className="space-y-1">
                    <span className="block font-mono text-[8px] uppercase tracking-widest text-text-secondary">IMC auto</span>
                    <div className={cn(
                      'flex w-full items-center justify-center rounded-lg border bg-brand-bg/50 px-2 py-1.5 font-mono text-sm',
                      form.bmi == null ? 'border-brand-border text-text-secondary/40'
                        : form.bmi < 18.5 ? 'border-blue-500/30 text-blue-400'
                          : form.bmi < 25 ? 'border-emerald-500/30 text-emerald-400'
                            : form.bmi < 30 ? 'border-amber-500/30 text-amber-400'
                              : 'border-rose-500/30 text-rose-400',
                    )}>
                      {form.bmi ?? '—'}
                    </div>
                  </label>
                </div>
              </div>

              {/* ── CLINICAL TABS ── */}
              <div className="shrink-0 flex border-b border-brand-border bg-brand-secondary/30">
                {([
                  { key: 'examen' as const, label: 'Examen', icon: HeartPulse },
                  { key: 'diagnostic' as const, label: 'Diagnostic', icon: FileText },
                  { key: 'actes' as const, label: 'Actes', icon: FlaskConical },
                ] as const).map(({ key, label, icon: Icon }) => (
                  <button key={key} type="button" onClick={() => setClinicalTab(key)}
                    className={cn(
                      'flex items-center gap-1.5 border-b-2 px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest transition-all',
                      clinicalTab === key
                        ? 'border-brand-accent text-brand-accent'
                        : 'border-transparent text-text-secondary hover:text-text-primary',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                    {key === 'actes' && (consultationDetail?.actes?.length ?? 0) > 0 && (
                      <span className="ml-0.5 rounded-full bg-brand-accent/20 px-1.5 py-0.5 font-mono text-[8px] text-brand-accent">
                        {consultationDetail!.actes!.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* ── TAB CONTENT (scrollable) ── */}
              <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">

                {/* TAB: EXAMEN */}
                {clinicalTab === 'examen' && (
                  <div className="space-y-4 p-4">
                    {/* Motif — prominent */}
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-brand-accent">Motif de consultation *</span>
                      <input
                        className="w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2.5 text-sm text-text-primary placeholder-text-secondary/40 transition-colors focus:border-brand-accent/60 focus:outline-none"
                        placeholder="Raison principale de la visite…"
                        value={form.motif}
                        onChange={(e) => setForm((c) => ({ ...c, motif: e.target.value }))}
                      />
                    </label>

                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Plainte principale</span>
                        <textarea
                          className="min-h-[80px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-brand-accent/60 focus:outline-none"
                          placeholder="Ce que le patient décrit…"
                          value={form.chief_complaint || ''}
                          onChange={(e) => setForm((c) => ({ ...c, chief_complaint: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Histoire de la maladie</span>
                        <textarea
                          className="min-h-[80px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-brand-accent/60 focus:outline-none"
                          placeholder="Début, évolution, facteurs…"
                          value={form.history_present_illness || ''}
                          onChange={(e) => setForm((c) => ({ ...c, history_present_illness: e.target.value }))}
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-text-secondary">Examen physique</span>
                      <textarea
                        className="min-h-[100px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-brand-accent/60 focus:outline-none"
                        placeholder="Résultats de l'examen clinique…"
                        value={form.objective_exam || ''}
                        onChange={(e) => setForm((c) => ({ ...c, objective_exam: e.target.value }))}
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-text-secondary">Revue des systèmes</span>
                      <textarea
                        className="min-h-[70px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-brand-accent/60 focus:outline-none"
                        value={form.review_systems || ''}
                        onChange={(e) => setForm((c) => ({ ...c, review_systems: e.target.value }))}
                      />
                    </label>

                    {/* Safety alerts: allergies / antécédents / drapeaux */}
                    <div className="grid gap-3 md:grid-cols-3">
                      <label className="block space-y-1 border-l-2 border-amber-500/50 pl-3">
                        <span className="flex items-center gap-1 text-[11px] text-amber-400">
                          <AlertTriangle className="h-3 w-3" /> Allergies
                        </span>
                        <textarea
                          className="min-h-[70px] w-full rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-amber-500/50 focus:outline-none"
                          placeholder="Pénicilline, AINS…"
                          value={form.allergies_snapshot || ''}
                          onChange={(e) => setForm((c) => ({ ...c, allergies_snapshot: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1 border-l-2 border-blue-500/50 pl-3">
                        <span className="text-[11px] text-blue-400">Antécédents utiles</span>
                        <textarea
                          className="min-h-[70px] w-full rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-blue-500/50 focus:outline-none"
                          placeholder="Médicaux, chirurgicaux…"
                          value={form.antecedents_snapshot || ''}
                          onChange={(e) => setForm((c) => ({ ...c, antecedents_snapshot: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1 border-l-2 border-rose-500/50 pl-3">
                        <span className="flex items-center gap-1 text-[11px] text-rose-400">
                          <ShieldAlert className="h-3 w-3" /> Drapeaux rouges
                        </span>
                        <textarea
                          className="min-h-[70px] w-full rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-rose-500/50 focus:outline-none"
                          placeholder="Signes d'alarme…"
                          value={form.red_flags || ''}
                          onChange={(e) => setForm((c) => ({ ...c, red_flags: e.target.value }))}
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="flex items-center gap-1 text-[11px] text-text-secondary">
                        <FlaskConical className="h-3 w-3 text-brand-accent" />
                        Examens complémentaires demandés
                      </span>
                      <textarea
                        className="min-h-[70px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-brand-accent/60 focus:outline-none"
                        placeholder="NFS, CRP, radio thorax, écho…"
                        value={form.examens_demandes || ''}
                        onChange={(e) => setForm((c) => ({ ...c, examens_demandes: e.target.value }))}
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-text-secondary">Notes cliniques (compte rendu libre)</span>
                      <textarea
                        className="min-h-[80px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary placeholder-text-secondary/40 focus:border-brand-accent/60 focus:outline-none"
                        value={form.notes}
                        onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))}
                      />
                    </label>
                  </div>
                )}

                {/* TAB: DIAGNOSTIC */}
                {clinicalTab === 'diagnostic' && (
                  <div className="space-y-4 p-4">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-brand-accent">Diagnostic *</span>
                      <textarea
                        className="min-h-[100px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2.5 text-base font-medium text-text-primary placeholder-text-secondary/40 focus:border-brand-accent/60 focus:outline-none"
                        placeholder="Diagnostic retenu…"
                        value={form.diagnostic || ''}
                        onChange={(e) => setForm((c) => ({ ...c, diagnostic: e.target.value }))}
                      />
                    </label>

                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Plan de prise en charge</span>
                        <textarea
                          className="min-h-[90px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary focus:border-brand-accent/60 focus:outline-none"
                          value={form.assessment_plan || ''}
                          onChange={(e) => setForm((c) => ({ ...c, assessment_plan: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Instructions au patient</span>
                        <textarea
                          className="min-h-[90px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary focus:border-brand-accent/60 focus:outline-none"
                          placeholder="Consignes de sortie…"
                          value={form.instructions || ''}
                          onChange={(e) => setForm((c) => ({ ...c, instructions: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Ordres cliniques structurés</span>
                        <textarea
                          className="min-h-[80px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary focus:border-brand-accent/60 focus:outline-none"
                          placeholder="Biologie, soins infirmiers…"
                          value={form.clinical_orders || ''}
                          onChange={(e) => setForm((c) => ({ ...c, clinical_orders: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Éducation thérapeutique</span>
                        <textarea
                          className="min-h-[80px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary focus:border-brand-accent/60 focus:outline-none"
                          placeholder="Règles hygiéno-diététiques…"
                          value={form.patient_education || ''}
                          onChange={(e) => setForm((c) => ({ ...c, patient_education: e.target.value }))}
                        />
                      </label>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Orientation (note libre)</span>
                        <textarea
                          className="min-h-[60px] w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary focus:border-brand-accent/60 focus:outline-none"
                          value={form.orientation || ''}
                          onChange={(e) => setForm((c) => ({ ...c, orientation: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-text-secondary">Date de suivi</span>
                        <input type="date"
                          className="w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary focus:border-brand-accent/60 focus:outline-none"
                          value={form.followup_date || ''}
                          onChange={(e) => setForm((c) => ({ ...c, followup_date: e.target.value }))}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* TAB: ACTES */}
                {clinicalTab === 'actes' && (
                  <div className="space-y-4 p-4">
                    {/* Acts list */}
                    {(consultationDetail?.actes?.length ?? 0) === 0 ? (
                      <div className="rounded-xl border border-dashed border-brand-border p-8 text-center font-mono text-[9px] uppercase italic tracking-widest text-text-secondary">
                        Aucun acte enregistré
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {consultationDetail!.actes!.map((a) => (
                          <div key={a.id} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-bg/50 px-4 py-3">
                            <div>
                              <div className="font-medium text-text-primary">{a.acte_nom}</div>
                              <div className="font-mono text-[10px] text-text-secondary">
                                {a.quantite} × {Number(a.prix_unitaire).toLocaleString('fr-FR')} Ar
                              </div>
                            </div>
                            <div className="font-bold text-text-primary">
                              {Number(a.montant_total).toLocaleString('fr-FR')} Ar
                            </div>
                          </div>
                        ))}
                        {/* Total */}
                        <div className="flex items-center justify-between rounded-lg border border-brand-accent/20 bg-brand-accent/5 px-4 py-3">
                          <span className="font-bold uppercase tracking-widest text-text-primary text-sm">Total</span>
                          <span className="text-lg font-bold text-brand-accent">
                            {consultationDetail!.actes!.reduce((s, a) => s + Number(a.montant_total), 0).toLocaleString('fr-FR')} Ar
                          </span>
                        </div>
                      </div>
                    )}

                  </div>
                )}
              </div>

              {/* Prescriptions link */}
              {!!consultationId && (
                <div className="flex items-center gap-2 border-t border-brand-border px-4 py-3">
                  <Button type="button" variant="secondary"
                    className="gap-2 border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 text-[10px]"
                    onClick={() => setPrescriptionModalOpen(true)}
                    disabled={prescriptionModalOpen}
                  >
                    <Pill className="h-3.5 w-3.5" />
                    Initier une ordonnance
                  </Button>
                  <Link to="/prescriptions"
                    className="rounded-md border border-brand-border px-3 py-1.5 text-[10px] text-text-secondary transition hover:border-brand-accent/50 hover:text-brand-accent">
                    Voir toutes les ordonnances →
                  </Link>
                </div>
              )}

              {/* ── BOTTOM DECISION BAR ── */}
              {!isReadOnly && (
                <div className="shrink-0 border-t border-brand-border bg-brand-secondary/50 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* Save actions */}
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" className="text-[10px]"
                        onClick={() => saveConsultation.mutate('brouillon')}
                        disabled={saveConsultation.isPending}
                      >
                        💾 Brouillon
                      </Button>
                      <Button className="text-[10px]"
                        onClick={() => saveConsultation.mutate('validee')}
                        disabled={saveConsultation.isPending}
                      >
                        ✓ Valider
                      </Button>
                    </div>

                    {/* Orientation */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary">
                        Orienter →
                      </span>
                      <Button type="button" variant="secondary"
                        className="border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500 hover:text-white text-[10px]"
                        onClick={() => orientAndClose.mutate('pharmacie')}
                        disabled={!consultationId || !selectedTicketId || orientAndClose.isPending}
                      >
                        <Send className="mr-1 h-3 w-3" />
                        Pharmacie
                      </Button>
                      <Button type="button" variant="secondary"
                        className="border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-white text-[10px]"
                        onClick={() => orientAndClose.mutate('caisse')}
                        disabled={!consultationId || !selectedTicketId || orientAndClose.isPending}
                      >
                        <Send className="mr-1 h-3 w-3" />
                        Caisse
                      </Button>
                      <Button type="button" variant="secondary"
                        className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-white text-[10px]"
                        onClick={() => orientAndClose.mutate('sortie')}
                        disabled={!consultationId || !selectedTicketId || orientAndClose.isPending}
                      >
                        ✓ Sortie directe
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Read-only banner */}
              {isReadOnly && (
                <div className="shrink-0 border-t border-brand-border bg-brand-secondary/30 px-4 py-2.5">
                  <p className="text-center font-mono text-[9px] uppercase tracking-widest text-text-secondary">
                    {leftTab === 'history' ? 'Consultation en lecture seule (historique)' : 'Consultation clôturée ou annulée — lecture seule'}
                  </p>
                </div>
              )}
            </fieldset>
          )}
        </div>
      </div>

      {/* ── DIALOG: Print ── */}
      <Dialog open={dialogPrint} onClose={() => setDialogPrint(false)} title="Aperçu avant impression" size="lg">
        {printData && consultationDetail ? (
          <div className="consultation-print-root">
            <ConsultationPrintView
              patientName={printData.patientName}
              visitCode={printData.visitCode}
              medecinLabel={printData.med}
              dateStr={new Date(consultationDetail.date_consultation).toLocaleString('fr-FR')}
              form={form}
              actes={consultationDetail.actes}
            />
          </div>
        ) : (
          <p className="text-sm text-text-secondary">Aucun détail chargé.</p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDialogPrint(false)}>Fermer</Button>
          <Button onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />
            Imprimer
          </Button>
        </div>
      </Dialog>

      {/* ── DIALOG: Prescription Modal ── */}
      <Dialog open={prescriptionModalOpen} onClose={() => setPrescriptionModalOpen(false)} title="Initier une ordonnance" size="lg">
        <div className="space-y-4">
          {/* Add item section */}
          <div className="space-y-3 border-b border-brand-border pb-4">
            <h3 className="text-sm font-semibold text-text-primary">Ajouter un article</h3>

            {/* Type selector */}
            <div className="flex gap-2">
              <button
                onClick={() => setPrescriptionItemForm({ ...prescriptionItemForm, medicament_id: 0, acte_id: 0, type: 'medicament' })}
                className={`flex-1 px-3 py-2 rounded text-sm font-medium transition ${
                  (prescriptionItemForm as any).type !== 'acte'
                    ? 'bg-brand-accent/20 border border-brand-accent text-brand-accent'
                    : 'bg-brand-secondary border border-brand-border text-text-secondary'
                }`}
              >
                💊 Médicament
              </button>
              <button
                onClick={() => setPrescriptionItemForm({ ...prescriptionItemForm, medicament_id: 0, acte_id: 0, type: 'acte' })}
                className={`flex-1 px-3 py-2 rounded text-sm font-medium transition ${
                  (prescriptionItemForm as any).type === 'acte'
                    ? 'bg-brand-accent/20 border border-brand-accent text-brand-accent'
                    : 'bg-brand-secondary border border-brand-border text-text-secondary'
                }`}
              >
                🔬 Acte
              </button>
            </div>

            {/* Select + Add button row */}
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                {(prescriptionItemForm as any).type === 'acte' ? (
                  <SearchSelect
                    value={prescriptionItemForm.acte_id}
                    onChange={(id) => setPrescriptionItemForm({ ...prescriptionItemForm, acte_id: id })}
                    options={actes || []}
                    placeholder="Sélectionner un acte..."
                    className="w-full"
                  />
                ) : (
                  <SearchSelect
                    value={prescriptionItemForm.medicament_id}
                    onChange={(id) => setPrescriptionItemForm({ ...prescriptionItemForm, medicament_id: id })}
                    options={medicaments || []}
                    placeholder="Sélectionner un médicament..."
                    className="w-full"
                  />
                )}
              </div>
              <Button
                onClick={() => {
                  if (prescriptionItemForm.medicament_id > 0 || prescriptionItemForm.acte_id > 0) {
                    setPrescriptionItems([...prescriptionItems, { ...prescriptionItemForm }]);
                    setPrescriptionItemForm({
                      type: 'medicament',
                      medicament_id: 0,
                      acte_id: 0,
                      quantite: 1,
                      unite: 'unite',
                      dosage: '',
                      frequence: '',
                      duree: 0,
                      duree_unite: 'jours',
                      instructions: '',
                    });
                    toast.success('Article ajouté');
                  }
                }}
                className="text-sm whitespace-nowrap h-10"
              >
                + Ajouter
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                placeholder="Quantité"
                value={prescriptionItemForm.quantite}
                onChange={(e) => setPrescriptionItemForm({ ...prescriptionItemForm, quantite: Number(e.target.value) })}
                className="rounded border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary"
              />
              <input
                type="text"
                placeholder="Dosage"
                value={prescriptionItemForm.dosage}
                onChange={(e) => setPrescriptionItemForm({ ...prescriptionItemForm, dosage: e.target.value })}
                className="rounded border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary"
              />
              <input
                type="text"
                placeholder="Fréquence"
                value={prescriptionItemForm.frequence}
                onChange={(e) => setPrescriptionItemForm({ ...prescriptionItemForm, frequence: e.target.value })}
                className="rounded border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary"
              />
              <input
                type="number"
                placeholder="Durée"
                value={prescriptionItemForm.duree}
                onChange={(e) => setPrescriptionItemForm({ ...prescriptionItemForm, duree: Number(e.target.value) })}
                className="rounded border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary"
              />
              <select
                value={prescriptionItemForm.duree_unite}
                onChange={(e) => setPrescriptionItemForm({ ...prescriptionItemForm, duree_unite: e.target.value })}
                className="rounded border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary"
              >
                <option value="jours">Jours</option>
                <option value="semaines">Semaines</option>
                <option value="mois">Mois</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Instructions spéciales (optionnel)"
              value={prescriptionItemForm.instructions}
              onChange={(e) => setPrescriptionItemForm({ ...prescriptionItemForm, instructions: e.target.value })}
              className="w-full rounded border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary"
            />
          </div>

          {/* Items list */}
          {prescriptionItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-text-primary">Articles ({prescriptionItems.length})</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {prescriptionItems.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded border border-brand-border/50 bg-brand-secondary/30 px-3 py-2 text-sm">
                    <div className="flex-1">
                      <p className="text-text-primary font-medium">
                        {medicaments?.find((m: any) => m.id === item.medicament_id)?.nom || '—'}
                      </p>
                      {item.dosage && <p className="text-[11px] text-text-secondary">{item.dosage} × {item.frequence}</p>}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPrescriptionItems(prescriptionItems.filter((_, i) => i !== idx))}
                      className="text-red-400 hover:text-red-500 text-xs"
                    >
                      ✕ Retirer
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-2 border-t border-brand-border pt-4">
            <Button
              variant="secondary"
              onClick={() => {
                setPrescriptionModalOpen(false);
                setPrescriptionItems([]);
                setPrescriptionItemForm({
                  type: 'medicament',
                  medicament_id: 0,
                  acte_id: 0,
                  quantite: 1,
                  unite: 'unite',
                  dosage: '',
                  frequence: '',
                  duree: 0,
                  duree_unite: 'jours',
                  instructions: '',
                });
              }}
              className="text-sm"
            >
              Annuler
            </Button>
            <Button
              onClick={() => createPrescriptionWithItems.mutate('service')}
              disabled={prescriptionItems.length === 0 || createPrescriptionWithItems.isPending}
              className="flex-1 text-sm"
            >
              Confirmer
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

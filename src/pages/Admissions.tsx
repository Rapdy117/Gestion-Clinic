import { ComponentType, Fragment, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRightLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardPlus,
  DoorOpen,
  Droplet,
  IdCard,
  Phone,
  Search,
  Stethoscope,
  TimerReset,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatePresence } from 'motion/react';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { clinicApi } from '../services/api.service';
import { cn } from '../lib/utils';

const today = new Date().toISOString().slice(0, 10);

const emptyReceptionForm = {
  patient_id: 0,
  service_id: 0,
  medecin_id: 0,
  priorite: 'routine',
  motif: '',
  notes: '',
  planned_at: `${today}T09:00`,
};

type TrackingFilter = 'active' | 'accueil' | 'appointments' | 'consultation' | 'other';

type TrackingRow = {
  id: string;
  filter: TrackingFilter;
  patient: string;
  patientCode?: string | null;
  patientPhone?: string | null;
  patientBloodGroup?: string | null;
  source: string;
  service: string;
  status: string;
  priority: string;
  time: string;
  notes?: string | null;
  appointmentId?: number;
  ticketId?: number;
  visitId?: number;
};

const formatTime = (value?: string | null) => {
  if (!value) return '--:--';
  return new Date(value).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

const trackingCardTones: Record<string, string> = {
  blue: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
  amber: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
  cyan: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
  emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  rose: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
};

const queueValueLabels: Record<string, string> = {
  waiting: 'En attente',
  called: 'Appelé',
  in_progress: 'En cours',
  done: 'Terminé',
};

const queueValueTones: Record<string, string> = {
  waiting: 'text-slate-300',
  called: 'text-cyan-300',
  in_progress: 'text-amber-300',
  done: 'text-emerald-300',
  urgente: 'text-amber-300',
  critique: 'text-rose-300',
  routine: 'text-slate-300',
};

const formatQueueValue = (value?: string | null) => {
  if (!value) return '--';
  return queueValueLabels[value] || value.replace(/_/g, ' ');
};

const TrackingMetricCard = ({
  active,
  icon: Icon,
  label,
  onClick,
  status,
  title,
  tone,
  value,
}: {
  active: boolean;
  icon: ComponentType<{ className?: string; size?: number }>;
  label: string;
  onClick: () => void;
  status: string;
  title: string;
  tone: string;
  value: number;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'led-border-wrapper group rounded-xl text-left transition-all active:scale-[0.99]',
      active && 'is-active'
    )}
  >
    <div className="led-border-animation" />
    <div
      className={cn(
        'led-border-inner border p-2 backdrop-blur-lg transition-colors duration-300',
        active ? 'border-brand-accent/50' : 'border-brand-border/40'
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-[0.02] bg-[radial-gradient(#00f2ff_1px,transparent_1px)] [background-size:8px_8px]" />
      <div className="relative z-10 flex justify-between items-start mb-3 gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-accent/70 font-mono">{title}</span>
          <span className="truncate text-xs font-bold uppercase text-text-primary tracking-tight">{label}</span>
        </div>
        <div className={cn('p-1.5 rounded-lg border flex items-center justify-center transition-transform group-hover:scale-110', trackingCardTones[tone])}>
          <Icon size={16} />
        </div>
      </div>

      <div className="relative z-10 flex items-end justify-between">
        <h2 className="text-3xl font-black tracking-tighter text-text-primary group-hover:text-brand-accent transition-colors italic">
          {value}
        </h2>
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            <div className={cn('w-1.5 h-1.5 rounded-full', active ? 'bg-brand-accent animate-pulse' : 'bg-emerald-500')} />
            <span className="text-[9px] font-mono font-bold text-text-secondary opacity-70">{status}</span>
          </div>
        </div>
      </div>
    </div>
  </button>
);

export const Admissions = () => {
  const queryClient = useQueryClient();
  const [showReceptionForm, setShowReceptionForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [receptionMode, setReceptionMode] = useState<'walk_in' | 'appointment'>('walk_in');
  const [trackingFilter, setTrackingFilter] = useState<TrackingFilter>('active');
  const [receptionForm, setReceptionForm] = useState(emptyReceptionForm);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [ticketPopup, setTicketPopup] = useState<'manage' | 'close' | null>(null);
  const [editingNoteRowId, setEditingNoteRowId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [transferForm, setTransferForm] = useState({ service_id: 0, notes: '' });
  const [closeNote, setCloseNote] = useState('');

  const { data: snapshot } = useQuery({
    queryKey: ['flow-snapshot'],
    queryFn: () => clinicApi.getFlowSnapshot(),
  });

  const { data: appointments = [] } = useQuery({
    queryKey: ['appointments', today],
    queryFn: () => clinicApi.getAppointments({ date_from: today }),
  });

  const { data: patients = [] } = useQuery({
    queryKey: ['patients'],
    queryFn: () => clinicApi.getPatients(),
  });

  const { data: services = [] } = useQuery({
    queryKey: ['services'],
    queryFn: () => clinicApi.getServices(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => clinicApi.getUsers(),
  });

  const { data: allQueue = [] } = useQuery({
    queryKey: ['queue'],
    queryFn: () => clinicApi.getQueue(),
  });

  const { data: visits = [] } = useQuery({
    queryKey: ['visits', 'active'],
    queryFn: () => clinicApi.getVisits('active'),
  });

  const medecins = useMemo(
    () => users.filter((user) => user.role === 'medecin'),
    [users]
  );

  const redirectServices = useMemo(
    () => services.filter((service) => service.slug !== 'accueil'),
    [services]
  );

  const rdvDuJour = useMemo(
    () => appointments.filter((appointment) => appointment.statut !== 'annule' && appointment.statut !== 'converti'),
    [appointments]
  );

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const selectedTicket = useMemo(
    () => allQueue.find((ticket) => ticket.id === selectedTicketId) || null,
    [allQueue, selectedTicketId]
  );

  const selectedVisit = useMemo(
    () => visits.find((visit) => visit.id === selectedTicket?.visit_id) || null,
    [selectedTicket, visits]
  );

  const selectedPatient = useMemo(
    () => patients.find((patient) => patient.id === receptionForm.patient_id) || null,
    [patients, receptionForm.patient_id]
  );

  const trackingRows = useMemo<TrackingRow[]>(() => {
    const rows: TrackingRow[] = [];
    const visitsWithTickets = new Set<number>();

    rdvDuJour.forEach((appointment) => {
      rows.push({
        id: `appointment-${appointment.id}`,
        filter: 'appointments',
        patient: `${appointment.patient_nom} ${appointment.patient_prenom || ''}`.trim(),
        patientCode: appointment.patient_code,
        patientPhone: appointment.patient_telephone,
        patientBloodGroup: appointment.patient_blood_group,
        source: 'Rendez-vous',
        service: appointment.service_nom || 'Service à définir',
        status: appointment.statut,
        priority: appointment.priorite,
        time: formatTime(appointment.planned_at),
        notes: appointment.motif || appointment.notes,
        appointmentId: appointment.id,
      });
    });

    allQueue.forEach((ticket) => {
      visitsWithTickets.add(ticket.visit_id);
      const filter: TrackingFilter =
        ticket.service_slug === 'accueil'
          ? 'accueil'
          : ticket.service_slug === 'consultation'
            ? 'consultation'
            : 'other';

      rows.push({
        id: `ticket-${ticket.id}`,
        filter,
        patient: `${ticket.patient_nom} ${ticket.patient_prenom || ''}`.trim(),
        patientCode: ticket.patient_code,
        patientPhone: ticket.patient_telephone,
        patientBloodGroup: ticket.patient_blood_group,
        source: `Ticket #${ticket.id}`,
        service: ticket.service_nom,
        status: ticket.statut,
        priority: ticket.priorite,
        time: formatTime(ticket.arrival_at),
        notes: ticket.notes,
        ticketId: ticket.id,
        visitId: ticket.visit_id,
      });
    });

    visits
      .filter((visit) => !visitsWithTickets.has(visit.id))
      .forEach((visit) => {
        rows.push({
          id: `visit-${visit.id}`,
          filter: 'active',
          patient: `${visit.patient_nom} ${visit.patient_prenom || ''}`.trim(),
          patientCode: visit.patient_code,
          patientPhone: visit.patient_telephone,
          patientBloodGroup: visit.patient_blood_group,
          source: `Visite #${visit.id}`,
          service: visit.current_service_nom || 'Parcours à définir',
          status: visit.statut,
          priority: visit.priorite,
          time: formatTime(visit.arrival_at),
          notes: visit.notes,
          visitId: visit.id,
        });
      });

    return rows;
  }, [allQueue, rdvDuJour, visits]);

  const filteredTrackingRows = useMemo(() => {
    const rows =
      trackingFilter === 'active'
        ? trackingRows.filter((row) => row.filter !== 'appointments')
        : trackingRows.filter((row) => row.filter === trackingFilter);

    if (!normalizedSearch) return rows;

    return rows.filter((row) =>
      [row.patient, row.patientCode, row.patientPhone, row.patientBloodGroup, row.source, row.service, row.status, row.priority, row.notes]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedSearch))
    );
  }, [normalizedSearch, trackingFilter, trackingRows]);

  const trackingCards = useMemo(
    () => [
      {
        key: 'active' as const,
        title: 'FLOW_ACTIVE',
        label: 'Visites actives',
        value: snapshot?.active_visits || 0,
        icon: Users,
        tone: 'blue',
        status: 'ACTIVE',
      },
      {
        key: 'accueil' as const,
        title: 'RECEPTION_QUEUE',
        label: 'File accueil',
        value: snapshot?.waiting_accueil || 0,
        icon: DoorOpen,
        tone: 'amber',
        status: 'TRIAGE',
      },
      {
        key: 'appointments' as const,
        title: 'APPOINTMENTS',
        label: 'RDV du jour',
        value: rdvDuJour.length,
        icon: CalendarClock,
        tone: 'cyan',
        status: 'PLANNED',
      },
      {
        key: 'consultation' as const,
        title: 'CONSULTATION',
        label: 'En attente consultation',
        value: snapshot?.waiting_consultation || 0,
        icon: Stethoscope,
        tone: 'emerald',
        status: 'MEDICAL',
      },
      {
        key: 'other' as const,
        title: 'SERVICE_FLOW',
        label: 'Vers autres services',
        value: (snapshot?.waiting_pharmacie || 0) + (snapshot?.waiting_caisse || 0),
        icon: ArrowRightLeft,
        tone: 'rose',
        status: 'TRANSFER',
      },
    ],
    [rdvDuJour.length, snapshot]
  );

  const refreshReceptionBoard = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['appointments'] }),
      queryClient.invalidateQueries({ queryKey: ['visits'] }),
      queryClient.invalidateQueries({ queryKey: ['queue'] }),
      queryClient.invalidateQueries({ queryKey: ['flow-snapshot'] }),
    ]);
  };

  const resetReceptionForm = () => {
    setReceptionMode('walk_in');
    setReceptionForm(emptyReceptionForm);
  };

  const closeTicketModal = () => {
    setSelectedTicketId(null);
    setTicketPopup(null);
    setTransferForm({ service_id: 0, notes: '' });
    setCloseNote('');
  };

  const openTicketPopup = (row: TrackingRow, mode: 'manage' | 'close') => {
    if (!row.ticketId) return;
    setSelectedTicketId(row.ticketId);
    setTicketPopup(mode);
    setTransferForm({ service_id: 0, notes: row.notes || '' });
    setCloseNote('');
  };

  const startNoteEdit = (row: TrackingRow) => {
    setEditingNoteRowId(row.id);
    setNoteDraft(row.notes || '');
  };

  const buildReceptionNotes = () => {
    const target = services.find((service) => service.id === receptionForm.service_id);
    return [
      receptionForm.motif ? `Motif: ${receptionForm.motif}` : null,
      target ? `Service demandé: ${target.nom}` : null,
      receptionForm.notes ? `Notes accueil: ${receptionForm.notes}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const submitReception = useMutation({
    mutationFn: async () => {
      if (receptionMode === 'appointment') {
        await clinicApi.createAppointment({
          patient_id: receptionForm.patient_id,
          service_id: receptionForm.service_id || null,
          medecin_id: receptionForm.medecin_id || null,
          priorite: receptionForm.priorite,
          motif: receptionForm.motif,
          notes: receptionForm.notes || null,
          planned_at: receptionForm.planned_at.replace('T', ' ') + ':00',
          statut: 'planifie',
        });
        return;
      }

      const visit = await clinicApi.createVisit({
        patient_id: receptionForm.patient_id,
        mode_entree: 'walk_in',
        priorite: receptionForm.priorite,
        notes: buildReceptionNotes(),
      });

      const accueilTicket = visit.tickets.find((ticket) => ticket.service_slug === 'accueil') || visit.tickets[0];
      if (accueilTicket && receptionForm.service_id) {
        await clinicApi.transferQueueTicket(
          accueilTicket.id,
          receptionForm.service_id,
          receptionForm.notes || receptionForm.motif || 'Orientation depuis l’accueil'
        );
      }
    },
    onSuccess: async () => {
      toast.success(receptionMode === 'appointment' ? 'Rendez-vous enregistré' : 'Visite ouverte');
      resetReceptionForm();
      setShowReceptionForm(false);
      await refreshReceptionBoard();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Enregistrement impossible');
    },
  });

  const checkInAppointment = useMutation({
    mutationFn: (appointmentId: number) => clinicApi.checkInAppointment(appointmentId),
    onSuccess: async () => {
      toast.success('Rendez-vous converti en visite d’accueil');
      await refreshReceptionBoard();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Pointage du rendez-vous impossible');
    },
  });

  const updateTicketNote = useMutation({
    mutationFn: ({ ticketId, notes }: { ticketId: number; notes: string }) => clinicApi.updateQueueTicketNotes(ticketId, notes),
    onSuccess: async () => {
      toast.success('Note mise à jour');
      setEditingNoteRowId(null);
      setNoteDraft('');
      await queryClient.invalidateQueries({ queryKey: ['queue'] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Mise à jour de la note impossible');
    },
  });

  const transferTicket = useMutation({
    mutationFn: () => {
      if (!selectedTicket || !transferForm.service_id) {
        throw new Error('Sélectionnez un patient et un service');
      }
      return clinicApi.transferQueueTicket(selectedTicket.id, transferForm.service_id, transferForm.notes || undefined);
    },
    onSuccess: async () => {
      const target = services.find((service) => service.id === transferForm.service_id);
      toast.success(`Patient orienté vers ${target?.nom || 'le service cible'}`);
      closeTicketModal();
      await refreshReceptionBoard();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Orientation impossible');
    },
  });

  const closeVisit = useMutation({
    mutationFn: () => {
      if (!selectedVisit) throw new Error('Visite introuvable');
      if (!closeNote.trim()) throw new Error('La note de clôture est obligatoire');
      return clinicApi.closeVisit(selectedVisit.id, closeNote.trim());
    },
    onSuccess: async () => {
      toast.success('Visite clôturée');
      closeTicketModal();
      await refreshReceptionBoard();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Clôture impossible');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={DoorOpen}
        title="Poste d’accueil patients"
        description="Réception, rendez-vous, pointage et orientation depuis un seul écran de travail."
      />

      <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-5">
        {trackingCards.map((card) => (
          <Fragment key={card.key}>
            <TrackingMetricCard
              active={trackingFilter === card.key}
              icon={card.icon}
              label={card.label}
              onClick={() => setTrackingFilter(card.key)}
              status={card.status}
              title={card.title}
              tone={card.tone}
              value={card.value}
            />
          </Fragment>
        ))}
      </div>

      <WorkspacePanel
        title="Suivi accueil"
      >
        <div className="grid gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <label className="grid flex-1 gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Recherche rapide</span>
              <div className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg px-3 py-2">
                <Search className="h-4 w-4 text-text-secondary" />
                <input
                  className="w-full bg-transparent text-sm text-text-primary outline-none placeholder:text-text-secondary"
                  placeholder="Nom, ticket, service, statut, note..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>
            </label>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  resetReceptionForm();
                  setShowReceptionForm(true);
                }}
              >
                <UserPlus className="mr-2 h-3.5 w-3.5" />
                Nouveau formulaire
              </Button>
              <Button variant="ghost" onClick={() => void refreshReceptionBoard()}>
                <TimerReset className="mr-2 h-3.5 w-3.5" />
                Actualiser
              </Button>
            </div>
          </div>

          <div className="grid gap-2">
            <div className="grid content-start gap-2">
              {filteredTrackingRows.length > 0 ? (
                filteredTrackingRows.map((row) => {
                  const isSelected = row.ticketId && selectedTicketId === row.ticketId;
                  const isEditingNote = editingNoteRowId === row.id;
                  return (
                    <article
                      key={row.id}
                      className={cn(
                        'rounded-lg border bg-brand-bg/40 p-1.5 transition-colors hover:border-brand-accent/50',
                        isSelected ? 'border-brand-accent/60 bg-brand-accent/10' : 'border-brand-border'
                      )}
                    >
                      <div className="flex flex-col gap-2 xl:flex-row xl:items-start xl:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="grid gap-1.5 xl:grid-cols-[minmax(230px,0.85fr)_1fr]">
                            <div className="rounded-lg border border-brand-border/70 bg-brand-secondary/40 p-2">
                              <div className="flex items-center gap-2">
                                <Users className="h-4 w-4 shrink-0 text-brand-accent" />
                                <h3 className="min-w-0 truncate text-sm font-semibold text-text-primary">{row.patient}</h3>
                              </div>
                              <div className="mt-2 grid gap-1 text-[11px] text-text-secondary">
                                <div className="flex items-center gap-2">
                                  <IdCard className="h-3.5 w-3.5 text-blue-300" />
                                  <span className="min-w-20 uppercase tracking-widest text-[9px]">Identifiant</span>
                                  <span className="truncate text-text-primary">{row.patientCode || `PAT-${row.visitId || row.appointmentId || '--'}`}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Phone className="h-3.5 w-3.5 text-emerald-300" />
                                  <span className="min-w-20 uppercase tracking-widest text-[9px]">Contact</span>
                                  <span className="truncate text-text-primary">{row.patientPhone || 'Non renseigné'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Droplet className="h-3.5 w-3.5 text-rose-300" />
                                  <span className="min-w-20 uppercase tracking-widest text-[9px]">Groupe</span>
                                  <span className="truncate text-text-primary">{row.patientBloodGroup || 'Non renseigné'}</span>
                                </div>
                              </div>
                            </div>

                            <div className="grid gap-1.5 text-[11px] text-text-secondary md:grid-cols-4">
                              <div className="rounded-md border border-brand-border/60 bg-brand-secondary/35 px-2 py-1.5">
                                <span className="block text-[9px] font-semibold uppercase tracking-widest">Passage</span>
                                <span className="mt-1 block text-text-primary">{row.visitId ? `Visite #${row.visitId}` : 'Rendez-vous'}</span>
                              </div>
                              <div className="rounded-md border border-brand-border/60 bg-brand-secondary/35 px-2 py-1.5">
                                <span className="block text-[9px] font-semibold uppercase tracking-widest">Ticket</span>
                                <span className="mt-1 block text-text-primary">{row.source}</span>
                              </div>
                              <div className="rounded-md border border-brand-border/60 bg-brand-secondary/35 px-2 py-1.5">
                                <span className="block text-[9px] font-semibold uppercase tracking-widest">Service</span>
                                <span className="mt-1 block text-text-primary">{row.service}</span>
                              </div>
                              <div className="rounded-md border border-brand-border/60 bg-brand-secondary/35 px-2 py-1.5">
                                <span className="block text-[9px] font-semibold uppercase tracking-widest">Heure</span>
                                <span className="mt-1 block font-mono text-text-primary">{row.time}</span>
                              </div>
                              <div className="rounded-md border border-brand-border/60 bg-brand-secondary/45 px-2 py-1.5 md:col-span-4">
                                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                  <div className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary">Note</div>
                                  {row.ticketId ? (
                                    <Button
                                      size="xs"
                                      variant="secondary"
                                      className="border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-white"
                                      disabled={updateTicketNote.isPending}
                                      onClick={() => {
                                        if (isEditingNote) {
                                          updateTicketNote.mutate({ ticketId: row.ticketId!, notes: noteDraft.trim() });
                                          return;
                                        }
                                        startNoteEdit(row);
                                      }}
                                    >
                                      {isEditingNote ? 'Sauvegarde' : 'Modifier'}
                                    </Button>
                                  ) : null}
                                </div>
                                {isEditingNote ? (
                                  <textarea
                                    className="min-h-16 w-full rounded-lg border border-brand-border bg-brand-bg px-2 py-1.5 text-xs text-text-primary outline-none"
                                    value={noteDraft}
                                    onChange={(event) => setNoteDraft(event.target.value)}
                                    placeholder="Ajouter ou modifier la note..."
                                  />
                                ) : (
                                  <p className="min-w-0 text-[11px] text-text-secondary">{row.notes || '--'}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid shrink-0 gap-1.5 xl:w-[168px] xl:justify-items-end">
                          {row.ticketId ? (
                            <div className="grid w-full gap-1.5">
                              <div className="grid gap-1.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="w-full border-blue-500/30 bg-blue-500/10 py-1 text-blue-300 hover:bg-blue-500 hover:text-white"
                                  onClick={() => openTicketPopup(row, 'manage')}
                                >
                                  Orientation
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  className="w-full py-1"
                                  onClick={() => openTicketPopup(row, 'close')}
                                >
                                  Clôturer
                                </Button>
                              </div>
                              <div className="ml-auto w-full max-w-[168px] rounded-md border border-brand-border/60 bg-brand-secondary/35 px-2 py-1.5">
                                <div className="grid gap-1">
                                  <div className="grid grid-cols-[64px_1fr] items-center gap-2">
                                    <span className="text-left text-[10px] text-text-secondary">Statut</span>
                                    <span className={cn('text-right text-[11px] font-semibold capitalize', queueValueTones[row.status] || 'text-text-primary')}>
                                      {formatQueueValue(row.status)}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-[64px_1fr] items-center gap-2">
                                    <span className="text-left text-[10px] text-text-secondary">Priorité</span>
                                    <span className={cn('text-right text-[11px] font-semibold capitalize', queueValueTones[row.priority] || 'text-text-primary')}>
                                      {formatQueueValue(row.priority)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : row.appointmentId ? (
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => checkInAppointment.mutate(row.appointmentId!)}
                              disabled={checkInAppointment.isPending}
                            >
                              Accueillir
                            </Button>
                          ) : (
                            <span className="text-[11px] text-text-secondary">Aucune action</span>
                          )}
                        </div>
                      </div>

                    </article>
                  );
                })
              ) : (
                <div className="rounded-lg border border-dashed border-brand-border px-3 py-8 text-center text-sm text-text-secondary">
                  Aucune ligne de suivi disponible.
                </div>
              )}
            </div>
          </div>
        </div>
      </WorkspacePanel>

      <AnimatePresence>
        {selectedTicket && ticketPopup === 'manage' ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-lg border border-brand-border bg-brand-secondary shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-brand-border p-4">
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">
                    Orientation · {selectedTicket.patient_nom} {selectedTicket.patient_prenom}
                  </h2>
                  <p className="mt-1 text-xs text-text-secondary">
                    Ticket #{selectedTicket.id} · Arrivée {formatTime(selectedTicket.arrival_at)} · Service actuel: {selectedVisit?.current_service_nom || selectedTicket.service_nom}
                  </p>
                </div>
                <Button size="xs" variant="ghost" onClick={closeTicketModal} aria-label="Fermer">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid gap-4 p-4">
                <div className="rounded-lg border border-brand-border bg-brand-bg/50 p-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary">Patient</div>
                      <div className="mt-1 font-medium text-text-primary">
                        {selectedTicket.patient_nom} {selectedTicket.patient_prenom}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary">Passage</div>
                      <div className="mt-1 text-xs text-text-primary">Visite #{selectedTicket.visit_id}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary">Statut</div>
                      <div className="mt-1 flex flex-wrap gap-2">
                        <StatusBadge value={selectedTicket.statut} />
                        <StatusBadge value={selectedTicket.priorite} />
                      </div>
                    </div>
                  </div>
                  {selectedVisit?.notes ? (
                    <div className="mt-3 rounded-lg border border-brand-border/60 bg-brand-secondary/70 px-3 py-2 text-[11px] text-text-secondary">
                      {selectedVisit.notes}
                    </div>
                  ) : null}
                </div>

                <form
                  className="rounded-lg border border-brand-border bg-brand-bg/40 p-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    transferTicket.mutate();
                  }}
                >
                  <div className="mb-3 flex items-center gap-2">
                    <ArrowRightLeft className="h-4 w-4 text-brand-accent" />
                    <h3 className="text-sm font-semibold text-text-primary">Orienter vers service</h3>
                  </div>
                  <div className="grid gap-3">
                    <label className="grid gap-1 text-sm">
                      <span className="text-[11px] text-text-secondary">Département cible</span>
                      <select
                        className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                        value={transferForm.service_id}
                        onChange={(event) =>
                          setTransferForm((current) => ({ ...current, service_id: Number(event.target.value) }))
                        }
                        required
                      >
                        <option value={0}>Choisir le département</option>
                        {redirectServices.map((service) => (
                          <option key={service.id} value={service.id}>
                            {service.nom}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-sm">
                      <span className="text-[11px] text-text-secondary">Consigne / numéro de porte</span>
                      <textarea
                        className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                        value={transferForm.notes}
                        onChange={(event) => setTransferForm((current) => ({ ...current, notes: event.target.value }))}
                        placeholder="Ex: Consultation générale, porte 3, 1er couloir à gauche."
                      />
                    </label>
                    <Button type="submit" disabled={transferTicket.isPending || transferForm.service_id === 0}>
                      <ArrowRightLeft className="mr-2 h-3.5 w-3.5" />
                      Envoyer vers le service
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {selectedTicket && ticketPopup === 'close' ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-lg border border-brand-border bg-brand-secondary shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-brand-border p-4">
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">
                    Clôturer la visite · {selectedTicket.patient_nom} {selectedTicket.patient_prenom}
                  </h2>
                  <p className="mt-1 text-xs text-text-secondary">
                    Ticket #{selectedTicket.id} · Visite #{selectedTicket.visit_id} · Service actuel: {selectedVisit?.current_service_nom || selectedTicket.service_nom}
                  </p>
                </div>
                <Button size="xs" variant="ghost" onClick={closeTicketModal} aria-label="Fermer">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <form
                className="grid gap-4 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  closeVisit.mutate();
                }}
              >
                <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
                  <div className="mb-3 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-rose-300" />
                    <h3 className="text-sm font-semibold text-text-primary">Clôture obligatoire avec note</h3>
                  </div>
                  <label className="grid gap-1 text-sm">
                    <span className="text-[11px] text-text-secondary">Note de clôture</span>
                    <textarea
                      className="min-h-28 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                      value={closeNote}
                      onChange={(event) => setCloseNote(event.target.value)}
                      placeholder="Ex: transfert vers autre clinique, non prise en charge, patient parti..."
                      required
                    />
                  </label>
                </div>

                <Button
                  type="submit"
                  variant="danger"
                  disabled={closeVisit.isPending || !selectedVisit || !closeNote.trim()}
                >
                  <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                  Clôturer avec note
                </Button>
              </form>
            </div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showReceptionForm ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="max-h-[92vh] w-full max-w-3xl overflow-auto rounded-lg border border-brand-border bg-brand-secondary shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-brand-border p-4">
                <div className="flex items-center gap-2">
                  <ClipboardPlus className="h-4 w-4 text-brand-accent" />
                  <div>
                    <h2 className="text-lg font-semibold text-text-primary">Nouveau formulaire</h2>
                    <p className="text-xs text-text-secondary">
                      {selectedPatient ? `${selectedPatient.nom} ${selectedPatient.prenom}` : 'Sélectionnez un patient pour alimenter le suivi.'}
                    </p>
                  </div>
                </div>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setShowReceptionForm(false);
                    resetReceptionForm();
                  }}
                  aria-label="Fermer"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <form
                className="grid gap-3 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  submitReception.mutate();
                }}
              >
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-brand-border bg-brand-bg/70 p-1">
                  <button
                    type="button"
                    className={`rounded-md px-3 py-2 text-[11px] font-semibold uppercase tracking-widest transition-colors ${receptionMode === 'walk_in' ? 'bg-blue-600 text-white' : 'text-text-secondary hover:text-text-primary'}`}
                    onClick={() => setReceptionMode('walk_in')}
                  >
                    Sans RDV
                  </button>
                  <button
                    type="button"
                    className={`rounded-md px-3 py-2 text-[11px] font-semibold uppercase tracking-widest transition-colors ${receptionMode === 'appointment' ? 'bg-blue-600 text-white' : 'text-text-secondary hover:text-text-primary'}`}
                    onClick={() => setReceptionMode('appointment')}
                  >
                    Avec RDV
                  </button>
                </div>

                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Patient</span>
                  <select
                    className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                    value={receptionForm.patient_id}
                    onChange={(event) =>
                      setReceptionForm((current) => ({ ...current, patient_id: Number(event.target.value) }))
                    }
                    required
                  >
                    <option value={0}>Sélectionner un patient</option>
                    {patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        {patient.nom} {patient.prenom}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid gap-3 md:grid-cols-2">
                  <label className="grid gap-1 text-sm">
                    <span className="text-[11px] text-text-secondary">Service cible</span>
                    <select
                      className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                      value={receptionForm.service_id}
                      onChange={(event) =>
                        setReceptionForm((current) => ({ ...current, service_id: Number(event.target.value) }))
                      }
                    >
                      <option value={0}>Choisir un service</option>
                      {redirectServices.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.nom}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    <span className="text-[11px] text-text-secondary">Priorité</span>
                    <select
                      className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                      value={receptionForm.priorite}
                      onChange={(event) =>
                        setReceptionForm((current) => ({ ...current, priorite: event.target.value }))
                      }
                    >
                      <option value="routine">routine</option>
                      <option value="urgente">urgente</option>
                      <option value="critique">critique</option>
                    </select>
                  </label>
                </div>

                {receptionMode === 'appointment' ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="grid gap-1 text-sm">
                      <span className="text-[11px] text-text-secondary">Médecin</span>
                      <select
                        className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                        value={receptionForm.medecin_id}
                        onChange={(event) =>
                          setReceptionForm((current) => ({ ...current, medecin_id: Number(event.target.value) }))
                        }
                      >
                        <option value={0}>Choisir un médecin</option>
                        {medecins.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.nom} {user.prenom}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-sm">
                      <span className="text-[11px] text-text-secondary">Date et heure</span>
                      <input
                        type="datetime-local"
                        className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                        value={receptionForm.planned_at}
                        onChange={(event) =>
                          setReceptionForm((current) => ({ ...current, planned_at: event.target.value }))
                        }
                        required
                      />
                    </label>
                  </div>
                ) : null}

                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Motif</span>
                  <input
                    className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                    value={receptionForm.motif}
                    onChange={(event) => setReceptionForm((current) => ({ ...current, motif: event.target.value }))}
                    placeholder={receptionMode === 'appointment' ? 'Motif du rendez-vous' : 'Motif d’arrivée'}
                    required={receptionMode === 'appointment'}
                  />
                </label>

                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Notes d’accueil</span>
                  <textarea
                    className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                    value={receptionForm.notes}
                    onChange={(event) => setReceptionForm((current) => ({ ...current, notes: event.target.value }))}
                    placeholder="Consigne de porte, accompagnant, dossier à compléter..."
                  />
                </label>

                <Button type="submit" disabled={submitReception.isPending || receptionForm.patient_id === 0}>
                  {receptionMode === 'appointment' ? (
                    <CalendarClock className="mr-2 h-3.5 w-3.5" />
                  ) : (
                    <DoorOpen className="mr-2 h-3.5 w-3.5" />
                  )}
                  {receptionMode === 'appointment' ? 'Enregistrer le rendez-vous' : 'Ouvrir la visite'}
                </Button>
              </form>
            </div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  ListChecks,
  Plus,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { MetricCard } from '../components/ui/MetricCard';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { cn } from '../lib/utils';
import { useOperator } from '../hooks/useOperator';
import { clinicApi } from '../services/api.service';
import { Appointment, AppointmentStatus, ConsultationPriority, Service, User } from '../types/clinic';

type ViewMode = 'day' | 'week' | 'month';

const today = new Date().toISOString().slice(0, 10);
const statusOptions: Array<AppointmentStatus | 'all'> = ['all', 'planifie', 'confirme', 'arrive', 'no_show', 'annule', 'converti'];
const priorityOptions: ConsultationPriority[] = ['routine', 'urgente', 'critique'];
const dayFormatter = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' });
const hourFormatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

const toDateInput = (date: Date) => date.toISOString().slice(0, 10);
const toDateTimeInput = (date: Date) => `${toDateInput(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
const fromStoredDate = (value: string) => new Date(value.replace(' ', 'T'));

const getWeekStart = (date: Date) => {
  const copy = new Date(date);
  const day = copy.getDay() || 7;
  copy.setDate(copy.getDate() - day + 1);
  return copy;
};

const addDays = (date: Date, days: number) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
};

const getRange = (mode: ViewMode, selectedDate: string) => {
  const base = new Date(`${selectedDate}T12:00:00`);
  if (mode === 'day') {
    return { start: toDateInput(base), end: toDateInput(base), label: dayFormatter.format(base) };
  }
  if (mode === 'week') {
    const start = getWeekStart(base);
    const end = addDays(start, 6);
    return { start: toDateInput(start), end: toDateInput(end), label: `${dayFormatter.format(start)} - ${dayFormatter.format(end)}` };
  }
  const start = new Date(base.getFullYear(), base.getMonth(), 1);
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  return { start: toDateInput(start), end: toDateInput(end), label: base.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) };
};

const getEmptyForm = (defaults?: { medecin_id?: number; service_id?: number }) => ({
  patient_id: 0,
  service_id: defaults?.service_id || 0,
  medecin_id: defaults?.medecin_id || 0,
  priorite: 'routine' as ConsultationPriority,
  motif: '',
  notes: '',
  duree_minutes: 15,
  salle: '',
  planned_at: `${today}T09:00`,
  statut: 'planifie' as AppointmentStatus,
});

const getDoctorName = (user: User) => `${user.nom} ${user.prenom || ''}`.trim();
const getPatientName = (appointment: Appointment) => `${appointment.patient_nom} ${appointment.patient_prenom || ''}`.trim();

const canShowForService = (operator: User | null, service: Service) => {
  if (!operator?.services_autorises) return true;
  const allowed = operator.services_autorises.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(service.slug.toLowerCase()) || allowed.includes(service.nom.toLowerCase()) || allowed.includes(String(service.id));
};

export const Appointments = () => {
  const queryClient = useQueryClient();
  const { currentOperator } = useOperator();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const [selectedDate, setSelectedDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | 'all'>('all');
  const [doctorFilter, setDoctorFilter] = useState(0);
  const [serviceFilter, setServiceFilter] = useState(0);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<ConsultationPriority | 'all'>('all');
  const [patientIdFilter, setPatientIdFilter] = useState(0);
  const [form, setForm] = useState(getEmptyForm());

  const range = useMemo(() => getRange(viewMode, selectedDate), [viewMode, selectedDate]);
  const isDoctorSession = currentOperator?.role === 'medecin';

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

  const visibleServices = useMemo(
    () => services.filter((service) => canShowForService(currentOperator, service)),
    [currentOperator, services]
  );

  const defaultFormValues = useMemo(() => {
    const defaultService = visibleServices.length === 1 ? visibleServices[0].id : 0;
    return {
      medecin_id: isDoctorSession ? currentOperator?.id || 0 : 0,
      service_id: defaultService,
    };
  }, [currentOperator?.id, isDoctorSession, visibleServices]);

  useEffect(() => {
    if (isDoctorSession && currentOperator?.id) {
      setDoctorFilter(currentOperator.id);
    }
  }, [currentOperator?.id, isDoctorSession]);

  useEffect(() => {
    if (visibleServices.length === 1) {
      setServiceFilter(visibleServices[0].id);
    }
  }, [visibleServices]);

  const { data: appointments = [], isFetching } = useQuery({
    queryKey: [
      'appointments',
      range.start,
      range.end,
      statusFilter,
      doctorFilter,
      serviceFilter,
      search,
      priorityFilter,
      patientIdFilter,
    ],
    queryFn: () =>
      clinicApi.getAppointments({
        date_from: range.start,
        date_to: range.end,
        status: statusFilter === 'all' ? undefined : statusFilter,
        medecin_id: doctorFilter || undefined,
        service_id: serviceFilter || undefined,
        q: search.trim() || undefined,
        priorite: priorityFilter === 'all' ? undefined : priorityFilter,
        patient_id: patientIdFilter > 0 ? patientIdFilter : undefined,
      }),
  });

  const selectedAppointment = useMemo(
    () => appointments.find((appointment) => appointment.id === selectedId) || null,
    [appointments, selectedId]
  );

  const groupedByDay = useMemo(() => {
    return appointments.reduce<Record<string, Appointment[]>>((acc, appointment) => {
      const day = appointment.planned_at.slice(0, 10);
      acc[day] = [...(acc[day] || []), appointment];
      return acc;
    }, {});
  }, [appointments]);

  const stats = useMemo(() => {
    const base = {
      total: appointments.length,
      planifie: 0,
      confirme: 0,
      arrive: 0,
      no_show: 0,
      annule: 0,
      converti: 0,
      urgent: 0,
    };
    const byStatus = base as Record<string, number>;
    appointments.forEach((appointment) => {
      byStatus[appointment.statut] = (byStatus[appointment.statut] || 0) + 1;
      if (appointment.priorite !== 'routine') base.urgent += 1;
    });
    return base;
  }, [appointments]);

  useEffect(() => {
    if (!selectedAppointment) {
      setForm(getEmptyForm(defaultFormValues));
      return;
    }
    setForm({
      patient_id: selectedAppointment.patient_id,
      service_id: selectedAppointment.service_id || 0,
      medecin_id: selectedAppointment.medecin_id || 0,
      priorite: selectedAppointment.priorite,
      motif: selectedAppointment.motif || '',
      notes: selectedAppointment.notes || '',
      duree_minutes: Number(selectedAppointment.duree_minutes ?? 15),
      salle: selectedAppointment.salle || '',
      planned_at: selectedAppointment.planned_at?.slice(0, 16).replace(' ', 'T') || `${today}T09:00`,
      statut: selectedAppointment.statut,
    });
  }, [defaultFormValues, selectedAppointment]);

  const openCreate = (date = selectedDate, hour = 9) => {
    const dateValue = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`);
    setSelectedId(null);
    setForm({ ...getEmptyForm(defaultFormValues), planned_at: toDateTimeInput(dateValue) });
    setIsEditorOpen(true);
  };

  const openEdit = (appointment: Appointment) => {
    setSelectedId(appointment.id);
    setIsEditorOpen(true);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        planned_at: form.planned_at.replace('T', ' ') + ':00',
        service_id: form.service_id || null,
        medecin_id: form.medecin_id || null,
        duree_minutes: Math.max(5, Math.min(480, Number(form.duree_minutes) || 15)),
        salle: form.salle?.trim() || null,
      };
      if (selectedAppointment) {
        await clinicApi.updateAppointment(selectedAppointment.id, payload);
        return;
      }
      await clinicApi.createAppointment(payload);
    },
    onSuccess: async () => {
      toast.success(selectedAppointment ? 'Rendez-vous mis a jour' : 'Rendez-vous cree');
      setSelectedId(null);
      setIsEditorOpen(false);
      setForm(getEmptyForm(defaultFormValues));
      await queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Enregistrement impossible');
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ appointment, statut }: { appointment: Appointment; statut: AppointmentStatus }) => {
      await clinicApi.updateAppointment(appointment.id, {
        patient_id: appointment.patient_id,
        service_id: appointment.service_id || null,
        medecin_id: appointment.medecin_id || null,
        priorite: appointment.priorite,
        motif: appointment.motif || '',
        notes: appointment.notes || '',
        duree_minutes: appointment.duree_minutes ?? 15,
        salle: appointment.salle || null,
        planned_at: appointment.planned_at,
        statut,
      });
    },
    onSuccess: async () => {
      toast.success('Statut mis a jour');
      await queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Mise a jour impossible');
    },
  });

  const checkIn = useMutation({
    mutationFn: (appointmentId: number) => clinicApi.checkInAppointment(appointmentId),
    onSuccess: async () => {
      toast.success('Le rendez-vous a ete converti en visite');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['appointments'] }),
        queryClient.invalidateQueries({ queryKey: ['visits'] }),
        queryClient.invalidateQueries({ queryKey: ['queue'] }),
      ]);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Check-in impossible');
    },
  });

  const movePeriod = (direction: -1 | 1) => {
    const base = new Date(`${selectedDate}T12:00:00`);
    if (viewMode === 'day') base.setDate(base.getDate() + direction);
    if (viewMode === 'week') base.setDate(base.getDate() + direction * 7);
    if (viewMode === 'month') base.setMonth(base.getMonth() + direction);
    setSelectedDate(toDateInput(base));
  };

  const renderAppointmentCard = (appointment: Appointment) => {
    const planned = fromStoredDate(appointment.planned_at);
    const canCheckIn = appointment.statut !== 'converti' && appointment.statut !== 'annule';
    return (
      <article
        key={appointment.id}
        className="rounded-lg border border-brand-border bg-brand-bg/70 p-2 hover:border-brand-accent/40 transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <button type="button" className="min-w-0 text-left" onClick={() => openEdit(appointment)}>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-text-primary">{hourFormatter.format(planned)}</span>
              <span className="truncate text-xs text-text-primary">{getPatientName(appointment)}</span>
            </div>
            <div className="mt-1 truncate text-[11px] text-text-secondary">{appointment.motif || 'Motif non renseigne'}</div>
            {appointment.salle?.trim() ? (
              <div className="mt-0.5 text-[10px] text-text-secondary">Salle: {appointment.salle}</div>
            ) : null}
          </button>
          <div className="flex shrink-0 flex-wrap justify-end gap-1">
            <StatusBadge value={appointment.statut} />
            <StatusBadge value={appointment.priorite} />
          </div>
        </div>
        <div className="mt-2 grid gap-1 text-[11px] text-text-secondary sm:grid-cols-2">
          <span className="truncate">{appointment.service_nom || 'Service a definir'}</span>
          <span className="truncate">{appointment.medecin_nom || 'Medecin a definir'}</span>
        </div>
        <div className="mt-2 flex flex-wrap justify-end gap-1.5">
          {appointment.statut === 'planifie' ? (
            <Button size="xs" variant="secondary" onClick={() => statusMutation.mutate({ appointment, statut: 'confirme' })}>
              Confirmer
            </Button>
          ) : null}
          {canCheckIn ? (
            <Button size="xs" onClick={() => checkIn.mutate(appointment.id)} disabled={checkIn.isPending}>
              Arrivee
            </Button>
          ) : null}
          {canCheckIn ? (
            <Button size="xs" variant="ghost" onClick={() => statusMutation.mutate({ appointment, statut: 'no_show' })}>
              No-show
            </Button>
          ) : null}
        </div>
      </article>
    );
  };

  const weekDays = useMemo(() => {
    const start = getWeekStart(new Date(`${selectedDate}T12:00:00`));
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }, [selectedDate]);

  const monthDays = useMemo(() => {
    const base = new Date(`${selectedDate}T12:00:00`);
    const first = new Date(base.getFullYear(), base.getMonth(), 1);
    const calendarStart = getWeekStart(first);
    return Array.from({ length: 42 }, (_, index) => addDays(calendarStart, index));
  }, [selectedDate]);

  return (
    <div className="space-y-4">
      <PageHeader
        icon={CalendarDays}
        title="Rendez-vous"
        description="Agenda (jour / semaine / mois), liste dense type planning hospitalier, créneaux, salle, durée — aligné sur les écrans facturation / file d’attente."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['appointments'] })}
            >
              Actualiser
            </Button>
            <Button onClick={() => openCreate()} className="gap-2">
              <Plus className="h-3.5 w-3.5" />
              Nouveau
            </Button>
          </div>
        }
      />

      <WorkspacePanel
        title="Pilotage agenda"
        subtitle={`${range.label} - ${isFetching ? 'actualisation...' : `${appointments.length} rendez-vous affiches`}`}
        action={
          <div className="flex items-center gap-1">
            <Button size="xs" variant="secondary" onClick={() => movePeriod(-1)} aria-label="Periode precedente">
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button size="xs" variant="secondary" onClick={() => setSelectedDate(today)}>
              Aujourd'hui
            </Button>
            <Button size="xs" variant="secondary" onClick={() => movePeriod(1)} aria-label="Periode suivante">
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        }
      >
        <div className="grid gap-2 xl:grid-cols-[auto_1fr]">
          <div className="flex rounded-lg border border-brand-border bg-brand-bg p-1">
            {[
              { mode: 'day' as const, label: 'Jour', icon: CalendarCheck },
              { mode: 'week' as const, label: 'Semaine', icon: CalendarRange },
              { mode: 'month' as const, label: 'Mois', icon: CalendarDays },
            ].map(({ mode, label, icon: Icon }) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={cn(
                  'flex items-center gap-1 rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors',
                  viewMode === mode
                    ? 'bg-brand-accent text-white shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_1fr]">
            {viewMode === 'month' ? (
              <input
                type="month"
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs"
                value={selectedDate.slice(0, 7)}
                onChange={(event) => setSelectedDate(`${event.target.value}-01`)}
              />
            ) : (
              <input
                type="date"
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
              />
            )}
            <select className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as AppointmentStatus | 'all')}>
              {statusOptions.map((status) => (
                <option key={status} value={status}>{status === 'all' ? 'Tous statuts' : status}</option>
              ))}
            </select>
            <select className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs" value={serviceFilter} onChange={(event) => setServiceFilter(Number(event.target.value))}>
              <option value={0}>Tous services</option>
              {visibleServices.map((service) => (
                <option key={service.id} value={service.id}>{service.nom}</option>
              ))}
            </select>
            <select
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs"
              value={doctorFilter}
              onChange={(event) => setDoctorFilter(Number(event.target.value))}
              disabled={isDoctorSession}
            >
              <option value={0}>Tous medecins</option>
              {users.filter((user) => user.role === 'medecin').map((user) => (
                <option key={user.id} value={user.id}>{getDoctorName(user)}</option>
              ))}
            </select>
            <label className="relative min-w-0 xl:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary" />
              <input
                className="w-full rounded-lg border border-brand-border bg-brand-bg py-2 pl-8 pr-3 text-xs"
                placeholder="Recherche (patient, code, tél., salle, id…)"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            <select
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as ConsultationPriority | 'all')}
            >
              <option value="all">Toutes priorités</option>
              {priorityOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs"
              value={patientIdFilter}
              onChange={(e) => setPatientIdFilter(Number(e.target.value))}
            >
              <option value={0}>Tous les patients</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.nom} {patient.prenom}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
          <Filter className="h-3.5 w-3.5" />
          {isDoctorSession ? <span>Session medecin: filtre automatiquement sur {currentOperator ? getDoctorName(currentOperator) : 'le medecin connecte'}.</span> : <span>Filtres libres pour accueil et supervision.</span>}
          {visibleServices.length === 1 ? <span>Service detecte: {visibleServices[0].nom}.</span> : null}
        </div>
      </WorkspacePanel>

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
        <MetricCard icon={ListChecks} label="Total (période)" value={stats.total} tone="blue" />
        <MetricCard icon={Clock3} label="Planifiés" value={stats.planifie} tone="cyan" />
        <MetricCard icon={CheckCircle2} label="Confirmés" value={stats.confirme} tone="emerald" />
        <MetricCard icon={UserCheck} label="Arrivés" value={stats.arrive} tone="amber" />
        <MetricCard icon={CalendarCheck} label="Convertis" value={stats.converti} tone="blue" />
        <MetricCard icon={X} label="No-show" value={stats.no_show} tone="rose" />
        <MetricCard icon={Filter} label="Prioritaires" value={stats.urgent} tone="amber" />
      </div>

      <WorkspacePanel
        title="Registre (liste dense)"
        subtitle="Tri par heure sur la période filtrée. Clic sur une ligne pour éditer (même principe que les tableaux Vente / Paiement)."
        className="overflow-hidden"
      >
        <div className="max-h-[min(40vh,440px)] overflow-auto rounded-lg border border-brand-border/40">
          <table className="w-full min-w-[920px] text-left high-density-table">
            <thead className="sticky top-0 z-10 border-b border-brand-border bg-brand-secondary/90 backdrop-blur">
              <tr>
                <th>Heure</th>
                <th>Code</th>
                <th>Patient</th>
                <th>Service</th>
                <th>Médecin</th>
                <th>Salle</th>
                <th>Créneau</th>
                <th>Priorité</th>
                <th>Statut</th>
                <th>Visite</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-sm text-text-secondary">
                    Aucun rendez-vous
                  </td>
                </tr>
              ) : (
                appointments.map((a) => (
                  <tr
                    key={a.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openEdit(a)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openEdit(a);
                      }
                    }}
                    className="cursor-pointer border-b border-brand-border/30 transition-colors hover:bg-white/5"
                  >
                    <td className="whitespace-nowrap font-mono text-[11px] text-text-primary">
                      {hourFormatter.format(fromStoredDate(a.planned_at))}
                    </td>
                    <td className="whitespace-nowrap font-mono text-[11px] text-text-secondary">
                      {a.code_rdv || `RDV-${a.id}`}
                    </td>
                    <td>
                      <div className="font-medium text-text-primary">{getPatientName(a)}</div>
                      <div className="text-[10px] text-text-secondary">{a.patient_code || '—'}</div>
                    </td>
                    <td className="max-w-[8rem] truncate text-[11px] text-text-secondary">
                      {a.service_nom || '—'}
                    </td>
                    <td className="max-w-[8rem] truncate text-[11px] text-text-secondary">
                      {a.medecin_nom || '—'}
                    </td>
                    <td className="text-[11px] text-text-secondary">{a.salle?.trim() || '—'}</td>
                    <td className="whitespace-nowrap text-[10px] tabular-nums text-text-secondary">
                      {a.duree_minutes ?? 15} min
                    </td>
                    <td>
                      <StatusBadge value={a.priorite} />
                    </td>
                    <td>
                      <StatusBadge value={a.statut} />
                    </td>
                    <td className="font-mono text-[10px] text-text-secondary">
                      {a.visit_id ? `VIS-${a.visit_id}` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </WorkspacePanel>

      <WorkspacePanel title={viewMode === 'day' ? 'Agenda journalier' : viewMode === 'week' ? 'Agenda hebdomadaire' : 'Agenda mensuel'} subtitle="Clique sur un rendez-vous pour le modifier, ou sur une zone libre pour planifier.">
        {viewMode === 'day' ? (
          <div className="grid gap-2">
            {Array.from({ length: 12 }, (_, index) => index + 8).map((hour) => {
              const items = appointments.filter((appointment) => fromStoredDate(appointment.planned_at).getHours() === hour);
              return (
                <div key={hour} className="grid gap-2 border-b border-brand-border/50 pb-2 md:grid-cols-[72px_1fr]">
                  <button type="button" className="rounded-lg border border-brand-border bg-brand-bg px-2 py-2 text-xs font-semibold text-text-secondary hover:text-brand-accent" onClick={() => openCreate(selectedDate, hour)}>
                    {String(hour).padStart(2, '0')}:00
                  </button>
                  <div className="grid gap-2 xl:grid-cols-2">
                    {items.length ? items.map(renderAppointmentCard) : <button type="button" className="rounded-lg border border-dashed border-brand-border px-3 py-2 text-left text-[11px] text-text-secondary hover:border-brand-accent/50" onClick={() => openCreate(selectedDate, hour)}>Creneau disponible</button>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {viewMode === 'week' ? (
          <div className="grid gap-2 lg:grid-cols-7">
            {weekDays.map((day) => {
              const key = toDateInput(day);
              const items = groupedByDay[key] || [];
              return (
                <section key={key} className="min-h-64 rounded-lg border border-brand-border bg-brand-bg/50 p-2">
                  <button type="button" className="mb-2 w-full text-left" onClick={() => { setSelectedDate(key); setViewMode('day'); }}>
                    <div className="text-xs font-semibold text-text-primary">{dayFormatter.format(day)}</div>
                    <div className="text-[10px] text-text-secondary">{items.length} rdv</div>
                  </button>
                  <div className="grid gap-2">
                    {items.length ? items.map(renderAppointmentCard) : <button type="button" className="rounded-lg border border-dashed border-brand-border px-2 py-2 text-left text-[11px] text-text-secondary" onClick={() => openCreate(key)}>Planifier</button>}
                  </div>
                </section>
              );
            })}
          </div>
        ) : null}

        {viewMode === 'month' ? (
          <div className="grid grid-cols-7 gap-2">
            {monthDays.map((day) => {
              const key = toDateInput(day);
              const items = groupedByDay[key] || [];
              const inMonth = key.slice(0, 7) === selectedDate.slice(0, 7);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSelectedDate(key);
                    setViewMode('day');
                  }}
                  className={`min-h-24 rounded-lg border p-2 text-left transition-colors ${
                    inMonth ? 'border-brand-border bg-brand-bg/60 hover:border-brand-accent/50' : 'border-brand-border/40 bg-brand-bg/20 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text-primary">{day.getDate()}</span>
                    {items.length ? (
                      <span className="rounded-full bg-brand-accent/20 px-2 py-0.5 text-[10px] text-brand-accent">
                        {items.length}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-2 space-y-1">
                    {items.slice(0, 3).map((appointment) => (
                      <div key={appointment.id} className="truncate rounded bg-brand-secondary px-1.5 py-1 text-[10px] text-text-secondary">
                        {hourFormatter.format(fromStoredDate(appointment.planned_at))} {getPatientName(appointment)}
                      </div>
                    ))}
                    {items.length > 3 ? <div className="text-[10px] text-text-secondary">+{items.length - 3} autres</div> : null}
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}
      </WorkspacePanel>

      {isEditorOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm">
          <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-brand-border bg-brand-secondary shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between gap-3 border-b border-brand-border px-3 py-2">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">{selectedAppointment ? 'Modifier un rendez-vous' : 'Planifier un rendez-vous'}</h2>
                <p className="text-[11px] text-text-secondary">Le rendez-vous reste planifie tant que l'accueil n'a pas pointe le patient.</p>
              </div>
              <Button size="xs" variant="secondary" onClick={() => { setIsEditorOpen(false); setSelectedId(null); }} aria-label="Fermer">
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
            <form
              className="grid max-h-[78vh] gap-3 overflow-auto p-3"
              onSubmit={(event) => {
                event.preventDefault();
                mutation.mutate();
              }}
            >
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Patient</span>
                <select className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.patient_id} onChange={(event) => setForm((current) => ({ ...current, patient_id: Number(event.target.value) }))} required>
                  <option value={0}>Selectionner un patient</option>
                  {patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>{patient.nom} {patient.prenom}</option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Service</span>
                  <select className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.service_id} onChange={(event) => setForm((current) => ({ ...current, service_id: Number(event.target.value) }))}>
                    <option value={0}>Choisir un service</option>
                    {visibleServices.map((service) => (
                      <option key={service.id} value={service.id}>{service.nom}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Medecin</span>
                  <select className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.medecin_id} onChange={(event) => setForm((current) => ({ ...current, medecin_id: Number(event.target.value) }))} disabled={isDoctorSession}>
                    <option value={0}>Choisir un medecin</option>
                    {users.filter((user) => user.role === 'medecin').map((user) => (
                      <option key={user.id} value={user.id}>{getDoctorName(user)}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <label className="grid gap-1 text-sm md:col-span-2">
                  <span className="text-[11px] text-text-secondary">Date et heure</span>
                  <input type="datetime-local" className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.planned_at} onChange={(event) => setForm((current) => ({ ...current, planned_at: event.target.value }))} required />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Priorite</span>
                  <select className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.priorite} onChange={(event) => setForm((current) => ({ ...current, priorite: event.target.value as ConsultationPriority }))}>
                    {priorityOptions.map((priority) => (
                      <option key={priority} value={priority}>{priority}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Motif</span>
                <input className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.motif} onChange={(event) => setForm((current) => ({ ...current, motif: event.target.value }))} required />
              </label>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Durée (min)</span>
                  <input
                    type="number"
                    min={5}
                    max={480}
                    step={5}
                    className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                    value={form.duree_minutes}
                    onChange={(event) => setForm((current) => ({ ...current, duree_minutes: Number(event.target.value) }))}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="text-[11px] text-text-secondary">Salle / ressource</span>
                  <input
                    className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                    placeholder="ex. Salle 2, box accueil"
                    value={form.salle}
                    onChange={(event) => setForm((current) => ({ ...current, salle: event.target.value }))}
                  />
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Notes</span>
                <textarea className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Statut</span>
                <select className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2" value={form.statut} onChange={(event) => setForm((current) => ({ ...current, statut: event.target.value as AppointmentStatus }))}>
                  {statusOptions.filter((status) => status !== 'all').map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="secondary" onClick={() => { setSelectedId(null); setForm(getEmptyForm(defaultFormValues)); }}>
                  Reinitialiser
                </Button>
                <Button type="submit" disabled={mutation.isPending || form.patient_id === 0}>
                  {selectedAppointment ? 'Mettre a jour' : 'Creer'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};

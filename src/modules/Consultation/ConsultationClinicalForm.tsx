import type { Dispatch, SetStateAction } from 'react';
import { Activity, AlertTriangle, CalendarClock, ClipboardCheck, FlaskConical, HeartPulse, ListChecks, NotebookTabs, ShieldAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Acte, ConsultationAct, ConsultationDetail, ConsultationInput, ConsultationPriority, PatientClinicalSummary } from '../../types/clinic';
import { priorityLabel } from './consultationLabels';

const setNumberField = (value: string) => (value === '' ? null : Number(value));

type ActForm = { acte_id: number; quantite: number; prix_unitaire: number; notes: string };

type Props = {
  form: ConsultationInput;
  setForm: Dispatch<SetStateAction<ConsultationInput>>;
  medecins: { id: number; nom: string; prenom?: string }[];
  clinicalView: 'note' | 'timeline';
  setClinicalView: (v: 'note' | 'timeline') => void;
  patientSummary: PatientClinicalSummary | undefined;
  consultationId: number | null;
  consultationDetail: ConsultationDetail | undefined;
  actes: Acte[];
  actForm: ActForm;
  setActForm: Dispatch<SetStateAction<ActForm>>;
  onAddAct: () => void;
  addActPending: boolean;
  safetyChecks: { label: string; ok: boolean }[];
  /** Libellé « phase » métier (Terminée, En cours, …) */
  phaseLabel: string;
  readOnly: boolean;
};

export const ConsultationClinicalForm = ({
  form,
  setForm,
  medecins,
  clinicalView,
  setClinicalView,
  patientSummary,
  consultationId,
  consultationDetail,
  actes,
  actForm,
  setActForm,
  onAddAct,
  addActPending,
  safetyChecks,
  phaseLabel,
  readOnly,
}: Props) => {
  const ro = readOnly;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-border bg-brand-secondary/20 px-3 py-2">
        <span className="text-[10px] font-mono font-black uppercase tracking-[0.2em] text-text-secondary">Phase</span>
        <span className="text-sm font-semibold text-brand-accent">{phaseLabel}</span>
      </div>
      {ro ? (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-200">
          Consultation annulée (lecture seule). Aucune modification n&apos;est possible.
        </p>
      ) : null}
      <fieldset disabled={ro} className="min-w-0 space-y-5 border-0 p-0 disabled:cursor-not-allowed">
      <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <h3 className="text-sm font-medium text-text-primary">Patient et contexte</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Médecin</span>
            <select
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.medecin_id || 0}
              onChange={(e) => setForm((c) => ({ ...c, medecin_id: Number(e.target.value) }))}
            >
              <option value={0}>Choisir un médecin</option>
              {medecins.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nom} {u.prenom}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Priorité</span>
            <select
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.priorite}
              onChange={(e) => setForm((c) => ({ ...c, priorite: e.target.value as ConsultationPriority }))}
            >
              {(Object.keys(priorityLabel) as ConsultationPriority[]).map((k) => (
                <option key={k} value={k}>
                  {priorityLabel[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="grid gap-1 text-sm">
          <span className="text-[11px] text-text-secondary">Motif de consultation</span>
          <input
            className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
            value={form.motif}
            onChange={(e) => setForm((c) => ({ ...c, motif: e.target.value }))}
          />
        </label>
      </section>

      <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-medium text-text-primary">
            <ShieldAlert className="h-4 w-4 text-brand-accent" />
            Alertes et contexte EMR
          </h3>
          <span className="rounded-full border border-brand-border bg-brand-secondary/30 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-text-secondary">
            Triage / Patient overview
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="grid gap-1 text-sm">
            <span className="flex items-center gap-1 text-[11px] text-text-secondary">
              <AlertTriangle className="h-3 w-3 text-amber-300" />
              Allergies / intolérances
            </span>
            <textarea
              className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              placeholder="Ex. Pénicilline, AINS..."
              value={form.allergies_snapshot || ''}
              onChange={(e) => setForm((c) => ({ ...c, allergies_snapshot: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Antécédents utiles</span>
            <textarea
              className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              placeholder="Médicaux, chirurgicaux, familiaux..."
              value={form.antecedents_snapshot || ''}
              onChange={(e) => setForm((c) => ({ ...c, antecedents_snapshot: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Signaux d&apos;alerte</span>
            <textarea
              className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              placeholder="Drapeaux rouges, isolement, surveillance..."
              value={form.red_flags || ''}
              onChange={(e) => setForm((c) => ({ ...c, red_flags: e.target.value }))}
            />
          </label>
        </div>
      </section>

      <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-medium text-text-primary">
            <NotebookTabs className="h-4 w-4 text-brand-accent" />
            Synthèse dossier
          </h3>
          <div className="inline-flex rounded-lg border border-brand-border bg-brand-bg/70 p-1">
            {(
              [
                { value: 'note' as const, label: 'Note', icon: ListChecks },
                { value: 'timeline' as const, label: 'Timeline', icon: CalendarClock },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setClinicalView(value)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest transition-colors ${
                  clinicalView === value ? 'bg-brand-accent/10 text-brand-accent' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {clinicalView === 'note' ? (
          <div className="grid gap-2 md:grid-cols-3">
            <div className="rounded-lg border border-brand-border bg-brand-bg/60 p-3">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-text-secondary">
                <HeartPulse className="h-3.5 w-3.5" />
                Dernières constantes
              </div>
              <div className="mt-2 grid gap-1 text-[11px] text-text-secondary">
                <span>Temp: {patientSummary?.latestVitals?.temperature ?? form.temperature ?? '--'} °C</span>
                <span>TA: {patientSummary?.latestVitals?.tension || form.tension || '--'}</span>
                <span>SpO2: {patientSummary?.latestVitals?.spo2 ?? form.spo2 ?? '--'} %</span>
              </div>
            </div>
            <div className="rounded-lg border border-brand-border bg-brand-bg/60 p-3">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-text-secondary">
                <Activity className="h-3.5 w-3.5" />
                Dernier diagnostic
              </div>
              <p className="mt-2 line-clamp-3 text-[11px] text-text-primary">
                {patientSummary?.history?.find((item) => item.id !== consultationId)?.diagnostic || 'Aucun diagnostic précédent.'}
              </p>
            </div>
            <div className="rounded-lg border border-brand-border bg-brand-bg/60 p-3">
              <div className="text-[10px] uppercase tracking-widest text-text-secondary">Prescription récente</div>
              <p className="mt-2 line-clamp-3 text-[11px] text-text-primary">
                {patientSummary?.prescriptions?.[0]?.notes || 'Aucune prescription récente.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-2">
            {(patientSummary?.history || []).map((item) => (
              <div key={item.id} className="rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-text-primary">{item.motif || item.chief_complaint || `Consultation #${item.id}`}</div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={item.statut} />
                    <span className="text-[10px] text-text-secondary">{new Date(item.date_consultation).toLocaleDateString('fr-FR')}</span>
                  </div>
                </div>
                <div className="mt-1 text-[11px] text-text-secondary">{item.diagnostic || item.notes || 'Note sans diagnostic.'}</div>
              </div>
            ))}
            {patientSummary?.history?.length === 0 ? (
              <div className="rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2 text-[11px] text-text-secondary">
                Aucun historique clinique pour ce patient.
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <h3 className="text-sm font-medium text-text-primary">Constantes et examen ciblé</h3>
        <div className="grid gap-3 md:grid-cols-4 xl:grid-cols-6">
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Température</span>
            <input
              type="number"
              step="0.1"
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.temperature ?? ''}
              onChange={(e) => setForm((c) => ({ ...c, temperature: setNumberField(e.target.value) }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Poids</span>
            <input
              type="number"
              step="0.1"
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.poids ?? ''}
              onChange={(e) => setForm((c) => ({ ...c, poids: setNumberField(e.target.value) }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Taille</span>
            <input
              type="number"
              step="0.1"
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.taille ?? ''}
              onChange={(e) => setForm((c) => ({ ...c, taille: setNumberField(e.target.value) }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Tension</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.tension || ''}
              onChange={(e) => setForm((c) => ({ ...c, tension: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Pouls</span>
            <input
              type="number"
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.pulse ?? ''}
              onChange={(e) => setForm((c) => ({ ...c, pulse: setNumberField(e.target.value) }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">SpO2</span>
            <input
              type="number"
              step="0.1"
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.spo2 ?? ''}
              onChange={(e) => setForm((c) => ({ ...c, spo2: setNumberField(e.target.value) }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Respiration</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.respiratory_rate || ''}
              onChange={(e) => setForm((c) => ({ ...c, respiratory_rate: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Douleur /10</span>
            <input
              type="number"
              min={0}
              max={10}
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.pain_scale ?? ''}
              onChange={(e) => setForm((c) => ({ ...c, pain_scale: setNumberField(e.target.value) }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">IMC auto</span>
            <input readOnly className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 text-text-secondary" value={form.bmi ?? ''} />
          </label>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Plainte principale</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.chief_complaint || ''}
              onChange={(e) => setForm((c) => ({ ...c, chief_complaint: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Date suivi</span>
            <input
              type="date"
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.followup_date || ''}
              onChange={(e) => setForm((c) => ({ ...c, followup_date: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Histoire maladie actuelle</span>
            <textarea
              className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.history_present_illness || ''}
              onChange={(e) => setForm((c) => ({ ...c, history_present_illness: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Revue des systèmes</span>
            <textarea
              className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.review_systems || ''}
              onChange={(e) => setForm((c) => ({ ...c, review_systems: e.target.value }))}
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm">
          <span className="text-[11px] text-text-secondary">Observations cliniques (compte rendu)</span>
          <textarea
            className="min-h-28 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
            value={form.notes}
            onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-[11px] text-text-secondary">Examen objectif</span>
          <textarea
            className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
            value={form.objective_exam || ''}
            onChange={(e) => setForm((c) => ({ ...c, objective_exam: e.target.value }))}
          />
        </label>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Diagnostic</span>
            <textarea
              className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.diagnostic || ''}
              onChange={(e) => setForm((c) => ({ ...c, diagnostic: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Orientation</span>
            <textarea
              className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.orientation || ''}
              onChange={(e) => setForm((c) => ({ ...c, orientation: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Plan de prise en charge</span>
            <textarea
              className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.assessment_plan || ''}
              onChange={(e) => setForm((c) => ({ ...c, assessment_plan: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Consignes au patient (sortie)</span>
            <textarea
              className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={form.instructions || ''}
              onChange={(e) => setForm((c) => ({ ...c, instructions: e.target.value }))}
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm">
          <span className="text-[11px] text-text-secondary">Examens de biologie / imagerie demandés (texte libre)</span>
          <textarea
            className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
            placeholder="Ex. NFS, CRP, radio thorax, écho…"
            value={form.examens_demandes || ''}
            onChange={(e) => setForm((c) => ({ ...c, examens_demandes: e.target.value }))}
          />
        </label>
      </section>
      <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className="flex items-center gap-1 text-[11px] text-text-secondary">
              <FlaskConical className="h-3 w-3 text-brand-accent" />
              Ordres cliniques structurés
            </span>
            <textarea
              className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              placeholder="Biologie, imagerie, avis spécialisé, soins infirmiers..."
              value={form.clinical_orders || ''}
              onChange={(e) => setForm((c) => ({ ...c, clinical_orders: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="flex items-center gap-1 text-[11px] text-text-secondary">
              <ClipboardCheck className="h-3 w-3 text-brand-accent" />
              Education / conseils patient
            </span>
            <textarea
              className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              placeholder="Surveillance, règles hygiéno-diététiques, signes de retour..."
              value={form.patient_education || ''}
              onChange={(e) => setForm((c) => ({ ...c, patient_education: e.target.value }))}
            />
          </label>
        </div>
      </section>
      <section className="grid gap-2 rounded-xl border border-brand-border bg-brand-bg/50 p-3">
        <div className="flex items-center gap-2 text-sm font-medium text-text-primary">Contrôle ordonnance (rappel)</div>
        {safetyChecks.map((check) => (
          <div key={check.label} className="flex items-center justify-between gap-2 text-[11px] text-text-secondary">
            <span>{check.label}</span>
            <span className={check.ok ? 'font-medium text-emerald-400' : 'text-amber-400'}>{check.ok ? 'Oui' : 'À compléter'}</span>
          </div>
        ))}
      </section>

      <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium text-text-primary">Actes réalisés</h3>
          <div className="text-[11px] text-text-secondary">{consultationDetail?.actes?.length || 0} actes</div>
        </div>
        <div className="grid gap-3 md:grid-cols-4">
          <label className="grid gap-1 text-sm md:col-span-2">
            <span className="text-[11px] text-text-secondary">Acte</span>
            <select
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={actForm.acte_id}
              onChange={(e) => setActForm((c) => ({ ...c, acte_id: Number(e.target.value) }))}
            >
              <option value={0}>Choisir un acte</option>
              {actes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nom}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Quantité</span>
            <input
              type="number"
              min={1}
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={actForm.quantite}
              onChange={(e) => setActForm((c) => ({ ...c, quantite: Number(e.target.value) }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Prix unitaire</span>
            <input
              type="number"
              min={0}
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
              value={actForm.prix_unitaire}
              onChange={(e) => setActForm((c) => ({ ...c, prix_unitaire: Number(e.target.value) }))}
            />
          </label>
        </div>
        <Button type="button" variant="secondary" onClick={onAddAct} disabled={ro || !consultationId || actForm.acte_id === 0 || addActPending}>
          Ajouter un acte
        </Button>
        <div className="space-y-2">
          {consultationDetail?.actes?.map((a: ConsultationAct) => (
            <div key={a.id} className="rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium text-text-primary">{a.acte_nom}</div>
                  <div className="text-[11px] text-text-secondary">
                    {a.quantite} × {Number(a.prix_unitaire).toLocaleString('fr-FR')} Ar
                  </div>
                </div>
                <div className="text-[11px] text-text-secondary">{Number(a.montant_total).toLocaleString('fr-FR')} Ar</div>
              </div>
            </div>
          ))}
        </div>
      </section>
      </fieldset>
    </div>
  );
};

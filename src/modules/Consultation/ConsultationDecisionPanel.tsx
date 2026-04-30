import type { Dispatch, SetStateAction } from 'react';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { User } from '../../types/clinic';
import { Service } from '../../types/clinic';
import { ConsultationInput, ConsultationActionState } from '../../types/clinic';
import { actionModeFormOptions, followupFormOptions } from './consultationLabels';

type Props = {
  visitLabel: { patient: string; visitCode: string } | null;
  form: ConsultationInput;
  setForm: Dispatch<SetStateAction<ConsultationInput>>;
  currentMedecin: User | undefined;
  blockers: string[];
  fileMode: boolean;
  hasTicket: boolean;
  consultationId: number | null;
  pharmacyService: Service | undefined;
  cashService: Service | undefined;
  onCall: () => void;
  onStart: () => void;
  onSaveDraft: () => void;
  onValidate: () => void;
  onCreatePrescription: () => void;
  onCreateSale: () => void;
  onCreateFacture: () => void;
  onOpenTransfer?: () => void;
  onCloture: () => void;
  onCompleteTicket: () => void;
  onAnnuler: () => void;
  annulerPending: boolean;
  savePending: boolean;
  callPending: boolean;
  startPending: boolean;
  completePending: boolean;
  transferPending: boolean;
  prescriptionPending: boolean;
  salePending: boolean;
  facturePending: boolean;
};

const modeGroup = [
  { key: 'facture_mode' as const, label: 'Caisse', options: actionModeFormOptions },
  { key: 'vente_mode' as const, label: 'Pharmacie', options: actionModeFormOptions },
  { key: 'rendezvous_mode' as const, label: 'Suivi', options: followupFormOptions },
];

export const ConsultationDecisionPanel = ({
  visitLabel,
  form,
  setForm,
  currentMedecin,
  blockers,
  fileMode,
  hasTicket,
  consultationId,
  pharmacyService,
  cashService,
  onCall,
  onStart,
  onSaveDraft,
  onValidate,
  onCreatePrescription,
  onCreateFacture,
  onCreateSale,
  onOpenTransfer,
  onCloture,
  onCompleteTicket,
  onAnnuler,
  annulerPending,
  savePending,
  callPending,
  startPending,
  completePending,
  transferPending,
  prescriptionPending,
  salePending,
  facturePending,
}: Props) => {
  return (
    <div className="space-y-4">
      {visitLabel ? (
        <div className="rounded-xl border border-brand-border bg-brand-bg/60 p-4">
          <div className="text-sm font-medium text-text-primary">{visitLabel.patient}</div>
          <div className="mt-1 text-[11px] text-text-secondary">{visitLabel.visitCode}</div>
          <div className="mt-2 grid gap-2 text-[11px] text-text-secondary">
            <div className="flex items-center justify-between gap-2">
              <span>Médecin</span>
              <span>{currentMedecin ? `${currentMedecin.nom} ${currentMedecin.prenom || ''}`.trim() : 'Non assigné'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Facturation</span>
              <StatusBadge value={form.facture_mode} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Pharmacie (ordo)</span>
              <StatusBadge value={form.vente_mode} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Orientation</span>
              <StatusBadge value={form.rendezvous_mode} />
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-brand-border bg-brand-bg/60 p-3 text-sm text-text-secondary">
          Sélectionnez une visite (onglet File) pour les actions de file d&apos;attente.
        </div>
      )}

      <div className="grid gap-2 rounded-xl border border-brand-border bg-brand-bg/50 p-3">
        {modeGroup.map((item) => (
          <label key={item.key} className="grid gap-1 text-[11px] text-text-secondary">
            <span>{item.label}</span>
            <select
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-xs text-text-primary"
              value={form[item.key]}
              onChange={(e) =>
                setForm((c) => ({
                  ...c,
                  [item.key]: e.target.value as ConsultationActionState,
                }))
              }
            >
              {item.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="grid gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onCall}
          disabled={!fileMode || !hasTicket || callPending}
        >
          Appeler le patient
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={onStart}
          disabled={!fileMode || !hasTicket || startPending}
        >
          Démarrer l&apos;examen
        </Button>
        <Button type="button" onClick={onSaveDraft} disabled={savePending}>
          Enregistrer le brouillon
        </Button>
        <Button type="button" onClick={onValidate} disabled={savePending}>
          Valider la consultation
        </Button>
        <Button type="button" variant="secondary" onClick={onCreatePrescription} disabled={!consultationId || prescriptionPending}>
          Créer l&apos;ordonnance
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={onCreateSale}
          disabled={!consultationId || salePending || form.vente_mode === 'created'}
        >
          Ouvrir le dossier pharmacie
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={onCreateFacture}
          disabled={!consultationId || facturePending || form.facture_mode === 'created'}
        >
          Ouvrir la facture
        </Button>
        {pharmacyService || cashService ? (
          <Button
            type="button"
            variant="secondary"
            onClick={onOpenTransfer}
            disabled={!fileMode || !hasTicket || transferPending}
          >
            Transmettre vers un service
          </Button>
        ) : null}
        <Button
          type="button"
          variant="secondary"
          onClick={onAnnuler}
          disabled={!consultationId || Boolean(form.est_annule) || savePending || annulerPending}
        >
          Annuler (logique)
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={onCloture}
          disabled={savePending || Boolean(form.est_annule) || blockers.length > 0}
        >
          Clôturer la consultation
        </Button>
        <Button type="button" variant="secondary" onClick={onCompleteTicket} disabled={!fileMode || !hasTicket || completePending}>
          Clore le ticket consultation
        </Button>
      </div>

      <div className="rounded-xl border border-brand-border bg-brand-bg/50 p-4">
        <h3 className="text-sm font-medium text-text-primary">Blocages clôture</h3>
        <ul className="mt-3 grid gap-2 text-sm text-text-secondary">
          {blockers.length > 0
            ? blockers.map((b) => (
                <li key={b} className="rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2">
                  {b}
                </li>
              ))
            : (
                <li className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-emerald-300">
                  Consultation prête pour la sortie.
                </li>
              )}
        </ul>
      </div>
    </div>
  );
};

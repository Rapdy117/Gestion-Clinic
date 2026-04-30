import { ConsultationActionState, ConsultationPriority, ConsultationStatus } from '../../types/clinic';

export const consultationStatusLabel: Record<ConsultationStatus, string> = {
  brouillon: 'Brouillon',
  validee: 'Validée',
  cloturee: 'Clôturée',
};

export const priorityLabel: Record<ConsultationPriority, string> = {
  routine: 'Routine',
  urgente: 'Urgente',
  critique: 'Critique',
};

export const actionModeLabel: Record<ConsultationActionState, string> = {
  pending: 'En attente',
  created: 'Traité / créé',
  planned: 'Planifié',
  not_required: 'Non requis',
};

export const actionModeFormOptions: { value: ConsultationActionState; label: string }[] = [
  { value: 'pending', label: actionModeLabel.pending },
  { value: 'created', label: actionModeLabel.created },
  { value: 'not_required', label: actionModeLabel.not_required },
];

export const followupFormOptions: { value: ConsultationActionState; label: string }[] = [
  { value: 'pending', label: actionModeLabel.pending },
  { value: 'planned', label: actionModeLabel.planned },
  { value: 'not_required', label: actionModeLabel.not_required },
];

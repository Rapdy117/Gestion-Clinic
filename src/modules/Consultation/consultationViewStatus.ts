import type { ConsultationStatus } from '../../types/clinic';

/** Libellé « phase » métier (mix) à partir du statut stocké + file optionnelle. */
export function getConsultationPhaseLabel(
  statut: ConsultationStatus,
  options?: { estAnnule?: number | null | boolean; ticketStatut?: string | null }
): string {
  if (options?.estAnnule) return 'Annulée';
  if (statut === 'cloturee') return 'Terminée';
  if (statut === 'validee') return 'Validée';
  if (statut === 'brouillon') {
    if (options?.ticketStatut === 'waiting') return 'En file';
    if (options?.ticketStatut === 'in_progress') return 'Examen en cours';
  }
  return 'En cours';
}

import { ConsultationAct, ConsultationInput } from '../../types/clinic';

type Props = {
  patientName: string;
  visitCode: string;
  medecinLabel: string;
  dateStr: string;
  form: ConsultationInput;
  actes: ConsultationAct[];
};

export const ConsultationPrintView = ({ patientName, visitCode, medecinLabel, dateStr, form, actes }: Props) => {
  return (
    <div className="consultation-print-root font-sans text-sm text-neutral-900">
      <h1 className="mb-1 text-lg font-bold">Résumé de consultation</h1>
      <p className="mb-4 text-xs text-neutral-600">
        {dateStr} — {visitCode} — {patientName}
      </p>
      <p className="mb-1 text-xs font-medium text-neutral-500">Médecin</p>
      <p className="mb-3">{medecinLabel}</p>
      <p className="mb-1 text-xs font-medium text-neutral-500">Motif</p>
      <p className="mb-3 whitespace-pre-wrap">{form.motif || '—'}</p>
      <p className="mb-1 text-xs font-medium text-neutral-500">Diagnostic</p>
      <p className="mb-3 whitespace-pre-wrap">{form.diagnostic || '—'}</p>
      <p className="mb-1 text-xs font-medium text-neutral-500">Plan de prise en charge</p>
      <p className="mb-3 whitespace-pre-wrap">{form.assessment_plan || '—'}</p>
      {form.examens_demandes ? (
        <>
          <p className="mb-1 text-xs font-medium text-neutral-500">Examens demandés</p>
          <p className="mb-3 whitespace-pre-wrap">{form.examens_demandes}</p>
        </>
      ) : null}
      {form.instructions ? (
        <>
          <p className="mb-1 text-xs font-medium text-neutral-500">Instructions patient</p>
          <p className="mb-3 whitespace-pre-wrap">{form.instructions}</p>
        </>
      ) : null}
      {actes.length > 0 ? (
        <div>
          <p className="mb-1 text-xs font-medium text-neutral-500">Actes</p>
          <ul className="list-inside list-disc">
            {actes.map((a) => (
              <li key={a.id}>
                {a.acte_nom} — {a.quantite} × {Number(a.prix_unitaire).toLocaleString('fr-FR')} Ar
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};

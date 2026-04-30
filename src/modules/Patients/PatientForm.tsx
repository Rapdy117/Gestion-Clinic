import React, { useState } from 'react';
import axios from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Save, User, X } from 'lucide-react';
import { motion } from 'motion/react';
import { clinicApi } from '../../services/api.service';
import { Button } from '../../components/ui/Button';
import { useLanguage } from '../../components/shell/LanguageProvider';
import { toast } from 'sonner';
import { Patient } from '../../types/clinic';

export const PatientForm = ({ onClose, patient }: { onClose: () => void; patient?: Patient }) => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    code_patient: patient?.code_patient || '',
    prenom: patient?.prenom || '',
    nom: patient?.nom || '',
    sexe: patient?.sexe || 'M',
    date_naissance: patient?.date_naissance || '',
    age_texte: patient?.age_texte || '',
    telephone: patient?.telephone || '',
    telephone_secondaire: patient?.telephone_secondaire || '',
    email: patient?.email || '',
    adresse: patient?.adresse || '',
    ville: patient?.ville || '',
    blood_group: patient?.blood_group || '',
    personne_contact_nom: patient?.personne_contact_nom || '',
    personne_contact_telephone: patient?.personne_contact_telephone || '',
    observations: patient?.observations || '',
  });

  const mutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (patient?.id) {
        await clinicApi.updatePatient(patient.id, data);
        return;
      }
      await clinicApi.createPatient(data);
    },
    onSuccess: () => {
      toast.success(patient ? 'Dossier mis a jour' : 'Patient enregistre avec succes');
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      onClose();
    },
    onError: (err: unknown) => {
      let detail = 'Erreur inconnue';
      if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        detail =
          typeof data === 'object' && data !== null && 'error' in data
            ? String((data as { error: unknown }).error)
            : err.response?.statusText || err.message;
      } else if (err instanceof Error) {
        detail = err.message;
      }
      toast.error(`Echec de l'enregistrement : ${detail}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  const update = (field: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-brand-bg/80 backdrop-blur-md"
      />

      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 10 }}
        className="bg-brand-secondary border border-brand-border rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl relative z-10 google-ai-border"
      >
        <div className="p-4 border-b border-brand-border flex justify-between items-center bg-brand-accent/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-accent/10 border border-brand-accent/20 flex items-center justify-center">
              <User className="text-brand-accent w-4 h-4 shadow-[0_0_10px_var(--accent-glow)]" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-text-primary uppercase tracking-widest italic leading-tight">
                {patient ? 'Modifier patient' : t('new_patient')}
              </h2>
              <p className="text-[9px] font-mono text-text-secondary uppercase tracking-widest">
                {patient ? `EDITION_DOSSIER_${patient.id}` : 'ENREGISTREMENT_DOSSIER'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-text-secondary hover:text-text-primary transition-colors border border-transparent hover:border-brand-border rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[78vh] overflow-auto p-5 space-y-5">
          <section className="space-y-3">
            <div className="text-[9px] font-bold text-brand-accent uppercase tracking-[0.3em]">Identite</div>
            <div className="grid grid-cols-1 md:grid-cols-[0.8fr_1fr_1fr] gap-4">
              <Field label="Code Patient">
                <input value={formData.code_patient} onChange={(e) => update('code_patient', e.target.value.toUpperCase())} className={inputClass} placeholder="AUTO" />
              </Field>
              <Field label="Nom de famille">
                <input required value={formData.nom} onChange={(e) => update('nom', e.target.value.toUpperCase())} className={inputClass} placeholder="REFERENCE_IDENTITE" />
              </Field>
              <Field label="Prenom">
                <input required value={formData.prenom} onChange={(e) => update('prenom', e.target.value)} className={inputClass} placeholder="VALEUR_PERSONNELLE" />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Field label="Genre">
                <select value={formData.sexe} onChange={(e) => update('sexe', e.target.value)} className={inputClass}>
                  <option value="M">MASCULIN</option>
                  <option value="F">FEMININ</option>
                  <option value="Autre">AUTRE</option>
                </select>
              </Field>
              <Field label="Date de naissance">
                <input type="date" value={formData.date_naissance} onChange={(e) => update('date_naissance', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Age texte">
                <input value={formData.age_texte} onChange={(e) => update('age_texte', e.target.value)} className={inputClass} placeholder="35 ans" />
              </Field>
              <Field label="Groupe sanguin">
                <select value={formData.blood_group} onChange={(e) => update('blood_group', e.target.value)} className={inputClass}>
                  <option value="">INDETERMINE</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((blood) => (
                    <option key={blood} value={blood}>{blood}</option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          <section className="space-y-3 border-t border-brand-border/30 pt-4">
            <div className="text-[9px] font-bold text-brand-accent uppercase tracking-[0.3em]">Coordonnees</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Telephone principal">
                <input type="tel" value={formData.telephone} onChange={(e) => update('telephone', e.target.value)} className={inputClass} placeholder="+261 -- -- --- --" />
              </Field>
              <Field label="Telephone secondaire">
                <input type="tel" value={formData.telephone_secondaire} onChange={(e) => update('telephone_secondaire', e.target.value)} className={inputClass} placeholder="+261 -- -- --- --" />
              </Field>
              <Field label="Email">
                <input type="email" value={formData.email} onChange={(e) => update('email', e.target.value)} className={inputClass} placeholder="patient@exemple.local" />
              </Field>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-4">
              <Field label="Ville">
                <input value={formData.ville} onChange={(e) => update('ville', e.target.value)} className={inputClass} placeholder="VILLE" />
              </Field>
              <Field label="Adresse de domicile">
                <input value={formData.adresse} onChange={(e) => update('adresse', e.target.value)} className={inputClass} placeholder="QUARTIER - RUE - REPERE" />
              </Field>
            </div>
          </section>

          <section className="space-y-3 border-t border-brand-border/30 pt-4">
            <div className="text-[9px] font-bold text-brand-accent uppercase tracking-[0.3em]">Contact urgence</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Personne contact">
                <input value={formData.personne_contact_nom} onChange={(e) => update('personne_contact_nom', e.target.value)} className={inputClass} placeholder="NOM CONTACT" />
              </Field>
              <Field label="Telephone urgence">
                <input type="tel" value={formData.personne_contact_telephone} onChange={(e) => update('personne_contact_telephone', e.target.value)} className={inputClass} placeholder="+261 -- -- --- --" />
              </Field>
            </div>
          </section>

          <Field label="Observations">
            <textarea
              value={formData.observations}
              onChange={(e) => update('observations', e.target.value)}
              className={`${inputClass} min-h-20 resize-y`}
              placeholder="ALLERGIES, REMARQUES ADMINISTRATIVES, INFORMATIONS IMPORTANTES..."
            />
          </Field>

          <div className="pt-4 border-t border-brand-border flex justify-end gap-3 -mx-5 -mb-5 p-5 bg-brand-accent/[0.01]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-text-secondary hover:text-text-primary transition-all italic">
              Annuler
            </button>
            <Button type="submit" disabled={mutation.isPending} className="min-w-[140px] google-ai-border">
              <Save className="w-3 h-3 mr-2" />
              {mutation.isPending ? 'Synchronisation...' : patient ? 'Mettre a jour' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

const inputClass =
  'w-full bg-brand-bg/50 border border-brand-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-brand-accent transition-all placeholder:opacity-30 font-mono';

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1">
    <label className="text-[9px] font-bold text-text-secondary uppercase tracking-[0.2em] pl-1">{label}</label>
    {children}
  </div>
);

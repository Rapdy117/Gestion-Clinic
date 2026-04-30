import React, { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { X, Save, Stethoscope } from 'lucide-react';
import { motion } from 'motion/react';
import { clinicApi } from '../../services/api.service';
import { Button } from '../../components/ui/Button';
import { toast } from 'sonner';

export const ConsultationForm = ({ onClose, consultation }: { onClose: () => void, consultation?: any }) => {
  const queryClient = useQueryClient();
  const isEdit = !!consultation;
  const isClosed = consultation?.statut === 'cloturee';

  const { data: patients = [] } = useQuery({
    queryKey: ['patients'],
    queryFn: () => clinicApi.getPatients()
  });

  const [formData, setFormData] = useState({
    patient_id: consultation?.patient_id || '',
    motif: consultation?.motif || '',
    notes: consultation?.notes || '',
    statut: consultation?.statut || 'brouillon'
  });

  const mutation = useMutation({
    mutationFn: (data: typeof formData) => 
      isEdit 
        ? fetch(`/api/consultations/${consultation.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
          }).then(res => res.json())
        : clinicApi.createConsultation(data),
    onSuccess: () => {
      toast.success(isEdit ? 'Consultation mise à jour !' : 'Consultation créée !');
      queryClient.invalidateQueries({ queryKey: ['consultations'] });
      onClose();
    },
    onError: (err: any) => {
      toast.error(`Erreur : ${err.message}`);
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.patient_id) return toast.error('Veuillez sélectionner un patient');
    mutation.mutate(formData);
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
        className="bg-brand-secondary border border-brand-border rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative z-10 google-ai-border"
      >
        <div className="p-4 border-b border-brand-border flex justify-between items-center bg-brand-accent/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-accent/10 border border-brand-accent/20 flex items-center justify-center">
              <Stethoscope className="text-brand-accent w-4 h-4 shadow-[0_0_10px_var(--accent-glow)]" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-text-primary uppercase tracking-widest italic leading-tight">
                {isEdit ? 'Détails Consultation' : 'Nouvelle Consultation'}
              </h2>
              <p className="text-[9px] font-mono text-text-secondary uppercase tracking-widest">
                {isEdit ? `CONS_REF_${String(consultation.id).padStart(4, '0')}` : 'ENREGISTREMENT_CLINIQUE'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-text-secondary hover:text-text-primary transition-colors border border-transparent hover:border-brand-border rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div className="space-y-1">
            <label className="text-[9px] font-bold text-text-secondary uppercase tracking-[0.2em] pl-1">Sélectionner Patient</label>
            <select 
              required
              disabled={isEdit || isClosed}
              value={formData.patient_id}
              onChange={e => setFormData({ ...formData, patient_id: e.target.value })}
              className="w-full bg-brand-bg/50 border border-brand-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-brand-accent font-mono appearance-none disabled:opacity-50"
            >
              <option value="">CHOISIR_PATIENT</option>
              {patients.map((p: any) => (
                <option key={p.id} value={p.id}>{p.nom} {p.prenom} (#{String(p.id).padStart(4, '0')})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-bold text-text-secondary uppercase tracking-[0.2em] pl-1">Statut</label>
            <select 
              disabled={isClosed}
              value={formData.statut}
              onChange={e => setFormData({ ...formData, statut: e.target.value })}
              className="w-full bg-brand-bg/50 border border-brand-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-brand-accent font-mono appearance-none disabled:opacity-50"
            >
              <option value="brouillon">BROUILLON</option>
              <option value="validee">VALIDÉE</option>
              <option value="cloturee">CLÔTURÉE (FIGÉ)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-bold text-text-secondary uppercase tracking-[0.2em] pl-1">Motif de Consultation</label>
            <input 
              type="text" 
              disabled={isClosed}
              value={formData.motif}
              onChange={e => setFormData({ ...formData, motif: e.target.value })}
              className="w-full bg-brand-bg/50 border border-brand-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-brand-accent font-mono disabled:opacity-50"
              placeholder="Ex: Fièvre, Douleurs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-bold text-text-secondary uppercase tracking-[0.2em] pl-1">Notes / Observations</label>
            <textarea 
              rows={4}
              disabled={isClosed}
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              className="w-full bg-brand-bg/50 border border-brand-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-brand-accent font-mono resize-none disabled:opacity-50"
              placeholder="Détails cliniques..."
            />
          </div>

          <div className="pt-4 border-t border-brand-border flex justify-end gap-3 -mx-5 -mb-5 p-5 bg-brand-accent/[0.01]">
            <button 
              type="button" 
              onClick={onClose}
              className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-text-secondary hover:text-text-primary transition-all italic"
            >
              Annuler
            </button>
            <Button type="submit" disabled={mutation.isPending || isClosed} className="min-w-[140px] google-ai-border">
              <Save className="w-3 h-3 mr-2" />
              {mutation.isPending ? 'Synchronisation...' : isClosed ? 'Consultation Figée' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

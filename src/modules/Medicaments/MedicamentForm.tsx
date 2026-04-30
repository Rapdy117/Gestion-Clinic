import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Save, Pill } from 'lucide-react';
import { motion } from 'motion/react';
import { clinicApi } from '../../services/api.service';
import { Button } from '../../components/ui/Button';
import { toast } from 'sonner';
import { Medicament } from '../../types/clinic';

const boolValue = (value: unknown, fallback = 0) => Number(value ?? fallback) === 1 ? 1 : 0;

export const MedicamentForm = ({ onClose, medicament }: { onClose: () => void, medicament?: Medicament }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    code_medicament: medicament?.code_medicament || '',
    nom: medicament?.nom || '',
    nom_generique: medicament?.nom_generique || '',
    categorie_pharma: medicament?.categorie_pharma || '',
    fabricant: medicament?.fabricant || '',
    code_barres: medicament?.code_barres || '',
    forme: medicament?.forme || '',
    dosage: medicament?.dosage || '',
    presentation: medicament?.presentation || '',
    unite_detail: medicament?.unite_detail || 'unite',
    unite_par_boite: medicament?.unite_par_boite || 1,
    unite_achat: medicament?.unite_achat || '',
    unite_vente: medicament?.unite_vente || '',
    rack_no: medicament?.rack_no || '',
    abc_category: medicament?.abc_category || '',
    ved_category: medicament?.ved_category || '',
    seuil_alerte_unites: medicament?.seuil_alerte_unites || 10,
    re_order_quantity: medicament?.re_order_quantity || 0,
    min_stock_quantity: medicament?.min_stock_quantity || 0,
    budgeted_quantity: medicament?.budgeted_quantity || 0,
    prix_achat_reference: medicament?.prix_achat_reference || 0,
    prix_vente_defaut: medicament?.prix_vente_defaut || 0,
    prix_labo: medicament?.prix_labo || 0,
    purchase_vat_percentage: medicament?.purchase_vat_percentage || 0,
    sales_vat_percentage: medicament?.sales_vat_percentage || 0,
    purchase_discount: medicament?.purchase_discount || 0,
    govt_insurance_price: medicament?.govt_insurance_price || 0,
    is_vat_applicable: boolValue(medicament?.is_vat_applicable),
    is_expiry_applicable: Number(medicament?.is_expiry_applicable ?? 1) === 1 ? 1 : 0,
    is_narcotic: boolValue(medicament?.is_narcotic),
    is_insurance_applicable: boolValue(medicament?.is_insurance_applicable),
    storage_condition: medicament?.storage_condition || '',
    default_frequency: medicament?.default_frequency || '',
    default_duration: medicament?.default_duration || '',
    description: medicament?.description || '',
  });

  const mutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (medicament?.id) {
        await clinicApi.updateMedicament(medicament.id, data);
        return;
      }
      await clinicApi.createMedicament(data);
    },
    onSuccess: () => {
      toast.success(medicament ? 'Medicament mis a jour' : 'Medicament ajoute au catalogue');
      queryClient.invalidateQueries({ queryKey: ['medicaments'] });
      onClose();
    },
    onError: (err: any) => toast.error(`Erreur : ${err.message}`),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  const setNumber = (key: keyof typeof formData, value: string) => setFormData((current) => ({ ...current, [key]: Number(value) }));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-brand-bg/80 backdrop-blur-md" />
      <motion.div initial={{ scale: 0.95, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 10 }} className="bg-brand-secondary border border-brand-border rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden shadow-2xl relative z-10 google-ai-border">
        <div className="p-4 border-b border-brand-border flex justify-between items-center bg-brand-accent/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-accent/10 border border-brand-accent/20 flex items-center justify-center">
              <Pill className="text-brand-accent w-4 h-4 shadow-[0_0_10px_var(--accent-glow)]" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-text-primary uppercase tracking-widest italic leading-tight">{medicament ? 'Modifier Medicament' : 'Nouveau Medicament'}</h2>
              <p className="text-[9px] font-mono text-text-secondary uppercase tracking-widest">{medicament ? `CATALOG_REF_${medicament.id}` : 'INDEXATION_PHARMA'}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-text-secondary hover:text-text-primary transition-colors border border-transparent hover:border-brand-border rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="custom-scrollbar max-h-[calc(92vh-74px)] overflow-auto p-5 space-y-5">
          <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/30 p-3">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-text-primary">Identite catalogue</h3>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-1 text-xs md:col-span-2"><span className="text-[10px] text-text-secondary">Designation</span><input required value={formData.nom} onChange={(e) => setFormData({ ...formData, nom: e.target.value.toUpperCase() })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Code</span><input value={formData.code_medicament} onChange={(e) => setFormData({ ...formData, code_medicament: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">DCI / generique</span><input value={formData.nom_generique} onChange={(e) => setFormData({ ...formData, nom_generique: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Categorie</span><input value={formData.categorie_pharma} onChange={(e) => setFormData({ ...formData, categorie_pharma: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Fabricant</span><input value={formData.fabricant} onChange={(e) => setFormData({ ...formData, fabricant: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
            </div>
          </section>

          <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/30 p-3">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-text-primary">Conditionnement</h3>
            <div className="grid gap-3 md:grid-cols-4">
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Forme</span><input value={formData.forme} onChange={(e) => setFormData({ ...formData, forme: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Dosage</span><input value={formData.dosage} onChange={(e) => setFormData({ ...formData, dosage: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Presentation</span><input value={formData.presentation} onChange={(e) => setFormData({ ...formData, presentation: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Code barres</span><input value={formData.code_barres} onChange={(e) => setFormData({ ...formData, code_barres: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Unite detail</span><input value={formData.unite_detail} onChange={(e) => setFormData({ ...formData, unite_detail: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Unites / boite</span><input type="number" value={formData.unite_par_boite} onChange={(e) => setNumber('unite_par_boite', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Unite achat</span><input value={formData.unite_achat} onChange={(e) => setFormData({ ...formData, unite_achat: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Unite vente</span><input value={formData.unite_vente} onChange={(e) => setFormData({ ...formData, unite_vente: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
            </div>
          </section>

          <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/30 p-3">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-text-primary">Stock et emplacement</h3>
            <div className="grid gap-3 md:grid-cols-4">
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Rack</span><input value={formData.rack_no} onChange={(e) => setFormData({ ...formData, rack_no: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Seuil alerte</span><input type="number" value={formData.seuil_alerte_unites} onChange={(e) => setNumber('seuil_alerte_unites', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Reassort</span><input type="number" value={formData.re_order_quantity} onChange={(e) => setNumber('re_order_quantity', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Min stock</span><input type="number" value={formData.min_stock_quantity} onChange={(e) => setNumber('min_stock_quantity', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">ABC</span><select value={formData.abc_category} onChange={(e) => setFormData({ ...formData, abc_category: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono"><option value="">--</option><option>A</option><option>B</option><option>C</option></select></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">VED</span><select value={formData.ved_category} onChange={(e) => setFormData({ ...formData, ved_category: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono"><option value="">--</option><option>Vital</option><option>Essential</option><option>Desirable</option></select></label>
              <label className="grid gap-1 text-xs md:col-span-2"><span className="text-[10px] text-text-secondary">Conservation</span><input value={formData.storage_condition} onChange={(e) => setFormData({ ...formData, storage_condition: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
            </div>
          </section>

          <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/30 p-3">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-text-primary">Prix et regles</h3>
            <div className="grid gap-3 md:grid-cols-4">
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Prix achat</span><input type="number" value={formData.prix_achat_reference} onChange={(e) => setNumber('prix_achat_reference', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Prix vente</span><input type="number" value={formData.prix_vente_defaut} onChange={(e) => setNumber('prix_vente_defaut', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">TVA achat %</span><input type="number" value={formData.purchase_vat_percentage} onChange={(e) => setNumber('purchase_vat_percentage', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">TVA vente %</span><input type="number" value={formData.sales_vat_percentage} onChange={(e) => setNumber('sales_vat_percentage', e.target.value)} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
            </div>
            <div className="grid gap-2 md:grid-cols-4 text-xs text-text-secondary">
              {[
                ['is_vat_applicable', 'TVA applicable'],
                ['is_expiry_applicable', 'Peremption suivie'],
                ['is_narcotic', 'Narcotique'],
                ['is_insurance_applicable', 'Assurance'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg/40 px-3 py-2">
                  <input type="checkbox" checked={Number(formData[key as keyof typeof formData]) === 1} onChange={(e) => setFormData((current) => ({ ...current, [key]: e.target.checked ? 1 : 0 }))} />
                  {label}
                </label>
              ))}
            </div>
          </section>

          <section className="grid gap-3 rounded-xl border border-brand-border bg-brand-bg/30 p-3">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-text-primary">Prescription par defaut</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Frequence</span><input value={formData.default_frequency} onChange={(e) => setFormData({ ...formData, default_frequency: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
              <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Duree</span><input value={formData.default_duration} onChange={(e) => setFormData({ ...formData, default_duration: e.target.value })} className="rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
            </div>
            <label className="grid gap-1 text-xs"><span className="text-[10px] text-text-secondary">Description</span><textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="min-h-20 rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-2 font-mono" /></label>
          </section>

          <div className="sticky bottom-0 border-t border-brand-border flex justify-end gap-3 -mx-5 -mb-5 p-5 bg-brand-secondary/95 backdrop-blur">
            <button type="button" onClick={onClose} className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-text-secondary hover:text-text-primary transition-all italic">Annuler</button>
            <Button type="submit" disabled={mutation.isPending} className="min-w-[140px] google-ai-border"><Save className="w-3 h-3 mr-2" />{mutation.isPending ? 'Synchronisation...' : 'Enregistrer'}</Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Banknote, Landmark, ReceiptText, Search, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { MetricCard } from '../components/ui/MetricCard';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { cn } from '../lib/utils';
import { clinicApi } from '../services/api.service';
import type { VisitBillingRow, Payment } from '../types/clinic';

const ar = (n: number) => (Number.isFinite(n) ? n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) : '0');
const modeLabel = (m: string) => (m === 'mobile_money' ? 'Mobile money' : 'Espèces');

const statutBadgeClass: Record<string, string> = {
  brouillon: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  validee: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  partiellement_payee: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  payee: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  annulee: 'bg-red-500/20 text-red-300 border-red-500/30',
};

const statutLabel: Record<string, string> = {
  brouillon: 'Brouillon',
  validee: 'En attente',
  partiellement_payee: 'Partiel',
  payee: 'Soldé',
  annulee: 'Annulé',
};

const typeLigneBadge: Record<string, string> = {
  acte: 'bg-blue-500/20 text-blue-300',
  medicament: 'bg-emerald-500/20 text-emerald-300',
  examen: 'bg-purple-500/20 text-purple-300',
  manuel: 'bg-slate-500/20 text-slate-300',
};

const typeLigneLabel: Record<string, string> = {
  acte: 'Acte',
  medicament: 'Médic.',
  examen: 'Examen',
  manuel: 'Manuel',
};

export const Billing = () => {
  const queryClient = useQueryClient();

  // Filtres recherche
  const [searchQ, setSearchQ] = useState('');
  const [searchDateFrom, setSearchDateFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchDateTo, setSearchDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchStatut, setSearchStatut] = useState('');

  // Sélection
  const [selectedVisitId, setSelectedVisitId] = useState<number | null>(null);

  // Formulaires
  const [itemForm, setItemForm] = useState({ type_ligne: 'manuel', description: '', quantite: 1, prix_unitaire: 0 });
  const [payForm, setPayForm] = useState({
    montant: 0,
    mode_paiement: 'especes' as 'especes' | 'mobile_money',
    reference_paiement: '',
    code_recu: '',
    notes: '',
  });
  const [annulMotif, setAnnulMotif] = useState('');

  // Queries
  const billingParams = useMemo(() => ({
    date_from: searchDateFrom,
    date_to: searchDateTo,
    q: searchQ.trim() || undefined,
    statut_facture: searchStatut || undefined,
  }), [searchDateFrom, searchDateTo, searchQ, searchStatut]);

  const { data: visits = [], refetch: refetchVisits } = useQuery({
    queryKey: ['visits-billing', billingParams],
    queryFn: () => clinicApi.getVisitsBilling(billingParams),
  });

  const selectedVisit: VisitBillingRow | null = useMemo(
    () => visits.find(v => v.visit_id === selectedVisitId) ?? null,
    [visits, selectedVisitId]
  );
  const selectedFactureId = selectedVisit?.facture_id ?? null;

  const { data: detail } = useQuery({
    queryKey: ['facture-detail', selectedFactureId],
    queryFn: () => clinicApi.getFactureDetail(selectedFactureId as number),
    enabled: !!selectedFactureId,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['payments', { facture_id: selectedFactureId }],
    queryFn: () => clinicApi.getPayments({ facture_id: selectedFactureId as number }),
    enabled: !!selectedFactureId,
  });

  // Métriques jour
  const metrics = useMemo(() => ({
    totalEncaisse: visits.reduce((s, v) => s + Number(v.montant_paye || 0), 0),
    totalAttente: visits.reduce((s, v) => s + Number(v.solde_restant || 0), 0),
    nbFactures: visits.filter(v => v.facture_id).length,
  }), [visits]);

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['visits-billing'] }),
      queryClient.invalidateQueries({ queryKey: ['facture-detail', selectedFactureId] }),
      queryClient.invalidateQueries({ queryKey: ['payments', { facture_id: selectedFactureId }] }),
    ]);
  };

  // Mutations
  const addItem = useMutation({
    mutationFn: () => clinicApi.addFactureItem(selectedFactureId as number, itemForm),
    onSuccess: async () => {
      toast.success('Ligne ajoutée');
      setItemForm({ type_ligne: 'manuel', description: '', quantite: 1, prix_unitaire: 0 });
      await invalidateAll();
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const deleteItem = useMutation({
    mutationFn: (itemId: number) => clinicApi.deleteFactureItem(itemId),
    onSuccess: async () => {
      toast.success('Ligne supprimée');
      await invalidateAll();
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const validerFacture = useMutation({
    mutationFn: () => clinicApi.updateFacture(selectedFactureId as number, { statut: 'validee' }),
    onSuccess: async () => {
      toast.success('Facture validée');
      await invalidateAll();
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const annulerFacture = useMutation({
    mutationFn: () => clinicApi.annulerFacture(selectedFactureId as number, annulMotif),
    onSuccess: async () => {
      toast.success('Facture annulée');
      setAnnulMotif('');
      await invalidateAll();
    },
    onError: (e: any) => {
      const code = e?.response?.data?.error;
      if (code === 'HAS_PAYMENTS') toast.error('Impossible : des paiements existent déjà.');
      else if (code === 'ALREADY_PAID') toast.error('Facture déjà payée.');
      else toast.error(e?.response?.data?.error || 'Erreur');
    },
  });

  const payMutation = useMutation({
    mutationFn: () => clinicApi.createPayment({
      ...payForm,
      facture_id: selectedFactureId ?? 0,
      visit_id: selectedVisitId ?? undefined,
      patient_id: selectedVisit?.patient_id ?? undefined,
    }),
    onSuccess: async () => {
      toast.success('Paiement enregistré');
      setPayForm(p => ({ ...p, montant: 0, reference_paiement: '', code_recu: '', notes: '' }));
      await invalidateAll();
    },
    onError: (e: any) => {
      const code = e?.response?.data?.error;
      if (code === 'ROLE_DENIED') { toast.error('Droits insuffisants (caissier requis).'); return; }
      toast.error(e?.response?.data?.error || 'Paiement impossible');
    },
  });

  const canEditLines = selectedVisit?.statut_facture === 'brouillon';
  const canPay = selectedVisit?.statut_facture === 'validee' || selectedVisit?.statut_facture === 'partiellement_payee';
  const canCancel = selectedVisit?.statut_facture === 'brouillon' || selectedVisit?.statut_facture === 'validee';

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ReceiptText}
        title="Facturation & encaissements"
        description="Vue par visite — chaque visite génère automatiquement une facture consolidée."
        action={
          <Button type="button" variant="secondary" onClick={() => refetchVisits()}>
            Actualiser
          </Button>
        }
      />

      {/* Barre de recherche multi-critères */}
      <div className="rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm">
            <Search className="h-4 w-4 shrink-0 text-text-secondary" />
            <input
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-text-secondary"
              placeholder="ID visite, patient, code facture…"
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
            />
          </label>
          <div className="flex items-center gap-2">
            <input
              type="date"
              className="flex-1 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
              value={searchDateFrom}
              onChange={e => setSearchDateFrom(e.target.value)}
            />
            <span className="text-xs text-text-secondary">→</span>
            <input
              type="date"
              className="flex-1 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
              value={searchDateTo}
              onChange={e => setSearchDateTo(e.target.value)}
            />
          </div>
          <select
            className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
            value={searchStatut}
            onChange={e => setSearchStatut(e.target.value)}
          >
            <option value="">Tous les statuts</option>
            <option value="brouillon">Brouillon</option>
            <option value="validee">En attente</option>
            <option value="partiellement_payee">Partiel</option>
            <option value="payee">Soldé</option>
            <option value="annulee">Annulé</option>
          </select>
        </div>
      </div>

      {/* Layout principal 2 colonnes */}
      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">

        {/* PANEL GAUCHE — Liste des visites */}
        <WorkspacePanel
          title="Visites"
          subtitle={`${visits.length} visite(s)`}
        >
          <div className="space-y-2">
            {visits.length === 0 ? (
              <p className="py-6 text-center text-sm text-text-secondary">Aucune visite trouvée</p>
            ) : (
              visits.map((v: VisitBillingRow) => (
                <button
                  key={v.visit_id}
                  type="button"
                  onClick={() => setSelectedVisitId(v.visit_id)}
                  className={cn(
                    'w-full rounded-xl border px-4 py-3 text-left transition-colors',
                    selectedVisitId === v.visit_id
                      ? 'border-brand-accent/40 bg-brand-accent/5'
                      : 'border-brand-border bg-brand-bg/60 hover:bg-white/5'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-text-primary">
                        {v.patient_nom} {v.patient_prenom}
                      </div>
                      <div className="text-[11px] text-text-secondary">
                        {v.code_visite} · {new Date(v.arrival_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {v.has_alert && <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />}
                      <span className={cn(
                        'inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                        statutBadgeClass[v.statut_facture ?? 'brouillon'] ?? statutBadgeClass.brouillon
                      )}>
                        {statutLabel[v.statut_facture ?? 'brouillon'] ?? 'Brouillon'}
                      </span>
                      {v.solde_restant > 0 && (
                        <div className="text-[11px] font-semibold text-amber-300">
                          {ar(v.solde_restant)} Ar
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Métriques */}
          <div className="mt-4 space-y-1 border-t border-brand-border/40 pt-4">
            <div className="flex justify-between text-[11px] text-text-secondary">
              <span>Encaissé</span>
              <span className="font-semibold text-emerald-400">{ar(metrics.totalEncaisse)} Ar</span>
            </div>
            <div className="flex justify-between text-[11px] text-text-secondary">
              <span>En attente</span>
              <span className="font-semibold text-amber-400">{ar(metrics.totalAttente)} Ar</span>
            </div>
            <div className="flex justify-between text-[11px] text-text-secondary">
              <span>Factures</span>
              <span>{metrics.nbFactures}</span>
            </div>
          </div>
        </WorkspacePanel>

        {/* PANEL DROIT */}
        <div className="space-y-4">
          {!selectedVisit ? (
            <WorkspacePanel title="Facture" subtitle="Sélectionnez une visite">
              <p className="py-8 text-center text-sm text-text-secondary">
                Cliquez sur une visite pour afficher sa facture.
              </p>
            </WorkspacePanel>
          ) : (
            <>
              {/* Facture + lignes */}
              <WorkspacePanel
                title={selectedVisit.code_facture ?? `FAC · ${selectedVisit.code_visite}`}
                subtitle={`${selectedVisit.patient_nom} ${selectedVisit.patient_prenom ?? ''} · ${new Date(selectedVisit.arrival_at).toLocaleDateString('fr-FR')}`}
              >
                {/* Solde + actions */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1 rounded-xl border border-brand-border bg-brand-bg/60 p-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Total net</span>
                      <span className="tabular-nums font-semibold">{ar(selectedVisit.montant_total_net)} Ar</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Payé</span>
                      <span className="tabular-nums font-semibold text-emerald-400">{ar(selectedVisit.montant_paye)} Ar</span>
                    </div>
                    <div className="flex justify-between border-t border-brand-border/40 pt-1">
                      <span className="text-text-secondary">Solde</span>
                      <span className={cn('tabular-nums font-bold', selectedVisit.solde_restant > 0 ? 'text-amber-400' : 'text-emerald-400')}>
                        {ar(selectedVisit.solde_restant)} Ar
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col justify-center gap-2">
                    <div className="text-center">
                      <StatusBadge value={selectedVisit.statut_facture ?? 'brouillon'} />
                    </div>
                    {canEditLines && selectedFactureId && (
                      <Button onClick={() => validerFacture.mutate()} disabled={validerFacture.isPending}>
                        Valider la facture
                      </Button>
                    )}
                    {canCancel && selectedFactureId && (
                      <div className="flex gap-2">
                        <input
                          className="flex-1 rounded-lg border border-brand-border bg-brand-bg px-3 py-1.5 text-sm"
                          placeholder="Motif d'annulation"
                          value={annulMotif}
                          onChange={e => setAnnulMotif(e.target.value)}
                        />
                        <Button
                          variant="secondary"
                          disabled={annulerFacture.isPending}
                          onClick={() => {
                            if (!annulMotif.trim()) { toast.error('Motif obligatoire'); return; }
                            if (confirm('Annuler cette facture ?')) annulerFacture.mutate();
                          }}
                        >
                          Annuler
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Lignes */}
                <div className="mt-4 space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-widest text-text-secondary">
                    Lignes ({detail?.items?.length ?? 0})
                  </h3>
                  {detail?.items?.map(item => (
                    <div key={item.id} className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2">
                      <span className={cn('shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold', typeLigneBadge[item.type_ligne] ?? typeLigneBadge.manuel)}>
                        {typeLigneLabel[item.type_ligne] ?? item.type_ligne}
                      </span>
                      <span className="flex-1 truncate text-sm text-text-primary">{item.description}</span>
                      <span className="shrink-0 text-[11px] tabular-nums text-text-secondary">
                        {item.quantite} × {ar(item.prix_unitaire)}
                      </span>
                      <span className="shrink-0 tabular-nums text-sm font-semibold">{ar(item.montant_ligne)} Ar</span>
                      {canEditLines && (
                        <button
                          type="button"
                          className="shrink-0 text-[10px] text-rose-400 hover:text-rose-300"
                          onClick={() => deleteItem.mutate(item.id)}
                          disabled={deleteItem.isPending}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  {(!detail?.items || detail.items.length === 0) && (
                    <p className="py-3 text-center text-sm text-text-secondary">Aucune ligne</p>
                  )}
                </div>

                {/* Ajout ligne manuelle */}
                {canEditLines && selectedFactureId && (
                  <form
                    className="mt-4 grid gap-2 border-t border-brand-border/40 pt-4"
                    onSubmit={e => { e.preventDefault(); addItem.mutate(); }}
                  >
                    <h3 className="text-[11px] font-bold uppercase tracking-widest text-text-secondary">Ajouter une ligne</h3>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select
                        className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
                        value={itemForm.type_ligne}
                        onChange={e => setItemForm(c => ({ ...c, type_ligne: e.target.value }))}
                      >
                        <option value="manuel">Manuel</option>
                        <option value="acte">Acte</option>
                        <option value="medicament">Médicament</option>
                      </select>
                      <input
                        type="number" min={1}
                        className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
                        placeholder="Quantité"
                        value={itemForm.quantite}
                        onChange={e => setItemForm(c => ({ ...c, quantite: Number(e.target.value) }))}
                      />
                      <input
                        type="number" min={0}
                        className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
                        placeholder="Prix unitaire"
                        value={itemForm.prix_unitaire}
                        onChange={e => setItemForm(c => ({ ...c, prix_unitaire: Number(e.target.value) }))}
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        className="flex-1 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
                        placeholder="Description (obligatoire)"
                        value={itemForm.description}
                        onChange={e => setItemForm(c => ({ ...c, description: e.target.value }))}
                        required
                      />
                      <Button type="submit" disabled={addItem.isPending || !itemForm.description.trim()}>
                        Ajouter
                      </Button>
                    </div>
                  </form>
                )}
              </WorkspacePanel>

              {/* Section paiements */}
              {canPay && selectedFactureId && (
                <WorkspacePanel title="Enregistrer un paiement" subtitle="Paiement partiel autorisé.">
                  <form
                    className="grid gap-3"
                    onSubmit={e => { e.preventDefault(); payMutation.mutate(); }}
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1 text-sm">
                        <span className="text-[11px] text-text-secondary">Montant (Ar)</span>
                        <input
                          type="number" min={0} step="1"
                          className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                          value={payForm.montant}
                          onChange={e => setPayForm(c => ({ ...c, montant: Number(e.target.value) }))}
                          required
                        />
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className="text-[11px] text-text-secondary">Mode</span>
                        <select
                          className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                          value={payForm.mode_paiement}
                          onChange={e => setPayForm(c => ({ ...c, mode_paiement: e.target.value as 'especes' | 'mobile_money' }))}
                        >
                          <option value="especes">Espèces</option>
                          <option value="mobile_money">Mobile money</option>
                        </select>
                      </label>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1 text-sm">
                        <span className="text-[11px] text-text-secondary">Référence opération</span>
                        <input
                          className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                          value={payForm.reference_paiement}
                          onChange={e => setPayForm(c => ({ ...c, reference_paiement: e.target.value }))}
                        />
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className="text-[11px] text-text-secondary">Code reçu / ticket</span>
                        <input
                          className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                          value={payForm.code_recu}
                          onChange={e => setPayForm(c => ({ ...c, code_recu: e.target.value }))}
                        />
                      </label>
                    </div>
                    <Button type="submit" disabled={payMutation.isPending || payForm.montant <= 0}>
                      Encaisser
                    </Button>
                  </form>

                  {/* Historique paiements */}
                  {payments.length > 0 && (
                    <div className="mt-4 space-y-2 border-t border-brand-border/40 pt-4">
                      <h3 className="text-[11px] font-bold uppercase tracking-widest text-text-secondary">
                        Règlements ({payments.length})
                      </h3>
                      {payments.map((p: Payment) => (
                        <div key={p.id} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2 text-sm">
                          <div className="flex items-center gap-3">
                            <span className="font-medium tabular-nums">{ar(Number(p.montant))} Ar</span>
                            <span className="text-[11px] text-text-secondary">{modeLabel(p.mode_paiement)}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[11px] text-text-secondary">
                              {new Date(p.date_paiement).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                            </span>
                            <button
                              type="button"
                              className="text-[10px] text-brand-accent hover:underline"
                              onClick={() => window.open(`/api/paiements/${p.id}/recu`, '_blank')}
                            >
                              Reçu
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </WorkspacePanel>
              )}
            </>
          )}
        </div>
      </div>

      {/* Métriques jour en bas */}
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard icon={Landmark} label="Total encaissé" value={`${ar(metrics.totalEncaisse)} Ar`} tone="emerald" />
        <MetricCard icon={Banknote} label="Soldes en attente" value={`${ar(metrics.totalAttente)} Ar`} tone="amber" />
        <MetricCard icon={ReceiptText} label="Factures" value={metrics.nbFactures} tone="blue" />
      </div>
    </div>
  );
};

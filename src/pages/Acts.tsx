import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, FileText, Search, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { MetricCard } from '../components/ui/MetricCard';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { cn } from '../lib/utils';
import { clinicApi } from '../services/api.service';
import { Acte } from '../types/clinic';

const emptyAct = {
  code_acte: '',
  nom: '',
  description: '',
  categorie: '',
  ordre: 0,
  prix_base: 0,
  actif: 1,
};

const ar = (n: number) => (Number.isFinite(n) ? n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) : '0');

export const Acts = () => {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyAct);
  const [listQ, setListQ] = useState('');
  const [includeInactive, setIncludeInactive] = useState(true);
  const [filterActif, setFilterActif] = useState<'all' | '1' | '0'>('all');
  const [filterCategorie, setFilterCategorie] = useState('');

  const listParams = useMemo(() => {
    const p: {
      all?: boolean;
      q?: string;
      actif?: 0 | 1;
      categorie?: string;
    } = {};
    if (includeInactive) p.all = true;
    else if (filterActif === '1' || filterActif === '0') p.actif = Number(filterActif) as 0 | 1;
    if (listQ.trim()) p.q = listQ.trim();
    if (filterCategorie) p.categorie = filterCategorie;
    return p;
  }, [includeInactive, filterActif, listQ, filterCategorie]);

  const { data: actes = [], isLoading: listLoading, refetch } = useQuery({
    queryKey: ['actes', 'catalog', listParams],
    queryFn: () => clinicApi.getActes(Object.keys(listParams).length ? listParams : undefined),
  });

  const categoriesInData = useMemo(() => {
    const s = new Set<string>();
    for (const a of actes) {
      const c = a.categorie?.trim();
      if (c) s.add(c);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [actes]);

  const selectedAct = useMemo(
    () => actes.find((act) => act.id === selectedId) || null,
    [actes, selectedId]
  );

  const actifsCount = useMemo(() => actes.filter((a) => a.actif === 1).length, [actes]);
  const totalUsages = useMemo(
    () => actes.reduce((s, a) => s + Number(a.usage_count ?? 0), 0),
    [actes]
  );

  useEffect(() => {
    if (!selectedAct) {
      setForm(emptyAct);
      return;
    }
    setForm({
      code_acte: selectedAct.code_acte || '',
      nom: selectedAct.nom,
      description: selectedAct.description || '',
      categorie: selectedAct.categorie || '',
      ordre: Number(selectedAct.ordre ?? 0),
      prix_base: selectedAct.prix_base,
      actif: selectedAct.actif,
    });
  }, [selectedAct]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (selectedAct) {
        await clinicApi.updateActe(selectedAct.id, form);
        return { mode: 'update' as const };
      }
      const id = await clinicApi.createActe(form);
      return { mode: 'create' as const, id };
    },
    onSuccess: async (res) => {
      toast.success(res?.mode === 'update' ? 'Acte mis à jour' : 'Acte créé');
      if (res?.mode === 'create' && res.id) {
        setSelectedId(res.id);
      }
      await queryClient.invalidateQueries({ queryKey: ['actes'] });
    },
    onError: (error: { response?: { data?: { error?: string } }; message?: string }) => {
      if (error?.response?.data?.error === 'ROLE_DENIED' || error?.response?.data?.error === 'OPERATEUR_INVALIDE') {
        toast.error('Droits insuffisants (compte médecin requis).');
        return;
      }
      toast.error(error?.response?.data?.error || error.message || 'Enregistrement impossible');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ClipboardList}
        title="Catalogue des actes"
        description="Grille tarifaire (logique des bill items / services d’hôpital, type Danphe). Recherche, catégorie, ordre d’affichage, usages en consultation. Vue dense comme les tableaux modernes d’annuaire métier (filtres + colonnes fixes)."
        action={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              Actualiser
            </Button>
            <Button
              onClick={() => {
                setSelectedId(null);
                setForm(emptyAct);
              }}
            >
              Nouvel acte
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard icon={ClipboardList} label="Lignes (liste)" value={actes.length} tone="blue" />
        <MetricCard icon={Tag} label="Actifs" value={actifsCount} tone="emerald" />
        <MetricCard icon={FileText} label="Inclusions (Σ usages)" value={totalUsages} tone="amber" />
        <MetricCard icon={Tag} label="Catégories distinctes" value={categoriesInData.length} tone="cyan" />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <WorkspacePanel
          title="Référentiel"
          subtitle="Tri par ordre + nom. Colonne « usages » = fois ajouté à une consultation."
          className="xl:col-span-7"
        >
          <div className="mb-3 space-y-2">
            <label className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm">
              <Search className="h-4 w-4 shrink-0 text-text-secondary" />
              <input
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-text-secondary"
                placeholder="Code, libellé, description, catégorie…"
                value={listQ}
                onChange={(e) => setListQ(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-text-secondary">
              <span>Visibilité</span>
              <button
                type="button"
                onClick={() => {
                  setIncludeInactive(true);
                  setFilterActif('all');
                }}
                className={cn(
                  'rounded-md border px-2 py-1',
                  includeInactive ? 'border-brand-accent/50 bg-brand-accent/10 text-brand-accent' : 'border-brand-border'
                )}
              >
                Tout
              </button>
              <button
                type="button"
                onClick={() => {
                  setIncludeInactive(false);
                  setFilterActif('1');
                }}
                className={cn(
                  'rounded-md border px-2 py-1',
                  !includeInactive && filterActif === '1'
                    ? 'border-brand-accent/50 bg-brand-accent/10 text-brand-accent'
                    : 'border-brand-border'
                )}
              >
                Actifs seuls
              </button>
              <button
                type="button"
                onClick={() => {
                  setIncludeInactive(false);
                  setFilterActif('0');
                }}
                className={cn(
                  'rounded-md border px-2 py-1',
                  !includeInactive && filterActif === '0'
                    ? 'border-brand-accent/50 bg-brand-accent/10 text-brand-accent'
                    : 'border-brand-border'
                )}
              >
                Inactifs
              </button>
            </div>
            {categoriesInData.length > 0 ? (
              <div className="flex flex-wrap gap-1 text-[10px] font-bold uppercase tracking-widest text-text-secondary">
                <span className="w-full">Catégorie</span>
                <button
                  type="button"
                  onClick={() => setFilterCategorie('')}
                  className={cn(
                    'rounded-md border px-2 py-1',
                    !filterCategorie ? 'border-brand-accent/50 bg-brand-accent/10 text-brand-accent' : 'border-brand-border'
                  )}
                >
                  Toutes
                </button>
                {categoriesInData.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFilterCategorie(c)}
                    className={cn(
                      'max-w-[10rem] truncate rounded-md border px-2 py-1',
                      filterCategorie === c
                        ? 'border-brand-accent/50 bg-brand-accent/10 text-brand-accent'
                        : 'border-brand-border'
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="max-h-[min(60vh,640px)] overflow-auto rounded-lg border border-brand-border/40">
            <table className="w-full min-w-[640px] text-left high-density-table">
              <thead className="sticky top-0 z-10 border-b border-brand-border bg-brand-secondary/90 backdrop-blur">
                <tr>
                  <th>Ordre</th>
                  <th>Code</th>
                  <th>Libellé</th>
                  <th>Catégorie</th>
                  <th className="text-right">Prix</th>
                  <th className="text-right">Usages</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {listLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-text-secondary">
                      Chargement…
                    </td>
                  </tr>
                ) : actes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-text-secondary">
                      Aucun acte
                    </td>
                  </tr>
                ) : (
                  actes.map((act: Acte) => (
                    <tr
                      key={act.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(act.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(act.id);
                        }
                      }}
                      className={cn(
                        'cursor-pointer border-b border-brand-border/30 transition-colors',
                        selectedId === act.id ? 'bg-brand-accent/10' : 'hover:bg-white/5'
                      )}
                    >
                      <td className="whitespace-nowrap font-mono text-[11px] text-text-secondary">{act.ordre ?? 0}</td>
                      <td className="whitespace-nowrap font-mono text-[11px] text-text-secondary">
                        {act.code_acte || `ACT-${act.id}`}
                      </td>
                      <td>
                        <div className="font-medium text-text-primary">{act.nom}</div>
                        <div className="line-clamp-2 text-[11px] text-text-secondary">
                          {act.description?.trim() ? act.description : '—'}
                        </div>
                      </td>
                      <td className="text-[11px] text-text-secondary">{act.categorie?.trim() || '—'}</td>
                      <td className="text-right text-sm font-semibold tabular-nums">{ar(Number(act.prix_base || 0))} Ar</td>
                      <td className="text-right text-[11px] tabular-nums text-text-secondary">{act.usage_count ?? 0}</td>
                      <td>
                        <StatusBadge value={act.actif === 1 ? 'active' : 'cancelled'} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </WorkspacePanel>

        <WorkspacePanel
          title={selectedAct ? 'Modifier un acte' : 'Créer un acte'}
          subtitle="Prix de base appliqué aux nouvelles lignes de consultation (gel au moment de la facture)."
          className="xl:col-span-5"
        >
          {selectedAct ? (
            <div className="mb-2 rounded-lg border border-brand-border/50 bg-brand-bg/40 px-2 py-1.5 text-[10px] text-text-secondary">
              Usages: <span className="font-medium text-text-primary">{selectedAct.usage_count ?? 0}</span> consultation(s)
            </div>
          ) : null}
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
          >
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Code</span>
              <input
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                value={form.code_acte}
                onChange={(e) => setForm((c) => ({ ...c, code_acte: e.target.value }))}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Libellé</span>
              <input
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                value={form.nom}
                onChange={(e) => setForm((c) => ({ ...c, nom: e.target.value }))}
                required
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Catégorie</span>
                <input
                  className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                  placeholder="ex. Consultation, Soins, Labo"
                  value={form.categorie}
                  onChange={(e) => setForm((c) => ({ ...c, categorie: e.target.value }))}
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Ordre d’affichage</span>
                <input
                  type="number"
                  min={0}
                  className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                  value={form.ordre}
                  onChange={(e) => setForm((c) => ({ ...c, ordre: Math.max(0, Number(e.target.value) || 0) }))}
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Description</span>
              <textarea
                className="min-h-24 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                value={form.description}
                onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Prix de base (Ar)</span>
              <input
                type="number"
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                value={form.prix_base}
                onChange={(e) => setForm((c) => ({ ...c, prix_base: Number(e.target.value) }))}
                min={0}
                step="0.01"
              />
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-brand-border px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={form.actif === 1}
                onChange={(e) => setForm((c) => ({ ...c, actif: e.target.checked ? 1 : 0 }))}
              />
              Acte actif
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSelectedId(null);
                  setForm(emptyAct);
                }}
              >
                Réinitialiser
              </Button>
              <Button type="submit" disabled={mutation.isPending || !form.nom.trim()}>
                {selectedAct ? 'Mettre à jour' : 'Créer'}
              </Button>
            </div>
          </form>
        </WorkspacePanel>
      </div>
    </div>
  );
};

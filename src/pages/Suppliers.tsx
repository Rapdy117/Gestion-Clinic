import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Search, Tag, Truck, User } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { MetricCard } from '../components/ui/MetricCard';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { cn } from '../lib/utils';
import { clinicApi } from '../services/api.service';
import { Supplier } from '../types/clinic';

const emptySupplier = {
  code_fournisseur: '',
  nom: '',
  telephone: '',
  email: '',
  adresse: '',
  categorie: '',
  ordre: 0,
  contact_nom: '',
  notes: '',
  actif: 1,
};

export const Suppliers = () => {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState(emptySupplier);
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

  const { data: suppliers = [], isLoading: listLoading, refetch } = useQuery({
    queryKey: ['suppliers', 'catalog', listParams],
    queryFn: () => clinicApi.getSuppliers(Object.keys(listParams).length ? listParams : undefined),
  });

  const categoriesInData = useMemo(() => {
    const s = new Set<string>();
    for (const x of suppliers) {
      const c = x.categorie?.trim();
      if (c) s.add(c);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [suppliers]);

  const selected = useMemo(
    () => suppliers.find((supplier) => supplier.id === selectedId) || null,
    [selectedId, suppliers]
  );

  const actifsCount = useMemo(() => suppliers.filter((s) => s.actif === 1).length, [suppliers]);
  const totalAchats = useMemo(
    () => suppliers.reduce((acc, s) => acc + Number(s.achats_count ?? 0), 0),
    [suppliers]
  );

  useEffect(() => {
    if (!selected) {
      setForm(emptySupplier);
      return;
    }
    setForm({
      code_fournisseur: selected.code_fournisseur || '',
      nom: selected.nom,
      telephone: selected.telephone || '',
      email: selected.email || '',
      adresse: selected.adresse || '',
      categorie: selected.categorie || '',
      ordre: Number(selected.ordre ?? 0),
      contact_nom: selected.contact_nom || '',
      notes: selected.notes || '',
      actif: selected.actif,
    });
  }, [selected]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (selected) {
        await clinicApi.updateSupplier(selected.id, form);
        return { mode: 'update' as const };
      }
      const id = await clinicApi.createSupplier(form);
      return { mode: 'create' as const, id };
    },
    onSuccess: async (res) => {
      toast.success(res?.mode === 'update' ? 'Fournisseur mis à jour' : 'Fournisseur créé');
      if (res?.mode === 'create' && res.id) {
        setSelectedId(res.id);
      }
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (error: { response?: { data?: { error?: string } }; message?: string }) => {
      if (error?.response?.data?.error === 'ROLE_DENIED' || error?.response?.data?.error === 'OPERATEUR_INVALIDE') {
        toast.error('Droits insuffisants (compte pharmacien requis).');
        return;
      }
      toast.error(error?.response?.data?.error || error.message || 'Enregistrement impossible');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Truck}
        title="Fournisseurs"
        description="Carnet fournisseurs type EMR (référentiel achats / réceptions). Regroupement par catégorie, contact commercial, compteur de bons d’achat — présentation dense alignée sur les autres écrans métier (filtres + grille)."
        action={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              Actualiser
            </Button>
            <Button
              onClick={() => {
                setSelectedId(null);
                setForm(emptySupplier);
              }}
            >
              Nouveau fournisseur
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard icon={Truck} label="Lignes (liste)" value={suppliers.length} tone="blue" />
        <MetricCard icon={Tag} label="Actifs" value={actifsCount} tone="emerald" />
        <MetricCard icon={Package} label="Bons d’achat (Σ)" value={totalAchats} tone="amber" />
        <MetricCard icon={Tag} label="Catégories" value={categoriesInData.length} tone="cyan" />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <WorkspacePanel
          title="Annuaire"
          subtitle="Tri par ordre puis nom. « Achats » = nombre d’en-têtes de bons liés à ce fournisseur."
          className="xl:col-span-7"
        >
          <div className="mb-3 space-y-2">
            <label className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm">
              <Search className="h-4 w-4 shrink-0 text-text-secondary" />
              <input
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-text-secondary"
                placeholder="Code, nom, téléphone, email, adresse, catégorie, contact…"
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
            <table className="w-full min-w-[720px] text-left high-density-table">
              <thead className="sticky top-0 z-10 border-b border-brand-border bg-brand-secondary/90 backdrop-blur">
                <tr>
                  <th>Ordre</th>
                  <th>Code</th>
                  <th>Nom</th>
                  <th>Catégorie</th>
                  <th>Contact</th>
                  <th className="text-right">Achats</th>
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
                ) : suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-text-secondary">
                      Aucun fournisseur
                    </td>
                  </tr>
                ) : (
                  suppliers.map((supplier: Supplier) => (
                    <tr
                      key={supplier.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(supplier.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(supplier.id);
                        }
                      }}
                      className={cn(
                        'cursor-pointer border-b border-brand-border/30 transition-colors',
                        selectedId === supplier.id ? 'bg-brand-accent/10' : 'hover:bg-white/5'
                      )}
                    >
                      <td className="whitespace-nowrap font-mono text-[11px] text-text-secondary">{supplier.ordre ?? 0}</td>
                      <td className="whitespace-nowrap font-mono text-[11px] text-text-secondary">
                        {supplier.code_fournisseur || `FRS-${supplier.id}`}
                      </td>
                      <td>
                        <div className="font-medium text-text-primary">{supplier.nom}</div>
                        <div className="line-clamp-1 text-[11px] text-text-secondary">
                          {supplier.telephone || supplier.email
                            ? [supplier.telephone, supplier.email].filter(Boolean).join(' · ')
                            : '—'}
                        </div>
                      </td>
                      <td className="text-[11px] text-text-secondary">{supplier.categorie?.trim() || '—'}</td>
                      <td className="max-w-[8rem] truncate text-[11px] text-text-secondary">
                        {supplier.contact_nom?.trim() || '—'}
                      </td>
                      <td className="text-right text-[11px] tabular-nums text-text-secondary">{supplier.achats_count ?? 0}</td>
                      <td>
                        <StatusBadge value={supplier.actif === 1 ? 'active' : 'cancelled'} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </WorkspacePanel>

        <WorkspacePanel
          title={selected ? 'Modifier un fournisseur' : 'Créer un fournisseur'}
          subtitle="Les achats validés se rattachent à un fournisseur pour tracer les entrées de stock."
          className="xl:col-span-5"
        >
          {selected ? (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-brand-border/50 bg-brand-bg/40 px-2 py-1.5 text-[10px] text-text-secondary">
              <span>
                Bons d’achat:{' '}
                <span className="font-medium text-text-primary">{selected.achats_count ?? 0}</span>
              </span>
              {selected.contact_nom?.trim() ? (
                <span className="inline-flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {selected.contact_nom}
                </span>
              ) : null}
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
                value={form.code_fournisseur}
                onChange={(e) => setForm((c) => ({ ...c, code_fournisseur: e.target.value }))}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Nom</span>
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
                  placeholder="ex. Grossiste, paracétamolistes"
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
              <span className="text-[11px] text-text-secondary">Contact (nom)</span>
              <input
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                placeholder="Commercial / référent"
                value={form.contact_nom}
                onChange={(e) => setForm((c) => ({ ...c, contact_nom: e.target.value }))}
              />
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Téléphone</span>
                <input
                  className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                  value={form.telephone}
                  onChange={(e) => setForm((c) => ({ ...c, telephone: e.target.value }))}
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-[11px] text-text-secondary">Email</span>
                <input
                  className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                  value={form.email}
                  onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))}
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Adresse</span>
              <textarea
                className="min-h-20 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                value={form.adresse}
                onChange={(e) => setForm((c) => ({ ...c, adresse: e.target.value }))}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Notes internes</span>
              <textarea
                className="min-h-16 rounded-lg border border-brand-border bg-brand-bg px-3 py-2"
                placeholder="Délais, conditions, remarques…"
                value={form.notes}
                onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))}
              />
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-brand-border px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={form.actif === 1}
                onChange={(e) => setForm((c) => ({ ...c, actif: e.target.checked ? 1 : 0 }))}
              />
              Fournisseur actif
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSelectedId(null);
                  setForm(emptySupplier);
                }}
              >
                Réinitialiser
              </Button>
              <Button type="submit" disabled={mutation.isPending || !form.nom.trim()}>
                {selected ? 'Mettre à jour' : 'Créer'}
              </Button>
            </div>
          </form>
        </WorkspacePanel>
      </div>
    </div>
  );
};

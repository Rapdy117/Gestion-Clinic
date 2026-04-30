import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Layers, RefreshCw, Settings2, ToggleLeft } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { MetricCard } from '../components/ui/MetricCard';
import { clinicApi } from '../services/api.service';
import type { ClinicSettings, Service } from '../types/clinic';
import { cn } from '../lib/utils';

const emptyService = {
  code_service: '',
  nom: '',
  slug: '',
  ordre: 1,
  actif: 1,
};

const defaultSettingsForm: ClinicSettings = {
  clinic_name: '',
  clinic_subtitle: '',
  currency_code: '',
  currency_label: '',
  contact_phone: '',
  contact_email: '',
  timezone: '',
};

export const SettingsPage = () => {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyService);
  const [settingsForm, setSettingsForm] = useState<ClinicSettings>(defaultSettingsForm);

  const { data: services = [], isFetching: servicesLoading, refetch: refetchServices } = useQuery({
    queryKey: ['services', 'all'],
    queryFn: () => clinicApi.getServices({ includeInactive: true }),
  });

  const {
    data: clinicSettings,
    isFetching: settingsLoading,
    isError: settingsError,
    refetch: refetchSettings,
  } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: () => clinicApi.getClinicSettings(),
  });

  const selectedService = useMemo(
    () => services.find((service) => service.id === selectedId) || null,
    [selectedId, services]
  );

  useEffect(() => {
    if (!selectedService) {
      setForm(emptyService);
      return;
    }
    setForm({
      code_service: selectedService.code_service || '',
      nom: selectedService.nom,
      slug: selectedService.slug,
      ordre: selectedService.ordre,
      actif: selectedService.actif,
    });
  }, [selectedService]);

  useEffect(() => {
    if (clinicSettings) setSettingsForm(clinicSettings);
  }, [clinicSettings]);

  const serviceStats = useMemo(() => {
    const total = services.length;
    const active = services.filter((s) => s.actif === 1).length;
    return { total, active, inactive: total - active };
  }, [services]);

  const settingsMutation = useMutation({
    mutationFn: (payload: Partial<ClinicSettings>) => clinicApi.updateClinicSettings(payload),
    onSuccess: async () => {
      toast.success('Paramètres enregistrés');
      await queryClient.invalidateQueries({ queryKey: ['clinic-settings'] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Enregistrement impossible');
    },
  });

  const serviceMutation = useMutation({
    mutationFn: async () => {
      if (selectedService) {
        await clinicApi.updateService(selectedService.id, form);
        return;
      }
      await clinicApi.createService(form);
    },
    onSuccess: async () => {
      toast.success(selectedService ? 'Service mis à jour' : 'Service créé');
      setSelectedId(null);
      setForm(emptyService);
      await queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || error.message || 'Enregistrement impossible');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Settings2}
        title="Paramètres cliniques"
        description="Identité de l’établissement, devises de référence et configuration des services du parcours patient."
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void refetchSettings();
                void refetchServices();
              }}
              disabled={servicesLoading || settingsLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2 text-sm font-medium text-text-primary transition hover:bg-white/5 disabled:opacity-60"
            >
              <RefreshCw
                className={cn('h-4 w-4', (servicesLoading || settingsLoading) && 'animate-spin')}
              />
              Actualiser
            </button>
            <Button onClick={() => setSelectedId(null)}>Nouveau service</Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Building2} label="Services (total)" value={serviceStats.total} tone="blue" />
        <MetricCard icon={Layers} label="Services actifs" value={serviceStats.active} tone="emerald" />
        <MetricCard icon={ToggleLeft} label="Désactivés" value={serviceStats.inactive} tone="amber" />
        <MetricCard icon={Settings2} label="Fiches paramètre" value={7} tone="cyan" />
      </div>

      <WorkspacePanel
        title="Identité de l’établissement"
        subtitle="Ces champs alimentent l’en-tête, les reçus et l’interprétation des montants. Réservé admin / superviseur côté API."
      >
        {settingsError ? (
          <p className="text-sm text-red-300">Impossible de charger les paramètres établissement.</p>
        ) : null}
        {settingsLoading && !clinicSettings ? (
          <p className="text-sm text-text-secondary">Chargement des paramètres…</p>
        ) : null}
        <form
          className={cn('grid gap-4 md:grid-cols-2', (!clinicSettings || settingsError) && 'hidden')}
          onSubmit={(e) => {
            e.preventDefault();
            settingsMutation.mutate(settingsForm);
          }}
        >
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Nom de l’établissement</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
              value={settingsForm.clinic_name}
              onChange={(e) => setSettingsForm((c) => ({ ...c, clinic_name: e.target.value }))}
              required
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Sous-titre / baseline</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
              value={settingsForm.clinic_subtitle}
              onChange={(e) => setSettingsForm((c) => ({ ...c, clinic_subtitle: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Code devise (ISO)</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 font-mono text-text-primary"
              value={settingsForm.currency_code}
              onChange={(e) => setSettingsForm((c) => ({ ...c, currency_code: e.target.value.toUpperCase() }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Symbole affichage</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
              value={settingsForm.currency_label}
              onChange={(e) => setSettingsForm((c) => ({ ...c, currency_label: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Téléphone accueil</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
              value={settingsForm.contact_phone}
              onChange={(e) => setSettingsForm((c) => ({ ...c, contact_phone: e.target.value }))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Courriel de contact</span>
            <input
              type="email"
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
              value={settingsForm.contact_email}
              onChange={(e) => setSettingsForm((c) => ({ ...c, contact_email: e.target.value }))}
            />
          </label>
          <label className="md:col-span-2 grid gap-1 text-sm">
            <span className="text-[11px] text-text-secondary">Fuseau (référence affichage)</span>
            <input
              className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 font-mono text-sm text-text-primary"
              value={settingsForm.timezone}
              onChange={(e) => setSettingsForm((c) => ({ ...c, timezone: e.target.value }))}
            />
          </label>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => clinicSettings && setSettingsForm(clinicSettings)}
            >
              Réinitialiser
            </Button>
            <Button type="submit" disabled={settingsMutation.isPending}>
              Enregistrer l’établissement
            </Button>
          </div>
        </form>
      </WorkspacePanel>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <WorkspacePanel
          title="Services opérationnels"
          subtitle="Slugs = routage des files (accueil, consultation, pharmacie, caisse). Clic sur une ligne pour éditer."
        >
          <div className="max-h-[min(480px,50vh)] overflow-auto rounded-xl border border-brand-border">
            <table className="w-full text-left high-density-table">
              <thead className="sticky top-0 z-[1] bg-brand-bg/95 backdrop-blur-sm">
                <tr>
                  <th>Code</th>
                  <th>Nom</th>
                  <th>Slug</th>
                  <th className="text-right">Ordre</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {services.map((service: Service) => (
                  <tr
                    key={service.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(service.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(service.id);
                      }
                    }}
                    className={cn(
                      'cursor-pointer border-b border-brand-border/40',
                      selectedId === service.id ? 'bg-brand-accent/10' : 'hover:bg-white/5'
                    )}
                  >
                    <td className="font-mono text-[11px] text-text-secondary">{service.code_service || `SRV-${service.id}`}</td>
                    <td className="font-medium text-text-primary">{service.nom}</td>
                    <td className="font-mono text-[11px] text-text-secondary">{service.slug}</td>
                    <td className="text-right text-text-primary">{service.ordre}</td>
                    <td>
                      <StatusBadge value={service.actif === 1 ? 'active' : 'cancelled'} />
                    </td>
                  </tr>
                ))}
                {services.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-text-secondary">
                      Aucun service.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </WorkspacePanel>

        <WorkspacePanel
          title={selectedService ? 'Modifier un service' : 'Créer un service'}
          subtitle="Les slugs doivent rester stables si des automatisations ou files les référencent."
        >
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              serviceMutation.mutate();
            }}
          >
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Code</span>
              <input
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
                value={form.code_service}
                onChange={(e) => setForm((current) => ({ ...current, code_service: e.target.value }))}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Nom</span>
              <input
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
                value={form.nom}
                onChange={(e) => setForm((current) => ({ ...current, nom: e.target.value }))}
                required
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Slug</span>
              <input
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 font-mono text-text-primary"
                value={form.slug}
                onChange={(e) =>
                  setForm((current) => ({
                    ...current,
                    slug: e.target.value.toLowerCase().replace(/\s+/g, '_'),
                  }))
                }
                required
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-[11px] text-text-secondary">Ordre d’affichage</span>
              <input
                type="number"
                min={1}
                className="rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-text-primary"
                value={form.ordre}
                onChange={(e) => setForm((current) => ({ ...current, ordre: Number(e.target.value) }))}
              />
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-brand-border px-3 py-2 text-sm text-text-primary">
              <input
                type="checkbox"
                checked={form.actif === 1}
                onChange={(e) => setForm((current) => ({ ...current, actif: e.target.checked ? 1 : 0 }))}
              />
              Service actif
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSelectedId(null);
                  setForm(emptyService);
                }}
              >
                Réinitialiser
              </Button>
              <Button type="submit" disabled={serviceMutation.isPending}>
                {selectedService ? 'Mettre à jour' : 'Créer'}
              </Button>
            </div>
          </form>
        </WorkspacePanel>
      </div>
    </div>
  );
};

import { Fragment, useEffect, useMemo, useState, type ComponentType } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Briefcase, Edit2, IdCard, KeyRound, List, Loader2, PanelRightOpen, RefreshCw, RotateCcw, Search, Shield, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { WorkspacePanel } from '../components/ui/WorkspacePanel';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Tooltip } from '../components/ui/Tooltip';
import { clinicApi } from '../services/api.service';
import { User, UserRole } from '../types/clinic';
import { cn } from '../lib/utils';
import { useLanguage } from '../components/shell/LanguageProvider';

type UserForm = Omit<Partial<User>, 'id'> & {
  password_temp?: string;
};

type PermissionKey =
  | 'can_validate_consultation'
  | 'can_close_visit'
  | 'can_edit_validated_invoice'
  | 'can_adjust_stock'
  | 'can_edit_sale_price'
  | 'can_access_reports'
  | 'can_manage_users';

const roleOptions: UserRole[] = ['admin', 'superviseur', 'medecin', 'secretaire', 'pharmacien', 'caissier'];

const permissionFields: Array<{ key: PermissionKey; label: string }> = [
  { key: 'can_validate_consultation', label: 'Valider consultation' },
  { key: 'can_close_visit', label: 'Cloturer visite' },
  { key: 'can_edit_validated_invoice', label: 'Modifier facture validee' },
  { key: 'can_adjust_stock', label: 'Ajuster stock' },
  { key: 'can_edit_sale_price', label: 'Modifier prix de vente' },
  { key: 'can_access_reports', label: 'Acceder aux rapports' },
  { key: 'can_manage_users', label: 'Gerer utilisateurs' },
];

const emptyUser: UserForm = {
  nom: '',
  prenom: '',
  display_name: '',
  initiales: '',
  titre_affiche: '',
  username: '',
  email: '',
  telephone: '',
  role: 'secretaire',
  statut: 'actif',
  services_autorises: '',
  is_operator: 1,
  specialite: '',
  matricule: '',
  signature_label: '',
  badge_color: '#00f2ff',
  can_validate_consultation: 0,
  can_close_visit: 0,
  can_edit_validated_invoice: 0,
  can_adjust_stock: 0,
  can_edit_sale_price: 0,
  can_access_reports: 0,
  can_manage_users: 0,
  is_privileged: 0,
  actif: 1,
  password_temp: '',
};

const serviceListFromValue = (value?: string) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const setServiceInValue = (value: string | undefined, slug: string, checked: boolean) => {
  const services = new Set(serviceListFromValue(value));
  if (checked) {
    services.add(slug);
  } else {
    services.delete(slug);
  }
  return Array.from(services).join(',');
};

const userToForm = (user: User): UserForm => ({
  nom: user.nom || '',
  prenom: user.prenom || '',
  display_name: user.display_name || '',
  initiales: user.initiales || '',
  titre_affiche: user.titre_affiche || '',
  username: user.username || '',
  email: user.email || '',
  telephone: user.telephone || '',
  role: user.role,
  statut: user.statut || (user.actif === 1 ? 'actif' : 'archive'),
  services_autorises: user.services_autorises || '',
  is_operator: user.is_operator ?? 1,
  specialite: user.specialite || '',
  matricule: user.matricule || '',
  signature_label: user.signature_label || '',
  badge_color: user.badge_color || '#00f2ff',
  can_validate_consultation: user.can_validate_consultation || 0,
  can_close_visit: user.can_close_visit || 0,
  can_edit_validated_invoice: user.can_edit_validated_invoice || 0,
  can_adjust_stock: user.can_adjust_stock || 0,
  can_edit_sale_price: user.can_edit_sale_price || 0,
  can_access_reports: user.can_access_reports || 0,
  can_manage_users: user.can_manage_users || 0,
  is_privileged: user.is_privileged,
  actif: user.actif,
  password_temp: '',
});

const fieldClass = 'rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary outline-none transition-colors focus:border-brand-accent/60';
const labelClass = 'grid gap-1 text-sm';
const labelTextClass = 'text-[11px] font-medium uppercase tracking-wider text-text-secondary';
const iconActionClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-transparent bg-transparent text-text-primary transition-all hover:border-brand-accent/20 hover:bg-brand-accent/10 hover:text-brand-accent hover:shadow-[0_0_15px_rgba(0,242,255,0.1)]';
const activeIconActionClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-brand-accent/40 bg-brand-accent/10 text-brand-accent shadow-[0_0_15px_rgba(0,242,255,0.1)]';

type ToggleOptionProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

const ToggleOption = ({ label, checked, onChange }: ToggleOptionProps) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={cn(
      'flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-all',
      checked
        ? 'border-brand-accent/60 bg-brand-accent/15 text-brand-accent shadow-[inset_0_0_0_1px_rgba(0,242,255,0.08)]'
        : 'border-brand-border bg-brand-bg/40 text-text-secondary hover:border-brand-accent/30 hover:text-text-primary'
    )}
    aria-pressed={checked}
  >
    <span className="truncate">{label}</span>
    <span
      className={cn(
        'relative h-5 w-9 shrink-0 rounded-full border transition-colors',
        checked ? 'border-brand-accent bg-brand-accent/25' : 'border-brand-border bg-brand-bg'
      )}
    >
      <span
        className={cn(
          'absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full transition-all',
          checked ? 'left-[18px] bg-brand-accent shadow-[0_0_10px_var(--accent-glow)]' : 'left-1 bg-white/70 shadow-[0_0_4px_rgba(255,255,255,0.25)]'
        )}
      />
    </span>
  </button>
);

const IconAction = ({
  label,
  icon: Icon,
  onClick,
  active = false,
}: {
  label: string;
  icon: ComponentType<{ className?: string }>;
  onClick: () => void;
  active?: boolean;
}) => (
  <Tooltip content={label} position="bottom">
    <button type="button" onClick={onClick} className={active ? activeIconActionClass : iconActionClass} aria-label={label}>
      <Icon className="h-4 w-4" />
    </button>
  </Tooltip>
);

const UserPageActions = ({
  viewMode,
  onNew,
  onList,
  onDetail,
  onRefresh,
  onReset,
}: {
  viewMode: 'list' | 'detail';
  onNew: () => void;
  onList: () => void;
  onDetail: () => void;
  onRefresh?: () => void;
  onReset?: () => void;
}) => (
  <div className="flex items-center gap-2">
    <IconAction label="Nouvel utilisateur" icon={UserPlus} onClick={onNew} />
    {viewMode === 'list' ? (
      <IconAction label="Mode details" icon={PanelRightOpen} onClick={onDetail} />
    ) : (
      <IconAction label="Mode liste" icon={List} onClick={onList} />
    )}
    {onRefresh && <IconAction label="Rafraichir la liste" icon={RefreshCw} onClick={onRefresh} />}
    {onReset ? <IconAction label="Reinitialiser le formulaire" icon={RotateCcw} onClick={onReset} /> : null}
  </div>
);

export const Users = () => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'detail'>('list');
  const [form, setForm] = useState<UserForm>(emptyUser);
  const [sortConfig, setSortConfig] = useState<{ key: keyof User; direction: 'asc' | 'desc' } | null>(null);

  const {
    data: users = [],
    isLoading: isUsersLoading,
    isError: isUsersError,
    error: usersError,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ['users'],
    queryFn: () => clinicApi.getUsers(),
  });

  const { data: services = [], isLoading: isServicesLoading } = useQuery({
    queryKey: ['services'],
    queryFn: () => clinicApi.getServices(),
  });

  const selectedUser = useMemo(
    () => users.find((user) => user.id === selectedId) || null,
    [selectedId, users]
  );

  const sortedUsers = useMemo(() => {
    const term = searchTerm.toLowerCase();
    let items = users.filter((user) =>
      `${user.id} ${user.nom} ${user.prenom || ''} ${user.username || ''} ${user.role} ${user.email || ''}`
        .toLowerCase()
        .includes(term)
    );

    if (sortConfig !== null) {
      items = [...items].sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        if (aValue === null || aValue === undefined) return 1;
        if (bValue === null || bValue === undefined) return -1;
        
        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return items;
  }, [searchTerm, users, sortConfig]);

  const requestSort = (key: keyof User) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  useEffect(() => {
    if (!selectedUser) {
      setForm(emptyUser);
      return;
    }
    setForm(userToForm(selectedUser));
  }, [selectedUser]);

  const selectedServiceSlugs = serviceListFromValue(form.services_autorises);
  const selectedServiceNames = services
    .filter((service) => selectedServiceSlugs.includes(service.slug))
    .map((service) => service.nom);
  const activePermissionCount =
    permissionFields.filter((permission) => Number(form[permission.key]) === 1).length +
    (form.is_privileged === 1 ? 1 : 0);
  const updateField = <K extends keyof UserForm>(key: K, value: UserForm[K]) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === 'statut') {
        next.actif = value === 'actif' ? 1 : 0;
      }
      return next;
    });
  };

  const resetEditor = () => {
    setSelectedId(null);
    setForm(emptyUser);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser && !String(form.password_temp || '').trim()) {
        throw new Error('Mot de passe temporaire requis pour un nouvel utilisateur');
      }
      const { password_temp, ...rest } = form;
      const payload: Record<string, unknown> = {
        ...rest,
        nom: form.nom?.trim(),
        initiales: form.initiales?.trim().toUpperCase(),
        actif: form.statut === 'actif' ? 1 : 0,
      };
      if (String(password_temp || '').trim()) {
        payload.password_temp = String(password_temp).trim();
      }
      if (selectedUser) {
        await clinicApi.updateUser(selectedUser.id, payload as Partial<User>);
        return;
      }
      await clinicApi.createUser(payload as Partial<User>);
    },
    onSuccess: async () => {
      toast.success(selectedUser ? 'Utilisateur mis a jour' : 'Utilisateur cree');
      resetEditor();
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: any) => {
      const msg = error?.response?.data?.error || error?.message || 'Enregistrement impossible';
      toast.error(String(msg));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => clinicApi.deleteUser(id),
    onSuccess: () => {
      toast.success('Utilisateur desactive (archive)');
      setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: any) => {
      const msg = error?.response?.data?.error || error?.message || 'Desactivation impossible';
      toast.error(String(msg));
    },
  });

  return (
    <div className="space-y-3">
      {isUsersError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          <span>Impossible de charger les utilisateurs : {(usersError as Error)?.message || 'erreur'}</span>
          <Button type="button" variant="secondary" className="text-xs" onClick={() => refetchUsers()}>
            Reessayer
          </Button>
        </div>
      )}

      {viewMode === 'list' ? (
        <div className="space-y-3">
          <div className="flex justify-end">
            <UserPageActions
              viewMode={viewMode}
              onNew={() => { resetEditor(); setViewMode('detail'); }}
              onList={() => setViewMode('list')}
              onDetail={() => { resetEditor(); setViewMode('detail'); }}
              onRefresh={() => refetchUsers()}
            />
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg px-3 py-2">
            <Search className="h-4 w-4 text-text-secondary" />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full bg-transparent text-sm outline-none"
              placeholder="Rechercher par ID, nom, role, email..."
            />
            {isUsersLoading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-accent" /> : null}
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-brand-bg/20 backdrop-blur-xl shadow-2xl">
            {/* HUD Overlay Background Pattern */}
            <div className="pointer-events-none absolute inset-0 opacity-[0.05] bg-[radial-gradient(#00f2ff_1px,transparent_1px)] [background-size:16px_16px]" />
            
            <div className="overflow-auto max-h-[calc(100vh-220px)] custom-scrollbar">
              <table className="w-full border-collapse text-left relative z-10">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-brand-sidebar/95 border-b-2 border-brand-accent/20 backdrop-blur-md">
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary cursor-pointer hover:text-brand-accent transition-colors" onClick={() => requestSort('nom')}>
                      {t('hdr_operator')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary cursor-pointer hover:text-brand-accent transition-colors" onClick={() => requestSort('username')}>
                      {t('hdr_access_key')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">
                      {t('hdr_designation')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary cursor-pointer hover:text-brand-accent transition-colors" onClick={() => requestSort('role')}>
                      {t('hdr_auth_lvl')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">
                      {t('hdr_dept_tag')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">
                      {t('hdr_matricule')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">
                      {t('hdr_comm_link')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">
                      {t('hdr_node_state')}
                    </th>
                    <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary text-center">
                      {t('hdr_commands')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/10">
                  {!isUsersLoading && sortedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-sm text-text-secondary">
                        Aucun utilisateur. Creez un compte via « Nouvel utilisateur ».
                      </td>
                    </tr>
                  ) : null}
                  {sortedUsers.map((user) => (
                    <tr
                      key={user.id}
                      onClick={() => setSelectedId(selectedId === user.id ? null : user.id)}
                      className={cn(
                        'group transition-all duration-500 relative border-l-4 cursor-pointer',
                        selectedId === user.id 
                          ? 'bg-brand-accent/10 border-brand-accent shadow-[inset_10px_0_30px_rgba(0,242,255,0.08)]' 
                          : 'bg-transparent border-transparent hover:bg-brand-accent/[0.04] hover:border-brand-accent/40'
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "relative transition-transform duration-500",
                            selectedId === user.id ? "scale-110" : "group-hover:scale-110"
                          )}>
                             <div className={cn(
                               "absolute -inset-1 rounded-lg bg-gradient-to-tr from-brand-accent/20 to-transparent blur-sm transition-opacity",
                               selectedId === user.id ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                             )} />
                             <div
                               className={cn(
                                 "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-brand-bg/80 text-[11px] font-black transition-all",
                                 selectedId === user.id ? "border-brand-accent shadow-[0_0_15px_rgba(0,242,255,0.3)]" : "border-brand-border shadow-2xl"
                               )}
                               style={{ 
                                 color: user.badge_color || '#00f2ff', 
                                 borderColor: selectedId === user.id ? '#00f2ff' : `${user.badge_color || '#00f2ff'}30` 
                               }}
                             >
                               {(user.initiales || `${user.nom?.[0] || ''}${user.prenom?.[0] || ''}` || 'US').slice(0, 4).toUpperCase()}
                             </div>
                          </div>
                          <div className="min-w-0">
                            <div className={cn(
                              "truncate text-xs font-black uppercase tracking-tight transition-colors",
                              selectedId === user.id ? "text-brand-accent" : "text-text-primary group-hover:text-brand-accent"
                            )}>
                              {user.nom} {user.prenom || ''}
                            </div>
                            <div className={cn(
                              "flex items-center gap-1 mt-0.5 transition-opacity",
                              selectedId === user.id ? "opacity-100" : "opacity-40 group-hover:opacity-100"
                            )}>
                               <span className="w-1 h-1 rounded-full bg-brand-accent animate-pulse" />
                               <span className="text-[8px] font-mono uppercase tracking-[0.2em] text-text-secondary">SYSTEM_NODE_ACTIVE</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className={cn(
                          "flex items-center gap-1.5 font-mono text-[11px] transition-colors",
                          selectedId === user.id ? "text-brand-accent" : "text-brand-accent/60 group-hover:text-brand-accent"
                        )}>
                           <KeyRound className="h-3 w-3" />
                           <span>@{user.username || 'ANONYMOUS'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[10px] font-bold uppercase italic text-text-secondary">
                          {user.titre_affiche || 'N/A_DESIGN'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                           <span className={cn(
                             "text-[10px] font-black uppercase tracking-widest transition-colors",
                             selectedId === user.id ? "text-brand-accent" : "text-brand-accent/90"
                           )}>{user.role}</span>
                           {user.is_privileged === 1 && (
                             <div className="rounded-full bg-amber-500/10 p-1 shadow-[0_0_10px_rgba(245,158,11,0.2)]">
                               <Shield className="h-3 w-3 text-amber-500 animate-pulse" />
                             </div>
                           )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                         <span className="text-[10px] font-black uppercase tracking-widest text-text-secondary/70">
                           [{user.specialite || 'CORE'}]
                         </span>
                      </td>
                      <td className="px-4 py-3">
                         <div className={cn(
                           "font-mono text-xs transition-colors",
                           selectedId === user.id ? "text-text-primary" : "text-text-primary/60 group-hover:text-text-primary"
                         )}>
                           {user.matricule || 'MTR_0000'}
                         </div>
                      </td>
                      <td className="px-4 py-3">
                         <div className={cn(
                           "flex items-center gap-1.5 font-mono text-xs transition-colors",
                           selectedId === user.id ? "text-text-primary" : "text-text-secondary group-hover:text-text-primary"
                         )}>
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500/30" />
                            {user.telephone || 'LINK_DOWN'}
                         </div>
                      </td>
                      <td className="px-4 py-3">
                         <div className={cn(
                           "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-[0.1em] transition-all",
                           (user.statut || (user.actif === 1 ? 'actif' : 'archive')) === 'actif' 
                             ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.1)]" 
                             : "border-rose-500/30 bg-rose-500/10 text-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.1)]"
                         )}>
                            <span className={cn("h-1.5 w-1.5 rounded-full", (user.statut || (user.actif === 1 ? 'actif' : 'archive')) === 'actif' ? "bg-emerald-500 animate-pulse" : "bg-rose-500")} />
                            {user.statut || (user.actif === 1 ? 'actif' : 'archive')}
                         </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className={cn(
                          "flex items-center justify-center gap-2 transition-all transform",
                          selectedId === user.id ? "opacity-100 translate-x-0" : "opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0"
                        )}>
                           <Tooltip content="EXECUTE_EDIT">
                            <button
                              onClick={(e) => { e.stopPropagation(); setSelectedId(user.id); setViewMode('detail'); }}
                              className="group/btn relative flex h-8 w-8 items-center justify-center rounded-lg border border-brand-border bg-brand-bg/50 transition-all hover:border-brand-accent hover:bg-brand-accent/10"
                            >
                              <div className="absolute inset-0 rounded-lg bg-brand-accent/20 blur opacity-0 group-hover/btn:opacity-100 transition-opacity" />
                              <Edit2 className="relative h-3.5 w-3.5 text-text-secondary group-hover/btn:text-brand-accent" />
                            </button>
                          </Tooltip>
                          <Tooltip content="TERMINATE_NODE">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (confirm("Desactiver cet utilisateur ? Il passera en statut « archive ».")) {
                                  deleteMutation.mutate(user.id);
                                }
                              }}
                              className="group/btn relative flex h-8 w-8 items-center justify-center rounded-lg border border-brand-border bg-brand-bg/50 transition-all hover:border-rose-500 hover:bg-rose-500/10"
                            >
                               <div className="absolute inset-0 rounded-lg bg-rose-500/20 blur opacity-0 group-hover/btn:opacity-100 transition-opacity" />
                               <Trash2 className="relative h-3.5 w-3.5 text-text-secondary group-hover/btn:text-rose-500" />
                            </button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {/* Table Footer Status Bar */}
            <div className="border-t border-brand-border bg-brand-sidebar/50 px-4 py-2 flex items-center justify-between">
               <div className="flex items-center gap-4 text-[8px] font-black uppercase tracking-[0.2em] text-text-secondary opacity-60">
                  <span>TOTAL_NODES: {sortedUsers.length}</span>
                  <span>ENCRYPTION: AES-256</span>
                  <span>SYNC: REALTIME</span>
               </div>
               <div className="flex items-center gap-2">
                  <div className="h-1 w-24 rounded-full bg-brand-border overflow-hidden">
                     <div className="h-full bg-brand-accent w-2/3 animate-pulse" />
                  </div>
               </div>
            </div>
          </div>
        </div>
      ) : (
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="grid gap-6 xl:grid-cols-[220px_1fr]">
            <aside className="space-y-3 border-l border-brand-accent/30 pl-2">
              <div>
                <div className="mb-1.5 flex h-9 items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-accent">
                  <IdCard className="h-4 w-4" />
                  Synthese
                </div>
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className={labelTextClass}>ID systeme</dt>
                    <dd className="mt-1 inline-flex rounded border border-brand-border bg-brand-bg px-2 py-1 font-mono text-[11px] text-brand-accent">
                      {selectedUser ? `USR-${String(selectedUser.id).padStart(4, '0')}` : '--'}
                    </dd>
                  </div>
                  <div>
                    <dt className={labelTextClass}>Nom utilisateur</dt>
                    <dd className="text-text-primary">{form.username ? `@${form.username}` : '--'}</dd>
                  </div>
                  <div>
                    <dt className={labelTextClass}>Matricule</dt>
                    <dd className="text-text-primary">{form.matricule || '--'}</dd>
                  </div>
                  <div>
                    <dt className={labelTextClass}>Specialite</dt>
                    <dd className="text-text-primary">{form.specialite || '--'}</dd>
                  </div>
                  <div>
                    <dt className={labelTextClass}>Droits actifs</dt>
                    <dd className="text-text-primary">{activePermissionCount} autorisation(s)</dd>
                  </div>
                </dl>
              </div>

              <div className="border-t border-brand-border pt-4">
                <div className="mb-1.5 flex h-9 items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-accent">
                  <Briefcase className="h-4 w-4" />
                  Services
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedServiceNames.length > 0 ? (
                    selectedServiceNames.map((name) => (
                      <span key={name} className="rounded border border-brand-border px-2 py-1 text-[10px] uppercase text-text-secondary">
                        {name}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs italic text-text-secondary">Aucun service rattache</span>
                  )}
                </div>
              </div>
            </aside>

            <div className="space-y-3">
              <section className="grid gap-3 border-l border-brand-border pl-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-accent">
                    <KeyRound className="h-4 w-4" />
                    Compte systeme
                  </div>
                  <div className="flex items-center gap-2">
                    <UserPageActions
                      viewMode={viewMode}
                      onNew={() => { resetEditor(); setViewMode('detail'); }}
                      onList={() => setViewMode('list')}
                      onDetail={() => setViewMode('detail')}
                      onReset={resetEditor}
                    />
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <label className={labelClass}>
                    <span className={labelTextClass}>Nom utilisateur</span>
                    <input className={fieldClass} value={form.username || ''} onChange={(e) => updateField('username', e.target.value)} />
                  </label>
                  <label className={labelClass}>
                    <span className={labelTextClass}>Mot de passe temporaire</span>
                    <input type="password" className={fieldClass} value={form.password_temp || ''} onChange={(e) => updateField('password_temp', e.target.value)} placeholder={selectedUser ? 'Laisser vide pour garder' : ''} />
                  </label>
                  <label className={labelClass}>
                    <span className={labelTextClass}>Statut</span>
                    <select className={fieldClass} value={form.statut || 'actif'} onChange={(e) => updateField('statut', e.target.value as User['statut'])}>
                      <option value="actif">actif</option>
                      <option value="suspendu">suspendu</option>
                      <option value="archive">archive</option>
                    </select>
                  </label>
                </div>
              </section>

              <section className="grid gap-3 border-l border-brand-border pl-2">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-accent">
                  <BadgeCheck className="h-4 w-4" />
                  Identite professionnelle
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <label className={labelClass}>
                    <span className={labelTextClass}>Nom</span>
                    <input className={fieldClass} value={form.nom || ''} onChange={(e) => updateField('nom', e.target.value)} required />
                  </label>
                  <label className={labelClass}>
                    <span className={labelTextClass}>Prenom</span>
                    <input className={fieldClass} value={form.prenom || ''} onChange={(e) => updateField('prenom', e.target.value)} />
                  </label>
                  <label className={labelClass}>
                    <span className={labelTextClass}>Role principal</span>
                    <select className={fieldClass} value={form.role} onChange={(e) => updateField('role', e.target.value as UserRole)}>
                      {roleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
                    </select>
                  </label>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <label className={labelClass}>
                    <span className={labelTextClass}>Email</span>
                    <input type="email" className={fieldClass} value={form.email || ''} onChange={(e) => updateField('email', e.target.value)} />
                  </label>
                  <label className={labelClass}>
                    <span className={labelTextClass}>Telephone</span>
                    <input className={fieldClass} value={form.telephone || ''} onChange={(e) => updateField('telephone', e.target.value)} />
                  </label>
                  <label className={labelClass}>
                    <span className={labelTextClass}>Specialite</span>
                    <input className={fieldClass} value={form.specialite || ''} onChange={(e) => updateField('specialite', e.target.value)} />
                  </label>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className={labelClass}>
                    <span className={labelTextClass}>Matricule</span>
                    <input className={fieldClass} value={form.matricule || ''} onChange={(e) => updateField('matricule', e.target.value)} />
                  </label>
                  <label className={labelClass}>
                    <span className={labelTextClass}>Titre affiche</span>
                    <input className={fieldClass} value={form.titre_affiche || ''} onChange={(e) => updateField('titre_affiche', e.target.value)} placeholder="Dr. RAPDY_SYS" />
                  </label>
                </div>
              </section>

              <section className="grid gap-3 border-l border-brand-border pl-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-accent">Affectation services</div>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {services.map((service) => (
                    <Fragment key={service.id}>
                      <ToggleOption
                        label={service.nom}
                        checked={selectedServiceSlugs.includes(service.slug)}
                        onChange={(checked) => updateField('services_autorises', setServiceInValue(form.services_autorises, service.slug, checked))}
                      />
                    </Fragment>
                  ))}
                </div>
              </section>

              <section className="grid gap-3 border-l border-brand-border pl-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-accent">Droits rapides</div>
                <div className="grid gap-2 md:grid-cols-2">
                  <ToggleOption
                    label="Operateur (file d attente, topbar)"
                    checked={form.is_operator === 1}
                    onChange={(checked) => updateField('is_operator', checked ? 1 : 0)}
                  />
                  {permissionFields.map((permission) => (
                    <Fragment key={permission.key}>
                      <ToggleOption
                        label={permission.label}
                        checked={Number(form[permission.key]) === 1}
                        onChange={(checked) => updateField(permission.key, checked ? 1 : 0)}
                      />
                    </Fragment>
                  ))}
                  <ToggleOption
                    label="Ajustements sensibles"
                    checked={form.is_privileged === 1}
                    onChange={(checked) => updateField('is_privileged', checked ? 1 : 0)}
                  />
                </div>
              </section>
            </div>
          </div>

          {isServicesLoading && (
            <p className="text-xs text-text-secondary">
              <Loader2 className="mb-0.5 inline h-3 w-3 animate-spin text-brand-accent" /> Chargement des services…
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-brand-border pt-4">
            <Button type="button" variant="secondary" onClick={() => { setViewMode('list'); resetEditor(); }}>
              Retour liste
            </Button>
            <Button type="submit" disabled={mutation.isPending} className="min-w-[140px]">
              {mutation.isPending ? (
                <>
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  Enregistrement…
                </>
              ) : selectedUser ? (
                'Enregistrer les modifications'
              ) : (
                'Creer l utilisateur'
              )}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

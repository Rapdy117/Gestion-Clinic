import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarPlus, Edit2, Filter, Mail, Phone, Search, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { clinicApi } from '../services/api.service';
import { Button } from '../components/ui/Button';
import { PatientForm } from '../modules/Patients/PatientForm';
import { AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { Patient } from '../types/clinic';
import { Tooltip } from '../components/ui/Tooltip';
import { useLanguage } from '../components/shell/LanguageProvider';

const getAgeLabel = (patient: Patient) => {
  if (patient.age_texte) return patient.age_texte;
  if (!patient.date_naissance) return 'AGE_ND';
  const birth = new Date(`${patient.date_naissance}T12:00:00`);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? `${age} ans` : 'AGE_ND';
};

const getCompletion = (patient: Patient) => {
  const fields = [
    patient.nom,
    patient.prenom,
    patient.sexe,
    patient.date_naissance || patient.age_texte,
    patient.telephone,
    patient.adresse,
    patient.ville,
    patient.blood_group,
    patient.personne_contact_nom,
    patient.personne_contact_telephone,
  ];
  return Math.round((fields.filter(Boolean).length / fields.length) * 100);
};

const hasEmergencyContact = (patient: Patient) => Boolean(patient.personne_contact_nom && patient.personne_contact_telephone);

const formatSizeWeight = (patient: Patient) => {
  const taille = patient.taille ? `${patient.taille} cm` : 'TAILLE_ND';
  const poids = patient.poids ? `${patient.poids} kg` : 'POIDS_ND';
  return `${taille} / ${poids}`;
};

export const Patients = () => {
  const { t } = useLanguage();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sexFilter, setSexFilter] = useState<'all' | 'M' | 'F' | 'Autre'>('all');
  const [missingFilter, setMissingFilter] = useState<'all' | 'emergency' | 'blood' | 'phone'>('all');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const queryClient = useQueryClient();

  const { data: patients = [], isLoading } = useQuery({
    queryKey: ['patients', searchTerm],
    queryFn: () => clinicApi.getPatients({ search: searchTerm || undefined }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => clinicApi.deletePatient(id),
    onSuccess: () => {
      setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
  });

  const filteredPatients = useMemo(() => {
    return patients.filter((patient) => {
      const matchesSex = sexFilter === 'all' || patient.sexe === sexFilter;
      const matchesMissing =
        missingFilter === 'all' ||
        (missingFilter === 'emergency' && !hasEmergencyContact(patient)) ||
        (missingFilter === 'blood' && !patient.blood_group) ||
        (missingFilter === 'phone' && !patient.telephone);
      return matchesSex && matchesMissing;
    });
  }, [missingFilter, patients, sexFilter]);

  const stats = useMemo(() => {
    const complete = filteredPatients.filter((patient) => getCompletion(patient) >= 80).length;
    const emergencyMissing = filteredPatients.filter((patient) => !hasEmergencyContact(patient)).length;
    const phoneMissing = filteredPatients.filter((patient) => !patient.telephone).length;
    return { total: filteredPatients.length, complete, emergencyMissing, phoneMissing };
  }, [filteredPatients]);

  const handleEdit = (patient: Patient) => {
    setSelectedPatient(patient);
    setIsFormOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm('Etes-vous sur de vouloir archiver ce patient ?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setSelectedPatient(undefined);
  };

  const handleCreate = () => {
    setSelectedPatient(undefined);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-4 h-full flex flex-col max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <header className="flex justify-between items-center bg-brand-secondary/30 p-4 rounded-xl border border-brand-border google-ai-border">
        <div>
          <h1 className="text-lg font-bold text-text-primary tracking-tight italic uppercase flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-pulse" />
            Gestion des Patients
          </h1>
          <p className="text-text-secondary text-[9px] uppercase tracking-widest font-mono">
            STATUS: <span className="text-brand-accent italic">BASE_DOSSIERS_ACTIVE</span>
          </p>
        </div>
        <Tooltip content={t('new_patient')}>
          <Button onClick={handleCreate} className="gap-2 shadow-[0_0_15px_rgba(0,242,255,0.1)] google-ai-border text-[10px]">
            <UserPlus className="w-3.5 h-3.5" />
            NOUVEAU PATIENT
          </Button>
        </Tooltip>
      </header>

      <div className="grid gap-2 md:grid-cols-4">
        {[
          { label: 'Dossiers actifs', value: stats.total, icon: Users },
          { label: 'Complets >=80%', value: stats.complete, icon: ShieldCheck },
          { label: 'Urgence manquant', value: stats.emergencyMissing, icon: AlertTriangle },
          { label: 'Telephone manquant', value: stats.phoneMissing, icon: Phone },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-lg border border-brand-border bg-brand-secondary px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-text-secondary">
              <span className="text-[10px] uppercase tracking-widest">{label}</span>
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="mt-1 text-xl font-bold text-text-primary">{value}</div>
          </div>
        ))}
      </div>

      <div className="relative flex flex-1 flex-col overflow-hidden rounded-2xl bg-brand-bg/20 shadow-2xl backdrop-blur-xl">
        <div className="pointer-events-none absolute inset-0 opacity-[0.05] bg-[radial-gradient(#00f2ff_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="p-3 border-b border-brand-border flex flex-wrap gap-3 items-center justify-between bg-brand-secondary/50 relative z-10">
          <div className="relative flex-1 min-w-[260px] max-w-xl group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-text-secondary group-focus-within:text-brand-accent transition-colors" />
            <input
              type="text"
              placeholder="Rechercher code / nom / tel / email / ville / contact..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-brand-bg/50 border border-brand-border rounded-lg px-4 py-1.5 pl-8 text-[10px] text-text-primary focus:outline-none focus:border-brand-accent/50 uppercase font-mono transition-all"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={sexFilter} onChange={(e) => setSexFilter(e.target.value as typeof sexFilter)} className="bg-brand-bg/50 border border-brand-border rounded-lg px-3 py-1.5 text-[9px] font-bold uppercase text-text-secondary">
              <option value="all">Tous genres</option>
              <option value="M">Hommes</option>
              <option value="F">Femmes</option>
              <option value="Autre">Autre</option>
            </select>
            <Tooltip content="Filtre avance">
              <button onClick={() => setShowAdvanced((value) => !value)} className="flex items-center gap-2 px-3 py-1.5 border border-brand-border text-text-secondary rounded-lg text-[9px] font-bold uppercase hover:bg-brand-accent/5 transition-all">
                <Filter className="w-3 h-3" />
                FILTRAGE_AVANCE
              </button>
            </Tooltip>
          </div>
          {showAdvanced ? (
            <div className="basis-full border-t border-brand-border/40 pt-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'all', label: 'Tous dossiers' },
                  { value: 'emergency', label: 'Sans contact urgence' },
                  { value: 'blood', label: 'Sans groupe sanguin' },
                  { value: 'phone', label: 'Sans telephone' },
                ].map((filter) => (
                  <button
                    key={filter.value}
                    onClick={() => setMissingFilter(filter.value as typeof missingFilter)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest transition-colors',
                      missingFilter === filter.value
                        ? 'border-brand-accent bg-brand-accent/10 text-brand-accent'
                        : 'border-brand-border text-text-secondary hover:text-text-primary'
                    )}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="custom-scrollbar relative z-10 flex-1 overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-20 font-mono">
              <tr className="border-b-2 border-brand-accent/20 bg-brand-sidebar/95 backdrop-blur-md">
                <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">ID_DOSSIER</th>
                <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">IDENTITE</th>
                <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">COORDONNEES</th>
                <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">CONTACT_URGENCE</th>
                <th className="px-4 py-4 text-center text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">SIGNAUX</th>
                <th className="px-4 py-4 text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">QUALITE</th>
                <th className="px-4 py-4 text-right text-[10px] font-black uppercase italic tracking-[0.2em] text-text-primary">OPERATIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/10 font-mono">
              {isLoading ? (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-text-secondary font-mono uppercase text-[9px] tracking-[0.4em] animate-pulse">{t('loading')}</td></tr>
              ) : filteredPatients.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-text-secondary font-mono italic tracking-widest uppercase text-[9px]">{t('no_records')}</td></tr>
              ) : filteredPatients.map((patient) => {
                const completion = getCompletion(patient);
                return (
                  <tr
                    key={patient.id}
                    onClick={() => setSelectedId(selectedId === patient.id ? null : patient.id)}
                    className={cn(
                      'group cursor-pointer border-l-4 transition-all duration-500',
                      selectedId === patient.id
                        ? 'border-brand-accent bg-brand-accent/10 shadow-[inset_10px_0_30px_rgba(0,242,255,0.08)]'
                        : 'border-transparent bg-transparent hover:border-brand-accent/40 hover:bg-brand-accent/[0.04]'
                    )}
                  >
                    <td className="px-4 py-3 font-mono text-brand-accent tracking-tighter text-[11px]">
                      <div>#{String(patient.id).padStart(5, '0')}</div>
                      <div className="text-[9px] text-text-secondary">{patient.code_patient || 'CODE_AUTO'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <p className={cn(
                        'text-[12px] font-bold uppercase tracking-tight transition-colors',
                        selectedId === patient.id ? 'text-brand-accent' : 'text-text-primary group-hover:text-brand-accent'
                      )}>
                        {patient.nom} {patient.prenom}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <span className={cn(
                          'px-1.5 py-0.25 rounded text-[9px] font-bold uppercase',
                          patient.sexe === 'M' ? 'bg-blue-500/10 text-blue-500' :
                          patient.sexe === 'F' ? 'bg-pink-500/10 text-pink-500' : 'bg-slate-500/10 text-slate-500'
                        )}>
                          {patient.sexe === 'M' ? 'HOMME' : patient.sexe === 'F' ? 'FEMME' : 'AUTRE'}
                        </span>
                        <span className="text-[9px] font-mono tracking-widest opacity-60 uppercase">{getAgeLabel(patient)}</span>
                        <span className="text-[9px] font-mono tracking-widest opacity-60 uppercase">{formatSizeWeight(patient)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-text-primary font-mono text-[11px] flex items-center gap-1">
                        <Phone className="w-3 h-3 text-text-secondary" />{patient.telephone || '--'}
                      </p>
                      <p className="text-[10px] text-text-secondary truncate max-w-[180px] flex items-center gap-1">
                        <Mail className="w-3 h-3" />{patient.email || 'EMAIL_ND'}
                      </p>
                      <p className="text-[10px] text-text-secondary italic truncate max-w-[190px] uppercase opacity-70">
                        {[patient.adresse, patient.ville].filter(Boolean).join(' - ') || 'ADRESSE_INCONNUE'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[11px] text-text-primary uppercase">{patient.personne_contact_nom || 'NON_RENSEIGNE'}</p>
                      <p className="text-[10px] text-text-secondary">{patient.personne_contact_telephone || '--'}</p>
                      {patient.telephone_secondaire ? <p className="text-[9px] text-text-secondary">SEC: {patient.telephone_secondaire}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex justify-center gap-1">
                        {patient.blood_group ? (
                          <span className="px-1.5 py-0.5 rounded-sm text-[9px] font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">
                            {patient.blood_group}
                          </span>
                        ) : (
                          <span className="text-text-secondary text-[10px] font-mono italic opacity-40">SANG_ND</span>
                        )}
                        {patient.observations ? (
                          <span className="px-1.5 py-0.5 rounded-sm text-[9px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">NOTE</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="w-28 rounded-full bg-brand-bg h-1.5 overflow-hidden border border-brand-border">
                        <div className={cn('h-full', completion >= 80 ? 'bg-emerald-500' : completion >= 50 ? 'bg-amber-500' : 'bg-rose-500')} style={{ width: `${completion}%` }} />
                      </div>
                      <p className="mt-1 text-[9px] text-text-secondary">{completion}% COMPLET</p>
                      <p className="text-[9px] text-text-secondary opacity-60">ENR_LE: {new Date(patient.created_at).toLocaleDateString('fr-FR')}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className={cn(
                        'flex items-center justify-end gap-1 transition-all transform',
                        selectedId === patient.id ? 'translate-x-0 opacity-100' : 'translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                      )}>
                        <Tooltip content="Planifier rendez-vous">
                          <a href={`/appointments?patient_id=${patient.id}`} onClick={(e) => e.stopPropagation()} className="p-1.5 text-text-secondary hover:text-brand-accent hover:bg-brand-accent/10 rounded transition-all">
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </a>
                        </Tooltip>
                        <Tooltip content="Modifier le dossier">
                          <button onClick={(e) => { e.stopPropagation(); handleEdit(patient); }} className="p-1.5 text-text-secondary hover:text-brand-accent hover:bg-brand-accent/10 rounded transition-all">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </Tooltip>
                        <Tooltip content="Archiver patient" position="left">
                          <button onClick={(e) => { e.stopPropagation(); handleDelete(patient.id); }} className="p-1.5 text-text-secondary hover:text-rose-500 hover:bg-rose-500/10 rounded transition-all">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-brand-border bg-brand-sidebar/50 px-4 py-2">
          <div className="flex flex-wrap items-center gap-4 text-[8px] font-black uppercase tracking-[0.2em] text-text-secondary/60">
            <span>TOTAL_NODES: {filteredPatients.length}</span>
            <span>SYNC: REALTIME</span>
            <span>SELECTED: {selectedId ? `PNODE_${selectedId}` : '--'}</span>
          </div>
          <div className="h-1 w-24 overflow-hidden rounded-full bg-brand-border">
            <div className="h-full w-2/3 animate-pulse bg-brand-accent" />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isFormOpen && <PatientForm patient={selectedPatient} onClose={handleCloseForm} />}
      </AnimatePresence>
    </div>
  );
};

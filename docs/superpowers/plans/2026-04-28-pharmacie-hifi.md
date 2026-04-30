# Pharmacie Hi-Fi — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Créer une page Pharmacie unifiée (`/pharmacie`) avec 3 onglets (Ventes / Stock / Achats) qui remplace les pages Sales, Stock et Purchases existantes, en suivant le design Hi-Fi du handoff.

**Architecture:** Nouvelle page `src/pages/Pharmacie.tsx` avec 5 sous-composants dans `src/pages/pharmacie/`. La Topbar est restaurée sur sa version d'origine et reçoit un slot contextuel pour les onglets quand on est sur `/pharmacie`. Deux nouveaux endpoints backend sont ajoutés dans `server.ts`. Les pages Sales, Stock et Purchases sont supprimées en fin de migration.

**Tech Stack:** React 18, TypeScript, TanStack Query v5, Tailwind CSS (tokens `brand-*`), Lucide React, better-sqlite3 (backend), React Router v6 (`useSearchParams`)

**Spec de référence:** `docs/superpowers/specs/2026-04-28-pharmacie-hifi-design.md`

---

## Fichiers concernés

| Fichier | Action |
|---|---|
| `src/types/clinic.ts` | Modifier — ajouter `VenteJourLigne`, `VenteMedicamentHistorique` |
| `server.ts` | Modifier — ajouter 2 endpoints `/api/pharmacie/*` |
| `src/services/api.service.ts` | Modifier — ajouter `getVentesJour`, `getVentesDatesList`, `getVentesMedicament` |
| `src/components/shell/Topbar.tsx` | Modifier — restauration + slot contextuel pharmacie |
| `src/pages/pharmacie/MiniBarChart.tsx` | Créer |
| `src/pages/pharmacie/RightPanel.tsx` | Créer |
| `src/pages/pharmacie/LeftSidebar.tsx` | Créer |
| `src/pages/pharmacie/VueVentes.tsx` | Créer |
| `src/pages/pharmacie/VueStock.tsx` | Créer |
| `src/pages/pharmacie/VueAchats.tsx` | Créer |
| `src/pages/Pharmacie.tsx` | Créer |
| `src/App.tsx` | Modifier — routes |
| `src/components/shell/Sidebar.tsx` | Modifier — nav |
| `src/components/shell/LanguageProvider.tsx` | Modifier — clés i18n |
| `src/pages/Sales.tsx` | Supprimer |
| `src/pages/Stock.tsx` | Supprimer |
| `src/pages/Purchases.tsx` | Supprimer |

---

## Task 1 : Types TypeScript

**Fichiers :**
- Modifier : `src/types/clinic.ts`

- [ ] **Ajouter les types à la fin de `src/types/clinic.ts` (avant la dernière accolade)**

```typescript
export interface VenteJourLigne {
  nom: string;
  forme: string;
  posologie: string;
  unite: string;
  stock_init: number;
  sortie: number;
  restant: number;
  qte_vendu: number;
  prix_labo: number;
  prix_cmmi: number;
  montant: number;
}

export interface VenteMedicamentHistorique {
  date: string;
  qte_vendu: number;
  montant: number;
}
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

Attendu : aucune erreur TypeScript.

- [ ] **Commit**

```bash
git add src/types/clinic.ts
git commit -m "feat(pharmacie): add VenteJourLigne and VenteMedicamentHistorique types"
```

---

## Task 2 : Endpoints backend

**Fichiers :**
- Modifier : `server.ts`

Les deux endpoints sont à ajouter juste après la route existante `/api/ventes/historique` (ligne ~1810 dans server.ts, chercher `app.get('/api/audit'`).

- [ ] **Ajouter les deux endpoints dans `server.ts`**

Insérer après la route `/api/ventes/historique` et avant `/api/audit` :

```typescript
  // ── PHARMACIE: ventes par jour ──────────────────────────────
  app.get('/api/pharmacie/ventes-jour', (req, res) => {
    try {
      const { date } = req.query as { date?: string };
      if (!date) {
        // Liste des dates ayant des ventes (non annulées)
        const rows = db.prepare(`
          SELECT DISTINCT date(v.date_vente) as sale_date
          FROM ventes v
          WHERE v.statut != 'annulee'
          ORDER BY sale_date DESC
        `).all() as { sale_date: string }[];
        return res.json(rows.map(r => r.sale_date));
      }
      // Médicaments vendus ce jour, groupés par médicament
      const rows = db.prepare(`
        SELECT
          m.nom,
          COALESCE(m.forme, '') as forme,
          COALESCE(m.dosage, '') as posologie,
          COALESCE(m.presentation, m.unite_detail, '') as unite,
          COALESCE(m.prix_labo, m.prix_achat_reference, 0) as prix_labo,
          COALESCE(m.prix_vente_defaut, 0) as prix_cmmi,
          COALESCE(m.stock_disponible, m.stock_actuel, 0) as restant,
          SUM(vi.quantite) as qte_vendu,
          SUM(vi.quantite * vi.prix_unitaire) as montant
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN medicaments m ON vi.medicament_id = m.id
        WHERE date(v.date_vente) = ? AND v.statut != 'annulee'
        GROUP BY m.id
        ORDER BY m.nom
      `).all(date) as any[];
      const result = rows.map(r => ({
        nom: r.nom,
        forme: r.forme,
        posologie: r.posologie,
        unite: r.unite,
        stock_init: Number(r.restant) + Number(r.qte_vendu),
        sortie: Number(r.qte_vendu),
        restant: Number(r.restant),
        qte_vendu: Number(r.qte_vendu),
        prix_labo: Number(r.prix_labo),
        prix_cmmi: Number(r.prix_cmmi),
        montant: Number(r.montant),
      }));
      res.json(result);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  // ── PHARMACIE: historique ventes d'un médicament ────────────
  app.get('/api/pharmacie/ventes-medicament', (req, res) => {
    try {
      const { nom } = req.query as { nom?: string };
      if (!nom) return res.status(400).json({ error: 'Paramètre nom requis' });
      const rows = db.prepare(`
        SELECT
          date(v.date_vente) as date,
          SUM(vi.quantite) as qte_vendu,
          SUM(vi.quantite * vi.prix_unitaire) as montant
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN medicaments m ON vi.medicament_id = m.id
        WHERE m.nom = ? AND v.statut != 'annulee'
        GROUP BY date(v.date_vente)
        ORDER BY date
      `).all(nom) as any[];
      res.json(rows.map(r => ({
        date: r.date,
        qte_vendu: Number(r.qte_vendu),
        montant: Number(r.montant),
      })));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

Attendu : aucune erreur.

- [ ] **Tester les endpoints manuellement** (serveur démarré avec `npm run dev`)

```bash
curl "http://localhost:3000/api/pharmacie/ventes-jour"
# Attendu : tableau de dates ["2026-01-02", ...]

curl "http://localhost:3000/api/pharmacie/ventes-jour?date=2026-01-07"
# Attendu : tableau de lignes médicaments

curl "http://localhost:3000/api/pharmacie/ventes-medicament?nom=CEFTRIAXONE"
# Attendu : tableau [{date, qte_vendu, montant}]
```

- [ ] **Commit**

```bash
git add server.ts
git commit -m "feat(pharmacie): add ventes-jour and ventes-medicament endpoints"
```

---

## Task 3 : Méthodes API service

**Fichiers :**
- Modifier : `src/services/api.service.ts`

- [ ] **Ajouter les 3 méthodes dans `api.service.ts`** juste après `getVentesHistorique` :

```typescript
  getVentesDatesList: async (): Promise<string[]> => {
    const res = await http.get<string[]>('/pharmacie/ventes-jour');
    return res.data;
  },

  getVentesJour: async (date: string): Promise<VenteJourLigne[]> => {
    const res = await http.get<VenteJourLigne[]>('/pharmacie/ventes-jour', { params: { date } });
    return res.data;
  },

  getVentesMedicament: async (nom: string): Promise<VenteMedicamentHistorique[]> => {
    const res = await http.get<VenteMedicamentHistorique[]>('/pharmacie/ventes-medicament', { params: { nom } });
    return res.data;
  },
```

Ajouter les imports manquants en haut du fichier si nécessaire :

```typescript
import { VenteJourLigne, VenteMedicamentHistorique } from '../types/clinic';
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/services/api.service.ts
git commit -m "feat(pharmacie): add getVentesJour, getVentesDatesList, getVentesMedicament to api service"
```

---

## Task 4 : Restauration Topbar + slot contextuel

**Fichiers :**
- Modifier : `src/components/shell/Topbar.tsx`

La Topbar est remplacée intégralement par la version d'origine fournie par l'utilisateur, avec 3 corrections :
1. Bug `![n.read]` → `!n.read`
2. `fetch()` directs → `clinicApi`
3. Ajout du slot contextuel pour `/pharmacie`

- [ ] **Remplacer intégralement `src/components/shell/Topbar.tsx`** par :

```typescript
import {
  Bell,
  Search,
  Sun,
  Moon,
  Maximize2,
  CloudCheck,
  AlertTriangle,
  Zap,
  Activity,
  Pill,
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useLanguage } from './LanguageProvider';
import { Tooltip } from '../ui/Tooltip';
import { cn } from '../../lib/utils';
import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../../services/api.service';

const PHARMA_TABS = [
  { key: 'ventes', label: '💊 Ventes' },
  { key: 'stock',  label: '📦 Stock' },
  { key: 'achats', label: '🛒 Achats' },
] as const;

export const Topbar = () => {
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isPharmacie = location.pathname === '/pharmacie';
  const activeTab = searchParams.get('tab') ?? 'ventes';

  const { data: stockStats = [] } = useQuery({
    queryKey: ['stock-stats'],
    queryFn: () => clinicApi.getMedicaments(),
    staleTime: 60_000,
  });

  const { data: notificationStats } = useQuery({
    queryKey: ['notification-stats'],
    queryFn: () => clinicApi.getNotificationStats(),
    staleTime: 30_000,
  });

  const { data: snapshot, isSuccess: apiOk, isError: apiError } = useQuery({
    queryKey: ['flow-snapshot'],
    queryFn: () => clinicApi.getFlowSnapshot(),
    staleTime: 30_000,
  });

  const unread = notificationStats?.unread ?? 0;
  const critStock = stockStats.filter((m) => {
    const stock = m.stock_disponible ?? m.stock_actuel ?? 0;
    return stock <= 0;
  }).length;

  const requestFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      void document.exitFullscreen();
    }
  };

  return (
    <header className="glass-effect sticky top-0 z-30 flex h-12 items-center justify-between border-b border-brand-border px-4 transition-colors md:px-6">

      {/* Gauche : recherche OU titre+onglets pharmacie */}
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {isPharmacie ? (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-brand-accent" />
              <div>
                <div className="text-sm font-bold uppercase leading-none tracking-tight text-text-primary">
                  PHARMACIE
                </div>
                <div className="font-mono text-[7px] uppercase tracking-widest text-text-secondary">
                  Médicaments · Stock · Ventes
                </div>
              </div>
            </div>
            <div className="h-6 w-px bg-brand-border" />
            <div className="flex">
              {PHARMA_TABS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSearchParams({ tab: key })}
                  className={cn(
                    'flex items-center gap-1.5 border-b-2 px-3 py-3 font-mono text-[9px] font-bold uppercase tracking-widest transition-all',
                    activeTab === key
                      ? 'border-brand-accent text-brand-accent'
                      : 'border-transparent text-text-secondary hover:text-text-primary'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="group relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-accent" />
            <input
              type="text"
              placeholder={t('search_placeholder')}
              className="w-full rounded-lg border border-brand-border bg-brand-bg/50 py-1.5 pl-9 pr-4 text-[11px] font-medium text-text-primary transition-all placeholder:font-mono placeholder:text-[10px] placeholder:uppercase focus:border-brand-accent/50 focus:outline-none"
            />
            <div className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 gap-1">
              <span className="rounded border border-brand-accent/20 bg-brand-accent/10 px-1 font-mono text-[8px] uppercase text-brand-accent">
                AI_Search
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Centre : compteurs système */}
      <div className="hidden items-center gap-6 px-10 xl:flex">
        {[
          { label: 'Crit_Stock', val: critStock, icon: AlertTriangle, color: 'text-rose-500' },
          { label: 'Consult_J', val: snapshot?.waiting_consultation ?? 0, icon: Activity, color: 'text-brand-accent' },
          { label: 'Sys_Health', val: apiOk && !apiError ? '✓' : '!', icon: Zap, color: apiOk && !apiError ? 'text-emerald-500' : 'text-rose-500' },
        ].map((c, i) => (
          <div key={i} className="group flex cursor-help flex-col items-center">
            <div className="flex items-center gap-1.5">
              <c.icon className={cn('h-3 w-3 transition-transform group-hover:scale-110', c.color)} />
              <span className="font-mono text-[11px] font-black italic">{c.val}</span>
            </div>
            <span className="text-[7px] font-black uppercase tracking-widest text-text-secondary opacity-40 transition-opacity group-hover:opacity-100">
              {c.label}
            </span>
          </div>
        ))}
      </div>

      {/* Droite : actions */}
      <div className="flex items-center gap-2 sm:gap-3 md:gap-4">

        {isPharmacie && (
          <div className="hidden items-center gap-2 md:flex">
            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-bg/50 px-3 py-1 font-mono text-[9px] font-bold uppercase text-text-secondary transition-colors hover:border-brand-accent/40 hover:text-brand-accent">
              🖨 Rapport
            </button>
            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[9px] font-bold uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]">
              + Action
            </button>
          </div>
        )}

        {/* Infos opérateur */}
        <div className="hidden items-center gap-3 border-r border-brand-border pr-4 lg:flex">
          <div className="text-right">
            <p className="text-[10px] font-black uppercase italic leading-tight text-text-primary">
              DR. RAPDY_SYS
            </p>
            <p className="font-mono text-[8px] uppercase tracking-tighter text-brand-accent">
              Administrateur Senior
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-brand-accent/30 bg-brand-accent/10 font-mono text-[10px] font-black text-brand-accent shadow-[0_0_10px_rgba(0,242,255,0.2)]">
            RA
          </div>
        </div>

        {/* Langue */}
        <div className="flex items-center rounded-lg border border-brand-border bg-brand-bg/50 p-0.5">
          <button
            type="button"
            onClick={() => setLanguage('fr')}
            className={cn(
              'rounded px-2 py-0.5 text-[9px] font-bold uppercase transition-all',
              language === 'fr' ? 'bg-brand-accent text-brand-bg shadow-[0_0_10px_rgba(0,242,255,0.3)]' : 'text-text-secondary hover:text-text-primary'
            )}
          >FR</button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={cn(
              'rounded px-2 py-0.5 text-[9px] font-bold uppercase transition-all',
              language === 'en' ? 'bg-brand-accent text-brand-bg shadow-[0_0_10px_rgba(0,242,255,0.3)]' : 'text-text-secondary hover:text-text-primary'
            )}
          >EN</button>
        </div>

        {/* Statut API */}
        <Tooltip content={apiOk && !apiError ? t('node_connected') : t('connection_error')}>
          <div className={cn(
            'hidden items-center gap-1.5 rounded-full border px-2 py-1 md:flex',
            apiOk && !apiError ? 'border-green-500/20 bg-green-500/5' : 'border-rose-500/20 bg-rose-500/5'
          )}>
            <CloudCheck className={cn('h-3 w-3', apiOk && !apiError ? 'text-green-500' : 'text-rose-500')} />
            <span className={cn('text-[10px] font-bold uppercase', apiOk && !apiError ? 'text-green-500/80' : 'text-rose-500/80')}>
              {apiOk && !apiError ? 'STABLE' : 'DEG'}
            </span>
          </div>
        </Tooltip>

        {/* Thème */}
        <Tooltip content={theme === 'dark' ? t('mode_light') : t('mode_dark')}>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-transparent p-1.5 transition-colors hover:border-brand-border hover:bg-white/5"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-orange-400" /> : <Moon className="h-4 w-4 text-blue-600" />}
          </button>
        </Tooltip>

        {/* Notifications */}
        <Tooltip content={t('notifications')}>
          <Link
            to="/notifications"
            className="relative rounded-lg border border-transparent p-1.5 text-text-secondary transition-colors hover:border-brand-border hover:bg-white/5 hover:text-text-primary"
          >
            <Bell className="h-4 w-4" />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-brand-bg bg-rose-500 px-1 text-[10px] font-semibold text-white shadow-[0_0_5px_rgba(244,63,94,0.5)]">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Link>
        </Tooltip>

        {/* Fullscreen */}
        <Tooltip content={t('fullscreen')}>
          <button
            type="button"
            onClick={requestFullscreen}
            className="rounded-lg border border-transparent p-1.5 text-text-secondary transition-colors hover:border-brand-border hover:bg-white/5"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </Tooltip>
      </div>
    </header>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/components/shell/Topbar.tsx
git commit -m "feat(topbar): restore original design + pharmacie contextual slot"
```

---

## Task 5 : Composant MiniBarChart

**Fichiers :**
- Créer : `src/pages/pharmacie/MiniBarChart.tsx`

- [ ] **Créer `src/pages/pharmacie/MiniBarChart.tsx`**

```typescript
type Props = {
  data: number[];
  color?: string;
  height?: number;
};

export const MiniBarChart = ({ data, color = '#00f2ff', height = 40 }: Props) => {
  const max = Math.max(...data, 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height }}>
      {data.map((v, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: `${(v / max) * 100}%`,
            minHeight: 2,
            background: i === data.length - 1 ? color : `${color}44`,
            borderRadius: '2px 2px 0 0',
            transition: 'height 0.3s',
          }}
        />
      ))}
    </div>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/pages/pharmacie/MiniBarChart.tsx
git commit -m "feat(pharmacie): add MiniBarChart component"
```

---

## Task 6 : Composant RightPanel

**Fichiers :**
- Créer : `src/pages/pharmacie/RightPanel.tsx`

- [ ] **Créer `src/pages/pharmacie/RightPanel.tsx`**

```typescript
import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../../services/api.service';
import { Medicament } from '../../types/clinic';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MiniBarChart } from './MiniBarChart';
import { cn } from '../../lib/utils';

type Props = {
  selMed: string | null;
  medicaments: Medicament[];
};

const ar = (n: number) =>
  Number.isFinite(n) && n > 0
    ? `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar`
    : '—';

export const RightPanel = ({ selMed, medicaments }: Props) => {
  const med = medicaments.find((m) => m.nom === selMed) ?? null;

  const { data: historique = [] } = useQuery({
    queryKey: ['ventes-medicament', selMed],
    queryFn: () => clinicApi.getVentesMedicament(selMed!),
    enabled: !!selMed,
    staleTime: 60_000,
  });

  if (!selMed || !med) {
    return (
      <div className="flex w-56 shrink-0 flex-col items-center justify-center gap-2 border-l border-brand-border bg-brand-secondary">
        <span className="text-3xl opacity-20">💊</span>
        <span className="text-center font-mono text-[9px] uppercase tracking-widest text-text-secondary">
          Cliquez un médicament
          <br />
          pour le détail
        </span>
      </div>
    );
  }

  const stock = med.stock_disponible ?? med.stock_actuel ?? 0;
  const seuil = med.seuil_alerte_unites ?? 0;
  const prixLabo = med.prix_labo ?? med.prix_achat_reference ?? 0;
  const prixCmmi = med.prix_vente_defaut ?? 0;
  const marge = prixCmmi > 0 ? Math.round(((prixCmmi - prixLabo) / prixCmmi) * 100) : 0;

  const statut = stock <= 0 ? 'rupture' : stock <= seuil ? 'alerte' : 'ok';
  const totalVendu = historique.reduce((s, r) => s + r.montant, 0);
  const totalQte = historique.reduce((s, r) => s + r.qte_vendu, 0);
  const barData = historique.map((r) => r.qte_vendu);

  return (
    <div className="flex w-56 shrink-0 flex-col overflow-y-auto border-l border-brand-border bg-brand-secondary">
      {/* En-tête */}
      <div className="border-b border-brand-border bg-brand-accent/5 p-3">
        <div className="font-mono text-[7px] uppercase tracking-widest text-brand-accent">
          Fiche médicament
        </div>
        <div className="mt-1 text-[13px] font-bold leading-tight text-text-primary">{med.nom}</div>
        {med.forme && (
          <div className="font-mono text-[10px] text-text-secondary">{med.forme}</div>
        )}
        <div className="mt-2">
          <StatusBadge value={statut} />
        </div>
      </div>

      {/* Stock */}
      <div className="border-b border-brand-border p-3">
        <div className="mb-2 font-mono text-[7px] uppercase tracking-widest text-text-secondary">
          Stock
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { label: 'En stock', value: stock, colored: true },
            { label: 'Seuil alerte', value: seuil, colored: false },
            { label: 'Prix Labo', value: `${prixLabo.toLocaleString('fr-FR')} Ar`, colored: false },
            { label: 'Prix CMMI', value: `${prixCmmi.toLocaleString('fr-FR')} Ar`, colored: false, cyan: true },
          ].map(({ label, value, colored, cyan }) => (
            <div key={label} className="rounded-md border border-brand-border bg-brand-bg p-2">
              <div className="font-mono text-[7px] text-text-secondary">{label}</div>
              <div
                className={cn(
                  'mt-0.5 font-mono text-[13px] font-bold',
                  colored
                    ? statut === 'rupture'
                      ? 'text-rose-400'
                      : statut === 'alerte'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                    : cyan
                    ? 'text-brand-accent'
                    : 'text-text-primary'
                )}
              >
                {value}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 rounded-md border border-brand-border bg-brand-bg p-2">
          <div className="font-mono text-[7px] text-text-secondary">Marge brute</div>
          <div className="mt-0.5 font-mono text-base font-bold text-purple-400">{marge}%</div>
        </div>
      </div>

      {/* Historique ventes */}
      <div className="border-b border-brand-border p-3">
        <div className="mb-2 font-mono text-[7px] uppercase tracking-widest text-text-secondary">
          Ventes historiques
        </div>
        {barData.length > 0 ? (
          <MiniBarChart data={barData} height={36} />
        ) : (
          <div className="py-2 text-center font-mono text-[9px] text-text-secondary opacity-50">
            Aucune vente
          </div>
        )}
        <div className="mt-2 flex justify-between">
          <div>
            <div className="font-mono text-[7px] text-text-secondary">Total vendu</div>
            <div className="font-mono text-[13px] font-bold text-brand-accent">{ar(totalVendu)}</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-[7px] text-text-secondary">Qtés total</div>
            <div className="font-mono text-[13px] font-bold text-emerald-400">{totalQte}</div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-3">
        <div className="flex flex-col gap-1.5">
          {[
            { label: 'Ajuster stock', accent: true },
            { label: 'Voir ordonnances', accent: false },
            { label: 'Historique complet', accent: false },
          ].map(({ label, accent }) => (
            <button
              key={label}
              type="button"
              className={cn(
                'w-full rounded-md border px-3 py-1.5 font-mono text-[9px] font-bold uppercase tracking-widest transition-all',
                accent
                  ? 'border-brand-accent bg-brand-accent/10 text-brand-accent hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]'
                  : 'border-brand-border text-text-secondary hover:border-brand-accent/30 hover:text-brand-accent'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/pages/pharmacie/RightPanel.tsx
git commit -m "feat(pharmacie): add RightPanel component"
```

---

## Task 7 : Composant LeftSidebar

**Fichiers :**
- Créer : `src/pages/pharmacie/LeftSidebar.tsx`

- [ ] **Créer `src/pages/pharmacie/LeftSidebar.tsx`**

```typescript
import { Purchase } from '../../types/clinic';
import { Medicament } from '../../types/clinic';

type Tab = 'ventes' | 'stock' | 'achats';

type Props = {
  tab: Tab;
  // Ventes
  dates?: string[];
  selDate?: string;
  onDate?: (d: string) => void;
  // Stock
  stockFilter?: string;
  onStockFilter?: (f: string) => void;
  medicaments?: Medicament[];
  // Achats
  dateFrom?: string;
  dateTo?: string;
  onDateFrom?: (d: string) => void;
  onDateTo?: (d: string) => void;
  purchases?: Purchase[];
};

const fmt = (d: string) => {
  const [, m, j] = d.split('-');
  return `${j}/${m}`;
};

const ar = (n: number) =>
  Number.isFinite(n) && n > 0
    ? `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar`
    : '—';

export const LeftSidebar = ({
  tab,
  dates = [],
  selDate,
  onDate,
  stockFilter = 'tous',
  onStockFilter,
  medicaments = [],
  dateFrom = '',
  dateTo = '',
  onDateFrom,
  onDateTo,
  purchases = [],
}: Props) => {
  if (tab === 'stock') {
    const ruptures = medicaments.filter(
      (m) => (m.stock_disponible ?? m.stock_actuel ?? 0) <= 0
    ).length;
    const alertes = medicaments.filter((m) => {
      const s = m.stock_disponible ?? m.stock_actuel ?? 0;
      return s > 0 && s <= (m.seuil_alerte_unites ?? 0);
    }).length;
    const valeurTotale = medicaments.reduce(
      (s, m) => s + (m.stock_disponible ?? m.stock_actuel ?? 0) * (m.prix_achat_reference ?? 0),
      0
    );

    return (
      <div className="flex w-48 shrink-0 flex-col border-r border-brand-border bg-brand-secondary">
        <div className="border-b border-brand-border p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-brand-accent">
            État du stock
          </div>
          <div className="mb-2 rounded-md border border-brand-border bg-brand-bg p-2">
            <div className="font-mono text-[8px] text-text-secondary">Valeur totale</div>
            <div className="font-mono text-base font-bold text-brand-accent">
              {(valeurTotale / 1000).toFixed(0)}K Ar
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-md border border-rose-500/20 bg-rose-500/10 p-2 text-center">
              <div className="font-mono text-lg font-bold text-rose-400">{ruptures}</div>
              <div className="font-mono text-[7px] text-rose-400">Ruptures</div>
            </div>
            <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-2 text-center">
              <div className="font-mono text-lg font-bold text-amber-400">{alertes}</div>
              <div className="font-mono text-[7px] text-amber-400">Alertes</div>
            </div>
          </div>
        </div>
        <div className="p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            Filtres
          </div>
          <select
            className="w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={stockFilter}
            onChange={(e) => onStockFilter?.(e.target.value)}
          >
            <option value="tous">Tous les médicaments</option>
            <option value="alerte">⚠ En alerte</option>
            <option value="rupture">🔴 Rupture</option>
          </select>
        </div>
      </div>
    );
  }

  if (tab === 'achats') {
    const total = purchases.reduce((s, p) => s + (p.montant_total ?? 0), 0);

    return (
      <div className="flex w-48 shrink-0 flex-col border-r border-brand-border bg-brand-secondary">
        <div className="border-b border-brand-border p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-brand-accent">
            Résumé achats
          </div>
          <div className="mb-2 rounded-md border border-brand-border bg-brand-bg p-2">
            <div className="font-mono text-[8px] text-text-secondary">Total 2026</div>
            <div className="font-mono text-base font-bold text-brand-accent">
              {(total / 1000).toFixed(0)}K Ar
            </div>
          </div>
          <div className="rounded-md border border-brand-border bg-brand-bg p-2">
            <div className="font-mono text-[8px] text-text-secondary">Bons d'achat</div>
            <div className="font-mono text-base font-bold text-purple-400">{purchases.length}</div>
          </div>
        </div>
        <div className="p-3">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            Filtres
          </div>
          <input
            type="date"
            className="mb-2 w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={dateFrom}
            onChange={(e) => onDateFrom?.(e.target.value)}
          />
          <input
            type="date"
            className="w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={dateTo}
            onChange={(e) => onDateTo?.(e.target.value)}
          />
        </div>
      </div>
    );
  }

  // Onglet ventes
  return (
    <div className="flex w-48 shrink-0 flex-col border-r border-brand-border bg-brand-secondary">
      <div className="border-b border-brand-border p-3">
        <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-brand-accent">
          Navigation dates
        </div>
        {selDate && (
          <input
            type="date"
            className="mb-2 w-full rounded-md border border-brand-border bg-brand-bg px-2 py-1.5 font-mono text-[10px] text-text-primary outline-none focus:border-brand-accent/50"
            value={selDate}
            onChange={(e) => onDate?.(e.target.value)}
          />
        )}
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => {
              if (!selDate || !dates.length) return;
              const idx = dates.indexOf(selDate);
              if (idx < dates.length - 1) onDate?.(dates[idx + 1]);
            }}
            className="flex-1 rounded border border-brand-border px-2 py-1 font-mono text-[8px] text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            ← Veille
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selDate || !dates.length) return;
              const idx = dates.indexOf(selDate);
              if (idx > 0) onDate?.(dates[idx - 1]);
            }}
            className="flex-1 rounded border border-brand-border px-2 py-1 font-mono text-[8px] text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Lendemain →
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 font-mono text-[7px] uppercase tracking-widest text-text-secondary">
          Journées avec ventes
        </div>
        {dates.map((date) => (
          <button
            key={date}
            type="button"
            onClick={() => onDate?.(date)}
            className="w-full border-l-2 px-3 py-1.5 text-left transition-colors hover:bg-brand-accent/5"
            style={{
              borderLeftColor: selDate === date ? 'rgb(0,242,255)' : 'transparent',
              background: selDate === date ? 'rgba(0,242,255,0.07)' : 'transparent',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="font-mono text-[11px] font-bold"
                style={{ color: selDate === date ? '#00f2ff' : undefined }}
              >
                {fmt(date)}
              </span>
            </div>
          </button>
        ))}
      </div>

      <div className="border-t border-brand-border p-3">
        <div className="font-mono text-[8px] text-text-secondary">↻ source: ventes réelles</div>
      </div>
    </div>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/pages/pharmacie/LeftSidebar.tsx
git commit -m "feat(pharmacie): add LeftSidebar component"
```

---

## Task 8 : Composant VueVentes

**Fichiers :**
- Créer : `src/pages/pharmacie/VueVentes.tsx`

- [ ] **Créer `src/pages/pharmacie/VueVentes.tsx`**

```typescript
import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../../services/api.service';
import { VenteJourLigne } from '../../types/clinic';
import { MetricCard } from '../../components/ui/MetricCard';
import { cn } from '../../lib/utils';
import { Package, DollarSign, AlertTriangle, Activity } from 'lucide-react';

type Props = {
  date: string;
  selMed: string | null;
  onMed: (nom: string) => void;
};

const ar = (n: number) =>
  Number.isFinite(n) && n > 0
    ? `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar`
    : '—';

const COLS = 'grid-cols-[2fr_1fr_0.8fr_0.8fr_0.8fr_1fr_1fr_0.8fr]';

const HEADERS = [
  'Médicament',
  'Forme / Posologie',
  'Stock init.',
  'Sortie',
  'Restant',
  'Prix Labo',
  'Prix CMMI',
  'Vendu (Ar)',
];

export const VueVentes = ({ date, selMed, onMed }: Props) => {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['ventes-jour', date],
    queryFn: () => clinicApi.getVentesJour(date),
    enabled: !!date,
    staleTime: 30_000,
  });

  const totalMontant = rows.reduce((s, r) => s + r.montant, 0);
  const nbVendus = rows.filter((r) => r.qte_vendu > 0).length;
  const dividendes = Math.round(totalMontant * 0.206);
  const alertes = rows.filter((r) => r.restant <= 1).length;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Métriques */}
      <div className="flex shrink-0 gap-2 border-b border-brand-border p-3">
        <MetricCard icon={DollarSign} label="Total vendu jour" value={ar(totalMontant)} tone="cyan" />
        <MetricCard icon={Package} label="Médicaments vendus" value={`${nbVendus} / ${rows.length}`} tone="emerald" />
        <MetricCard icon={Activity} label="Dividendes estimés" value={ar(dividendes)} tone="blue" />
        <MetricCard icon={AlertTriangle} label="Stock alertes" value={alertes} tone="amber" />
      </div>

      {/* En-tête tableau */}
      <div
        className={cn('grid shrink-0 border-b border-brand-border bg-black/40 px-3 py-1.5', COLS)}
      >
        {HEADERS.map((h) => (
          <span key={h} className="font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            {h}
          </span>
        ))}
      </div>

      {/* Lignes */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex h-full items-center justify-center font-mono text-[10px] text-text-secondary">
            Chargement…
          </div>
        )}
        {!isLoading && rows.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 opacity-40">
            <span className="text-3xl">💊</span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-text-secondary">
              Aucune vente ce jour
            </span>
          </div>
        )}
        {rows.map((r: VenteJourLigne) => {
          const isAlerte = r.restant <= 1;
          const isVendu = r.qte_vendu > 0;
          const isSel = selMed === r.nom;
          return (
            <div
              key={r.nom}
              onClick={() => onMed(r.nom)}
              className={cn(
                'grid cursor-pointer border-b border-white/[0.04] px-3 py-2 transition-colors hover:bg-brand-accent/[0.04]',
                COLS,
                isSel && 'bg-brand-accent/[0.07]'
              )}
              style={{
                borderLeft: `3px solid ${
                  isAlerte ? '#ef4444' : isVendu ? '#10b981' : 'rgba(30,41,59,1)'
                }`,
              }}
            >
              <div>
                <div className={cn('font-semibold text-[12px]', isSel ? 'text-brand-accent' : 'text-text-primary')}>
                  {r.nom}
                </div>
                <div className="font-mono text-[9px] text-text-secondary">{r.unite}</div>
              </div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {r.forme} · {r.posologie}
              </div>
              <div className="self-center font-mono text-[12px] font-medium text-text-primary">
                {r.stock_init}
              </div>
              <div
                className={cn(
                  'self-center font-mono text-[12px] font-medium',
                  r.sortie > 0 ? 'text-amber-400' : 'text-text-secondary'
                )}
              >
                {r.sortie}
              </div>
              <div
                className={cn(
                  'self-center font-mono text-[12px] font-bold',
                  r.restant <= 0
                    ? 'text-rose-400'
                    : r.restant <= 1
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                )}
              >
                {r.restant}
              </div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {r.prix_labo.toLocaleString('fr-FR')} Ar
              </div>
              <div className="self-center font-mono text-[10px] text-brand-accent">
                {r.prix_cmmi.toLocaleString('fr-FR')} Ar
              </div>
              <div
                className={cn(
                  'self-center font-mono text-[12px] font-bold',
                  r.montant > 0 ? 'text-brand-accent' : 'text-text-secondary'
                )}
              >
                {r.montant > 0 ? r.montant.toLocaleString('fr-FR') : '—'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-between border-t border-brand-border bg-brand-secondary px-3 py-2">
        <span className="font-mono text-[8px] text-text-secondary">
          {rows.length} médicaments · {date}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded border border-brand-border px-3 py-1 font-mono text-[8px] uppercase text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Exporter
          </button>
          <button
            type="button"
            className="rounded border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[8px] uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]"
          >
            + Nouvelle vente
          </button>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/pages/pharmacie/VueVentes.tsx
git commit -m "feat(pharmacie): add VueVentes component"
```

---

## Task 9 : Composant VueStock

**Fichiers :**
- Créer : `src/pages/pharmacie/VueStock.tsx`

- [ ] **Créer `src/pages/pharmacie/VueStock.tsx`**

```typescript
import { Medicament } from '../../types/clinic';
import { MetricCard } from '../../components/ui/MetricCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { cn } from '../../lib/utils';
import { Package, AlertTriangle, Gem, CircleX } from 'lucide-react';

type Props = {
  medicaments: Medicament[];
  stockFilter: string;
  selMed: string | null;
  onMed: (nom: string) => void;
};

const COLS = 'grid-cols-[2fr_1.2fr_0.8fr_0.8fr_1fr_1fr_0.8fr]';
const HEADERS = ['Médicament', 'Forme', 'Stock actuel', 'Seuil alerte', 'Prix Labo', 'Prix CMMI', 'Statut'];

const getStatut = (m: Medicament): 'rupture' | 'alerte' | 'ok' => {
  const stock = m.stock_disponible ?? m.stock_actuel ?? 0;
  if (stock <= 0) return 'rupture';
  if (stock <= (m.seuil_alerte_unites ?? 0)) return 'alerte';
  return 'ok';
};

// Mapping vers les valeurs reconnues par StatusBadge (toneMap dans StatusBadge.tsx)
const STATUT_BADGE: Record<string, string> = {
  rupture: 'critique',
  alerte: 'warning',
  ok: 'created',
};

export const VueStock = ({ medicaments, stockFilter, selMed, onMed }: Props) => {
  const filtered = medicaments.filter((m) => {
    const s = getStatut(m);
    if (stockFilter === 'rupture') return s === 'rupture';
    if (stockFilter === 'alerte') return s !== 'ok';
    return true;
  });

  const nbOk = medicaments.filter((m) => (m.stock_disponible ?? m.stock_actuel ?? 0) > 0).length;
  const nbAlerte = medicaments.filter((m) => getStatut(m) !== 'ok').length;
  const nbRupture = medicaments.filter((m) => getStatut(m) === 'rupture').length;
  const valeurTotale = medicaments.reduce(
    (s, m) => s + (m.stock_disponible ?? m.stock_actuel ?? 0) * (m.prix_achat_reference ?? 0),
    0
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Métriques */}
      <div className="flex shrink-0 gap-2 border-b border-brand-border p-3">
        <MetricCard icon={Package} label="En stock" value={nbOk} tone="emerald" />
        <MetricCard icon={AlertTriangle} label="Alerte / rupture" value={nbAlerte} tone="amber" />
        <MetricCard icon={Gem} label="Valeur totale" value={`${(valeurTotale / 1000).toFixed(0)}K Ar`} tone="cyan" />
        <MetricCard icon={CircleX} label="Ruptures" value={nbRupture} tone="rose" />
      </div>

      {/* En-tête tableau */}
      <div className={cn('grid shrink-0 border-b border-brand-border bg-black/40 px-3 py-1.5', COLS)}>
        {HEADERS.map((h) => (
          <span key={h} className="font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            {h}
          </span>
        ))}
      </div>

      {/* Lignes */}
      <div className="flex-1 overflow-y-auto">
        {filtered.map((m) => {
          const statut = getStatut(m);
          const stock = m.stock_disponible ?? m.stock_actuel ?? 0;
          const seuil = m.seuil_alerte_unites ?? 0;
          const pct = Math.min(100, (stock / Math.max(seuil * 3, 1)) * 100);
          const isSel = selMed === m.nom;

          return (
            <div
              key={m.id}
              onClick={() => onMed(m.nom)}
              className={cn(
                'grid cursor-pointer border-b border-white/[0.04] px-3 py-2 transition-colors hover:bg-brand-accent/[0.04]',
                COLS,
                isSel && 'bg-brand-accent/[0.07]'
              )}
              style={{
                borderLeft: `3px solid ${
                  statut === 'rupture' ? '#ef4444' : statut === 'alerte' ? '#f59e0b' : '#10b981'
                }`,
              }}
            >
              <div>
                <div className={cn('text-[12px] font-semibold', isSel ? 'text-brand-accent' : 'text-text-primary')}>
                  {m.nom}
                </div>
                <div className="mt-1 h-1 rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${pct}%`,
                      background:
                        statut === 'rupture' ? '#ef4444' : statut === 'alerte' ? '#f59e0b' : '#10b981',
                    }}
                  />
                </div>
              </div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {m.forme ?? '—'}
              </div>
              <div
                className={cn(
                  'self-center font-mono text-sm font-bold',
                  statut === 'rupture'
                    ? 'text-rose-400'
                    : statut === 'alerte'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                )}
              >
                {stock}
              </div>
              <div className="self-center font-mono text-[12px] text-text-secondary">{seuil}</div>
              <div className="self-center font-mono text-[10px] text-text-secondary">
                {(m.prix_achat_reference ?? 0).toLocaleString('fr-FR')} Ar
              </div>
              <div className="self-center font-mono text-[10px] text-brand-accent">
                {(m.prix_vente_defaut ?? 0).toLocaleString('fr-FR')} Ar
              </div>
              <div className="self-center">
                <StatusBadge value={STATUT_BADGE[statut]} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-between border-t border-brand-border bg-brand-secondary px-3 py-2">
        <span className="font-mono text-[8px] text-text-secondary">
          {filtered.length} médicaments · dernier sync {new Date().toLocaleDateString('fr-FR')}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded border border-brand-border px-3 py-1 font-mono text-[8px] uppercase text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Exporter CSV
          </button>
          <button
            type="button"
            className="rounded border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[8px] uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]"
          >
            + Ajuster stock
          </button>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/pages/pharmacie/VueStock.tsx
git commit -m "feat(pharmacie): add VueStock component"
```

---

## Task 10 : Composant VueAchats

**Fichiers :**
- Créer : `src/pages/pharmacie/VueAchats.tsx`

- [ ] **Créer `src/pages/pharmacie/VueAchats.tsx`**

```typescript
import { useState } from 'react';
import { Purchase } from '../../types/clinic';
import { MetricCard } from '../../components/ui/MetricCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MiniBarChart } from './MiniBarChart';
import { cn } from '../../lib/utils';
import { ShoppingCart, ClipboardList, BarChart2, Calendar } from 'lucide-react';

type Props = {
  purchases: Purchase[];
  isLoading: boolean;
};

const COLS = 'grid-cols-[1fr_1.5fr_0.8fr_1fr_0.8fr]';
const HEADERS = ['Date', "Code bon", 'Nb articles', 'Montant total', 'Statut'];

const ar = (n: number) =>
  Number.isFinite(n) ? `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar` : '0 Ar';

export const VueAchats = ({ purchases, isLoading }: Props) => {
  const [selId, setSelId] = useState<number | null>(null);

  const total = purchases.reduce((s, p) => s + (p.montant_total ?? 0), 0);
  const moy = purchases.length > 0 ? Math.round(total / purchases.length) : 0;
  const lastPurchase = purchases.at(-1);
  const barData = purchases.map((p) => p.montant_total ?? 0);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Métriques */}
      <div className="flex shrink-0 gap-2 border-b border-brand-border p-3">
        <MetricCard icon={ShoppingCart} label="Total achats" value={`${(total / 1000).toFixed(0)}K Ar`} tone="cyan" />
        <MetricCard icon={ClipboardList} label="Bons d'achat" value={purchases.length} tone="blue" />
        <MetricCard icon={BarChart2} label="Moy. par bon" value={`${(moy / 1000).toFixed(0)}K Ar`} tone="emerald" />
        <MetricCard
          icon={Calendar}
          label="Dernier achat"
          value={lastPurchase ? new Date(lastPurchase.date_achat).toLocaleDateString('fr-FR') : '—'}
          tone="amber"
        />
      </div>

      {/* Mini bar chart */}
      {barData.length > 0 && (
        <div className="shrink-0 border-b border-brand-border px-3 py-2">
          <div className="mb-2 font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            Volume achats par bon
          </div>
          <MiniBarChart data={barData} color="#a78bfa" height={48} />
          <div className="mt-1 flex justify-between">
            {purchases.map((p) => (
              <span key={p.id} className="font-mono text-[7px] text-text-secondary">
                {new Date(p.date_commande ?? p.created_at).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                })}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* En-tête tableau */}
      <div className={cn('grid shrink-0 border-b border-brand-border bg-black/40 px-3 py-1.5', COLS)}>
        {HEADERS.map((h) => (
          <span key={h} className="font-mono text-[8px] uppercase tracking-widest text-text-secondary">
            {h}
          </span>
        ))}
      </div>

      {/* Lignes */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex h-full items-center justify-center font-mono text-[10px] text-text-secondary">
            Chargement…
          </div>
        )}
        {purchases.map((p) => (
          <div
            key={p.id}
            onClick={() => setSelId(p.id)}
            className={cn(
              'grid cursor-pointer border-b border-white/[0.04] px-3 py-2.5 transition-colors hover:bg-brand-accent/[0.04]',
              COLS,
              selId === p.id && 'bg-brand-accent/[0.05]'
            )}
            style={{
              borderLeft: `3px solid ${selId === p.id ? '#00f2ff' : '#a78bfa'}`,
            }}
          >
            <div className="self-center font-mono text-[11px] font-semibold text-text-primary">
              {new Date(p.date_achat).toLocaleDateString('fr-FR')}
            </div>
            <div className="self-center font-mono text-[10px] text-text-secondary">
              {p.reference_document ?? `BON-${p.id}`}
            </div>
            <div className="self-center font-mono text-[12px] font-bold text-purple-400">
              {p.lignes_count ?? '—'}
            </div>
            <div className="self-center font-mono text-[12px] font-bold text-brand-accent">
              {ar(p.montant_total ?? 0)}
            </div>
            <div className="self-center">
              <StatusBadge value={p.statut} />
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-between border-t border-brand-border bg-brand-secondary px-3 py-2">
        <span className="font-mono text-[8px] text-text-secondary">
          {purchases.length} bons
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded border border-brand-border px-3 py-1 font-mono text-[8px] uppercase text-text-secondary transition-colors hover:border-brand-accent/30 hover:text-brand-accent"
          >
            Voir détail
          </button>
          <button
            type="button"
            className="rounded border border-brand-accent bg-brand-accent/10 px-3 py-1 font-mono text-[8px] uppercase text-brand-accent transition-all hover:shadow-[0_0_12px_rgba(0,242,255,0.2)]"
          >
            + Nouveau bon
          </button>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/pages/pharmacie/VueAchats.tsx
git commit -m "feat(pharmacie): add VueAchats component"
```

---

## Task 11 : Page Pharmacie.tsx (assemblage)

**Fichiers :**
- Créer : `src/pages/Pharmacie.tsx`

- [ ] **Créer `src/pages/Pharmacie.tsx`**

```typescript
import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../services/api.service';
import { LeftSidebar } from './pharmacie/LeftSidebar';
import { VueVentes } from './pharmacie/VueVentes';
import { VueStock } from './pharmacie/VueStock';
import { VueAchats } from './pharmacie/VueAchats';
import { RightPanel } from './pharmacie/RightPanel';

type Tab = 'ventes' | 'stock' | 'achats';

export const Pharmacie = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = (searchParams.get('tab') ?? 'ventes') as Tab;

  const [selMed, setSelMed] = useState<string | null>(null);
  const [stockFilter, setStockFilter] = useState('tous');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const handleMed = (nom: string) =>
    setSelMed((prev) => (prev === nom ? null : nom));

  const handleTab = (t: Tab) => {
    setSearchParams({ tab: t });
    setSelMed(null);
  };

  // Données partagées
  const { data: medicaments = [] } = useQuery({
    queryKey: ['medicaments'],
    queryFn: () => clinicApi.getMedicaments(),
    staleTime: 60_000,
  });

  // Onglet Ventes
  const { data: dates = [] } = useQuery({
    queryKey: ['ventes-dates'],
    queryFn: () => clinicApi.getVentesDatesList(),
    enabled: tab === 'ventes',
    staleTime: 60_000,
  });
  const [selDate, setSelDate] = useState<string>('');
  const activeDate = selDate || dates[0] || '';

  // Onglet Achats
  const purchasesParams = useMemo(
    () => ({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }),
    [dateFrom, dateTo]
  );
  const { data: purchases = [], isLoading: purchasesLoading } = useQuery({
    queryKey: ['purchases', purchasesParams],
    queryFn: () => clinicApi.getPurchases(purchasesParams),
    enabled: tab === 'achats',
    staleTime: 60_000,
  });

  return (
    <div
      className="flex flex-1 overflow-hidden"
      style={{
        backgroundImage: 'radial-gradient(rgba(0,242,255,0.02) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Sidebar gauche */}
      <LeftSidebar
        tab={tab}
        dates={dates}
        selDate={activeDate}
        onDate={(d) => { setSelDate(d); setSelMed(null); }}
        stockFilter={stockFilter}
        onStockFilter={setStockFilter}
        medicaments={medicaments}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFrom={setDateFrom}
        onDateTo={setDateTo}
        purchases={purchases}
      />

      {/* Vue principale */}
      {tab === 'ventes' && (
        <VueVentes date={activeDate} selMed={selMed} onMed={handleMed} />
      )}
      {tab === 'stock' && (
        <VueStock
          medicaments={medicaments}
          stockFilter={stockFilter}
          selMed={selMed}
          onMed={handleMed}
        />
      )}
      {tab === 'achats' && (
        <VueAchats purchases={purchases} isLoading={purchasesLoading} />
      )}

      {/* Panneau détail (ventes + stock uniquement) */}
      {tab !== 'achats' && (
        <RightPanel selMed={selMed} medicaments={medicaments} />
      )}
    </div>
  );
};
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Commit**

```bash
git add src/pages/Pharmacie.tsx src/pages/pharmacie/
git commit -m "feat(pharmacie): assemble Pharmacie page with all tabs"
```

---

## Task 12 : Routing, navigation, i18n

**Fichiers :**
- Modifier : `src/App.tsx`
- Modifier : `src/components/shell/Sidebar.tsx`
- Modifier : `src/components/shell/LanguageProvider.tsx`

- [ ] **Dans `src/App.tsx` : ajouter l'import et la route `/pharmacie`**

Ajouter l'import avec les autres imports de pages :
```typescript
import { Pharmacie } from './pages/Pharmacie';
```

Ajouter la route dans le bloc `<Routes>` (section `nav_medical`) :
```tsx
<Route path="/pharmacie" element={<Pharmacie />} />
```

- [ ] **Dans `src/components/shell/Sidebar.tsx` : remplacer les 3 entrées par une seule**

Dans le tableau `nav_medical.items`, remplacer :
```typescript
{ nameKey: 'medicaments', path: '/medicaments', icon: Pill },
{ nameKey: 'stock_nav', path: '/stock', icon: Package },
{ nameKey: 'sales', path: '/sales', icon: ShoppingCart },
{ nameKey: 'deliveries', path: '/deliveries', icon: PackagePlus },
```

par :
```typescript
{ nameKey: 'medicaments', path: '/medicaments', icon: Pill },
{ nameKey: 'pharmacie', path: '/pharmacie', icon: Pill },
{ nameKey: 'deliveries', path: '/deliveries', icon: PackagePlus },
```

- [ ] **Dans `src/components/shell/LanguageProvider.tsx` : ajouter la clé `pharmacie`**

Chercher les blocs de traductions FR et EN et ajouter :
```typescript
// Dans le bloc FR
pharmacie: 'Pharmacie',
// Dans le bloc EN
pharmacie: 'Pharmacy',
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

- [ ] **Tester dans le navigateur** : naviguer vers `/pharmacie`, vérifier les 3 onglets, la Topbar contextuelle, et le panneau détail.

- [ ] **Commit**

```bash
git add src/App.tsx src/components/shell/Sidebar.tsx src/components/shell/LanguageProvider.tsx
git commit -m "feat(pharmacie): wire routing, sidebar nav, and i18n keys"
```

---

## Task 13 : Nettoyage — suppression des anciennes pages

**Fichiers :**
- Supprimer : `src/pages/Sales.tsx`
- Supprimer : `src/pages/Stock.tsx`
- Supprimer : `src/pages/Purchases.tsx`
- Modifier : `src/App.tsx` — retirer les imports et routes des 3 pages supprimées

⚠️ Ne faire ce task qu'après validation visuelle complète de la page Pharmacie.

- [ ] **Supprimer les fichiers**

```bash
rm src/pages/Sales.tsx src/pages/Stock.tsx src/pages/Purchases.tsx
```

- [ ] **Dans `src/App.tsx` : retirer les imports et routes de Sales, Stock, Purchases**

Supprimer les lignes :
```typescript
import { Sales } from './pages/Sales';
import { Stock } from './pages/Stock';
import { Purchases } from './pages/Purchases';
```

Supprimer les routes :
```tsx
<Route path="/sales" element={<Sales />} />
<Route path="/stock" element={<Stock />} />
<Route path="/purchases" element={<Purchases />} />
```

- [ ] **Vérifier la compilation**

```bash
npm run lint
```

Attendu : aucune erreur (les imports supprimés ne sont plus référencés nulle part).

- [ ] **Commit final**

```bash
git add -A
git commit -m "feat(pharmacie): remove Sales, Stock, Purchases pages — replaced by unified Pharmacie"
```

---

## Récapitulatif des commits attendus

1. `feat(pharmacie): add VenteJourLigne and VenteMedicamentHistorique types`
2. `feat(pharmacie): add ventes-jour and ventes-medicament endpoints`
3. `feat(pharmacie): add getVentesJour, getVentesDatesList, getVentesMedicament to api service`
4. `feat(topbar): restore original design + pharmacie contextual slot`
5. `feat(pharmacie): add MiniBarChart component`
6. `feat(pharmacie): add RightPanel component`
7. `feat(pharmacie): add LeftSidebar component`
8. `feat(pharmacie): add VueVentes component`
9. `feat(pharmacie): add VueStock component`
10. `feat(pharmacie): add VueAchats component`
11. `feat(pharmacie): assemble Pharmacie page with all tabs`
12. `feat(pharmacie): wire routing, sidebar nav, and i18n keys`
13. `feat(pharmacie): remove Sales, Stock, Purchases pages — replaced by unified Pharmacie`

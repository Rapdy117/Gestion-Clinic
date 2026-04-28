# Billing — Circuit de visite & Refonte de la page — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Câbler le circuit automatique visite→facture et refondre la page Billing en vue visit-centric avec recherche multi-critères.

**Architecture:** Trois helpers idempotents dans `server.ts` (`createVisitInvoice`, `injectConsultationLines`, `injectDelivranceLines`) sont appelés en cascade depuis les endpoints existants. Un nouveau endpoint `GET /api/visits/billing` alimente une page Billing entièrement refondue autour des visites du jour. Les extensions terrain (reçu, annulation, clôture caisse) complètent le circuit.

**Tech Stack:** Node.js / Express / better-sqlite3 (backend), React / TanStack Query / Tailwind CSS (frontend), TypeScript.

**Spec:** `docs/superpowers/specs/2026-04-28-billing-circuit-visite-design.md`

---

## Fichiers modifiés

| Fichier | Action | Responsabilité |
|---|---|---|
| `server.ts` | Modifier | Helpers + triggers + nouveaux endpoints billing + reçu + annulation + clôture caisse |
| `src/types/clinic.ts` | Modifier | Ajouter `VisitBillingRow`, mettre à jour `InvoiceItem.type_ligne` |
| `src/services/api.service.ts` | Modifier | Ajouter `getVisitsBilling`, `annulerFacture`, `getClotureCaisse`, `postClotureCaisse`, `getRecuPaiement` |
| `src/pages/Billing.tsx` | Réécrire | Vue visit-centric complète |

---

## Phase 1 — Backend : helpers de circuit

### Task 1 : Helpers `createVisitInvoice`, `injectConsultationLines`, `injectDelivranceLines`

**Fichiers :**
- Modifier : `server.ts` — ajouter après la fonction `recalculateInvoiceTotals` (≈ ligne 1285)

- [ ] **Step 1 : Localiser le point d'insertion dans server.ts**

Chercher la ligne qui commence par `const recalculateInvoiceTotals`. Les trois helpers s'ajoutent immédiatement après le corps de cette fonction, avant `const buildInvoiceDetail`.

- [ ] **Step 2 : Ajouter `createVisitInvoice`**

```typescript
const createVisitInvoice = (visitId: number, patientId: number, operatorId: number): number => {
  const existing = db.prepare('SELECT id FROM factures WHERE visit_id = ?').get(visitId) as any;
  if (existing) return existing.id;

  const fraisSetting = db.prepare("SELECT value FROM clinic_settings WHERE key = 'frais_admission'").get() as any;
  const fraisAmount = fraisSetting ? Number(fraisSetting.value) : 0;

  const result = db.prepare(`
    INSERT INTO factures (code_facture, patient_id, visit_id, statut, remise, montant_total_brut, montant_total_net, notes, date_facture, created_by, updated_by)
    VALUES (?, ?, ?, 'brouillon', 0, 0, 0, ?, CURRENT_TIMESTAMP, ?, ?)
  `).run(`FAC-${Date.now()}`, patientId, visitId, `Facture visite #${visitId}`, operatorId, operatorId);

  const factureId = Number(result.lastInsertRowid);

  if (fraisAmount > 0) {
    db.prepare(`
      INSERT INTO facture_items (facture_id, type_ligne, description, quantite, prix_unitaire, montant_ligne)
      VALUES (?, 'manuel', 'Frais d''admission', 1, ?, ?)
    `).run(factureId, fraisAmount, fraisAmount);
    recalculateInvoiceTotals(factureId);
  }

  logAudit('factures', factureId, 'CREATE', null, { visit_id: visitId }, 'INVOICE_CREATE_FROM_VISIT', operatorId);
  return factureId;
};
```

- [ ] **Step 3 : Ajouter `injectConsultationLines`**

```typescript
const injectConsultationLines = (consultationId: number, operatorId: number): void => {
  const consultation = db.prepare('SELECT * FROM consultations WHERE id = ?').get(consultationId) as any;
  if (!consultation?.visit_id) return;

  const visitId = consultation.visit_id;
  const existing = db.prepare('SELECT id FROM factures WHERE visit_id = ?').get(visitId) as any;
  const factureId = existing ? existing.id : createVisitInvoice(visitId, consultation.patient_id, operatorId);

  const forfaitSetting = db.prepare("SELECT value FROM clinic_settings WHERE key = 'forfait_consultation'").get() as any;
  const forfait = forfaitSetting ? Number(forfaitSetting.value) : 0;

  if (forfait > 0) {
    const forfaitExists = db.prepare(
      "SELECT id FROM facture_items WHERE facture_id = ? AND reference_type = 'consultation_forfait' AND reference_id = ?"
    ).get(factureId, consultationId);
    if (!forfaitExists) {
      db.prepare(`
        INSERT INTO facture_items (facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne)
        VALUES (?, 'acte', 'consultation_forfait', ?, 'Forfait consultation', 1, ?, ?)
      `).run(factureId, consultationId, forfait, forfait);
    }
  }

  const actes = db.prepare(`
    SELECT ca.*, a.nom as acte_nom
    FROM consultation_actes ca
    JOIN actes a ON a.id = ca.acte_id
    WHERE ca.consultation_id = ?
  `).all(consultationId) as any[];

  for (const acte of actes) {
    const exists = db.prepare(
      "SELECT id FROM facture_items WHERE facture_id = ? AND reference_type = 'consultation_acte' AND reference_id = ?"
    ).get(factureId, acte.id);
    if (!exists) {
      db.prepare(`
        INSERT INTO facture_items (facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne)
        VALUES (?, 'acte', 'consultation_acte', ?, ?, ?, ?, ?)
      `).run(factureId, acte.id, acte.acte_nom, acte.quantite, acte.prix_unitaire, acte.montant_total);
    }
  }

  recalculateInvoiceTotals(factureId);
};
```

- [ ] **Step 4 : Ajouter `injectDelivranceLines`**

```typescript
const injectDelivranceLines = (delivranceId: number, operatorId: number): void => {
  const delivrance = db.prepare('SELECT * FROM delivrances WHERE id = ?').get(delivranceId) as any;
  if (!delivrance?.visit_id) return;

  const visitId = delivrance.visit_id;
  const existing = db.prepare('SELECT id FROM factures WHERE visit_id = ?').get(visitId) as any;
  const factureId = existing ? existing.id : createVisitInvoice(visitId, delivrance.patient_id, operatorId);

  const items = db.prepare(`
    SELECT di.*, m.nom as medicament_nom, m.prix_vente_defaut
    FROM delivrance_items di
    JOIN medicaments m ON m.id = di.medicament_id
    WHERE di.delivrance_id = ?
  `).all(delivranceId) as any[];

  for (const item of items) {
    const exists = db.prepare(
      "SELECT id FROM facture_items WHERE facture_id = ? AND reference_type = 'delivrance_item' AND reference_id = ?"
    ).get(factureId, item.id);
    if (!exists) {
      const prixUnitaire = Number(item.quantite) > 0
        ? Number(item.montant_ligne) / Number(item.quantite)
        : Number(item.prix_vente_defaut || 0);
      db.prepare(`
        INSERT INTO facture_items (facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne)
        VALUES (?, 'medicament', 'delivrance_item', ?, ?, ?, ?, ?)
      `).run(factureId, item.id, item.medicament_nom, item.quantite, prixUnitaire, item.montant_ligne);
    }
  }

  recalculateInvoiceTotals(factureId);
};
```

- [ ] **Step 5 : Vérifier la compilation**

```bash
npm run lint
```
Attendu : 0 erreur TypeScript.

- [ ] **Step 6 : Commit**

```bash
git add server.ts
git commit -m "feat(billing): add createVisitInvoice, injectConsultationLines, injectDelivranceLines helpers"
```

---

### Task 2 : Trigger POST /api/visits → createVisitInvoice

**Fichiers :**
- Modifier : `server.ts` — bloc `app.post('/api/visits', ...)` (≈ ligne 2407)

- [ ] **Step 1 : Ajouter l'appel à createVisitInvoice après l'insertion de la visite**

Trouver la ligne `const visitId = Number(result.lastInsertRowid);` dans `app.post('/api/visits', ...)`.
Ajouter immédiatement après :

```typescript
      const visitId = Number(result.lastInsertRowid);
      createVisitInvoice(visitId, Number(patient_id), operator.id);  // <-- ajouter cette ligne
      if (accueil?.id) createServiceTicket(visitId, accueil.id, operator.id, null, 'Admission accueil');
```

- [ ] **Step 2 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 3 : Tester manuellement**

Démarrer le serveur (`npm run dev`), créer une nouvelle visite depuis la page Admissions. Vérifier en base que la table `factures` contient une entrée avec le `visit_id` correspondant et `statut = 'brouillon'`.

- [ ] **Step 4 : Commit**

```bash
git add server.ts
git commit -m "feat(billing): trigger createVisitInvoice on visit creation"
```

---

### Task 3 : Trigger PUT /api/consultations/:id → injectConsultationLines

**Fichiers :**
- Modifier : `server.ts` — bloc `app.put('/api/consultations/:id', ...)` (chercher `PUT.*consultations/:id` ≈ ligne 3946)

- [ ] **Step 1 : Localiser la validation de consultation dans le PUT handler**

Chercher la ligne où `statut` passe à `'validee'` dans le PUT consultation. Il y a un bloc qui calcule `newStatus`. Trouver le `db.prepare('UPDATE consultations SET ...').run(...)` final.

- [ ] **Step 2 : Ajouter l'appel à injectConsultationLines juste après le UPDATE**

Trouver la section qui enregistre l'audit pour les consultations validées. Ajouter après le `db.prepare('UPDATE consultations...').run(...)` :

```typescript
      // Après le db.prepare('UPDATE consultations SET ...').run(...)
      const updatedStatus = req.body.statut || old.statut;
      if (old.statut !== 'validee' && updatedStatus === 'validee') {
        injectConsultationLines(Number(req.params.id), operator.id);
      }
```

- [ ] **Step 3 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 4 : Tester manuellement**

Créer une consultation avec des actes, la valider. Vérifier dans `facture_items` que les lignes `type_ligne='acte'` apparaissent avec `reference_type='consultation_acte'`.

- [ ] **Step 5 : Commit**

```bash
git add server.ts
git commit -m "feat(billing): trigger injectConsultationLines on consultation validation"
```

---

### Task 4 : Trigger PUT + POST /api/delivrances → injectDelivranceLines

**Fichiers :**
- Modifier : `server.ts` — blocs `app.put('/api/delivrances/:id', ...)` (≈ ligne 3619) et `app.post('/api/delivrances', ...)` (≈ ligne 3581)

- [ ] **Step 1 : Ajouter dans PUT /api/delivrances/:id**

Trouver le bloc :
```typescript
      if (old.statut !== 'validee' && newStatus === 'validee') {
        applyDeliveryStock(Number(req.params.id), operator.id);
      }
```
Ajouter `injectDelivranceLines` juste après `applyDeliveryStock` :
```typescript
      if (old.statut !== 'validee' && newStatus === 'validee') {
        applyDeliveryStock(Number(req.params.id), operator.id);
        injectDelivranceLines(Number(req.params.id), operator.id);  // <-- ajouter
      }
```

- [ ] **Step 2 : Ajouter dans POST /api/delivrances**

Trouver le bloc :
```typescript
      if ((req.body.statut || 'brouillon') === 'validee') {
        applyDeliveryStock(Number(result.lastInsertRowid), operator.id);
      }
```
Ajouter après :
```typescript
      if ((req.body.statut || 'brouillon') === 'validee') {
        applyDeliveryStock(Number(result.lastInsertRowid), operator.id);
        injectDelivranceLines(Number(result.lastInsertRowid), operator.id);  // <-- ajouter
      }
```

- [ ] **Step 3 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 4 : Tester manuellement**

Valider une délivrance liée à une visite. Vérifier dans `facture_items` que des lignes `type_ligne='medicament'` avec `reference_type='delivrance_item'` apparaissent.

- [ ] **Step 5 : Commit**

```bash
git add server.ts
git commit -m "feat(billing): trigger injectDelivranceLines on delivrance validation"
```

---

### Task 5 : Endpoint GET /api/visits/billing

**Fichiers :**
- Modifier : `server.ts` — ajouter AVANT `app.get('/api/visits/:id', ...)` (≈ ligne 2427)

- [ ] **Step 1 : Ajouter l'endpoint GET /api/visits/billing**

```typescript
  app.get('/api/visits/billing', (req, res) => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const dateFrom = (req.query.date_from as string) || (req.query.date as string) || today;
      const dateTo = (req.query.date_to as string) || (req.query.date as string) || today;
      const q = ((req.query.q as string) || '').trim().toLowerCase();
      const statutFacture = (req.query.statut_facture as string) || '';

      const rows = db.prepare(`
        SELECT
          v.id as visit_id,
          v.code_visite,
          v.arrival_at,
          v.departure_at,
          v.statut as statut_visite,
          p.id as patient_id,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          f.id as facture_id,
          f.code_facture,
          f.statut as statut_facture,
          COALESCE(f.montant_total_net, 0) as montant_total_net,
          COALESCE((SELECT SUM(pay.montant) FROM paiements pay WHERE pay.facture_id = f.id), 0) as montant_paye,
          (SELECT COUNT(*) FROM facture_items fi WHERE fi.facture_id = f.id) as nb_lignes
        FROM visites v
        JOIN patients p ON p.id = v.patient_id
        LEFT JOIN factures f ON f.visit_id = v.id
        WHERE DATE(v.arrival_at) BETWEEN ? AND ?
        ORDER BY v.arrival_at DESC
      `).all(dateFrom, dateTo) as any[];

      let filtered = rows;
      if (q) {
        filtered = filtered.filter((r: any) =>
          (r.code_visite || '').toLowerCase().includes(q) ||
          (r.patient_nom || '').toLowerCase().includes(q) ||
          (r.patient_prenom || '').toLowerCase().includes(q) ||
          (r.code_facture || '').toLowerCase().includes(q)
        );
      }
      if (statutFacture) {
        filtered = filtered.filter((r: any) => r.statut_facture === statutFacture);
      }

      res.json(filtered.map((r: any) => ({
        ...r,
        solde_restant: Math.max(Number(r.montant_total_net || 0) - Number(r.montant_paye || 0), 0),
        has_alert: !!r.departure_at && (Number(r.montant_total_net || 0) - Number(r.montant_paye || 0)) > 0,
      })));
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });
```

- [ ] **Step 2 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 3 : Tester l'endpoint**

```bash
curl http://localhost:3000/api/visits/billing
```
Attendu : tableau JSON avec les visites du jour, chacune ayant `visit_id`, `patient_nom`, `facture_id`, `statut_facture`, `solde_restant`.

- [ ] **Step 4 : Commit**

```bash
git add server.ts
git commit -m "feat(billing): add GET /api/visits/billing endpoint"
```

---

## Phase 2 — Types & API service frontend

### Task 6 : Type VisitBillingRow + api.service.ts

**Fichiers :**
- Modifier : `src/types/clinic.ts` — ajouter après l'interface `InvoiceDetail`
- Modifier : `src/services/api.service.ts` — ajouter après `createPayment`

- [ ] **Step 1 : Ajouter le type VisitBillingRow dans clinic.ts**

Ouvrir `src/types/clinic.ts`. Après l'interface `InvoiceDetail` (≈ ligne 708), ajouter :

```typescript
export interface VisitBillingRow {
  visit_id: number;
  code_visite?: string;
  arrival_at: string;
  departure_at?: string | null;
  statut_visite: VisitStatus;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  facture_id?: number | null;
  code_facture?: string | null;
  statut_facture?: Invoice['statut'] | null;
  montant_total_net: number;
  montant_paye: number;
  solde_restant: number;
  nb_lignes: number;
  has_alert: boolean;
}
```

- [ ] **Step 2 : Mettre à jour InvoiceItem.type_ligne pour inclure 'examen'**

Dans `src/types/clinic.ts`, trouver l'interface `InvoiceItem` et mettre à jour :

```typescript
export interface InvoiceItem {
  id: number;
  facture_id: number;
  type_ligne: 'acte' | 'medicament' | 'examen' | 'manuel';
  reference_type?: string | null;
  reference_id?: number | null;
  description: string;
  quantite: number;
  prix_unitaire: number;
  montant_ligne: number;
}
```

- [ ] **Step 3 : Ajouter les méthodes dans api.service.ts**

Ouvrir `src/services/api.service.ts`. Après `createPayment`, ajouter :

```typescript
  getVisitsBilling: async (params?: {
    date?: string;
    date_from?: string;
    date_to?: string;
    q?: string;
    statut_facture?: string;
  }): Promise<VisitBillingRow[]> => {
    const res = await http.get<VisitBillingRow[]>('/visits/billing', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
          ) as Record<string, string>)
        : undefined,
    });
    return res.data;
  },

  annulerFacture: async (id: number, motif: string): Promise<void> => {
    await http.put(`/factures/${id}/annuler`, { motif });
  },

  getClotureCaisse: async (date: string): Promise<ClotureCaisse> => {
    const res = await http.get<ClotureCaisse>('/caisse/cloture', { params: { date } });
    return res.data;
  },

  postClotureCaisse: async (date: string): Promise<void> => {
    await http.post('/caisse/cloture', { date });
  },
```

- [ ] **Step 4 : Ajouter l'import de VisitBillingRow dans api.service.ts**

Trouver la ligne d'import de types dans `api.service.ts` et ajouter `VisitBillingRow` et `ClotureCaisse` :

```typescript
import type { ..., VisitBillingRow, ClotureCaisse } from '../types/clinic';
```

- [ ] **Step 5 : Ajouter le type ClotureCaisse dans clinic.ts**

```typescript
export interface ClotureCaisse {
  date: string;
  total_especes: number;
  total_mobile_money: number;
  total_remises: number;
  total_encaisse: number;
  nb_factures_payees: number;
  nb_factures_partielles: number;
  nb_factures_en_attente: number;
  cloture_at?: string | null;
  cloture_par?: number | null;
}
```

- [ ] **Step 6 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 7 : Commit**

```bash
git add src/types/clinic.ts src/services/api.service.ts
git commit -m "feat(billing): add VisitBillingRow type and getVisitsBilling API method"
```

---

## Phase 3 — Refonte de la page Billing.tsx

### Task 7 : Barre de recherche + liste des visites (panel gauche)

**Fichiers :**
- Réécrire : `src/pages/Billing.tsx`

- [ ] **Step 1 : Remplacer tout le contenu de Billing.tsx par la nouvelle structure de base**

```typescript
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle, Banknote, Landmark, ReceiptText, Search, Smartphone
} from 'lucide-react';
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

const statutFactureBadge: Record<string, string> = {
  brouillon: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  validee: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  partiellement_payee: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  payee: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  annulee: 'bg-red-500/20 text-red-300 border-red-500/30',
};

const statutFactureLabel: Record<string, string> = {
  brouillon: 'Brouillon',
  validee: 'En attente',
  partiellement_payee: 'Partiel',
  payee: 'Soldé',
  annulee: 'Annulé',
};

export const Billing = () => {
  const queryClient = useQueryClient();

  // Recherche
  const [searchQ, setSearchQ] = useState('');
  const [searchDateFrom, setSearchDateFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchDateTo, setSearchDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchStatut, setSearchStatut] = useState('');

  // Sélection
  const [selectedVisitId, setSelectedVisitId] = useState<number | null>(null);

  // Formulaires
  const [itemForm, setItemForm] = useState({ type_ligne: 'manuel', description: '', quantite: 1, prix_unitaire: 0 });
  const [payForm, setPayForm] = useState({
    facture_id: 0, montant: 0, mode_paiement: 'especes' as 'especes' | 'mobile_money',
    reference_paiement: '', code_recu: '', notes: '',
  });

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

  const selectedVisit = useMemo(() => visits.find(v => v.visit_id === selectedVisitId) ?? null, [visits, selectedVisitId]);
  const selectedFactureId = selectedVisit?.facture_id ?? null;

  const { data: detail, refetch: refetchDetail } = useQuery({
    queryKey: ['facture-detail', selectedFactureId],
    queryFn: () => clinicApi.getFactureDetail(selectedFactureId as number),
    enabled: !!selectedFactureId,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['payments', { facture_id: selectedFactureId }],
    queryFn: () => clinicApi.getPayments({ facture_id: selectedFactureId as number }),
    enabled: !!selectedFactureId,
  });

  // Métriques du jour
  const metricsJour = useMemo(() => {
    const today = visits.filter(v => v.arrival_at?.slice(0, 10) === searchDateFrom || searchDateFrom === searchDateTo);
    return {
      totalEncaisse: today.reduce((s, v) => s + Number(v.montant_paye || 0), 0),
      totalAttente: today.reduce((s, v) => s + Number(v.solde_restant || 0), 0),
      nbFactures: today.filter(v => v.facture_id).length,
    };
  }, [visits, searchDateFrom, searchDateTo]);

  const refreshAll = () => {
    void refetchVisits();
    if (selectedFactureId) void refetchDetail();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ReceiptText}
        title="Facturation & encaissements"
        description="Vue par visite — chaque visite génère automatiquement une facture consolidée. Sélectionnez une visite pour voir et encaisser sa facture."
        action={
          <Button type="button" variant="secondary" onClick={refreshAll}>
            Actualiser
          </Button>
        }
      />

      {/* Barre de recherche multi-critères */}
      <div className="rounded-xl border border-brand-border bg-brand-bg/40 p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm xl:col-span-1">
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

      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        {/* PANEL GAUCHE — Liste des visites */}
        <WorkspacePanel
          title="Visites"
          subtitle={`${visits.length} visite(s) — ${searchDateFrom === searchDateTo ? 'aujourd\'hui' : `du ${searchDateFrom} au ${searchDateTo}`}`}
        >
          <div className="space-y-2">
            {visits.length === 0 ? (
              <p className="py-6 text-center text-sm text-text-secondary">Aucune visite trouvée</p>
            ) : (
              visits.map(v => (
                <button
                  key={v.visit_id}
                  type="button"
                  onClick={() => {
                    setSelectedVisitId(v.visit_id);
                    if (v.facture_id) setPayForm(p => ({ ...p, facture_id: v.facture_id as number }));
                  }}
                  className={cn(
                    'w-full rounded-xl border px-4 py-3 text-left transition-colors',
                    selectedVisitId === v.visit_id
                      ? 'border-brand-accent/40 bg-brand-accent/5'
                      : 'border-brand-border bg-brand-bg/60 hover:bg-white/5'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-text-primary truncate">
                        {v.patient_nom} {v.patient_prenom}
                      </div>
                      <div className="text-[11px] text-text-secondary">
                        {v.code_visite} · {new Date(v.arrival_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {v.has_alert && (
                        <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                      )}
                      <span className={cn(
                        'inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                        statutFactureBadge[v.statut_facture ?? 'brouillon'] ?? statutFactureBadge.brouillon
                      )}>
                        {statutFactureLabel[v.statut_facture ?? 'brouillon'] ?? 'Brouillon'}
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
          <div className="mt-4 border-t border-brand-border/40 pt-4 space-y-1">
            <div className="flex justify-between text-[11px] text-text-secondary">
              <span>Encaissé</span>
              <span className="font-semibold text-emerald-400">{ar(metricsJour.totalEncaisse)} Ar</span>
            </div>
            <div className="flex justify-between text-[11px] text-text-secondary">
              <span>En attente</span>
              <span className="font-semibold text-amber-400">{ar(metricsJour.totalAttente)} Ar</span>
            </div>
            <div className="flex justify-between text-[11px] text-text-secondary">
              <span>Factures</span>
              <span>{metricsJour.nbFactures}</span>
            </div>
          </div>
        </WorkspacePanel>

        {/* PANEL DROIT — placeholder pour Task 8 */}
        <div>
          {!selectedVisitId ? (
            <WorkspacePanel title="Facture" subtitle="Sélectionnez une visite dans la liste">
              <p className="py-8 text-center text-sm text-text-secondary">
                Cliquez sur une visite pour afficher sa facture.
              </p>
            </WorkspacePanel>
          ) : (
            <p className="text-sm text-text-secondary">Chargement…</p>
          )}
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 3 : Tester dans le navigateur**

`npm run dev` → ouvrir `/billing` → la liste des visites du jour s'affiche avec les badges de statut. La recherche filtre en temps réel.

- [ ] **Step 4 : Commit**

```bash
git add src/pages/Billing.tsx
git commit -m "feat(billing): visit-centric left panel with multi-criteria search"
```

---

### Task 8 : Panel droit — lignes de facture

**Fichiers :**
- Modifier : `src/pages/Billing.tsx` — remplacer le placeholder `{!selectedVisitId ? ... }` par le panel complet

- [ ] **Step 1 : Ajouter les mutations pour les lignes et l'annulation**

Juste avant le `return (`, ajouter :

```typescript
  const addItem = useMutation({
    mutationFn: () => clinicApi.addFactureItem(selectedFactureId as number, itemForm),
    onSuccess: async () => {
      toast.success('Ligne ajoutée');
      setItemForm({ type_ligne: 'manuel', description: '', quantite: 1, prix_unitaire: 0 });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['visits-billing'] }),
        queryClient.invalidateQueries({ queryKey: ['facture-detail', selectedFactureId] }),
      ]);
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const deleteItem = useMutation({
    mutationFn: (itemId: number) => clinicApi.deleteFactureItem(itemId),
    onSuccess: async () => {
      toast.success('Ligne supprimée');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['visits-billing'] }),
        queryClient.invalidateQueries({ queryKey: ['facture-detail', selectedFactureId] }),
      ]);
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const validerFacture = useMutation({
    mutationFn: () => clinicApi.updateFacture(selectedFactureId as number, { statut: 'validee' }),
    onSuccess: async () => {
      toast.success('Facture validée');
      await queryClient.invalidateQueries({ queryKey: ['visits-billing'] });
      await queryClient.invalidateQueries({ queryKey: ['facture-detail', selectedFactureId] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || 'Erreur'),
  });

  const typeLigneLabel: Record<string, string> = {
    acte: 'Acte', medicament: 'Médic.', examen: 'Examen', manuel: 'Manuel',
  };
  const typeLigneBadge: Record<string, string> = {
    acte: 'bg-blue-500/20 text-blue-300',
    medicament: 'bg-emerald-500/20 text-emerald-300',
    examen: 'bg-purple-500/20 text-purple-300',
    manuel: 'bg-slate-500/20 text-slate-300',
  };
```

- [ ] **Step 2 : Remplacer le placeholder du panel droit**

Remplacer le bloc `{!selectedVisitId ? ... }` par :

```typescript
        {/* PANEL DROIT — Facture */}
        <div className="space-y-4">
          {!selectedVisit ? (
            <WorkspacePanel title="Facture" subtitle="Sélectionnez une visite dans la liste">
              <p className="py-8 text-center text-sm text-text-secondary">
                Cliquez sur une visite pour afficher sa facture.
              </p>
            </WorkspacePanel>
          ) : (
            <>
              {/* En-tête facture */}
              <WorkspacePanel
                title={selectedVisit.code_facture ?? `FAC · ${selectedVisit.code_visite}`}
                subtitle={`${selectedVisit.patient_nom} ${selectedVisit.patient_prenom ?? ''} · ${new Date(selectedVisit.arrival_at).toLocaleDateString('fr-FR')}`}
              >
                <div className="grid gap-4 xl:grid-cols-2">
                  {/* Solde */}
                  <div className="rounded-xl border border-brand-border bg-brand-bg/60 p-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Total net</span>
                      <span className="font-semibold tabular-nums">{ar(selectedVisit.montant_total_net)} Ar</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Payé</span>
                      <span className="font-semibold tabular-nums text-emerald-400">{ar(selectedVisit.montant_paye)} Ar</span>
                    </div>
                    <div className="flex justify-between border-t border-brand-border/40 pt-1">
                      <span className="text-text-secondary">Solde</span>
                      <span className={cn('font-bold tabular-nums', selectedVisit.solde_restant > 0 ? 'text-amber-400' : 'text-emerald-400')}>
                        {ar(selectedVisit.solde_restant)} Ar
                      </span>
                    </div>
                  </div>

                  {/* Actions facture */}
                  <div className="flex flex-col gap-2 justify-center">
                    {selectedVisit.statut_facture === 'brouillon' && (
                      <Button
                        onClick={() => validerFacture.mutate()}
                        disabled={validerFacture.isPending || !selectedFactureId}
                      >
                        Valider la facture
                      </Button>
                    )}
                    <div className="text-center">
                      <StatusBadge value={selectedVisit.statut_facture ?? 'brouillon'} />
                    </div>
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
                      <span className="flex-1 text-sm text-text-primary truncate">{item.description}</span>
                      <span className="shrink-0 text-[11px] text-text-secondary tabular-nums">
                        {item.quantite} × {ar(item.prix_unitaire)}
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{ar(item.montant_ligne)} Ar</span>
                      {selectedVisit.statut_facture === 'brouillon' && (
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
                    <p className="text-sm text-text-secondary text-center py-3">Aucune ligne</p>
                  )}
                </div>

                {/* Formulaire ajout ligne manuelle */}
                {selectedVisit.statut_facture === 'brouillon' && selectedFactureId && (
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
                        placeholder="Description"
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
            </>
          )}
        </div>
```

- [ ] **Step 3 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 4 : Tester dans le navigateur**

Sélectionner une visite → les lignes de la facture s'affichent avec les badges de type source. Ajouter une ligne manuelle. Valider la facture.

- [ ] **Step 5 : Commit**

```bash
git add src/pages/Billing.tsx
git commit -m "feat(billing): invoice detail panel with lines, add/delete, validate"
```

---

### Task 9 : Panel droit — section paiements

**Fichiers :**
- Modifier : `src/pages/Billing.tsx` — ajouter la section paiements après le WorkspacePanel de la facture

- [ ] **Step 1 : Ajouter la mutation paiement avant le return**

```typescript
  const payMutation = useMutation({
    mutationFn: () => clinicApi.createPayment(payForm),
    onSuccess: async () => {
      toast.success('Paiement enregistré');
      setPayForm(p => ({ ...p, montant: 0, reference_paiement: '', code_recu: '', notes: '' }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['visits-billing'] }),
        queryClient.invalidateQueries({ queryKey: ['payments', { facture_id: selectedFactureId }] }),
        queryClient.invalidateQueries({ queryKey: ['facture-detail', selectedFactureId] }),
      ]);
    },
    onError: (e: any) => {
      const code = e?.response?.data?.error;
      if (code === 'ROLE_DENIED') { toast.error('Droits insuffisants (caissier requis).'); return; }
      toast.error(e?.response?.data?.error || 'Paiement impossible');
    },
  });
```

- [ ] **Step 2 : Ajouter le bloc paiements dans le panel droit, après le WorkspacePanel de la facture**

Juste après la fermeture du `WorkspacePanel` de la facture (avant le `</>` final) :

```typescript
              {/* Section paiements */}
              {selectedFactureId && (selectedVisit?.statut_facture === 'validee' || selectedVisit?.statut_facture === 'partiellement_payee') && (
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
                    <Button
                      type="submit"
                      disabled={payMutation.isPending || payForm.montant <= 0}
                    >
                      Encaisser
                    </Button>
                  </form>

                  {/* Historique des paiements de cette facture */}
                  {payments.length > 0 && (
                    <div className="mt-4 space-y-2 border-t border-brand-border/40 pt-4">
                      <h3 className="text-[11px] font-bold uppercase tracking-widest text-text-secondary">
                        Règlements ({payments.length})
                      </h3>
                      {payments.map((p: Payment) => (
                        <div key={p.id} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-bg/60 px-3 py-2 text-sm">
                          <div>
                            <span className="font-medium">{ar(Number(p.montant))} Ar</span>
                            <span className="ml-2 text-[11px] text-text-secondary">{modeLabel(p.mode_paiement)}</span>
                          </div>
                          <span className="text-[11px] text-text-secondary">
                            {new Date(p.date_paiement).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </WorkspacePanel>
              )}
```

- [ ] **Step 3 : Mettre à jour le payForm.facture_id quand selectedVisit change**

Ajouter un `useEffect` après les queries :

```typescript
  // Sync payForm.facture_id avec la visite sélectionnée
  const prevFactureId = selectedVisit?.facture_id ?? null;
  if (payForm.facture_id !== (prevFactureId ?? 0)) {
    setPayForm(p => ({ ...p, facture_id: prevFactureId ?? 0 }));
  }
```

Note : placer ce bloc directement après la définition de `selectedFactureId`, pas dans un useEffect pour éviter les cycles. Utiliser un useEffect propre :

```typescript
  // après la définition de selectedFactureId
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useState(() => { /* init */ });
```

En réalité, la façon la plus simple est de passer `facture_id: selectedVisit?.facture_id ?? 0` directement dans `payMutation.mutationFn` :

```typescript
  const payMutation = useMutation({
    mutationFn: () => clinicApi.createPayment({
      ...payForm,
      facture_id: selectedFactureId ?? 0,
      visit_id: selectedVisitId ?? undefined,
      patient_id: selectedVisit?.patient_id ?? undefined,
    }),
    // ...
  });
```

Supprimer `facture_id` du state `payForm` (laisser : montant, mode_paiement, reference_paiement, code_recu, notes).

- [ ] **Step 4 : Simplifier payForm state**

```typescript
  const [payForm, setPayForm] = useState({
    montant: 0,
    mode_paiement: 'especes' as 'especes' | 'mobile_money',
    reference_paiement: '',
    code_recu: '',
    notes: '',
  });
```

- [ ] **Step 5 : Vérifier lint**

```bash
npm run lint
```

- [ ] **Step 6 : Tester end-to-end**

1. Créer une visite → vérifier que la facture brouillon est créée
2. Valider une consultation → vérifier l'injection des lignes actes
3. Valider une délivrance → vérifier l'injection des lignes médicaments
4. Ouvrir Billing → trouver la visite → voir les lignes proposées → valider → encaisser

- [ ] **Step 7 : Commit**

```bash
git add src/pages/Billing.tsx
git commit -m "feat(billing): payment section with history, complete visit-centric refactor"
```

---

## Phase 4 — Extensions Priorité 1

### Task 10 : Reçu de paiement imprimable

**Fichiers :**
- Modifier : `server.ts` — ajouter après `app.post('/api/paiements', ...)`
- Modifier : `src/pages/Billing.tsx` — bouton "Imprimer reçu" dans l'historique des paiements

- [ ] **Step 1 : Ajouter GET /api/paiements/:id/recu dans server.ts**

```typescript
  app.get('/api/paiements/:id/recu', (req, res) => {
    try {
      const paiement = db.prepare(`
        SELECT pay.*, f.code_facture, f.montant_total_net, f.statut as facture_statut,
               p.nom as patient_nom, p.prenom as patient_prenom,
               v.code_visite
        FROM paiements pay
        JOIN factures f ON f.id = pay.facture_id
        JOIN patients p ON p.id = f.patient_id
        LEFT JOIN visites v ON v.id = f.visit_id
        WHERE pay.id = ?
      `).get(req.params.id) as any;

      if (!paiement) return res.status(404).json({ error: 'NOT_FOUND' });

      const clinicName = (db.prepare("SELECT value FROM clinic_settings WHERE key = 'clinic_name'").get() as any)?.value || 'Clinique';
      const soldeApres = Math.max(
        Number(paiement.montant_total_net || 0) -
        Number((db.prepare('SELECT COALESCE(SUM(montant),0) as t FROM paiements WHERE facture_id = ?').get(paiement.facture_id) as any).t || 0),
        0
      );

      const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8">
<style>
  body { font-family: monospace; font-size: 12px; max-width: 320px; margin: 0 auto; padding: 16px; }
  .center { text-align: center; }
  .sep { border-top: 1px dashed #000; margin: 8px 0; }
  .row { display: flex; justify-content: space-between; }
  .bold { font-weight: bold; }
  @media print { button { display: none; } }
</style>
</head><body>
<div class="center bold">${clinicName}</div>
<div class="center">--- REÇU DE PAIEMENT ---</div>
<div class="sep"></div>
<div class="row"><span>Reçu n°</span><span>PAY-${paiement.id}</span></div>
<div class="row"><span>Date</span><span>${new Date(paiement.date_paiement).toLocaleString('fr-FR')}</span></div>
<div class="row"><span>Patient</span><span>${paiement.patient_nom} ${paiement.patient_prenom || ''}</span></div>
<div class="row"><span>Facture</span><span>${paiement.code_facture || `FAC-${paiement.facture_id}`}</span></div>
${paiement.code_visite ? `<div class="row"><span>Visite</span><span>${paiement.code_visite}</span></div>` : ''}
<div class="sep"></div>
<div class="row bold"><span>Montant encaissé</span><span>${Number(paiement.montant).toLocaleString('fr-FR')} Ar</span></div>
<div class="row"><span>Mode</span><span>${paiement.mode_paiement === 'mobile_money' ? 'Mobile money' : 'Espèces'}</span></div>
${paiement.reference_paiement ? `<div class="row"><span>Référence</span><span>${paiement.reference_paiement}</span></div>` : ''}
${paiement.code_recu ? `<div class="row"><span>N° reçu</span><span>${paiement.code_recu}</span></div>` : ''}
<div class="sep"></div>
<div class="row"><span>Solde restant</span><span>${soldeApres.toLocaleString('fr-FR')} Ar</span></div>
<div class="sep"></div>
<div class="center">Merci de votre confiance</div>
<button onclick="window.print()">🖨 Imprimer</button>
</body></html>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });
```

- [ ] **Step 2 : Ajouter le bouton "Imprimer" dans l'historique des paiements dans Billing.tsx**

Dans la liste des paiements (après `{ar(Number(p.montant))} Ar`), ajouter :

```typescript
                          <button
                            type="button"
                            className="text-[10px] text-brand-accent hover:underline"
                            onClick={() => window.open(`/api/paiements/${p.id}/recu`, '_blank')}
                          >
                            Reçu
                          </button>
```

- [ ] **Step 3 : Vérifier lint + tester**

```bash
npm run lint
```
Tester : enregistrer un paiement → cliquer "Reçu" → page HTML s'ouvre → bouton "Imprimer".

- [ ] **Step 4 : Commit**

```bash
git add server.ts src/pages/Billing.tsx
git commit -m "feat(billing): printable payment receipt via GET /api/paiements/:id/recu"
```

---

### Task 11 : Annulation de facture

**Fichiers :**
- Modifier : `server.ts` — ajouter après `app.put('/api/factures/:id', ...)`
- Modifier : `src/pages/Billing.tsx` — bouton "Annuler" dans le panel facture

- [ ] **Step 1 : Ajouter PUT /api/factures/:id/annuler dans server.ts**

```typescript
  app.put('/api/factures/:id/annuler', (req, res) => {
    const operator = requireRoles(req, res, ['caissier', 'superviseur', 'admin']);
    if (!operator) return;
    try {
      const facture = db.prepare('SELECT * FROM factures WHERE id = ?').get(req.params.id) as any;
      if (!facture) return res.status(404).json({ error: 'NOT_FOUND' });
      if (facture.statut === 'payee') return res.status(400).json({ error: 'ALREADY_PAID' });
      if (facture.statut === 'annulee') return res.status(400).json({ error: 'ALREADY_CANCELLED' });

      const paid = db.prepare('SELECT COALESCE(SUM(montant),0) as t FROM paiements WHERE facture_id = ?').get(req.params.id) as any;
      if (Number(paid.t) > 0) return res.status(400).json({ error: 'HAS_PAYMENTS' });

      const motif = String(req.body?.motif || '').trim();
      if (!motif) return res.status(400).json({ error: 'MOTIF_REQUIRED' });

      db.prepare(`
        UPDATE factures
        SET statut = 'annulee', notes = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(`[ANNULÉ] ${motif}`, operator.id, req.params.id);

      logAudit('factures', Number(req.params.id), 'UPDATE', facture, { statut: 'annulee', motif }, 'INVOICE_CANCEL', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });
```

- [ ] **Step 2 : Ajouter la mutation d'annulation dans Billing.tsx**

```typescript
  const [annulMotif, setAnnulMotif] = useState('');
  const annulerFacture = useMutation({
    mutationFn: () => clinicApi.annulerFacture(selectedFactureId as number, annulMotif),
    onSuccess: async () => {
      toast.success('Facture annulée');
      setAnnulMotif('');
      await queryClient.invalidateQueries({ queryKey: ['visits-billing'] });
      await queryClient.invalidateQueries({ queryKey: ['facture-detail', selectedFactureId] });
    },
    onError: (e: any) => {
      const code = e?.response?.data?.error;
      if (code === 'HAS_PAYMENTS') toast.error('Impossible : des paiements existent déjà.');
      else if (code === 'ALREADY_PAID') toast.error('Facture déjà payée.');
      else toast.error(e?.response?.data?.error || 'Erreur');
    },
  });
```

- [ ] **Step 3 : Ajouter le formulaire d'annulation dans le panel facture**

Après le bloc de validation (bouton "Valider la facture"), ajouter pour les statuts `brouillon` et `validee` :

```typescript
                    {(selectedVisit.statut_facture === 'brouillon' || selectedVisit.statut_facture === 'validee') && selectedFactureId && (
                      <div className="flex gap-2 mt-2">
                        <input
                          className="flex-1 rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm"
                          placeholder="Motif d'annulation (obligatoire)"
                          value={annulMotif}
                          onChange={e => setAnnulMotif(e.target.value)}
                        />
                        <Button
                          variant="secondary"
                          onClick={() => {
                            if (!annulMotif.trim()) { toast.error('Motif obligatoire'); return; }
                            if (confirm('Annuler cette facture ?')) annulerFacture.mutate();
                          }}
                          disabled={annulerFacture.isPending}
                        >
                          Annuler
                        </Button>
                      </div>
                    )}
```

- [ ] **Step 4 : Vérifier lint + tester**

```bash
npm run lint
```
Tester : annuler une facture brouillon sans paiement → statut passe à `annulee`. Tenter d'annuler une facture avec paiement → message d'erreur.

- [ ] **Step 5 : Commit**

```bash
git add server.ts src/pages/Billing.tsx
git commit -m "feat(billing): invoice cancellation with motif and supervisor role check"
```

---

### Task 12 : Clôture de caisse journalière

**Fichiers :**
- Modifier : `server.ts` — ajouter les endpoints GET + POST /api/caisse/cloture
- Modifier : `src/pages/Billing.tsx` — section clôture de caisse en bas de page

- [ ] **Step 1 : Ajouter GET /api/caisse/cloture dans server.ts**

```typescript
  app.get('/api/caisse/cloture', (req, res) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);

      const encaissements = db.prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN mode_paiement = 'especes' THEN montant ELSE 0 END), 0) as total_especes,
          COALESCE(SUM(CASE WHEN mode_paiement = 'mobile_money' THEN montant ELSE 0 END), 0) as total_mobile_money,
          COALESCE(SUM(montant), 0) as total_encaisse
        FROM paiements
        WHERE DATE(date_paiement) = ?
      `).get(date) as any;

      const factures = db.prepare(`
        SELECT
          COUNT(CASE WHEN statut = 'payee' THEN 1 END) as nb_payees,
          COUNT(CASE WHEN statut = 'partiellement_payee' THEN 1 END) as nb_partielles,
          COUNT(CASE WHEN statut IN ('brouillon','validee') THEN 1 END) as nb_en_attente,
          COALESCE(SUM(remise), 0) as total_remises
        FROM factures
        WHERE DATE(date_facture) = ?
      `).get(date) as any;

      const cloture = db.prepare(`
        SELECT * FROM audit_logs
        WHERE table_name = 'caisse_cloture' AND DATE(performed_at) = ?
        ORDER BY performed_at DESC LIMIT 1
      `).get(date) as any;

      res.json({
        date,
        total_especes: Number(encaissements.total_especes),
        total_mobile_money: Number(encaissements.total_mobile_money),
        total_encaisse: Number(encaissements.total_encaisse),
        total_remises: Number(factures.total_remises),
        nb_factures_payees: Number(factures.nb_payees),
        nb_factures_partielles: Number(factures.nb_partielles),
        nb_factures_en_attente: Number(factures.nb_en_attente),
        cloture_at: cloture?.performed_at || null,
        cloture_par: cloture?.performed_by || null,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });
```

- [ ] **Step 2 : Ajouter POST /api/caisse/cloture dans server.ts**

```typescript
  app.post('/api/caisse/cloture', (req, res) => {
    const operator = requireRoles(req, res, ['caissier', 'superviseur', 'admin']);
    if (!operator) return;
    try {
      const date = (req.body.date as string) || new Date().toISOString().slice(0, 10);
      const existing = db.prepare(`
        SELECT id FROM audit_logs WHERE table_name = 'caisse_cloture' AND DATE(performed_at) = ?
      `).get(date);
      if (existing) return res.status(400).json({ error: 'ALREADY_CLOSED' });

      logAudit('caisse_cloture', 0, 'CREATE', null, { date }, 'CAISSE_CLOTURE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });
```

- [ ] **Step 3 : Ajouter la section clôture dans Billing.tsx**

Ajouter un onglet ou une section en bas de page, après le layout principal. Ajouter d'abord la query :

```typescript
  const { data: cloture, refetch: refetchCloture } = useQuery({
    queryKey: ['cloture-caisse', searchDateFrom],
    queryFn: () => clinicApi.getClotureCaisse(searchDateFrom),
  });

  const postCloture = useMutation({
    mutationFn: () => clinicApi.postClotureCaisse(searchDateFrom),
    onSuccess: async () => {
      toast.success('Caisse clôturée');
      await refetchCloture();
    },
    onError: (e: any) => {
      if (e?.response?.data?.error === 'ALREADY_CLOSED') toast.error('Caisse déjà clôturée pour ce jour.');
      else toast.error('Erreur de clôture');
    },
  });
```

Puis ajouter dans le JSX, après le layout principal `</div>` :

```typescript
      {/* Section clôture de caisse */}
      <div className="border-t border-brand-border/50 pt-6">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-text-secondary">
          Clôture de caisse — {searchDateFrom}
        </h2>
        {cloture && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={Banknote} label="Espèces" value={`${ar(cloture.total_especes)} Ar`} tone="amber" />
            <MetricCard icon={Smartphone} label="Mobile money" value={`${ar(cloture.total_mobile_money)} Ar`} tone="cyan" />
            <MetricCard icon={Landmark} label="Total encaissé" value={`${ar(cloture.total_encaisse)} Ar`} tone="emerald" />
            <MetricCard icon={ReceiptText} label="Factures payées" value={cloture.nb_factures_payees} tone="blue" />
          </div>
        )}
        <div className="mt-4 flex items-center gap-4">
          {cloture?.cloture_at ? (
            <span className="text-sm text-emerald-400">
              ✓ Clôturée le {new Date(cloture.cloture_at).toLocaleString('fr-FR')}
            </span>
          ) : (
            <Button
              variant="secondary"
              onClick={() => { if (confirm('Clôturer la caisse pour ce jour ?')) postCloture.mutate(); }}
              disabled={postCloture.isPending}
            >
              Clôturer la caisse
            </Button>
          )}
        </div>
      </div>
```

- [ ] **Step 4 : Vérifier lint + tester**

```bash
npm run lint
```
Tester : `GET /api/caisse/cloture?date=2026-04-28` → retourne les totaux du jour. Cliquer "Clôturer" → confirmation enregistrée.

- [ ] **Step 5 : Commit**

```bash
git add server.ts src/pages/Billing.tsx src/types/clinic.ts src/services/api.service.ts
git commit -m "feat(billing): daily cash closure with summary and audit log"
```

---

## Vérification finale

- [ ] **Vérifier lint global**

```bash
npm run lint
```
Attendu : 0 erreur.

- [ ] **Test end-to-end complet**

1. Créer visite → facture brouillon créée automatiquement
2. Valider consultation avec actes → lignes injectées dans la facture
3. Valider délivrance → lignes médicaments injectées
4. Ouvrir Billing → voir la visite avec ses lignes
5. Ajouter une ligne manuelle
6. Valider la facture → statut `validee`
7. Encaisser (partiel) → statut `partiellement_payee`
8. Encaisser le solde → statut `payee`
9. Imprimer le reçu → page HTML correcte
10. Clôturer la caisse → totaux corrects

- [ ] **Commit final**

```bash
git add -A
git commit -m "feat(billing): complete visit-centric billing circuit and page refactor"
```

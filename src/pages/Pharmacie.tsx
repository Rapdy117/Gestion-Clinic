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
  const [selDate, setSelDate] = useState<string>('');

  const handleMed = (nom: string) =>
    setSelMed((prev) => (prev === nom ? null : nom));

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

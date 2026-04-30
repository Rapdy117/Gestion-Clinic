import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { clinicApi } from '../services/api.service';
import { getStoredOperatorId, setStoredOperatorId } from '../services/http';

export const useOperator = () => {
  const [operatorId, setOperatorIdState] = useState<number | null>(() => getStoredOperatorId());

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => clinicApi.getUsers(),
  });

  useEffect(() => {
    const sync = () => setOperatorIdState(getStoredOperatorId());
    window.addEventListener('clinic-operator-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('clinic-operator-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (operatorId) return;
    if (!users.length) return;
    const firstActive = users.find((user) => user.actif === 1);
    if (!firstActive) return;
    setStoredOperatorId(firstActive.id);
  }, [operatorId, users]);

  const currentOperator = useMemo(
    () => users.find((user) => user.id === operatorId) || users.find((user) => user.actif === 1) || null,
    [operatorId, users]
  );

  const setOperator = (nextId: number) => {
    setStoredOperatorId(nextId);
    setOperatorIdState(nextId);
  };

  return {
    users,
    operatorId: currentOperator?.id || operatorId || null,
    currentOperator,
    setOperator,
  };
};

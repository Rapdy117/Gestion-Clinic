import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || '/api';
const OPERATOR_KEY = 'clinic.operator.id';

export const getStoredOperatorId = (): number | null => {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(OPERATOR_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export const setStoredOperatorId = (value: number) => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(OPERATOR_KEY, String(value));
  window.dispatchEvent(new Event('clinic-operator-change'));
};

export const http = axios.create({
  baseURL: API_URL,
});

http.interceptors.request.use((config) => {
  const operatorId = getStoredOperatorId();
  if (operatorId) {
    config.headers = {
      ...(config.headers || {}),
      'X-Operator-Id': String(operatorId),
    } as any;
  }
  return config;
});

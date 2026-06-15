import { create } from 'zustand';

export const useAlertStore = create((set) => ({
  lowStockCount: 0,
  nearExpiryCount: 0,
  setAlerts: (lowStockCount, nearExpiryCount) => set({ lowStockCount, nearExpiryCount }),
}));

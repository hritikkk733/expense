import { create } from 'zustand';

export type Page = 'dashboard' | 'submit' | 'expenses' | 'approvals' | 'admin-users' | 'admin-categories' | 'admin-rules' | 'admin-audit' | 'reports' | 'notifications';

interface AppState {
  currentPage: Page;
  setCurrentPage: (page: Page) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  currentPage: 'dashboard',
  setCurrentPage: (page) => set({ currentPage: page, sidebarOpen: false }),
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}));

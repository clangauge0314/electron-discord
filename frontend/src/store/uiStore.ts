import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIStore {
  showTitleBar: boolean;
  setShowTitleBar: (show: boolean) => void;
  sidebarWidth: number;
  setSidebarWidth: (width: number) => void;
  memberListWidth: number;
  setMemberListWidth: (width: number) => void;
  dmListWidth: number;
  setDmListWidth: (width: number) => void;
  isMicMuted: boolean;
  setIsMicMuted: (muted: boolean) => void;
  isDeafened: boolean;
  setIsDeafened: (deafened: boolean) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  selectedProfileUserId: string | null;
  setSelectedProfileUserId: (userId: string | null) => void;
  isDirectMessageOpen: boolean;
  setIsDirectMessageOpen: (open: boolean) => void;
}

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      showTitleBar: true,
      setShowTitleBar: (show) => set({ showTitleBar: show }),
      sidebarWidth: 240,
      setSidebarWidth: (width) => set({ sidebarWidth: width }),
      memberListWidth: 240,
      setMemberListWidth: (width) => set({ memberListWidth: width }),
      dmListWidth: 240,
      setDmListWidth: (width) => set({ dmListWidth: width }),
      isMicMuted: false,
      setIsMicMuted: (muted) => set({ isMicMuted: muted }),
      isDeafened: false,
      setIsDeafened: (deafened) => {
        set({ isDeafened: deafened });
        if (deafened) {
          set({ isMicMuted: true });
        }
      },
      isSettingsOpen: false,
      setIsSettingsOpen: (open) => set({ isSettingsOpen: open }),
      selectedProfileUserId: null,
      setSelectedProfileUserId: (userId) => set({ selectedProfileUserId: userId }),
      isDirectMessageOpen: false,
      setIsDirectMessageOpen: (open) => set({ isDirectMessageOpen: open }),
    }),
    {
      name: 'ui-storage',
      partialize: (state) => ({
        showTitleBar: state.showTitleBar,
        sidebarWidth: state.sidebarWidth,
        memberListWidth: state.memberListWidth,
        dmListWidth: state.dmListWidth,
        isDirectMessageOpen: state.isDirectMessageOpen,
      }),
    }
  )
);


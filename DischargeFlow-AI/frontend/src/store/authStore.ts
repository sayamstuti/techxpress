import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  activeHospitalId: string | null;
  setSession: (payload: { user: User; access: string; refresh: string }) => void;
  setAccessToken: (access: string) => void;
  setUser: (user: User) => void;
  setActiveHospitalId: (hospitalId: string | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      activeHospitalId: null,
      setSession: ({ user, access, refresh }) =>
        set({
          user,
          accessToken: access,
          refreshToken: refresh,
          activeHospitalId: user.hospital || null,
        }),
      setAccessToken: (access) => set({ accessToken: access }),
      setUser: (user) => set({ user }),
      setActiveHospitalId: (activeHospitalId) => set({ activeHospitalId }),
      logout: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          activeHospitalId: null,
        }),
    }),
    {
      name: "dischargeflow-auth",
    }
  )
);

'use client';
import { useAuthStore } from '@/stores/authStore';
import { wilayaFromLocation } from '@/lib/wilayas';

/** Where the signed-in user lives: their location, else the wilaya on their plate. */
export function useHomeWilaya(): string | null {
  return useAuthStore((s) => wilayaFromLocation(s.user?.location) ?? s.user?.plate?.wilaya ?? null);
}

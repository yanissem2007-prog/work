import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from './authStore';
import { useChatStore } from './chatStore';
import { ONBOARDING_TOTAL, useOnboardingStore } from './onboardingStore';
import { useSearchStore } from './searchStore';
import { useUIStore } from './uiStore';
import type { User } from '@work/types';

const sara = { _id: 'u1', name: 'Sara Bouali', handle: 'sara' } as unknown as User;

describe('authStore', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
    document.cookie = 'work_auth=; path=/; max-age=0';
  });

  it('stores the token and mirrors a session hint cookie', () => {
    useAuthStore.getState().setAccessToken('tok');
    expect(useAuthStore.getState().accessToken).toBe('tok');
    expect(document.cookie).toContain('work_auth=1');
  });

  it('clears user, token and hint on logout', () => {
    useAuthStore.getState().setUser(sara);
    useAuthStore.getState().setAccessToken('tok');
    useAuthStore.getState().logout();
    expect(useAuthStore.getState()).toMatchObject({ user: null, accessToken: null });
    expect(document.cookie).not.toContain('work_auth=1');
  });

  it('removes the hint when the token is cleared', () => {
    useAuthStore.getState().setAccessToken('tok');
    useAuthStore.getState().setAccessToken(null);
    expect(document.cookie).not.toContain('work_auth=1');
  });
});

describe('chatStore', () => {
  it('tracks typing users per room without mutating the previous set', () => {
    const { setTyping } = useChatStore.getState();
    setTyping('r1', 'amine', true);
    const before = useChatStore.getState().typing.r1;
    setTyping('r1', 'sara', true);
    expect([...useChatStore.getState().typing.r1]).toEqual(['amine', 'sara']);
    expect(before.has('sara')).toBe(false);
    setTyping('r1', 'amine', false);
    expect([...useChatStore.getState().typing.r1]).toEqual(['sara']);
  });

  it('tracks online presence', () => {
    const { setOnline } = useChatStore.getState();
    setOnline('amine', true);
    expect(useChatStore.getState().online.has('amine')).toBe(true);
    setOnline('amine', false);
    expect(useChatStore.getState().online.has('amine')).toBe(false);
  });
});

describe('onboardingStore', () => {
  beforeEach(() => useOnboardingStore.getState().start());

  it('advances steps and awards XP per step', () => {
    useOnboardingStore.getState().next();
    expect(useOnboardingStore.getState()).toMatchObject({ step: 1, xp: 25 });
  });

  it('never goes below step 0', () => {
    useOnboardingStore.getState().prev();
    expect(useOnboardingStore.getState().step).toBe(0);
  });

  it('completes with a bonus on the last step', () => {
    useOnboardingStore.getState().setStep(ONBOARDING_TOTAL - 1);
    useOnboardingStore.getState().next();
    expect(useOnboardingStore.getState()).toMatchObject({ completed: true, open: false, xp: 100 });
  });

  it('skip closes the tour, reset reopens it from scratch', () => {
    useOnboardingStore.getState().completeMission('cv');
    useOnboardingStore.getState().skip();
    expect(useOnboardingStore.getState()).toMatchObject({ open: false, completed: true });
    useOnboardingStore.getState().reset();
    expect(useOnboardingStore.getState()).toMatchObject({ open: true, step: 0, completed: false });
    expect(useOnboardingStore.getState().missions.cv).toBe(false);
  });

  it('records missions immutably', () => {
    const before = useOnboardingStore.getState().missions;
    useOnboardingStore.getState().completeMission('firstPost');
    expect(useOnboardingStore.getState().missions.firstPost).toBe(true);
    expect(before.firstPost).toBe(false);
  });
});

describe('searchStore and uiStore', () => {
  it('toggles the search overlay', () => {
    useSearchStore.getState().setOpen(false);
    useSearchStore.getState().toggle();
    expect(useSearchStore.getState().open).toBe(true);
    useSearchStore.getState().setOpen(false);
    expect(useSearchStore.getState().open).toBe(false);
  });

  it('toggles the command palette and sidebar', () => {
    useUIStore.getState().setCmdk(true);
    expect(useUIStore.getState().cmdkOpen).toBe(true);
    const collapsed = useUIStore.getState().sidebarCollapsed;
    useUIStore.getState().toggleSidebar();
    expect(useUIStore.getState().sidebarCollapsed).toBe(!collapsed);
  });
});

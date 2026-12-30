'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { z } from 'zod';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import {
  GraduationCap,
  Briefcase,
  Building2,
  School,
  ArrowRight,
  ArrowLeft,
  Mail,
  Lock,
  User,
  AtSign,
  Sparkles,
  Check
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input, FloatingInput } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { StepIndicator } from '@/components/auth/StepIndicator';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/errors';

const ROLES = [
  {
    id: 'student',
    icon: GraduationCap,
    color: 'var(--accent)'
  },
  {
    id: 'recruiter',
    icon: Briefcase,
    color: 'var(--blue)'
  },
  {
    id: 'company',
    icon: Building2,
    color: 'var(--accent)'
  },
  {
    id: 'university',
    icon: School,
    color: 'var(--success)'
  }
] as const;

type Role = (typeof ROLES)[number]['id'];

const STEP_KEYS = ['you', 'account', 'details', 'done'] as const;

type Translate = ReturnType<typeof useTranslations<'auth'>>;

function buildAccountSchema(t: Translate) {
  return z.object({
    name: z.string().min(2, t('validation.tooShort')),
    handle: z
      .string()
      .min(3, t('validation.handleTooShort'))
      .regex(/^[a-z0-9_]+$/, t('validation.handleFormat')),
    email: z.string().email(t('validation.invalidEmail')),
    password: z.string().min(8, t('validation.passwordMin'))
  });
}

export default function RegisterPage() {
  const t = useTranslations('auth');
  const tc = useTranslations('common');
  const STEPS = STEP_KEYS.map((k) => t(`register.steps.${k}`));
  const router = useRouter();
  const asked = useSearchParams().get('role');
  const setUser = useAuthStore((s) => s.setUser);
  const setToken = useAuthStore((s) => s.setAccessToken);

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [role, setRole] = useState<Role>(ROLES.find((r) => r.id === asked)?.id ?? 'student');
  const [form, setForm] = useState({
    name: '',
    handle: '',
    email: '',
    password: '',
    companyName: '',
    universityName: '',
    yearOfStudy: 1,
    headline: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
  };

  function validateAccount() {
    const r = buildAccountSchema(t).safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message])));
      return false;
    }
    setErrors({});
    return true;
  }

  async function submit() {
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        handle: form.handle,
        email: form.email,
        password: form.password,
        role,
        headline: form.headline || undefined
      };
      if (role === 'recruiter' || role === 'company') payload.companyName = form.companyName;
      if (role === 'university') payload.universityName = form.universityName;
      if (role === 'student') payload.universityName = form.universityName || undefined;
      if (role === 'student') payload.yearOfStudy = form.yearOfStudy;

      const { data } = await api.post('/auth/register', payload);
      setToken(data.data.accessToken);
      setUser(data.data.user);
      go(3);
    } catch (e) {
      const msg = apiErrorMessage(e, t('register.genericError'));
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: d * 40, filter: 'blur(8px)' }),
    center: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: (d: number) => ({ opacity: 0, x: -d * 40, filter: 'blur(8px)' })
  };

  return (
    <div className="w-full max-w-lg">
      <div className="panel rounded-3xl p-7 sm:p-9">
        <div className="flex items-center justify-between mb-7">
          <Badge variant="panel" dot dotColor="var(--accent)">
            {t('register.stepOf', { current: step + 1, total: STEPS.length })}
          </Badge>
          <StepIndicator steps={STEPS} current={step} />
        </div>

        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            {step === 0 && (
              <>
                <h1 className="font-display text-3xl tracking-tighter">
                  {t.rich('register.welcomeTitle', {
                    brand: (chunks) => <span className="text-accent">{chunks}</span>
                  })}
                </h1>
                <p className="mt-2 text-sm text-muted">{t('register.welcomeSubtitle')}</p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {ROLES.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setRole(r.id)}
                      className={cn(
                        'group relative text-left rounded-2xl p-4 border transition-all duration-normal ease-out-expo',
                        'hover:-translate-y-0.5 hover:shadow-md',
                        role === r.id ? 'border-accent bg-surface-2' : 'border-border bg-surface'
                      )}
                    >
                      <div className="size-10 rounded-xl grid place-items-center mb-3" style={{ background: r.color }}>
                        <r.icon size={18} className="text-white" />
                      </div>
                      <p className="font-medium">{t(`register.roles.${r.id}.label`)}</p>
                      <p className="text-xs text-muted mt-1">{t(`register.roles.${r.id}.desc`)}</p>
                      {role === r.id && (
                        <motion.div
                          layoutId="role-check"
                          className="absolute top-3 right-3 size-5 rounded-full bg-accent text-accent-fg grid place-items-center"
                        >
                          <Check size={12} />
                        </motion.div>
                      )}
                    </button>
                  ))}
                </div>
                <Button variant="accent" size="lg" className="w-full mt-6" onClick={() => go(1)}>
                  {tc('continue')} <ArrowRight size={16} />
                </Button>
              </>
            )}

            {step === 1 && (
              <>
                <h1 className="font-display text-3xl tracking-tighter">{t('register.accountTitle')}</h1>
                <p className="mt-2 text-sm text-muted">{t('register.accountSubtitle')}</p>
                <div className="mt-5 space-y-3">
                  <Input
                    label={t('name')}
                    leading={<User size={16} />}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    error={errors.name}
                  />
                  <Input
                    label={t('handle')}
                    leading={<AtSign size={16} />}
                    value={form.handle}
                    onChange={(e) => setForm({ ...form, handle: e.target.value.toLowerCase() })}
                    error={errors.handle}
                    placeholder="sara_bouali"
                  />
                  <Input
                    label={t('email')}
                    type="email"
                    leading={<Mail size={16} />}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    error={errors.email}
                  />
                  <Input
                    label={t('password')}
                    type="password"
                    leading={<Lock size={16} />}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    error={errors.password}
                    hint={t('register.passwordHint')}
                  />
                </div>
                <div className="mt-6 flex gap-2">
                  <Button variant="panel" size="lg" onClick={() => go(0)}>
                    <ArrowLeft size={16} /> {tc('back')}
                  </Button>
                  <Button
                    variant="accent"
                    size="lg"

                    className="flex-1"
                    onClick={() => validateAccount() && go(2)}
                  >
                    {tc('continue')} <ArrowRight size={16} />
                  </Button>
                </div>
                <div className="mt-6 flex items-center gap-3 text-2xs uppercase tracking-caps text-muted">
                  <span className="flex-1 h-px bg-border" /> {t('or')} <span className="flex-1 h-px bg-border" />
                </div>
                <div className="mt-4">
                  <OAuthButtons />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h1 className="font-display text-3xl tracking-tighter">{t('register.detailsTitle')}</h1>
                <p className="mt-2 text-sm text-muted">
                  {role === 'student' && t('register.detailsStudent')}
                  {(role === 'recruiter' || role === 'company') && t('register.detailsCompany')}
                  {role === 'university' && t('register.detailsUniversity')}
                </p>
                <div className="mt-5 space-y-3">
                  {role === 'student' && (
                    <>
                      <FloatingInput
                        label={t('register.universityOptional')}
                        value={form.universityName}
                        onChange={(e) => setForm({ ...form, universityName: e.target.value })}
                      />
                      <FloatingInput
                        label={t('register.yearOfStudy')}
                        type="number"
                        min={1}
                        max={10}
                        value={String(form.yearOfStudy)}
                        onChange={(e) => setForm({ ...form, yearOfStudy: Number(e.target.value) })}
                      />
                    </>
                  )}
                  {(role === 'recruiter' || role === 'company') && (
                    <FloatingInput
                      label={t('register.companyName')}
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    />
                  )}
                  {role === 'university' && (
                    <FloatingInput
                      label={t('register.universityName')}
                      value={form.universityName}
                      onChange={(e) => setForm({ ...form, universityName: e.target.value })}
                    />
                  )}
                  <FloatingInput
                    label={t('register.headlineOptional')}
                    value={form.headline}
                    onChange={(e) => setForm({ ...form, headline: e.target.value })}
                  />
                </div>
                <div className="mt-6 flex gap-2">
                  <Button variant="panel" size="lg" onClick={() => go(1)}>
                    <ArrowLeft size={16} /> {tc('back')}
                  </Button>
                  <Button variant="accent" size="lg" loading={submitting} className="flex-1" onClick={submit}>
                    {t('register.createMyAccount')} <Sparkles size={14} />
                  </Button>
                </div>
              </>
            )}

            {step === 3 && (
              <div className="text-center py-4">
                <motion.div
                  initial={{ scale: 0, rotate: -90 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="mx-auto size-20 rounded-2xl bg-accent grid place-items-center"
                >
                  <Check size={32} className="text-accent-fg" />
                </motion.div>
                <h1 className="mt-6 font-display text-3xl tracking-tighter">{t('register.doneTitle')}</h1>
                <p className="mt-2 text-muted">
                  {t.rich('register.doneSubtitle', {
                    email: form.email,
                    strong: (chunks) => <span className="text-fg">{chunks}</span>
                  })}
                </p>
                <Button
                  variant="accent"
                  size="lg"

                  className="mt-6 w-full"
                  onClick={() => router.push('/home')}
                >
                  {t('enterApp')} <ArrowRight size={16} />
                </Button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {step !== 3 && (
          <p className="mt-7 text-center text-xs text-muted">
            {t('haveAccount')}{' '}
            <Link href="/login" className="text-fg underline-offset-4 hover:underline">
              {t('signIn')}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

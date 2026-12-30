'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { ArrowRight, Plus, X, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/errors';
import { GIG_CATEGORIES, type GigCategory as Cat } from '@/components/freelance/labels';

type Tier = 'basic' | 'standard' | 'premium';

interface Pkg {
  tier: Tier;
  title: string;
  description: string;
  price: number;
  deliveryDays: number;
  revisions: number;
  features: string[];
}

const STARTER: Record<Tier, Pkg> = {
  basic: { tier: 'basic', title: '', description: '', price: 50, deliveryDays: 5, revisions: 1, features: [] },
  standard: {
    tier: 'standard',
    title: '',
    description: '',
    price: 150,
    deliveryDays: 7,
    revisions: 2,
    features: []
  },
  premium: {
    tier: 'premium',
    title: '',
    description: '',
    price: 400,
    deliveryDays: 14,
    revisions: 3,
    features: []
  }
};

export default function NewGigPage() {
  const t = useTranslations('freelance');
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Cat>('design');
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [cover, setCover] = useState('');
  const [packages, setPackages] = useState<Pkg[]>(() =>
    [STARTER.basic, STARTER.standard, STARTER.premium].map((p) => ({ ...p, title: t(`new.starter.${p.tier}`) }))
  );
  const [busy, setBusy] = useState(false);

  function patchPkg(tier: Tier, p: Partial<Pkg>) {
    setPackages((arr) => arr.map((x) => (x.tier === tier ? { ...x, ...p } : x)));
  }

  function addSkill(v: string) {
    const s = v.trim();
    if (!s || skills.includes(s)) {
      setSkillInput('');
      return;
    }
    setSkills([...skills, s]);
    setSkillInput('');
  }

  async function submit() {
    if (title.length < 8 || description.length < 40) {
      toast.error(t('new.tooShort'));
      return;
    }
    setBusy(true);
    try {
      const r = await api.post('/freelance/gigs', {
        title,
        category,
        description,
        skills,
        cover: cover || undefined,
        packages: packages.map((p) => ({
          ...p,
          features: p.features.filter(Boolean)
        }))
      });
      router.push(`/freelance/gig/${r.data.data.slug}`);
    } catch (e) {
      toast.error(apiErrorMessage(e, t('new.publishFailed')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header>
        <div className="inline-flex items-center gap-1.5 text-2xs uppercase tracking-caps px-3 py-1 rounded-pill bg-accent/10 text-accent">
          <Sparkles size={11} /> {t('new.eyebrow')}
        </div>
        <h1 className="mt-3 font-display text-4xl tracking-tightest">{t('new.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('new.subtitle')}</p>
      </header>

      <Card variant="panel" className="space-y-4">
        <Input
          label={t('new.titleLabel')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('new.titlePlaceholder')}
        />

        <div>
          <p className="text-eyebrow mb-2">{t('new.category')}</p>
          <div className="flex flex-wrap gap-1.5">
            {GIG_CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={cn(
                  'rounded-pill px-3 py-1 text-xs border transition capitalize',
                  category === c
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-border bg-surface hover:border-border-strong'
                )}
              >
                {t(`categories.${c}`)}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          label={t('new.description')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('new.descriptionPlaceholder')}
          className="min-h-40"
        />
        <p className="text-2xs text-muted text-right">{description.length} / 8000</p>

        <Input
          label={t('new.coverLabel')}
          value={cover}
          onChange={(e) => setCover(e.target.value)}
          placeholder="https://..."
        />

        <div>
          <p className="text-eyebrow mb-2">{t('new.skills')}</p>
          <Input
            placeholder={t('new.skillPlaceholder')}
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSkill(skillInput);
              }
            }}
          />
          {skills.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {skills.map((s) => (
                <button
                  key={s}
                  aria-label={t('new.removeSkill', { skill: s })}
                  onClick={() => setSkills(skills.filter((x) => x !== s))}
                >
                  <Badge variant="accent">{s} ×</Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      <section>
        <p className="text-eyebrow mb-3">{t('new.packages')}</p>
        <div className="grid lg:grid-cols-3 gap-3">
          {packages.map((p, i) => (
            <motion.div
              key={p.tier}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card variant="panel" className="space-y-3">
                <p className="text-2xs uppercase tracking-caps capitalize text-accent">{t(`tiers.${p.tier}`)}</p>
                <Input
                  variant="panel"
                  size="sm"
                  placeholder={t('new.packageTitle')}
                  value={p.title}
                  onChange={(e) => patchPkg(p.tier, { title: e.target.value })}
                />
                <Textarea
                  value={p.description}
                  onChange={(e) => patchPkg(p.tier, { description: e.target.value })}
                  placeholder={t('new.packageDescription')}
                  className="min-h-20"
                />
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    variant="panel"
                    size="sm"
                    type="number"
                    aria-label={t('new.priceLabel')}
                    leading={<span className="text-2xs">{t('new.currencyShort')}</span>}
                    value={p.price}
                    onChange={(e) => patchPkg(p.tier, { price: Number(e.target.value) || 0 })}
                  />
                  <Input
                    variant="panel"
                    size="sm"
                    type="number"
                    placeholder={t('new.days')}
                    aria-label={t('new.days')}
                    value={p.deliveryDays}
                    onChange={(e) => patchPkg(p.tier, { deliveryDays: Number(e.target.value) || 0 })}
                  />
                  <Input
                    variant="panel"
                    size="sm"
                    type="number"
                    placeholder={t('new.revisions')}
                    aria-label={t('new.revisions')}
                    value={p.revisions}
                    onChange={(e) => patchPkg(p.tier, { revisions: Number(e.target.value) || 0 })}
                  />
                </div>

                <div>
                  <p className="text-2xs text-muted mb-1.5">{t('new.features')}</p>
                  {p.features.map((f, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 mb-1">
                      <Input
                        variant="panel"
                        size="sm"
                        value={f}
                        onChange={(e) => {
                          const next = [...p.features];
                          next[idx] = e.target.value;
                          patchPkg(p.tier, { features: next });
                        }}
                      />
                      <button
                        aria-label={t('new.removeFeature')}
                        onClick={() => patchPkg(p.tier, { features: p.features.filter((_, i) => i !== idx) })}
                        className="text-muted hover:text-danger"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => patchPkg(p.tier, { features: [...p.features, ''] })}
                    className="text-2xs text-accent hover:underline inline-flex items-center gap-1 mt-1"
                  >
                    <Plus size={11} /> {t('new.addFeature')}
                  </button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      <Button variant="accent" size="xl" className="w-full" loading={busy} onClick={submit}>
        {t('new.publish')} <ArrowRight size={16} />
      </Button>
    </div>
  );
}

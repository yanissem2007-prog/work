'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { Link2, LogOut, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Community } from '@work/types';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { api } from '@/lib/api';
import { can } from '@/lib/communityPermissions';
import { apiErrorMessage } from '@/lib/errors';
import { CategorySelect } from './CategorySelect';

interface Props {
  community: Community;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** What the community is about, its rules, and the actions the reader's role allows. */
export function CommunityInfoModal({ community, open, onOpenChange }: Props) {
  const t = useTranslations('communities.info');
  const router = useRouter();
  const qc = useQueryClient();
  const role = community.viewer?.role;

  async function copyInvite() {
    try {
      const { code } = (await api.post(`/communities/${community.slug}/invite`)).data.data as { code: string };
      await navigator.clipboard.writeText(`${location.origin}/communities/${community.slug}?invite=${code}`);
      toast.success(t('inviteCopied'));
    } catch (e) {
      toast.error(apiErrorMessage(e, t('failed')));
    }
  }

  async function leave() {
    try {
      await api.post(`/communities/${community.slug}/leave`);
      void qc.invalidateQueries({ queryKey: ['communities'] });
      void qc.invalidateQueries({ queryKey: ['community', community.slug] });
      router.push('/communities');
    } catch (e) {
      toast.error(apiErrorMessage(e, t('failed')));
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={community.name} size="lg">
      <div className="space-y-6">
        {can(role, 'community.edit') ? (
          <EditForm community={community} onSaved={() => onOpenChange(false)} />
        ) : (
          <>
            {community.description && <p>{community.description}</p>}
            <Rules rules={community.rules} />
          </>
        )}
        <div className="flex flex-wrap gap-2 border-t border-border pt-5">
          {can(role, 'member.invite') && (
            <Button variant="panel" onClick={copyInvite}>
              <Link2 size={15} /> {t('copyInvite')}
            </Button>
          )}
          {role !== 'owner' && (
            <Button variant="ghost" className="text-danger" onClick={leave}>
              <LogOut size={15} /> {t('leave')}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function Rules({ rules = [] }: { rules?: Community['rules'] }) {
  const t = useTranslations('communities.info');
  if (!rules.length) return null;
  return (
    <section>
      <h3 className="font-semibold">{t('rules')}</h3>
      <ol className="mt-2 list-decimal space-y-2 ps-5">
        {rules.map((rule, i) => (
          <li key={i}>
            <span className="font-medium">{rule.title}</span>
            {rule.body && <span className="block text-muted">{rule.body}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function EditForm({ community, onSaved }: { community: Community; onSaved: () => void }) {
  const t = useTranslations('communities.info');
  const tm = useTranslations('communities.createModal');
  const qc = useQueryClient();
  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description ?? '');
  const [category, setCategory] = useState(community.category);
  const [rules, setRules] = useState((community.rules ?? []).map(({ title, body }) => ({ title, body: body ?? '' })));
  const [saving, setSaving] = useState(false);
  const patchRule = (i: number, value: Partial<(typeof rules)[number]>) =>
    setRules(rules.map((r, j) => (j === i ? { ...r, ...value } : r)));

  async function save() {
    setSaving(true);
    try {
      await api.patch(`/communities/${community.slug}`, {
        name,
        description,
        category,
        rules: rules.filter((r) => r.title.trim())
      });
      void qc.invalidateQueries({ queryKey: ['community', community.slug] });
      void qc.invalidateQueries({ queryKey: ['communities'] });
      toast.success(t('saved'));
      onSaved();
    } catch (e) {
      toast.error(apiErrorMessage(e, t('failed')));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={tm('nameLabel')} value={name} onChange={(e) => setName(e.target.value)} />
        <CategorySelect value={category} onChange={setCategory} />
      </div>
      <Textarea label={t('about')} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{t('rules')}</h3>
        <Button size="sm" variant="panel" onClick={() => setRules([...rules, { title: '', body: '' }])}>
          <Plus size={14} /> {t('addRule')}
        </Button>
      </div>
      {rules.map((rule, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="flex-1 space-y-2">
            <Input
              aria-label={t('ruleTitle')}
              placeholder={t('ruleTitle')}
              value={rule.title}
              onChange={(e) => patchRule(i, { title: e.target.value })}
            />
            <Input
              aria-label={t('ruleBody')}
              placeholder={t('ruleBody')}
              value={rule.body}
              onChange={(e) => patchRule(i, { body: e.target.value })}
            />
          </div>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t('removeRule')}
            onClick={() => setRules(rules.filter((_, j) => j !== i))}
          >
            <Trash2 size={15} />
          </Button>
        </div>
      ))}
      <Button variant="accent" loading={saving} disabled={name.trim().length < 2} onClick={save}>
        {t('save')}
      </Button>
    </div>
  );
}

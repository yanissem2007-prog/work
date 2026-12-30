'use client';
import { useState } from 'react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Flag, Link2, MoreHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Post } from '@work/types';
import { ReportDialog } from '@/components/moderation/ReportDialog';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { useAuthStore } from '@/stores/authStore';

const ITEM =
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface';

export function PostMenu({ post }: { post: Post }) {
  const t = useTranslations('feed.card');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const isMine = useAuthStore((s) => s.user?.id) === post.author.id;
  const [dialog, setDialog] = useState<'report' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${post.id}`);
      toast.success(t('linkCopied'));
    } catch {
      toast.error(tc('actionFailed'));
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.delete(`/posts/${post.id}`);
      for (const key of ['feed', 'home-feed', 'posts', 'post']) void qc.invalidateQueries({ queryKey: [key] });
      setDialog(null);
      toast.success(t('deleted'));
    } catch (e) {
      toast.error(apiErrorMessage(e, tc('actionFailed')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dropdown.Root>
        <Dropdown.Trigger asChild>
          <Button size="icon" variant="ghost" aria-label={t('options')} className="text-muted">
            <MoreHorizontal size={18} />
          </Button>
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content align="end" sideOffset={4} className="panel z-50 min-w-48 rounded-xl p-1 shadow-lg">
            <Dropdown.Item className={ITEM} onSelect={copyLink}>
              <Link2 size={16} /> {t('copyLink')}
            </Dropdown.Item>
            {isMine ? (
              <Dropdown.Item className={`${ITEM} text-danger`} onSelect={() => setDialog('delete')}>
                <Trash2 size={16} /> {tc('delete')}
              </Dropdown.Item>
            ) : (
              <Dropdown.Item className={ITEM} onSelect={() => setDialog('report')}>
                <Flag size={16} /> {t('report')}
              </Dropdown.Item>
            )}
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>

      <ReportDialog
        kind="post"
        targetId={post.id}
        open={dialog === 'report'}
        onOpenChange={(open) => setDialog(open ? 'report' : null)}
      />
      <Modal
        open={dialog === 'delete'}
        onOpenChange={(open) => setDialog(open ? 'delete' : null)}
        title={t('deleteTitle')}
        description={t('deleteHint')}
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>
            {tc('cancel')}
          </Button>
          <Button variant="danger" loading={busy} onClick={remove}>
            {tc('delete')}
          </Button>
        </div>
      </Modal>
    </>
  );
}

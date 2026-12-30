'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import type { Comment } from '@work/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { formatRelative } from '@/lib/utils';

const MAX_COMMENT = 2000;

export function CommentThread({ postId }: { postId: string }) {
  const t = useTranslations('feed.comments');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const { data = [], isLoading } = useQuery<Comment[]>({
    queryKey: ['comments', postId],
    queryFn: async () => (await api.get(`/posts/${postId}/comments`)).data.data
  });

  const roots = data.filter((c) => !c.parentId);
  const repliesTo = (id: string) =>
    data
      .filter((c) => c.parentId === id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return (
    <div className="mt-4 space-y-4 border-t border-border pt-4">
      <CommentForm postId={postId} placeholder={t('placeholder')} />
      {isLoading && (
        <div className="grid place-items-center py-4">
          <Spinner size={18} />
        </div>
      )}
      <ul className="space-y-4">
        {roots.map((c) => (
          <li key={c.id}>
            <CommentRow comment={c} onReply={() => setReplyTo(replyTo?.id === c.id ? null : c)} />
            {(repliesTo(c.id).length > 0 || replyTo?.id === c.id) && (
              <ul className="ms-4 mt-3 space-y-3 border-s border-border ps-4">
                {repliesTo(c.id).map((r) => (
                  <li key={r.id}>
                    <CommentRow comment={r} />
                  </li>
                ))}
                {replyTo?.id === c.id && (
                  <li>
                    <CommentForm
                      postId={postId}
                      parentId={c.id}
                      placeholder={t('replyTo', { name: c.author.name })}
                      onSent={() => setReplyTo(null)}
                    />
                  </li>
                )}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CommentRow({ comment, onReply }: { comment: Comment; onReply?: () => void }) {
  const t = useTranslations('feed.comments');
  const profile = `/profile/${comment.author.handle}`;
  return (
    <div className="flex gap-2.5">
      <Link href={profile} className="shrink-0" tabIndex={-1} aria-hidden>
        <Avatar src={comment.author.avatar} name={comment.author.name} size="sm" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <Link href={profile} className="font-medium hover:underline">
            {comment.author.name}
          </Link>{' '}
          <span className="text-muted">{formatRelative(comment.createdAt)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed">{comment.content}</p>
        {onReply && (
          <button onClick={onReply} className="mt-1 text-sm text-muted hover:text-fg">
            {t('reply')}
          </button>
        )}
      </div>
    </div>
  );
}

function CommentForm(props: { postId: string; parentId?: string; placeholder: string; onSent?: () => void }) {
  const { postId, parentId, placeholder, onSent } = props;
  const t = useTranslations('feed.comments');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const [content, setContent] = useState('');

  const send = useMutation({
    mutationFn: async () => api.post(`/posts/${postId}/comments`, { content: content.trim(), parentId }),
    onSuccess: () => {
      setContent('');
      onSent?.();
      for (const key of [['comments', postId], ['feed'], ['home-feed']]) void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (content.trim() && !send.isPending) send.mutate();
      }}
      className="flex items-center gap-2"
    >
      <input
        value={content}
        maxLength={MAX_COMMENT}
        autoFocus={!!parentId}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-bg-elev px-3.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
      />
      <Button
        type="submit"
        size="icon"
        variant="accent"
        aria-label={t('send')}
        disabled={!content.trim() || send.isPending}
      >
        <Send size={15} className="rtl:-scale-x-100" />
      </Button>
    </form>
  );
}

'use client';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { EventForm, type EditableEvent } from '@/components/events/EventForm';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';

export default function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('errors');
  const { data: event, isError } = useQuery<EditableEvent>({
    queryKey: ['event', id],
    queryFn: async () => (await api.get(`/events/${id}`)).data.data
  });

  if (isError) return <p className="py-20 text-center text-muted">{t('generic')}</p>;
  if (!event) return <Spinner className="mx-auto my-20" />;
  return <EventForm event={event} />;
}

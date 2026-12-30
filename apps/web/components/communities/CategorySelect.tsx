import { useTranslations } from 'next-intl';
import type { CommunityCategory } from '@work/types';
import { Select } from '@/components/ui/Select';
import { COMMUNITY_CATEGORIES } from '@/lib/communityCategories';

interface Props {
  value?: CommunityCategory;
  onChange: (value: CommunityCategory) => void;
}

export function CategorySelect({ value, onChange }: Props) {
  const t = useTranslations('communities');
  return (
    <Select label={t('category')} value={value ?? ''} onChange={(e) => onChange(e.target.value as CommunityCategory)}>
      {!value && <option value="" disabled />}
      {COMMUNITY_CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {t(`categories.${c}`)}
        </option>
      ))}
    </Select>
  );
}

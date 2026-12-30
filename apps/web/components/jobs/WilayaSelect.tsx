'use client';
import { useMemo } from 'react';
import { useLocale } from 'next-intl';
import { WILAYAS, wilayaName } from '@work/types/wilayas';
import { Select, type SelectProps } from '@/components/ui/Select';

interface Props extends Omit<SelectProps, 'onChange' | 'value'> {
  value: string;
  emptyLabel: string;
  onChange: (code: string) => void;
}

export function WilayaSelect({ value, emptyLabel, onChange, ...props }: Props) {
  const locale = useLocale();
  const options = useMemo(() => WILAYAS.map((w) => ({ code: w.code, name: wilayaName(w.code, locale) })), [locale]);
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} {...props}>
      <option value="">{emptyLabel}</option>
      {options.map((w) => (
        <option key={w.code} value={w.code}>
          {w.code} {w.name}
        </option>
      ))}
    </Select>
  );
}

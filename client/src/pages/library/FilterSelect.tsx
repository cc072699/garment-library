import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';

interface FilterSelectProps {
  label: string; value: string; options: { value: string; label: string }[];
  onChange: (value: string) => void; className?: string;
}
export const FilterSelect: React.FC<FilterSelectProps> = ({ label, value, options, onChange, className }) =>
  <Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className={className || 'w-full bg-white'}><SelectValue /></SelectTrigger>
    <SelectContent>{options.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select>;

import React from 'react';
import { DATA_KIND_LABELS } from '@shared/api.interface';
import { isMockRecord } from '@shared/library-domain';
import type { MockMarkedRecord } from '@shared/library-domain';

export const DataKindBadge: React.FC<{ record: MockMarkedRecord }> = ({ record }) => {
  const kind = isMockRecord(record) ? 'mock'
    : record.dataKind === 'public_sample' ? 'public_sample' : null;
  if (!kind) return null;
  return <span className={`workspace-badge ${kind === 'mock' ? 'mock' : 'pending'}`}>
    {DATA_KIND_LABELS[kind]}
  </span>;
};

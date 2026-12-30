import React from 'react';
import { SchoolOutlined } from '@mui/icons-material';
import MarketingLeadsPanel from './MarketingLeadsPanel';
import type { LeadFilterValues } from '../Leads/LeadFilters';
import { leadFormAnswers } from '../../utils/leadAnswers';

const COACHING_PARAMS = { service: 'coaching' } as const;

/** Coaching tab on Branding and Marketing: every Sales Coaching lead, same company lead as admin Leads. */
const CoachingLeadsPanel: React.FC<{ initialFilters?: Partial<LeadFilterValues> }> = ({ initialFilters }) => (
  <MarketingLeadsPanel
    listKey="coaching"
    baseParams={COACHING_PARAMS}
    noun="coaching lead"
    icon={SchoolOutlined}
    searchPlaceholder="Search name, email, or phone"
    filterTitle="Filter Coaching leads"
    filterSubtitle="Sales Coaching leads only. Filters run on the whole list."
    filterFields={['owner', 'crmSource', 'stage', 'temperature', 'followUp', 'created']}
    detailColumn={{
      header: 'Role',
      render: (lead) => leadFormAnswers(lead).find((row) => row.key === 'role' || /your role/i.test(row.question))?.answer || '-',
    }}
    showActions
    initialFilters={initialFilters}
    errorTitle="Could not load Coaching leads"
    emptyTitle="No Coaching leads yet"
    emptyText="Website Sales Coaching enquiries land here. Same company lead as admin Leads, not a copy."
  />
);

export default CoachingLeadsPanel;

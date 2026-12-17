import React from 'react';
import { ApartmentOutlined } from '@mui/icons-material';
import MarketingLeadsPanel from './MarketingLeadsPanel';
import type { LeadFilterValues } from '../Leads/LeadFilters';

// Every realty lead: project landings, realty website form, Meta sheet, mandate import, Add Lead.
const MANDATE_PARAMS = { service: 'realty' } as const;

/**
 * Sales Mandate tab on Branding and Marketing: every realty / mandate lead (service=realty).
 * Same company lead book as admin Leads, not a copy.
 */
const MandateLeadsPanel: React.FC<{ initialFilters?: Partial<LeadFilterValues> }> = ({ initialFilters }) => (
  <MarketingLeadsPanel
    listKey="mandate"
    baseParams={MANDATE_PARAMS}
    noun="mandate lead"
    icon={ApartmentOutlined}
    searchPlaceholder="Search name, email, phone, or project"
    filterTitle="Filter Sales Mandate leads"
    filterSubtitle="Realty and mandate leads only. Filters run on the whole list."
    filterFields={['owner', 'crmSource', 'stage', 'temperature', 'followUp', 'created']}
    detailColumn={{ header: 'Project', render: (lead) => lead.projectName || '-' }}
    allowAdd
    allowImport
    errorTitle="Could not load Sales Mandate leads"
    allowHandToSales
    initialFilters={initialFilters}
    emptyTitle="No Sales Mandate leads yet"
    emptyText="Website realty enquiries, Add Lead, and file import land here. Same company lead as admin Leads, not a copy."
  />
);

export default MandateLeadsPanel;

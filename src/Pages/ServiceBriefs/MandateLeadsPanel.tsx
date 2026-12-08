import React from 'react';
import { ApartmentOutlined } from '@mui/icons-material';
import MarketingLeadsPanel from './MarketingLeadsPanel';

const MANDATE_PARAMS = { type: 'project' } as const;

/**
 * Sales Mandate tab on Branding and Marketing: realty / mandate leads (type=project).
 * Same company lead book as admin Leads, not a copy.
 */
const MandateLeadsPanel: React.FC = () => (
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
    emptyTitle="No Sales Mandate leads yet"
    emptyText="Website realty enquiries, Add Lead, and file import land here. Same company lead as admin Leads, not a copy."
  />
);

export default MandateLeadsPanel;

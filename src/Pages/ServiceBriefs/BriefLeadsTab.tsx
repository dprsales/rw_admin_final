import React from 'react';
import { CampaignOutlined, ShareOutlined, StyleOutlined } from '@mui/icons-material';
import type { LeadFilterValues } from '../Leads/LeadFilters';
import MarketingLeadsPanel from './MarketingLeadsPanel';
import type { Lead } from '../Leads/Leads';

type Kind = 'brand' | 'social' | 'hh';

const CONFIG: Record<
  Kind,
  {
    track: string;
    label: string;
    icon: typeof StyleOutlined;
    detail: { header: string; render: (lead: Lead) => React.ReactNode };
  }
> = {
  brand: {
    track: 'branding',
    label: 'Brand Consulting',
    icon: StyleOutlined,
    detail: { header: 'Project / company', render: (lead) => lead.projectName || lead.company || '-' },
  },
  social: {
    track: 'social_media',
    label: 'Social Media',
    icon: ShareOutlined,
    detail: { header: 'Project / company', render: (lead) => lead.projectName || lead.company || '-' },
  },
  hh: {
    track: 'happening_hyderabad',
    label: 'Happening Hyderabad',
    icon: CampaignOutlined,
    detail: { header: 'Business', render: (lead) => lead.company || lead.projectName || '-' },
  },
};

/**
 * Brand / Social / HH tab on Branding and Marketing: the company leads for that service
 * (owner, stage, follow-up, notes) like Sales Mandate, loaded from the filtered leads API.
 * The lead panel shows the filled form and the follow-up as two tabs. Never on the sales desk.
 */
const BriefLeadsTab: React.FC<{ kind: Kind; initialFilters?: Partial<LeadFilterValues> }> = ({
  kind,
  initialFilters,
}) => {
  const cfg = CONFIG[kind];
  return (
    <MarketingLeadsPanel
      key={kind}
      listKey={`brief-${kind}`}
      baseParams={{ track: cfg.track }}
      noun={`${cfg.label} lead`}
      icon={cfg.icon}
      searchPlaceholder="Search name, email, phone, or company"
      filterTitle={`Filter ${cfg.label} leads`}
      filterSubtitle={`${cfg.label} leads only. Filters run on the whole list.`}
      filterFields={['owner', 'stage', 'temperature', 'followUp', 'created']}
      detailColumn={cfg.detail}
      showSourceColumn={false}
      marketingStages
      allowAdd
      initialFilters={initialFilters}
      showActions
      errorTitle={`Could not load ${cfg.label} leads`}
      emptyTitle={`No ${cfg.label} leads yet`}
      emptyText="Each website brief becomes one lead here. The same person sending again stays one lead."
    />
  );
};

export default BriefLeadsTab;

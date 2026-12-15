import React, { useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { CampaignOutlined, ShareOutlined, StyleOutlined } from '@mui/icons-material';
import MarketingLeadsPanel from './MarketingLeadsPanel';
import BrandConsultingEnquiriesPanel from './BrandConsultingEnquiriesPanel';
import SocialMediaEnquiriesPanel from './SocialMediaEnquiriesPanel';
import HappeningHyderabadEnquiriesPanel from './HappeningHyderabadEnquiriesPanel';
import type { Lead } from '../Leads/Leads';

type Kind = 'brand' | 'social' | 'hh';

const CONFIG: Record<
  Kind,
  {
    track: string;
    label: string;
    icon: typeof StyleOutlined;
    briefPanel: React.ComponentType<{ openBriefId?: string; onClose?: () => void }>;
    detail: { header: string; render: (lead: Lead) => React.ReactNode };
  }
> = {
  brand: {
    track: 'branding',
    label: 'Brand Consulting',
    icon: StyleOutlined,
    briefPanel: BrandConsultingEnquiriesPanel,
    detail: { header: 'Project / company', render: (lead) => lead.projectName || lead.company || '-' },
  },
  social: {
    track: 'social_media',
    label: 'Social Media',
    icon: ShareOutlined,
    briefPanel: SocialMediaEnquiriesPanel,
    detail: { header: 'Project / company', render: (lead) => lead.projectName || lead.company || '-' },
  },
  hh: {
    track: 'happening_hyderabad',
    label: 'Happening Hyderabad',
    icon: CampaignOutlined,
    briefPanel: HappeningHyderabadEnquiriesPanel,
    detail: { header: 'Business', render: (lead) => lead.company || lead.projectName || '-' },
  },
};

/**
 * Brand / Social / HH tab on Branding and Marketing: the company leads for that service
 * (owner, stage, follow-up, notes) like Sales Mandate. Open brief shows the full brief with
 * Print. "All briefs" keeps the raw brief list. These leads never show on the sales desk.
 */
const BriefLeadsTab: React.FC<{ kind: Kind }> = ({ kind }) => {
  const [view, setView] = useState<'leads' | 'briefs'>('leads');
  const cfg = CONFIG[kind];
  const BriefPanel = cfg.briefPanel;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={view}
          onChange={(_e, next) => next && setView(next)}
        >
          <ToggleButton value="leads">Leads</ToggleButton>
          <ToggleButton value="briefs">All briefs</ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="caption" color="text.secondary">
          {view === 'leads'
            ? 'One lead per person. Open a lead, then Open brief for the full brief and Print.'
            : 'Every brief as it came in from the website.'}
        </Typography>
      </Box>

      {view === 'leads' ? (
        <MarketingLeadsPanel
          key={kind}
          listKey={`brief-${kind}`}
          baseParams={{ track: cfg.track }}
          noun={`${cfg.label} lead`}
          icon={cfg.icon}
          searchPlaceholder="Search name, email, phone, or company"
          filterTitle={`Filter ${cfg.label} leads`}
          filterSubtitle={`${cfg.label} brief leads only. Filters run on the whole list.`}
          filterFields={['owner', 'stage', 'temperature', 'followUp', 'created']}
          detailColumn={cfg.detail}
          showSourceColumn={false}
          marketingStages
          briefDialog={BriefPanel}
          errorTitle={`Could not load ${cfg.label} leads`}
          emptyTitle={`No ${cfg.label} leads yet`}
          emptyText="Each website brief becomes one lead here. The same person sending again stays one lead."
        />
      ) : (
        <BriefPanel />
      )}
    </Box>
  );
};

export default BriefLeadsTab;

import React, { useState } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import PageHeader from '../../Components/PageHeader';
import BrandConsultingEnquiriesPanel from './BrandConsultingEnquiriesPanel';
import SocialMediaEnquiriesPanel from './SocialMediaEnquiriesPanel';
import BrandConsultingChecklistsPanel from './BrandConsultingChecklistsPanel';
import HappeningHyderabadEnquiriesPanel from './HappeningHyderabadEnquiriesPanel';

type BriefTab = 'brand' | 'social' | 'hh' | 'checklist';

const ServiceBriefs: React.FC = () => {
  const [tab, setTab] = useState<BriefTab>('brand');

  return (
    <Box sx={{ p: { xs: 1, sm: 2 } }}>
      <PageHeader
        title="Service briefs"
        description="Brand Consulting, Social Media, Happening Hyderabad feature requests, and internal brand checklists."
        crumbs={[{ label: 'Service briefs' }]}
      />

      <Tabs
        value={tab}
        onChange={(_, value: BriefTab) => setTab(value)}
        sx={{ mb: 2, minHeight: 42 }}
        variant="scrollable"
        allowScrollButtonsMobile
      >
        <Tab value="brand" label="Brand Consulting" />
        <Tab value="social" label="Social Media" />
        <Tab value="hh" label="Happening Hyderabad" />
        <Tab value="checklist" label="Brand checklist" />
      </Tabs>

      {tab === 'brand' && <BrandConsultingEnquiriesPanel />}
      {tab === 'social' && <SocialMediaEnquiriesPanel />}
      {tab === 'hh' && <HappeningHyderabadEnquiriesPanel />}
      {tab === 'checklist' && <BrandConsultingChecklistsPanel />}
    </Box>
  );
};

export default ServiceBriefs;

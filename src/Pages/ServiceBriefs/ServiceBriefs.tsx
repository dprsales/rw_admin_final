import React, { useState } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../Components/PageHeader';
import BrandConsultingEnquiriesPanel from './BrandConsultingEnquiriesPanel';
import SocialMediaEnquiriesPanel from './SocialMediaEnquiriesPanel';
import BrandConsultingChecklistsPanel from './BrandConsultingChecklistsPanel';
import HappeningHyderabadEnquiriesPanel from './HappeningHyderabadEnquiriesPanel';
import MandateLeadsPanel from './MandateLeadsPanel';
import ContactLeadsPanel from './ContactLeadsPanel';

type BriefTab = 'brand' | 'social' | 'hh' | 'mandate' | 'contact' | 'checklist';
const BRIEF_TABS: BriefTab[] = ['brand', 'social', 'hh', 'mandate', 'contact', 'checklist'];

const ServiceBriefs: React.FC = () => {
  const [searchParams] = useSearchParams();
  /** Team emails link here as /service-briefs?tab=brand|social|contact... */
  const [tab, setTab] = useState<BriefTab>(() => {
    const wanted = searchParams.get('tab') as BriefTab | null;
    return wanted && BRIEF_TABS.includes(wanted) ? wanted : 'brand';
  });

  return (
    <Box sx={{ p: { xs: 1, sm: 2 } }}>
      <PageHeader
        title="Branding & Marketing"
        description="Briefs for Brand, Social, and Happening Hyderabad. Sales Mandate is one realty list plus Add Lead. Contact is the website inbox. Checklist stays internal."
        crumbs={[{ label: 'Branding & Marketing' }]}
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
        <Tab value="mandate" label="Sales Mandate" />
        <Tab value="contact" label="Contact" />
        <Tab value="checklist" label="Brand checklist" />
      </Tabs>

      {tab === 'brand' && <BrandConsultingEnquiriesPanel />}
      {tab === 'social' && <SocialMediaEnquiriesPanel />}
      {tab === 'hh' && <HappeningHyderabadEnquiriesPanel />}
      {tab === 'mandate' && <MandateLeadsPanel />}
      {tab === 'contact' && <ContactLeadsPanel />}
      {tab === 'checklist' && <BrandConsultingChecklistsPanel />}
    </Box>
  );
};

export default ServiceBriefs;

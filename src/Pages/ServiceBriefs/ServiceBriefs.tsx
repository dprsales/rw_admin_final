import React, { useEffect, useState } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../Components/PageHeader';
import BrandConsultingChecklistsPanel from './BrandConsultingChecklistsPanel';
import BriefLeadsTab from './BriefLeadsTab';
import MandateLeadsPanel from './MandateLeadsPanel';
import ContactLeadsPanel from './ContactLeadsPanel';
import MarketingHomeCards, { type HomeCardTarget } from './MarketingHomeCards';
import type { LeadFilterValues } from '../Leads/LeadFilters';

type BriefTab = 'brand' | 'social' | 'hh' | 'mandate' | 'contact' | 'checklist';
const BRIEF_TABS: BriefTab[] = ['brand', 'social', 'hh', 'mandate', 'contact', 'checklist'];

const ServiceBriefs: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  /** Team emails link here as /service-briefs?tab=brand|social|contact... */
  const [tab, setTab] = useState<BriefTab>(() => {
    const wanted = searchParams.get('tab') as BriefTab | null;
    return wanted && BRIEF_TABS.includes(wanted) ? wanted : 'brand';
  });
  // M6: a home card opens its tab with a filter set. `presetKey` remounts the list so it applies.
  const [preset, setPreset] = useState<Partial<LeadFilterValues> | undefined>();
  const [presetKey, setPresetKey] = useState(0);

  // M4: keep the open tab in the address bar so saves are stamped with the right tab
  // (and a refresh stays on it).
  useEffect(() => {
    if (searchParams.get('tab') !== tab) {
      const next = new URLSearchParams(searchParams);
      next.set('tab', tab);
      setSearchParams(next, { replace: true });
    }
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const openFromCard = (target: HomeCardTarget) => {
    const map: Record<HomeCardTarget, [BriefTab, Partial<LeadFilterValues> | undefined]> = {
      brand: ['brand', { stages: ['new_lead'] }],
      social: ['social', { stages: ['new_lead'] }],
      hh: ['hh', { stages: ['new_lead'] }],
      contact: ['contact', { stages: ['new_lead'] }],
      'mandate-mine': ['mandate', { owner: 'me' }],
      mandate: ['mandate', undefined],
    };
    const [nextTab, filters] = map[target];
    setTab(nextTab);
    setPreset(filters);
    setPresetKey((k) => k + 1);
  };

  return (
    <Box sx={{ p: { xs: 1, sm: 2 } }}>
      <PageHeader
        title="Branding & Marketing"
        description="Brand, Social, and Happening Hyderabad are leads from website briefs, kept off the sales desk. Sales Mandate is every realty lead plus Add Lead. Contact is the website inbox. Checklist stays internal."
        crumbs={[{ label: 'Branding & Marketing' }]}
      />

      <MarketingHomeCards onOpen={openFromCard} />

      <Tabs
        value={tab}
        onChange={(_, value: BriefTab) => {
          setTab(value);
          setPreset(undefined);
        }}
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

      {tab === 'brand' && <BriefLeadsTab key={`brand-${presetKey}`} kind="brand" initialFilters={preset} />}
      {tab === 'social' && <BriefLeadsTab key={`social-${presetKey}`} kind="social" initialFilters={preset} />}
      {tab === 'hh' && <BriefLeadsTab key={`hh-${presetKey}`} kind="hh" initialFilters={preset} />}
      {tab === 'mandate' && <MandateLeadsPanel key={`mandate-${presetKey}`} initialFilters={preset} />}
      {tab === 'contact' && <ContactLeadsPanel key={`contact-${presetKey}`} initialFilters={preset} />}
      {tab === 'checklist' && <BrandConsultingChecklistsPanel />}
    </Box>
  );
};

export default ServiceBriefs;

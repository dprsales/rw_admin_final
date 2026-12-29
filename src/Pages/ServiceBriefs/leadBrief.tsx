import React from 'react';
import type { Lead } from '../Leads/Leads';
import BrandConsultingEnquiriesPanel, { brandPrintDoc, type BrandConsultingEnquiryRow } from './BrandConsultingEnquiriesPanel';
import SocialMediaEnquiriesPanel, { socialPrintDoc, type SocialMediaEnquiryRow } from './SocialMediaEnquiriesPanel';
import HappeningHyderabadEnquiriesPanel, { hhPrintDoc, type HappeningHyderabadEnquiryRow } from './HappeningHyderabadEnquiriesPanel';
import type { PrintDoc } from './printBrief';

type BriefKind = 'brand' | 'social' | 'hh';

const KIND_BY_TRACK: Record<string, BriefKind> = {
  branding: 'brand',
  social_media: 'social',
  happening_hyderabad: 'hh',
};

const DOC: Record<BriefKind, (brief: unknown) => PrintDoc> = {
  brand: (brief) => brandPrintDoc(brief as BrandConsultingEnquiryRow),
  social: (brief) => socialPrintDoc(brief as SocialMediaEnquiryRow),
  hh: (brief) => hhPrintDoc(brief as HappeningHyderabadEnquiryRow),
};

function briefKind(lead: Lead): BriefKind | null {
  if (lead.briefKind && lead.briefKind in DOC) return lead.briefKind as BriefKind;
  return KIND_BY_TRACK[String(lead.formTrack || '')] || null;
}

/** Brand / Social / HH lead that came with a filled website form. */
export function hasLeadBrief(lead?: Lead | null): boolean {
  return Boolean(lead?.brief && briefKind(lead));
}

export type LeadBriefDoc = { submittedAt?: string; doc: PrintDoc };

/** Every form this person sent for this service, newest first. The screen and the print share it. */
export function leadBriefDocs(lead: Lead): LeadBriefDoc[] {
  const kind = briefKind(lead);
  if (!kind || !lead.brief) return [];
  return [lead.brief, ...[...(lead.briefHistory || [])].reverse()].map((brief) => ({
    submittedAt: brief.createdAt,
    doc: DOC[kind](brief),
  }));
}

/** Edit window for the newest form on a lead. */
export const LeadBriefEditor: React.FC<{ lead: Lead; onClose: () => void }> = ({ lead, onClose }) => {
  const kind = briefKind(lead);
  if (kind === 'brand') return <BrandConsultingEnquiriesPanel briefLead={lead} onClose={onClose} />;
  if (kind === 'social') return <SocialMediaEnquiriesPanel briefLead={lead} onClose={onClose} />;
  if (kind === 'hh') return <HappeningHyderabadEnquiriesPanel briefLead={lead} onClose={onClose} />;
  return null;
};

import React from 'react';
import { MailOutline } from '@mui/icons-material';
import MarketingLeadsPanel from './MarketingLeadsPanel';
import type { LeadFilterValues } from '../Leads/LeadFilters';

const CONTACT_PARAMS = { source: 'contact' } as const;

/** Contact form puts "Interested in: X" in the message. */
function interestFromMessage(message?: string): string {
  const hit = String(message || '').match(/Interested in:\s*(.+)/i);
  return hit ? hit[1].split('\n')[0].trim() : '-';
}

/**
 * Contact tab on Branding and Marketing (M9): website /contact people.
 * Same company leads (source=contact) as admin Leads. Filters, status, heat, follow-up,
 * notes, files and WhatsApp through the shared lead side panel.
 */
const ContactLeadsPanel: React.FC<{ initialFilters?: Partial<LeadFilterValues> }> = ({ initialFilters }) => (
  <MarketingLeadsPanel
    listKey="contact"
    baseParams={CONTACT_PARAMS}
    noun="contact lead"
    icon={MailOutline}
    searchPlaceholder="Search name, email, or phone"
    filterTitle="Filter Contact leads"
    filterSubtitle="People from the website Contact page. Filters run on the whole list."
    filterFields={['owner', 'stage', 'temperature', 'followUp', 'created']}
    detailColumn={{ header: 'Interest', render: (lead) => interestFromMessage(lead.message) }}
    showSourceColumn={false}
    errorTitle="Could not load Contact leads"
    allowHandToSales
    initialFilters={initialFilters}
    emptyTitle="No Contact page people yet"
    emptyText="Website /contact submissions land here. Open one to add notes, set status, or follow up."
  />
);

export default ContactLeadsPanel;

/** Day 47: ready messages for a WhatsApp sent from the salesperson's own phone. */
export type WhatsAppMessage = 'first_hello' | 'site_visit' | 'brochure' | 'follow_up' | 'urgent' | 'blank';

type Parts = { hi: string; from: string; project: string };

export const WHATSAPP_MESSAGES: { value: WhatsAppMessage; label: string; hint?: string; text: (p: Parts) => string }[] = [
  {
    value: 'first_hello',
    label: 'First hello',
    text: ({ hi, from, project }) =>
      `${hi}, this is ${from}, about ${project || 'your enquiry'}. When is a good time to talk?`,
  },
  {
    value: 'site_visit',
    label: 'Site visit',
    text: ({ hi, project }) =>
      `${hi}, would you like to ${project ? `visit ${project}` : 'plan a site visit'}? Tell me a day and time that suits you.`,
  },
  {
    value: 'brochure',
    label: 'Brochure',
    hint: 'Attach the brochure in WhatsApp before you send.',
    text: ({ hi, project }) =>
      `${hi}, sharing the ${project ? `${project} ` : ''}brochure here. Tell me if you have any questions.`,
  },
  {
    value: 'follow_up',
    label: 'Follow-up',
    text: ({ hi, project }) => `${hi}, following up on ${project || 'your enquiry'}. Do you need any other details?`,
  },
  {
    value: 'urgent',
    label: 'Urgent',
    text: ({ hi, project }) =>
      `${hi}, I have an important update on ${project || 'your enquiry'}. Please call me when you are free.`,
  },
  { value: 'blank', label: 'Empty chat', text: () => '' },
];

/** The message name for a log line. Empty when they wrote their own. */
export const whatsappLabel = (value?: string) =>
  value === 'blank' ? '' : WHATSAPP_MESSAGES.find((m) => m.value === value)?.label || '';

const proper = (word: string) =>
  word === word.toUpperCase() || word === word.toLowerCase()
    ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    : word;

/** "Hi Asha", or plain "Hi" when the name is missing or only initials. */
export function greeting(name: string) {
  const first = name.trim().split(/\s+/).find((w) => /^\p{L}[\p{L}\p{M}'-]{2,}$/u.test(w));
  return first && !/^(unknown|test|lead)$/i.test(first) ? `Hi ${proper(first)}` : 'Hi';
}

export function sender(userName?: string) {
  const first = String(userName || '').trim().split(/\s+/)[0];
  return first && first !== 'Team' ? `${proper(first)} from Team Rajiv Williams` : 'Team Rajiv Williams';
}

export function whatsappLink(phone: string, text = '') {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  const link = `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
  return text.trim() ? `${link}?text=${encodeURIComponent(text.trim())}` : link;
}

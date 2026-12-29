/** Same codes as the API (merchandising_backend/src/requirements/requirement.schema.ts). */
export const WANT: Record<string, string> = {
  buy: 'Buy', rent: 'Rent', lease: 'Lease', develop: 'Land to develop', invest: 'Investment', other: 'Something else',
}
export const TYPE: Record<string, string> = {
  plot: 'Plot', land: 'Land', apartment: 'Apartment', villa: 'Villa', independent_house: 'Independent house',
  commercial: 'Commercial', other: 'Other',
}
export const UNIT: Record<string, string> = { sq_yd: 'sq yd', sq_ft: 'sq ft', acres: 'acres' }
export const WHO: Record<string, string> = { direct: 'Direct, for themselves', broker: 'Broker', company: 'Company' }
export const WHEN: Record<string, string> = {
  now: 'Now', '3_months': 'In 3 months', '3_6_months': '3 to 6 months', exploring: 'Just exploring',
}
export const BUDGET_BUY: Record<string, string> = {
  under_50l: 'Under ₹50 L', '50l_1cr': '₹50 L to 1 Cr', '1_2cr': '₹1 to 2 Cr', '2_5cr': '₹2 to 5 Cr',
  '5_10cr': '₹5 to 10 Cr', '10cr_plus': '₹10 Cr+', discuss: 'Prefer to discuss',
}
export const BUDGET_RENT: Record<string, string> = {
  rent_under_25k: 'Under ₹25k a month', rent_25_50k: '₹25k to 50k a month', rent_50k_1l: '₹50k to 1 L a month',
  rent_1l_plus: '₹1 L+ a month', discuss: 'Prefer to discuss',
}
export const CLOSED_WHY: Record<string, string> = { found: 'Found', withdrawn: 'Withdrawn', expired: '45 days over' }

export type RequirementReply = {
  _id: string; who: 'owner' | 'broker'; name: string; phone: string; area: string; bhk?: string; size?: string; price?: string
  note?: string; leadId?: string; feeTermsText?: string; seen: boolean; createdAt: string
}
export type RequirementRow = {
  _id: string; ref: string; status: 'waiting' | 'live' | 'closed' | 'declined'; closeReason?: string
  want: string; wantOther?: string; propertyType: string; typeOther?: string; areas: string[]; sizeText?: string; bhk?: string; budget?: string
  timeline?: string; purpose?: string; large: boolean; words?: string; alsoDeal?: boolean
  name: string; phone: string; email?: string; who: string; channel?: string; leadId?: string; addedBy?: string
  showPublic: boolean; showPublicBy?: string
  publicText: { title: string; areas: string[]; size?: string; budget?: string; when?: string; details?: string }
  publishedAt?: string; expiresAt?: string; statusBy?: string
  replies: RequirementReply[]; newReplies: number; createdAt: string
}

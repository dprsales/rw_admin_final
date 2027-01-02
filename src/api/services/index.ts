import axios from "axios";
import { http } from "../http";

// Auth
export const authLogin = (data: any) => {
  return http.post("/auth/login", data);
};



// export const getProjects = () => {
//   return http.get("/projects");
// }

// api/services.ts

export const getProjects = async (page = 1, search = '', limit = 100) => {
  const response = await http.get("/projects", {
    params: { page, limit, search },
  });
  return response.data; // ✅ Only return the actual data payload
};


export const getProjectDetails = (slug: string) => {
  return http.get(`/projects/${slug}`);
};

export const addProject = (data: any) => {
  return http.post("/projects", data);
};


//update hero section

export const updateProjectSection = (slug: string, section: string, data: any) => {
  return http.put(`/projects/${slug}/${section}`, data);
};



// herosection
export const heroSection = (slug: string, heroSection: any) => {
  return http.post(`/projects/${slug}/herosection`, heroSection);
};



//about section

export const aboutSection = (slug: string, aboutsection: any) => {
  return http.post(`/projects/${slug}/aboutsection`, aboutsection);
}; 

//gallery
export const gallerySection  = (slug: string, gallerysections: any) => {
  return http.post(`/projects/${slug}/gallerysection`, gallerysections);
}; 

//layout
export const layoutSection   = (slug: string, layoutsections: any) => {
  return http.post(`/projects/${slug}/layoutsection`, layoutsections);
}; 
//floorplans
export const floorPlans   = (slug: string, floorplan: any) => {
  return http.post(`/projects/${slug}/floorplans`, floorplan);
}; 
//amenities
export const amenity   = (slug: string, amenity: any) => {
  return http.post(`/projects/${slug}/amenities`, amenity);
};

//connected living
export const getConnectedLiving   = (slug: string, connectedlivings: any) => {
  return http.post(`/projects/${slug}/connectedliving`, connectedlivings);
};





// Leads
// export const getLeads = () => {
//   return http.get("/leads");
// };

export type GetLeadsParams = {
  page?: number;
  limit?: number;
  ownerId?: string;
  projectId?: string;
  stage?: string;
  phone?: string;
  source?: string;
  type?: string;
  temperature?: string;
  /** today, tomorrow and overdue come back in time order, the longest waiting first. */
  followUp?: 'today' | 'tomorrow' | 'overdue' | 'none';
  q?: string;
  /** CRM source list, comma joined (meta,google). Website also matches blanks. */
  crmSource?: string;
  /** Line of business, comma joined. Realty = every realty lead (project page, realty form, Meta, import). */
  service?: string;
  /** Branding and Marketing desk only: branding | social_media | happening_hyderabad. */
  track?: string;
  /** Office Leads only: include Brand / Social / HH leads (the sales desk never does). */
  includeMarketing?: boolean;
  krisah?: 'completed' | 'invite_sent' | 'not_started' | '';
  hasEmail?: 'yes' | 'no';
  hasPhone?: 'yes' | 'no';
  /** yyyy-mm-dd, India day. */
  createdFrom?: string;
  createdTo?: string;
  /** Lists opened from a dashboard number (see crm/crmListLink.ts). */
  open?: string;
  untouched?: string;
  work?: string;
  calledFrom?: string;
  calledTo?: string;
  calledBy?: string;
  closedFrom?: string;
  closedTo?: string;
  visitFrom?: string;
  visitTo?: string;
  projectText?: string;
  src?: string;
};

/** The list's filters as the API reads them. */
const leadFilterQuery = (params: GetLeadsParams) => ({
  ...(params.ownerId ? { ownerId: params.ownerId } : {}),
  ...(params.projectId ? { projectId: params.projectId } : {}),
  ...(params.stage ? { stage: params.stage } : {}),
  ...(params.phone ? { phone: params.phone } : {}),
  ...(params.source ? { source: params.source } : {}),
  ...(params.type ? { type: params.type } : {}),
  ...(params.temperature ? { temperature: params.temperature } : {}),
  ...(params.followUp ? { followUp: params.followUp } : {}),
  ...(params.q ? { q: params.q } : {}),
  ...(params.crmSource ? { crmSource: params.crmSource } : {}),
  ...(params.service ? { service: params.service } : {}),
  ...(params.track ? { track: params.track } : {}),
  ...(params.includeMarketing ? { includeMarketing: '1' } : {}),
  ...(params.krisah ? { krisah: params.krisah } : {}),
  ...(params.hasEmail ? { hasEmail: params.hasEmail } : {}),
  ...(params.hasPhone ? { hasPhone: params.hasPhone } : {}),
  ...(params.createdFrom ? { createdFrom: params.createdFrom } : {}),
  ...(params.createdTo ? { createdTo: params.createdTo } : {}),
  open: params.open,
  untouched: params.untouched,
  work: params.work,
  calledFrom: params.calledFrom,
  calledTo: params.calledTo,
  calledBy: params.calledBy,
  closedFrom: params.closedFrom,
  closedTo: params.closedTo,
  visitFrom: params.visitFrom,
  visitTo: params.visitTo,
  projectText: params.projectText,
  src: params.src,
});

/**
 * Day 11: paged list; optional owner / project / stage / phone filters.
 * Pass ownerId `unassigned` for the open pool (managers), or `me` for the signed-in user.
 * Day 27: temperature and followUp (today / overdue / none, India calendar day).
 * Day 28: `q` searches name / project on the server with the page.
 */
export const getLeads = async (params: GetLeadsParams = {}) => {
  const response = await http.get('/leads', {
    params: { page: params.page ?? 1, limit: params.limit ?? 25, ...leadFilterQuery(params) },
  });
  return response.data; // { totalCount, page, limit, totalPages, leads }
};

export type ShareCounts = { total: number; counts: Record<string, number> };

/** Each stage and heat of the same leads the list is showing. */
export const getLeadStatusShare = async (params: GetLeadsParams = {}) => {
  const response = await http.get('/leads/meta/status-share', { params: leadFilterQuery(params) });
  return response.data as { stages: ShareCounts; temperatures: ShareCounts };
};

export const getLeadDetails = (leadId: string) => {
  return http.get(`/leads/${leadId}`);
};

export const addLead = (data: any) => {
  return http.post("/leads", data);
};

/** Interim desk hand-create (auth). Prefer this over public addLead. */
export type StaffLeadPayload = {
  name: string;
  email?: string;
  phoneNumber: string;
  type?: 'project' | 'contact' | 'coaching';
  projectName?: string;
  projectId?: string;
  message?: string;
  pageSource?: string;
  crmSource?: string;
  stage?: string;
  temperature?: string;
  /** Needed when the lead is added as Lost. */
  lostReason?: string;
  ownerId?: string;
  /** Partner transfer: channel partner (person) who passed the lead. */
  channelPartnerId?: string;
  /** Brand / Social / HH tab: the service this lead belongs to. */
  formTrack?: 'branding' | 'social_media' | 'happening_hyderabad';
};

export const addStaffLead = async (data: StaffLeadPayload) => {
  const response = await http.post('/leads/staff', data);
  return response.data; // { message, leadId, lead }
};

/** One normalized row for Privyr / desk CSV import. */
export type StaffLeadImportRow = {
  name: string;
  phoneNumber: string;
  email?: string;
  message?: string;
  projectName?: string;
  pageSource?: string;
  crmSource?: string;
  /** S1: company source outside the built-in list. */
  sourceLabel?: string;
  stage?: string;
  temperature?: string;
  ownerId?: string;
  ownerEmail?: string;
  importRef?: string;
  createdAt?: string;
  importKind?: 'privyr' | 'meta';
  formAnswers?: Record<string, string>;
  /** Sheet Notes column: saved as a Team Notes entry under the uploader. */
  teamNote?: string;
};

export type StaffLeadImportResult = {
  message: string;
  created: number;
  updated?: number;
  skippedDuplicate: number;
  skippedInvalid: number;
  errors?: { row: number; reason: string }[];
  leadIds?: string[];
};

export const importStaffLeads = async (
  rows: StaffLeadImportRow[],
): Promise<StaffLeadImportResult> => {
  const response = await http.post('/leads/staff/import', { rows });
  return response.data;
};

export type WhatsappAgentStatus = {
  enabled: boolean;
  agentEnabled: boolean;
  autoTemplatesEnabled: boolean;
  configured: boolean;
  note?: string;
  message?: string;
};

export const getWhatsappAgentStatus = async (): Promise<WhatsappAgentStatus> => {
  const response = await http.get('/whatsapp/agent');
  return response.data;
};

export const setWhatsappControls = async (patch: {
  agentEnabled?: boolean;
  autoTemplatesEnabled?: boolean;
}): Promise<WhatsappAgentStatus> => {
  const response = await http.patch('/whatsapp/agent', patch);
  return response.data;
};

export type AssignableOwner = {
  /** Projects this person is kept to. Empty = any project. */
  projects?: { _id: string; title: string }[];
  _id: string;
  name: string;
  email: string;
  usertype: string;
};

/** Assign pickers. Admin screens: every active person. `crm`: the Sales CRM desk list. */
export const getAssignableLeadOwners = async (scope: 'admin' | 'crm' = 'admin'): Promise<AssignableOwner[]> => {
  const response = await http.get('/leads/meta/assignable-owners', {
    params: scope === 'crm' ? { scope: 'crm' } : {},
  });
  return response.data?.owners || [];
};

/** Dashboard numbers counted on the server over every lead the viewer can open. */
export type DeskSummary = {
  total: number;
  overdue: number;
  today: number;
  hot: number;
  visits: number;
  booked: number;
  stages: Record<string, number>;
  temps: Record<string, number>;
  projects: {
    projectId: string | null;
    /** Typed name when the lead is not linked to a project; `none` when nothing was typed. */
    projectText?: string | null;
    name: string;
    open: number;
    hot: number;
    overdue: number;
  }[];
  /** New leads per India day, last 30 days, oldest first. */
  daily?: { day: string; n: number }[];
  /** Lead count per raw source; the admin turns these into labels. */
  sources?: { crmSource: string | null; source: string | null; sourceLabel: string | null; n: number }[];
};
export const getDeskSummary = async (): Promise<DeskSummary> => {
  const response = await http.get('/leads/meta/desk-summary');
  return response.data as DeskSummary;
};

/** Leadership dashboard: dates and filters, the same on both calls. */
export type DashboardFilters = {
  range?: string;
  from?: string;
  to?: string;
  ownerId?: string;
  projectId?: string;
  projectText?: string;
  src?: string;
};
export type DashboardProject = { projectId: string | null; projectText: string | null; name: string };
export type DashboardSource = {
  crmSource: string | null;
  source: string | null;
  sourceLabel: string | null;
  key: string;
};
export type LeadershipDashboard = {
  range: { key: string; days: number };
  updatedAt: string;
  cards: {
    newLeads: { now: number; prev: number };
    unassigned: { now: number; oldestAt: string | null };
    overdue: { now: number };
    hot: { now: number };
    siteVisits: { now: number; prev: number };
    won: { now: number; prev: number };
  };
  /** `by` = the same count split by source key. */
  /** The day chart: the dates picked, or the last 7 days when fewer are picked. */
  trend: { day: string; n: number; by: Record<string, number>; calls: number; picked: boolean }[];
  /** The same day by the hour, only when one day is picked. */
  hours: { hour: number; n: number; by: Record<string, number>; calls: number }[] | null;
  daily: { day: string; n: number; by: Record<string, number> }[];
  /** Open leads by days since they came in; the two days open the same leads in the list. */
  ages: { key: string; fromDay: string | null; toDay: string; n: number }[];
  activity: {
    at: string;
    kind: 'new' | 'call' | 'whatsapp' | 'note' | 'stage' | 'owner' | 'unowned' | 'detail' | 'file' | 'note_edited' | 'note_deleted';
    leadId: string;
    leadName: string;
    who: string;
    value: string;
    note: string;
    count: number;
    changes?: { field: string; from: unknown; to: unknown }[];
  }[];
  sources: (DashboardSource & { n: number })[];
  projects: {
    count: number;
    top: (DashboardProject & { total: number; new: number; working: number; won: number; lost: number })[];
  };
  funnel: {
    steps: { key: string; label: string; now: number; reached: number; fromPrevPct: number | null }[];
    lost: number;
    nurture: number;
  };
  temperature: Record<string, number>;
  options: { people: LinePerson[]; projects: DashboardProject[]; sources: DashboardSource[] };
  calls: {
    firstCallAt: string | null;
    total: number;
    /** People called, each counted once. */
    leads: number;
    connected: number;
    connectedPct: number | null;
    outcomes: Record<string, number>;
    daily: { day: string; n: number }[];
  };
};
export const getLeadershipDashboard = async (params: DashboardFilters): Promise<LeadershipDashboard> =>
  (await http.get('/leads/meta/dashboard', { params, quiet: true })).data;

/** Open leads by what each needs next. Every open lead is in exactly one group. */
export type LeadWork = { fresh: number; noDate: number; dated: number; refused: number };
export type TeamRow = {
  personId: string;
  name: string;
  open: number;
  newToday: number;
  today: number;
  overdue: number;
  hot: number;
  siteVisits: number;
  won: number;
  calls: number;
  work: LeadWork;
  callsToday: number;
  lastCallToday: string | null;
  outcomesToday: Record<string, number>;
  lastActivityAt: string | null;
  stale: boolean;
};
export type AttentionList = {
  total: number;
  leads: {
    leadId: string;
    name: string;
    projectName: string;
    ownerName: string;
    createdAt: string | null;
    nextFollowUpAt: string | null;
  }[];
};
export type LeadershipTeam = {
  people: TeamRow[];
  work: LeadWork & { open: number; callsToday: number };
  attention: Record<'unassigned' | 'overdue' | 'hotNoFollowUp' | 'untouched' | 'noDate', AttentionList>;
};
export const getLeadershipTeam = async (params: DashboardFilters): Promise<LeadershipTeam> =>
  (await http.get('/leads/meta/dashboard/team', { params, quiet: true })).data;

export type WorkSlot = {
  /** yyyy-mm-dd, or the hour (0 to 23). */
  key: string;
  picked: boolean;
  calls: number;
  whatsapps?: number;
  notes: number;
  stages: number;
  other: number;
  projects: Record<string, number>;
};

/** One person's page: their leads now, and what they did each day. */
export type PersonWork = {
  updatedAt: string;
  person: {
    _id: string;
    name: string;
    usertype: string;
    crmRole: string;
    active: boolean;
    projects: string[];
    reportsTo: string;
  };
  now: TeamRow;
  calls: { total: number; leads: number; outcomes: Record<string, number> };
  days: {
    day: string;
    firstAt: string;
    lastAt: string;
    calls: number;
    whatsapps?: number;
    notes: number;
    stages: number;
    transfers: number;
    updates: number;
  }[];
  /** Every day in the dates, or the last 7 days when fewer are picked. */
  chart: WorkSlot[];
  /** The same day by the hour, only when one day is picked. */
  hours: WorkSlot[] | null;
  projects: { name: string; n: number }[];
  activity: LeadershipDashboard['activity'];
  more: boolean;
  unlisted: boolean;
};
/** My Day: counts for the signed-in person only. */
export type MyDay = {
  work: LeadWork & { open: number };
  callsToday: number;
  lastCallToday: string | null;
  calledToday: Record<string, { at: string; outcome: string }>;
  chart: WorkSlot[];
  hours: null;
  projects: { name: string; n: number }[];
};
export const getMyDay = async (): Promise<MyDay> => (await http.get('/leads/meta/my-day', { quiet: true })).data;
export const getPersonWork = async (id: string, params: DashboardFilters): Promise<PersonWork> =>
  (await http.get(`/leads/meta/person/${encodeURIComponent(id)}`, { params, quiet: true })).data;

/** Super admin only: who did what on leads. Read only by design. */
export type LeadChangeRow = {
  _id: string;
  at: string;
  kind: string;
  leadId: string;
  leadName: string;
  leadPhone: string;
  personId: string | null;
  personName: string;
  personRole: string;
  /** Where they did it. Empty for the system and for lines before this was recorded. */
  panel?: 'crm' | 'admin' | null;
  changes: { field: string; from: unknown; to: unknown }[];
  text: string;
};
export type LeadChangeFilters = {
  leadId?: string;
  person?: string;
  kind?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
};
export const getLeadChanges = async (
  params: LeadChangeFilters,
): Promise<{
  total: number;
  page: number;
  totalPages: number;
  people: { _id: string; name: string }[];
  rows: LeadChangeRow[];
}> => (await http.get('/leads/meta/changes', { params })).data;

export type ActivityRow = {
  _id: string;
  at: string;
  area: 'leads' | 'careers' | 'marketing';
  kind: 'added' | 'changed' | 'deleted' | 'note' | 'note_edited' | 'note_deleted' | 'call' | 'whatsapp' | 'file';
  recordType: 'lead' | 'application' | 'resume' | 'hiring_post' | 'job' | 'checklist';
  recordId: string;
  title: string;
  phone: string;
  personId: string | null;
  personName: string;
  /** Where they did it. Empty for the system and for lines before this was recorded. */
  panel?: 'crm' | 'admin' | null;
  changes: { field: string; from: unknown; to: unknown; hidden?: boolean }[];
  text: string;
};
export type ActivityFilters = {
  area?: string;
  panel?: string;
  person?: string;
  kind?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  limit?: number;
};
/** Super admin, admin and CEO: who did what across leads, careers and marketing. */
export const getActivityLog = async (
  params: ActivityFilters,
): Promise<{
  total: number;
  page: number;
  totalPages: number;
  since: string | null;
  people: { _id: string; name: string }[];
  rows: ActivityRow[];
}> => (await http.get('/activity-log', { params })).data;

/** Day 37: people this viewer may filter the CRM lead list by (manager: their line). */
export type LinePerson = { _id: string; name: string; isMe: boolean };
export const getLinePeople = async (): Promise<LinePerson[]> => {
  const response = await http.get('/leads/meta/line-people');
  return response.data?.people || [];
};

export type CrmDeskPerson = {
  _id: string;
  name: string;
  email: string;
  phone: string;
  /** False when a super admin stopped their sign-in. */
  active: boolean;
  openLeads: number;
  usertype: string;
  /** Job title, such as Sales Manager. Empty when not set. */
  jobRole?: string;
  /** False: their login cannot open the CRM. */
  crmLogin?: boolean;
  /** CRM screens picked for this person; null = every screen of their access level. */
  screens?: string[] | null;
  /** False: can look at leads but not change them. */
  canEdit?: boolean;
  crmRole: string;
  reportsToUserId: string;
  crmProjectIds: string[];
};

export type CrmDeskProject = {
  _id: string;
  name: string;
};

/** Super admin: add a salesperson login from the CRM. */
export const createCrmPerson = async (data: {
  name: string;
  email: string;
  phone: string;
  password: string;
  crmRole: string;
  reportsToUserId?: string;
  crmProjectIds: string[];
  jobRole?: string;
  screens?: string[];
  canEdit?: boolean;
}): Promise<{ _id: string; message: string }> => {
  const response = await http.post('/leads/meta/crm-people', data);
  return response.data;
};

/** Super admin: stop sign-in (their open leads move or go unassigned), or allow it again. */
export const setCrmPersonAccess = async (
  userId: string,
  data: { enabled: boolean; moveLeadsTo?: string },
): Promise<{ message: string; moved: number }> => {
  const response = await http.patch(`/leads/meta/crm-people/${encodeURIComponent(userId)}/access`, data);
  return response.data;
};

export const getCrmDesk = async (): Promise<{
  people: CrmDeskPerson[];
  projects: CrmDeskProject[];
}> => {
  const response = await http.get('/leads/meta/crm-desk');
  return {
    people: response.data?.people || [],
    projects: response.data?.projects || [],
  };
};

export const updateCrmDeskPerson = async (
  userId: string,
  patch: {
    crmRole?: string;
    reportsToUserId?: string | null;
    crmProjectIds?: string[];
    jobRole?: string;
    screens?: string[];
    canEdit?: boolean;
  },
) => {
  const response = await http.patch(`/leads/meta/crm-desk/${encodeURIComponent(userId)}`, patch);
  return response.data;
};

/** M5 Hand to sales: active salespeople and the projects they are ticked on (empty = all). */
export type SalesPerson = { _id: string; name: string; projectIds: string[] };
export const getSalesPeople = async (): Promise<SalesPerson[]> => {
  const response = await http.get('/leads/meta/sales-people');
  return response.data?.people || [];
};

/** M5: Branding and Marketing hands a Mandate / Contact lead to one salesperson. */
export const handLeadToSales = (leadId: string, data: { ownerId: string; note?: string }) =>
  http.post(`/leads/${leadId}/hand-to-sales`, data);

/** Branding and Marketing: edit the brief kept on a Brand / Social / HH lead. */
export const updateLeadBrief = (leadId: string, data: Record<string, unknown>) =>
  http.patch(`/leads/${leadId}/brief`, data);

export const updateLead = (leadId: string, data: any) => {
  return http.patch(`/leads/${leadId}`, data);
};

/** Day 39: one save after a call from the sales desk. */
export type LogCallBody = {
  outcome: 'connected' | 'no_answer' | 'busy' | 'wrong_number' | 'call_back' | 'not_interested';
  temperature?: string;
  nextFollowUpAt?: string;
  /** Day 45: agreed site visit, only with outcome connected. */
  siteVisitAt?: string;
  /** Day 46: why the lead is lost, with outcome not_interested. */
  lostReason?: string;
  note?: string;
};
export const logLeadCall = async (leadId: string, body: LogCallBody) => {
  const response = await http.post(`/leads/${leadId}/call-outcome`, body);
  return response.data as { ok: boolean; stage: string; stageMoved: boolean; deskCallCount: number };
};

/** Day 47: a WhatsApp sent from the salesperson's own phone, saved once they say it went. */
export const logLeadWhatsapp = async (leadId: string, body: { message: string; text?: string }) =>
  (await http.post(`/leads/${leadId}/whatsapp-sent`, body)).data as { ok: boolean };

export const addLeadNote = async (leadId: string, note: string) => {
  const response = await http.post(`/leads/${leadId}/notes`, { note });
  return response.data; // { activity }
};

export const updateLeadNote = async (leadId: string, noteId: string, note: string) => {
  const response = await http.patch(
    `/leads/${encodeURIComponent(String(leadId))}/notes/${encodeURIComponent(String(noteId))}`,
    { note: String(note) },
  );
  return response.data; // { activity }
};

export const deleteLeadNote = async (leadId: string, noteId: string) => {
  const response = await http.delete(
    `/leads/${encodeURIComponent(String(leadId))}/notes/${encodeURIComponent(String(noteId))}`,
  );
  return response.data; // { ok, id }
};

export type AssignOption = {
  _id: string;
  name: string;
  email: string;
  usertype: string;
  isMe: boolean;
  isOwner: boolean;
};

/** M6: Branding and Marketing home counts (same visibility as the marketing tabs). */
export type MarketingHome = {
  /** mine = marketing executive, team = marketing head, all = admin and leaders. */
  scope: 'mine' | 'team' | 'all';
  /** Monday of this week, India date (YYYY-MM-DD). */
  weekStartDay: string;
  briefsThisWeek: { total: number; brand: number; social: number; hh: number };
  contactThisWeek: number;
  openRealty: number;
  handedThisWeek: number;
};

export const getMarketingHome = async () => {
  const response = await http.get('/leads/meta/marketing-home');
  return response.data as MarketingHome;
};

/** S1: one entry in the company source list. key = built-in crmSource, or 'custom'. */
export type LeadSourceOption = { key: string; label: string; builtIn: boolean };

export const getLeadSources = async () => {
  const response = await http.get('/leads/meta/sources');
  return (response.data?.sources || []) as LeadSourceOption[];
};

/** S1: add a source for everyone (returns the existing one for a known spelling). */
export const addLeadSource = async (name: string) => {
  const response = await http.post('/leads/meta/sources', { name });
  return response.data as { source: LeadSourceOption; created: boolean };
};

export type PhoneMatch = {
  leadId?: string;
  stage?: string;
  projectName: string;
  createdAt?: string;
  owner: string;
};

/** Day 36: leads that already have this phone (warn on Add Lead, never block). */
export const checkLeadPhone = async (phone: string) => {
  const response = await http.get('/leads/meta/phone-check', { params: { phone } });
  return response.data as { count: number; matches: PhoneMatch[] };
};

/** Day 35: people the signed-in person may pick as owner of this lead. */
export const getAssignOptions = async (leadId: string) => {
  const response = await http.get(`/leads/${encodeURIComponent(String(leadId))}/assign-options`);
  return response.data as { canAssign: boolean; owners: AssignOption[]; projectName: string };
};

export const assignLeadOwner = async (leadId: string, ownerId: string | null) => {
  const response = await http.patch(`/leads/${encodeURIComponent(String(leadId))}/assign`, {
    ownerId,
  });
  return response.data;
};

export type SalesProject = {
  _id: string;
  title: string;
  location: string;
  slug: string;
  developer: string;
  propertyType: string;
  showOnSite: boolean;
  salesActive: boolean;
  salesOnly: boolean;
};

/** Project picker: active-for-sales projects matching `q` (name, area, developer). */
export const searchSalesProjects = async (q: string, limit = 20) => {
  const response = await http.get('/projects/sales/options', { params: { q: q || undefined, limit } });
  return (response.data?.projects || []) as SalesProject[];
};

/** Every project with its Shown on website / Active for sales switches. */
export const getSalesProjectsAll = async () => {
  const response = await http.get('/projects/sales/all');
  return (response.data?.projects || []) as SalesProject[];
};

/** Add a sales-only project (no landing page; hidden from the website). */
export const createSalesProject = async (data: {
  title: string;
  location: string;
  developer?: string;
  propertyType?: 'Apartments' | 'Villas';
}) => {
  const response = await http.post('/projects/sales', data);
  return response.data as SalesProject;
};

export const updateSalesProject = async (
  id: string,
  data: { showOnSite?: boolean; salesActive?: boolean; developer?: string },
) => {
  const response = await http.patch(`/projects/sales/${id}`, data);
  return response.data as SalesProject;
};

export type TransferPartner = {
  _id: string;
  name: string;
  agencyName: string;
  city: string;
  status: string;
  referenceNo: string;
};

/** Partner transfer on Add Lead: our channel partners (people), names only. */
/** Projects the signed-in person is kept to. Empty = any project. */
export const getMyProjects = async () => {
  const response = await http.get('/leads/meta/my-projects');
  return (response.data?.projects || []) as { _id: string; title: string }[];
};

export const getTransferPartners = async () => {
  const response = await http.get('/leads/meta/transfer-partners');
  return (response.data?.partners || []) as TransferPartner[];
};

/** Day 32: desk teammates for @mentions in lead notes (names only). */
export const getMentionablePeople = async () => {
  const response = await http.get('/leads/meta/mentionable');
  return response.data as { people: { id: string; name: string }[] };
};

export type LeadListNote = { _id: string; note: string; createdAt?: string; authorName?: string };

/** How many notes a lead has. `written` leaves out the lines the system adds by itself. */
export type LeadNoteCount = { total: number; written: number };

/** The newest notes of each lead on one list page, with the counts. Only reads, so it is safe to call for a whole page. */
export const getLeadListNotes = async (ids: string[]) => {
  const response = await http.get('/leads/meta/notes', { params: { ids: ids.join(',') } });
  return {
    notes: (response.data?.notes || {}) as Record<string, LeadListNote[]>,
    counts: (response.data?.counts || {}) as Record<string, LeadNoteCount>,
  };
};

/** One lead's notes, newest first, 30 at a time. Only reads. */
export const getLeadNotesPage = async (leadId: string, skip: number) => {
  const response = await http.get('/leads/meta/notes', { params: { ids: leadId, limit: 30, skip } });
  return {
    notes: (response.data?.notes?.[leadId] || []) as LeadListNote[],
    total: Number(response.data?.counts?.[leadId]?.total) || 0,
  };
};

export const getLeadActivities = async (leadId: string) => {
  // Cache-bust with query only. Do not send Cache-Control request headers
  // (they trigger CORS preflight and our API allowlist blocks them).
  const response = await http.get(`/leads/${leadId}/activities`, {
    params: { _ts: Date.now() },
  });
  return response.data; // { activities: [...] }
};

export type LeadFileRow = {
  _id: string;
  kind: string;
  source: string;
  fileName?: string;
  mimeType?: string;
  url: string;
  size?: number;
  caption?: string;
  senderName?: string;
  slug?: string;
  title?: string;
  agentName?: string;
  createdAt?: string;
};

export const getLeadFiles = async (leadId: string) => {
  const response = await http.get(`/leads/${encodeURIComponent(String(leadId))}/files`);
  return response.data as { files: LeadFileRow[] };
};

export const uploadLeadFile = async (leadId: string, file: File) => {
  const body = new FormData();
  body.append('file', file);
  const response = await http.post(
    `/leads/${encodeURIComponent(String(leadId))}/files`,
    body,
  );
  return response.data as { ok: boolean; status: string; file: LeadFileRow };
};

/** A document the customer shared as a link. The address is saved, not a copy. */
export const addLeadLink = async (leadId: string, body: { url: string; title?: string }) => {
  const response = await http.post(`/leads/${encodeURIComponent(String(leadId))}/links`, body);
  return response.data as { ok: boolean; status: string; file: LeadFileRow };
};

export const uploadLeadDocument = async (
  leadId: string,
  file: File,
  extra?: { slug?: string; projectOrBuilder?: string },
) => {
  const body = new FormData();
  body.append('file', file);
  if (extra?.slug) body.append('slug', extra.slug);
  if (extra?.projectOrBuilder) body.append('projectOrBuilder', extra.projectOrBuilder);
  const response = await http.post(
    `/leads/${encodeURIComponent(String(leadId))}/documents`,
    body,
  );
  return response.data as { ok: boolean; status: string; file: LeadFileRow };
};

export const deleteLead = (leadId: string) => {
  return http.delete(`/leads/${leadId}`);
};

/** AI call only (Outpero: Priti / Meera). Human desk calling will get its own routes. Secrets stay on the API. */
export const sendLeadCall = async (leadId: string) => {
  const response = await http.post(`/leads/${encodeURIComponent(String(leadId))}/ai-call`);
  return response.data as {
    message: string;
    callId: string;
    outperoCallId?: string;
    status: string;
    phoneSent: string;
  };
};

export const getLeadCalls = async (leadId: string) => {
  const response = await http.get(`/leads/${encodeURIComponent(String(leadId))}/ai-calls`);
  return response.data;
};

/** Clear a stuck AI call when Outpero never sent a final status (busy / no answer). */
export const releaseLeadCall = async (leadId: string) => {
  const response = await http.post(
    `/leads/${encodeURIComponent(String(leadId))}/ai-call/release`,
  );
  return response.data as { released: boolean };
};

/** AiSensy template list for the lead desk Send WhatsApp picker. */
export const getWhatsappTemplates = async () => {
  const response = await http.get('/leads/meta/whatsapp-templates');
  return response.data as {
    configured: boolean;
    autoEnabled: boolean;
    templates: Array<{
      key: string;
      label: string;
      campaignName: string;
      ready: boolean;
    }>;
  };
};

/** Staff sends one approved WhatsApp template to a coaching/consulting lead. */
export const sendLeadWhatsapp = async (leadId: string, campaign: string) => {
  const response = await http.post(`/leads/${encodeURIComponent(String(leadId))}/whatsapp`, {
    campaign,
  });
  return response.data as {
    message: string;
    campaign: string;
    campaignName: string;
    destination: string;
    activity?: { _id: string; note?: string; type?: string; createdAt?: string };
  };
};

// Brand consulting briefs (separate collection)
export const getBrandConsultingEnquiries = async () => {
  const response = await http.get('/brand-consulting-enquiry');
  return response.data?.data ?? response.data ?? [];
};

export const getBrandConsultingEnquiry = async (id: string) => {
  const response = await http.get(`/brand-consulting-enquiry/${encodeURIComponent(id)}`);
  return response.data;
};

export const updateBrandConsultingEnquiry = (id: string, data: Record<string, unknown>) => {
  return http.patch(`/brand-consulting-enquiry/${encodeURIComponent(id)}`, data);
};

export const deleteBrandConsultingEnquiry = (id: string) => {
  return http.delete(`/brand-consulting-enquiry/${encodeURIComponent(id)}`);
};

// Social media briefs (separate collection)
export const getSocialMediaEnquiries = async () => {
  const response = await http.get('/social-media-enquiry');
  return response.data?.data ?? response.data ?? [];
};

export const getSocialMediaEnquiry = async (id: string) => {
  const response = await http.get(`/social-media-enquiry/${encodeURIComponent(id)}`);
  return response.data;
};

export const updateSocialMediaEnquiry = (id: string, data: Record<string, unknown>) => {
  return http.patch(`/social-media-enquiry/${encodeURIComponent(id)}`, data);
};

export const deleteSocialMediaEnquiry = (id: string) => {
  return http.delete(`/social-media-enquiry/${encodeURIComponent(id)}`);
};

// Happening Hyderabad LinkedIn feature enquiries (separate collection)
export const getHappeningHyderabadEnquiries = async () => {
  const response = await http.get('/happening-hyderabad-enquiry');
  return response.data?.data ?? response.data ?? [];
};

export const getHappeningHyderabadEnquiry = async (id: string) => {
  const response = await http.get(`/happening-hyderabad-enquiry/${encodeURIComponent(id)}`);
  return response.data;
};

export const updateHappeningHyderabadEnquiry = (id: string, data: Record<string, unknown>) => {
  return http.patch(`/happening-hyderabad-enquiry/${encodeURIComponent(id)}`, data);
};

export const deleteHappeningHyderabadEnquiry = (id: string) => {
  return http.delete(`/happening-hyderabad-enquiry/${encodeURIComponent(id)}`);
};

// Internal brand consulting site-visit checklists
export const getBrandConsultingChecklists = async (mine = false) => {
  const response = await http.get('/brand-consulting-checklist', { params: mine ? { mine: 1 } : {} });
  return response.data?.data ?? response.data ?? [];
};

/** M8: marketing team people who can own a checklist follow-up. */
export type ChecklistOwner = { _id: string; name: string; email: string };
export const getChecklistOwners = async () => {
  const response = await http.get('/brand-consulting-checklist/meta/owners');
  return (response.data?.owners || []) as ChecklistOwner[];
};

/** M8: set or clear a checklist's owner. */
export const setChecklistOwner = async (id: string, ownerId: string | null) => {
  const response = await http.patch(`/brand-consulting-checklist/${encodeURIComponent(id)}/owner`, { ownerId });
  return response.data;
};

export const getBrandConsultingChecklist = async (id: string) => {
  const response = await http.get(`/brand-consulting-checklist/${encodeURIComponent(id)}`);
  return response.data;
};

export const updateBrandConsultingChecklist = (id: string, data: Record<string, unknown>) => {
  return http.patch(`/brand-consulting-checklist/${encodeURIComponent(id)}`, data);
};

export const deleteBrandConsultingChecklist = (id: string) => {
  return http.delete(`/brand-consulting-checklist/${encodeURIComponent(id)}`);
};

// Career applications
export const getApplications = async () => {
  const response = await http.get('/applications');
  return response.data;
};

export const getApplicationDetails = (applicationId: string) => {
  return http.get(`/applications/${applicationId}`);
};

/** HR correction: send only the fields that changed. Returns the updated application. */
export const updateApplication = async (applicationId: string, changes: Record<string, string>) => {
  const response = await http.patch(`/applications/${encodeURIComponent(applicationId)}`, changes);
  return response.data;
};

/** Sends to the address on the application and returns the updated application. */
export const sendApplicationEmail = async (applicationId: string, input: { subject: string; body: string }) => {
  const response = await http.post(`/applications/${encodeURIComponent(applicationId)}/emails`, input);
  return response.data;
};

export const deleteApplication = (applicationId: string) => {
  return http.delete(`/applications/${applicationId}`);
};

export const downloadApplicationResume = (applicationId: string) => {
  return http.get(`/applications/${applicationId}/resume/download`, { responseType: 'blob' });
};

/** Short-lived signed link to open the resume. Resumes have no public link. */
export const getApplicationResumeLink = async (applicationId: string): Promise<{ url: string; expiresAt: string }> => {
  const response = await http.get(`/applications/${encodeURIComponent(applicationId)}/resume/link`);
  return response.data;
};

// Resume bank (Careers)
export type ResumeStatus = 'new' | 'called' | 'shortlisted' | 'interviewed' | 'hired' | 'not_a_fit';
export type ResumeSource = 'drive' | 'gmail' | 'website' | 'naukri' | 'manual';
export type ResumeFileLabel = 'resume' | 'other' | 'check' | 'sensitive';

export interface ResumeBankRow {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  source: ResumeSource;
  sources: ResumeSource[];
  receivedAt: string;
  status: ResumeStatus;
  fileCount: number;
  hasResume: boolean;
  needsCheck: boolean;
  hasSensitive: boolean;
}

export interface ResumeBankFile {
  _id: string;
  name: string;
  label: ResumeFileLabel;
  main: boolean;
  size?: number;
  mimeType?: string;
  source?: ResumeSource;
  addedAt: string;
  addedBy?: string;
}

export interface ResumeBankPerson extends Omit<ResumeBankRow, 'fileCount' | 'hasResume' | 'needsCheck' | 'hasSensitive'> {
  otherEmails: string[];
  files: ResumeBankFile[];
  notes: { _id: string; text: string; byName?: string; at: string }[];
  applications: { _id: string; name: string; jobTitle: string; referenceNo?: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface ResumeBankListParams {
  q?: string;
  role?: string;
  source?: string;
  status?: string;
  label?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export const getResumeBank = async (
  params: ResumeBankListParams,
): Promise<{ items: ResumeBankRow[]; total: number; page: number; limit: number; roles: string[]; counts: Record<string, number> }> => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
  const response = await http.get('/resume-bank', { params: clean });
  return response.data;
};

export const getResumePerson = async (id: string): Promise<ResumeBankPerson> => {
  const response = await http.get(`/resume-bank/${encodeURIComponent(id)}`);
  return response.data;
};

export const createResumePerson = async (form: FormData): Promise<{ person: ResumeBankPerson; created: boolean }> => {
  const response = await http.post('/resume-bank', form);
  return response.data;
};

export const updateResumePerson = async (
  id: string,
  body: Partial<{ name: string; email: string; phone: string; role: string; status: ResumeStatus }>,
): Promise<ResumeBankPerson> => {
  const response = await http.patch(`/resume-bank/${encodeURIComponent(id)}`, body);
  return response.data;
};

export const addResumeNote = async (id: string, text: string): Promise<ResumeBankPerson> => {
  const response = await http.post(`/resume-bank/${encodeURIComponent(id)}/notes`, { text });
  return response.data;
};

export const addResumeFile = async (id: string, form: FormData): Promise<ResumeBankPerson> => {
  const response = await http.post(`/resume-bank/${encodeURIComponent(id)}/files`, form);
  return response.data;
};

export const updateResumeFile = async (
  id: string,
  fileId: string,
  body: { label?: ResumeFileLabel; main?: boolean },
): Promise<ResumeBankPerson> => {
  const response = await http.patch(`/resume-bank/${encodeURIComponent(id)}/files/${encodeURIComponent(fileId)}`, body);
  return response.data;
};

/** The Resume bank person behind a careers application (linked on first open). */
export const linkApplicationToResumeBank = async (applicationId: string): Promise<ResumeBankPerson> => {
  const response = await http.post(`/resume-bank/applications/${encodeURIComponent(applicationId)}/link`);
  return response.data;
};

export const getResumeFileLink = async (id: string, fileId: string, download = false): Promise<{ url: string }> => {
  const response = await http.get(
    `/resume-bank/${encodeURIComponent(id)}/files/${encodeURIComponent(fileId)}/link`,
    { params: download ? { download: '1' } : {} },
  );
  return response.data;
};

// Channel partner enrolments
export const getChannelPartners = async () => {
  const response = await http.get('/channel-partners');
  return response.data;
};

export const updateChannelPartner = (partnerId: string, data: any) => {
  return http.patch(`/channel-partners/${partnerId}`, data);
};

export const deleteChannelPartner = (partnerId: string) => {
  return http.delete(`/channel-partners/${partnerId}`);
};

export const downloadChannelPartnersCsv = () => {
  return http.get('/channel-partners/export/csv', { responseType: 'blob' });
};

export const getVendors = async () => {
  const response = await http.get('/vendors');
  return response.data;
};

export const createVendor = (data: FormData | Record<string, unknown>) => {
  return http.post('/vendors', data);
};

export const updateVendor = (vendorId: string, data: FormData | Record<string, unknown>) => {
  return http.patch(`/vendors/${vendorId}`, data);
};

export const removeVendorDocument = async (vendorId: string, kind: 'cheque' | 'brochure') => {
  const response = await http.delete(`/vendors/${vendorId}/documents/${kind}`);
  return response.data;
};

export const deleteVendor = (vendorId: string) => {
  return http.delete(`/vendors/${vendorId}`);
};

export const getVendorPartners = async () => {
  const response = await http.get('/vendor-partners');
  return response.data;
};

export const updateVendorPartner = (id: string, data: { status: 'approved' | 'rejected' | 'resubmit' }) => {
  return http.patch(`/vendor-partners/${id}`, data);
};

export const deleteVendorPartner = (id: string) => {
  return http.delete(`/vendor-partners/${id}`);
};

// Users — staff listing and role changes
export const getUsers = async () => {
  const response = await http.get('/users');
  return response.data;
};

export const changeUserRole = (userId: string, usertype: string) => {
  return http.patch(`/users/${userId}/role`, { usertype });
};

export const setUserAccess = (userId: string, enabled: boolean) => {
  return http.patch(`/users/${userId}/access`, { enabled });
};

/** Super admin: name/phone, department + custom staff menu allowlist. */
export const updateUserAccessProfile = (
  userId: string,
  data: {
    name?: string;
    phone?: string;
    department?: string;
    deskAccess?: string[];
    marketingHead?: boolean;
    /** Which leads they can see. */
    leadScope?: 'all' | 'website_meta';
    jobRole?: string;
    crmRole?: string;
    menuAccess?: string[];
    menuWriteAccess?: string[];
    useRoleDefaults?: boolean;
    usertype?: string;
  },
) => {
  return http.patch(`/users/${userId}/access-profile`, data);
};

/** Super admin: correct the email someone signs in with. */
export const changeUserEmail = async (userId: string, email: string) =>
  (await http.patch(`/users/${userId}/email`, { email })).data as { message: string; email: string };

export const resetUserPassword = (userId: string, password: string) => {
  return http.patch(`/users/${userId}/password`, { password });
};

export const deleteUser = (userId: string) => {
  return http.delete(`/users/${userId}`);
};

/** Owner / builder listings on the public site (`properties` + `listing_users`). */
export const getAdminListings = async (status?: string) => {
  const response = await http.get('/properties/admin/all', { params: status ? { status } : undefined });
  return response.data;
};

export const getAdminListing = async (id: string) => {
  const response = await http.get(`/properties/admin/${id}`);
  return response.data;
};

export const updateAdminListing = async (
  id: string,
  data: {
    city?: string;
    listingType?: string;
    details?: Record<string, unknown>;
    ownerName?: string;
    email?: string;
    mobile?: string;
    hiddenMedia?: string[];
  },
) => {
  const response = await http.patch(`/properties/admin/${id}`, data);
  return response.data;
};

export const uploadAdminListingMedia = async (id: string, files: File[]) => {
  const body = new FormData();
  files.forEach((f) => body.append('files', f));
  const response = await http.post(`/properties/admin/${id}/media`, body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data as { url: string; path: string; originalName: string; size: number; type: string }[];
};

export const approveAdminListing = async (id: string) => {
  const response = await http.patch(`/properties/admin/${id}/approve`);
  return response.data;
};

/** Move a listing to any status (see Pages/Listings/listingStatus.tsx). */
export const setAdminListingStatus = async (id: string, status: string, reason?: string) => {
  const response = await http.patch(`/properties/admin/${id}/status`, { status, reason: reason || undefined });
  return response.data;
};

export const rejectAdminListing = async (id: string, reason?: string) => {
  const response = await http.patch(`/properties/admin/${id}/reject`, { reason });
  return response.data;
};

export const deleteAdminListing = async (id: string) => {
  const response = await http.delete(`/properties/admin/${id}`);
  return response.data;
};

export const bulkApproveAdminListings = async (ids: string[]) => {
  const response = await http.post('/properties/admin/bulk-approve', { ids });
  return response.data;
};

export const bulkRejectAdminListings = async (ids: string[], reason?: string) => {
  const response = await http.post('/properties/admin/bulk-reject', { ids, reason });
  return response.data;
};

export const bulkDeleteAdminListings = async (ids: string[]) => {
  const response = await http.post('/properties/admin/bulk-delete', { ids });
  return response.data;
};

export const getAdminListingUsers = async () => {
  const response = await http.get('/properties/admin/users');
  return response.data;
};

export const getAdminListingUser = async (userId: string) => {
  const response = await http.get(`/properties/admin/users/${userId}`);
  return response.data;
};

export const createAdminListingUser = async (data: {
  email: string;
  password: string;
  name?: string;
  mobile?: string;
  city?: string;
}) => {
  const response = await http.post('/properties/admin/users', data);
  return response.data;
};

export const updateAdminListingUser = async (
  userId: string,
  data: { email?: string; name?: string; mobile?: string; city?: string },
) => {
  const response = await http.patch(`/properties/admin/users/${userId}`, data);
  return response.data;
};

export const resetAdminListingUserPassword = async (userId: string, password: string) => {
  const response = await http.patch(`/properties/admin/users/${userId}/password`, { password });
  return response.data;
};

export const deleteAdminListingUser = async (userId: string) => {
  const response = await http.delete(`/properties/admin/users/${userId}`);
  return response.data;
};

export const bulkDeleteAdminListingUsers = async (ids: string[]) => {
  const response = await http.post('/properties/admin/users/bulk-delete', { ids });
  return response.data;
};

/* Property requirements: what people want (Listings, Requirements tab). */
export const getAdminRequirements = async () => (await http.get('/requirements/admin/all')).data;

export const createAdminRequirement = async (data: Record<string, unknown>) =>
  (await http.post('/requirements/admin', data)).data;

export const updateAdminRequirementText = async (id: string, data: Record<string, unknown>) =>
  (await http.patch(`/requirements/admin/${id}`, data)).data;

export const setAdminRequirementStatus = async (
  id: string,
  data: { status: string; closeReason?: string; agreedOnCall?: boolean },
) => (await http.patch(`/requirements/admin/${id}/status`, data)).data;

export const markAdminRequirementSeen = async (id: string) =>
  (await http.patch(`/requirements/admin/${id}/seen`)).data;

export interface CoachingPayment {
  _id: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  modules: { id: number; title: string; category?: string }[];
  count: number;
  baseAmount: number;
  discountPercent: number;
  discountAmount: number;
  payableAmount: number;
  currency: string;
  customer: { name: string; email: string; phone: string };
  status: 'pending' | 'completed' | 'failed';
  failureReason?: string;
  webhookVerifiedAt?: string;
  invoiceNumber?: string;
  invoiceIssuedAt?: string;
  invoiceSentAt?: string;
  invoiceSentTo?: string;
  createdAt: string;
}

export const getCoachingPayments = async (): Promise<CoachingPayment[]> => {
  const response = await http.get('/payments/admin');
  return response.data;
};

/** Spend / tool expenses from Gmail Sheet sync + manual entries. */
export type MoneyEntry = {
  _id: string;
  date: string;
  type: 'expense' | 'income';
  merchant: string;
  product?: string;
  category?: string;
  amountOriginal: number;
  currency: string;
  amountInr: number;
  month?: string;
  year?: string;
  likelySubscription?: string;
  note?: string;
  project?: string;
  gmailLink?: string;
  externalId?: string;
  source?: string;
  status?: string;
};

export type MoneySummary = {
  year: string;
  expenseCount: number;
  totalInr: number;
  byMonth: { month: string; count: number; totalInr: number }[];
  subscriptions: {
    merchant: string;
    timesSeen: number;
    totalInr: number;
    lastDate: string;
    estMonthlyInr: number;
  }[];
};

export type MoneyEntryInput = {
  date: string;
  type?: 'expense' | 'income';
  merchant: string;
  product?: string;
  category?: string;
  amountOriginal: number;
  currency?: string;
  amountInr: number;
  likelySubscription?: string;
  note?: string;
  project?: string;
};

export const getMoneyEntries = async (params: {
  month?: string;
  year?: string;
  type?: string;
  limit?: number;
} = {}): Promise<MoneyEntry[]> => {
  const response = await http.get('/money-entries', { params });
  return response.data;
};

export const getMoneySummary = async (year?: string): Promise<MoneySummary> => {
  const response = await http.get('/money-entries/summary', {
    params: year ? { year } : undefined,
  });
  return response.data;
};

export const createMoneyEntry = (data: MoneyEntryInput) => {
  return http.post('/money-entries', data);
};

export const updateMoneyEntry = (id: string, data: Partial<MoneyEntryInput>) => {
  return http.patch(`/money-entries/${id}`, data);
};

export const deleteMoneyEntry = (id: string) => {
  return http.delete(`/money-entries/${id}`);
};

export const sendCoachingInvoice = (paymentId: string) => {
  return http.post(`/payments/admin/${paymentId}/invoice`);
};

export const createUser = (data: {
  name: string;
  email: string;
  phone: string;
  password: string;
  usertype: string;
  jobRole?: string;
  crmRole?: string;
  department?: string;
  userimage?: string;
}) => {
  return http.post('/users', data);
};

export interface EmployeeJoinProgress {
  completedCount: number;
  totalSteps: number;
  percent: number;
  label: string;
  nextStep: string;
}

export interface EmployeeRecord {
  _id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  personalEmail: string;
  phone: string;
  designation: string;
  department: string;
  joiningDate: string;
  employmentType?: string;
  managerName?: string;
  workLocation?: string;
  offerStatus?: string;
  compensationCtc?: string;
  onboardingStatus: string;
  employmentStatus: string;
  submissionVersion?: number;
  joiningFormPdfGeneratedAt?: string | null;
  packageSubmittedAt?: string | null;
  packageReviewedAt?: string | null;
  packageCorrectionReason?: string;
  createdAt?: string;
  invitationExpiresAt?: string | null;
  invitationExpired?: boolean;
  invitationEmailVerified?: boolean;
  canResendJoinLink?: boolean;
  joinCompletedSteps?: number[];
  joinProgress?: EmployeeJoinProgress;
}

export interface CreateEmployeeInput {
  firstName: string;
  lastName: string;
  personalEmail: string;
  phone: string;
  designation: string;
  department: string;
  joiningDate: string;
  employmentType?: string;
  managerName?: string;
  workLocation?: string;
  offerStatus?: string;
  compensationCtc?: string;
}

export const getEmployees = async (): Promise<EmployeeRecord[]> => {
  const response = await http.get('/employees');
  return response.data;
};

export const downloadEmployeesCsv = () => {
  return http.get('/employees/export/csv', { responseType: 'blob' });
};

export interface EmployeeWorkQueues {
  counts: {
    invitationsPending: number;
    inProgress: number;
    awaitingReview: number;
    correctionsRequired: number;
    joiningSoon: number;
    completed: number;
    total: number;
  };
  queues: {
    invitationsPending: EmployeeRecord[];
    inProgress: EmployeeRecord[];
    awaitingReview: EmployeeRecord[];
    correctionsRequired: EmployeeRecord[];
    joiningSoon: EmployeeRecord[];
  };
}

export const getEmployeeWorkQueues = async (): Promise<EmployeeWorkQueues> => {
  const response = await http.get('/employees/queues');
  return response.data;
};

export interface EmployeeAuditEvent {
  _id: string;
  action: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

export const getEmployeeAudit = async (
  employeeId: string,
  limit = 100,
): Promise<EmployeeAuditEvent[]> => {
  const response = await http.get(`/employees/${employeeId}/audit`, { params: { limit } });
  return response.data;
};

export const downloadEmployeeJoiningFormPdf = (employeeId: string) => {
  return http.get(`/employees/${employeeId}/joining-form/pdf`, { responseType: 'blob' });
};

export interface OnboardingConfigDocument {
  type: string;
  label: string;
  required: boolean;
  skipIfFresher?: boolean;
}

export interface OnboardingConfigPolicy {
  policyId: string;
  version: string;
  title: string;
  summary: string;
  body: string;
  published?: boolean;
}

export interface OnboardingConfigDeclaration {
  version: string;
  title: string;
  body: string;
}

export interface EmployeeOnboardingConfig {
  key: string;
  documents: OnboardingConfigDocument[];
  policies: OnboardingConfigPolicy[];
  declaration: OnboardingConfigDeclaration;
  updatedAt?: string;
}

export const getEmployeeOnboardingConfig = async (): Promise<EmployeeOnboardingConfig> => {
  const response = await http.get('/employees/onboarding-config');
  return response.data;
};

export const updateEmployeeOnboardingConfig = (data: {
  documents: OnboardingConfigDocument[];
  policies: OnboardingConfigPolicy[];
  declaration: OnboardingConfigDeclaration;
}) => {
  return http.put('/employees/onboarding-config', data);
};

export const createEmployee = (data: CreateEmployeeInput) => {
  return http.post('/employees', data);
};

export interface UpdateEmployeeInput extends Partial<CreateEmployeeInput> {
  employmentStatus?: string;
  employeeCode?: string;
}

export const updateEmployee = (employeeId: string, data: UpdateEmployeeInput) => {
  return http.patch(`/employees/${employeeId}`, data);
};

export const deleteEmployee = (employeeId: string) => {
  return http.delete(`/employees/${employeeId}`);
};

export const getEmployeeForm = async (employeeId: string): Promise<JoinFormDraft> => {
  const response = await http.get(`/employees/${employeeId}/form`);
  return response.data;
};

export const saveEmployeeForm = async (
  employeeId: string,
  data: Omit<
    JoinFormDraft,
    | 'firstName'
    | 'lastName'
    | 'personalEmail'
    | 'personalSectionSavedAt'
    | 'formDraftSavedAt'
    | 'onboardingStatus'
  >,
): Promise<JoinFormDraft> => {
  const response = await http.put(`/employees/${employeeId}/form`, data);
  return response.data;
};

export const uploadEmployeeDocument = async (
  employeeId: string,
  documentType: string,
  file: File,
): Promise<JoinDocumentsChecklist> => {
  const body = new FormData();
  body.append('file', file);
  const response = await http.post(`/employees/${employeeId}/documents/${documentType}/upload`, body, {
    headers: {
      'Content-Type': undefined as unknown as string,
    },
  });
  return response.data;
};

export const sendEmployeeInvitation = (employeeId: string) => {
  return http.post(`/employees/${employeeId}/invitation`);
};

/** Fresh join URL for expired / incomplete forms. Keeps saved details; skips OTP if already verified. */
export const resendEmployeeJoinLink = (employeeId: string) => {
  return http.post(`/employees/${employeeId}/invitation/resend`);
};

export const getEmployeeDocuments = async (
  employeeId: string,
): Promise<JoinDocumentsChecklist> => {
  const response = await http.get(`/employees/${employeeId}/documents`);
  return response.data;
};

export const fetchEmployeeDocumentBlob = async (
  employeeId: string,
  documentType: string,
): Promise<{ blob: Blob; mimeType: string }> => {
  const response = await http.get(`/employees/${employeeId}/documents/${documentType}/file`, {
    responseType: 'blob',
  });
  const mimeType =
    (response.headers['content-type'] as string) ||
    response.data.type ||
    'application/octet-stream';
  return { blob: response.data as Blob, mimeType };
};

export const approveEmployeeDocument = async (employeeId: string, documentType: string) => {
  const response = await http.post(`/employees/${employeeId}/documents/${documentType}/approve`);
  return response.data as JoinDocumentsChecklist;
};

export const rejectEmployeeDocument = async (
  employeeId: string,
  documentType: string,
  reason: string,
) => {
  const response = await http.post(`/employees/${employeeId}/documents/${documentType}/reject`, {
    reason,
  });
  return response.data as JoinDocumentsChecklist;
};

export const deleteEmployeeDocument = async (employeeId: string, documentType: string) => {
  const response = await http.delete(`/employees/${employeeId}/documents/${documentType}`);
  return response.data as JoinDocumentsChecklist;
};

export type EmployeePackageReview = {
  employeeId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  personalEmail: string;
  phone: string;
  designation: string;
  department: string;
  joiningDate: string;
  onboardingStatus: string;
  packageSubmittedAt: string | null;
  packageReviewedAt: string | null;
  packageCorrectionReason: string;
  submissionVersion?: number;
  joiningFormPdfReady?: boolean;
  joiningFormPdfGeneratedAt?: string | null;
  canStartReview: boolean;
  canApprove: boolean;
  canReturn: boolean;
  form: {
    phone: string;
    currentAddress: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    educationCount: number;
    isFresher: boolean;
    previousEmploymentCount: number;
    referencesCount: number;
    bankName: string;
    bankIfsc: string;
    formDraftSavedAt: string | null;
  };
  documents: {
    requiredCount: number;
    uploadedCount: number;
    approvedCount: number;
    allRequiredApproved: boolean;
    rows: Array<{
      documentType: string;
      label: string;
      required: boolean;
      status: string;
      rejectionReason: string;
      skipReason?: string;
    }>;
  };
  policies: {
    requiredCount: number;
    acknowledgedCount: number;
    allAcknowledged: boolean;
    declarationAccepted: boolean;
    declarationVersion: string;
    rows: Array<{
      policyId: string;
      title: string;
      version: string;
      acknowledged: boolean;
      acknowledgedAt: string | null;
    }>;
  };
};

export const getEmployeePackageReview = async (
  employeeId: string,
): Promise<EmployeePackageReview> => {
  const response = await http.get(`/employees/${employeeId}/review`);
  return response.data;
};

export const startEmployeePackageReview = async (
  employeeId: string,
): Promise<EmployeePackageReview> => {
  const response = await http.post(`/employees/${employeeId}/review/start`);
  return response.data;
};

export const approveEmployeePackage = async (
  employeeId: string,
): Promise<EmployeePackageReview> => {
  const response = await http.post(`/employees/${employeeId}/review/approve`);
  return response.data;
};

export const returnEmployeePackage = async (
  employeeId: string,
  reason: string,
): Promise<EmployeePackageReview> => {
  const response = await http.post(`/employees/${employeeId}/review/return`, { reason });
  return response.data;
};

export interface InvitationLookup {
  valid: true;
  firstName: string;
  emailVerified: boolean;
  maskedEmail: string;
}

export interface JoinSessionResult {
  verified: true;
  firstName: string;
  accessToken: string;
}

export interface JoinEducationRow {
  qualification: string;
  institution: string;
  yearOfPassing: string;
  percentageOrCgpa: string;
  specialization: string;
}

export interface JoinEmploymentRow {
  companyName: string;
  designation: string;
  fromDate: string;
  toDate: string;
  lastCtc?: string;
  reasonForLeaving?: string;
  referenceName: string;
  referencePhone: string;
}

export interface JoinReferenceRow {
  name: string;
  relation: string;
  phone: string;
  email: string;
  organization: string;
  designation: string;
  address: string;
  yearsKnown: string;
}

export interface JoinFormDraft {
  firstName: string;
  lastName: string;
  personalEmail: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  alternatePhone: string;
  fatherName: string;
  motherName: string;
  maritalStatus: string;
  spouseName: string;
  bloodGroup: string;
  nationality: string;
  currentCity: string;
  hometown: string;
  languagesKnown: string;
  totalExperienceYears: string;
  noticePeriodDays?: string;
  passportNumber: string;
  drivingLicenseNumber: string;
  uanNumber: string;
  pfNumber: string;
  esiNumber: string;
  linkedInUrl: string;
  currentAddress: string;
  permanentAddress: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
  education: JoinEducationRow[];
  isFresher: boolean;
  previousEmployment: JoinEmploymentRow[];
  references: JoinReferenceRow[];
  bankAccountHolderName: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  bankBranch: string;
  personalSectionSavedAt: string | null;
  formDraftSavedAt: string | null;
  onboardingStatus: string;
  joinCompletedSteps?: number[];
  joinStepTotal?: number;
}

/** @deprecated use JoinFormDraft */
export type JoinPersonalDraft = JoinFormDraft;

/** Join APIs must not reuse the staff cookie Authorization header. */
const joinHttp = axios.create({
  baseURL: (http.defaults.baseURL as string) || '',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/plain, */*',
  },
});

const joinAuth = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
});

export const resolveInvitation = async (token: string): Promise<InvitationLookup> => {
  const response = await joinHttp.get('/join', { params: { token } });
  return response.data;
};

export const requestJoinOtp = async (token: string) => {
  const response = await joinHttp.post('/join/otp', { token });
  return response.data as { message: string; maskedEmail: string; expiresAt: string };
};

export const verifyJoinOtp = async (token: string, code: string): Promise<JoinSessionResult> => {
  const response = await joinHttp.post('/join/verify', { token, code });
  return response.data;
};

export const resumeJoinSession = async (token: string): Promise<JoinSessionResult> => {
  const response = await joinHttp.post('/join/session', { token });
  return response.data;
};

export const getJoinForm = async (accessToken: string): Promise<JoinFormDraft> => {
  const response = await joinHttp.get('/join/form', joinAuth(accessToken));
  return response.data;
};

export const saveJoinForm = async (
  accessToken: string,
  data: Omit<
    JoinFormDraft,
    | 'firstName'
    | 'lastName'
    | 'personalEmail'
    | 'personalSectionSavedAt'
    | 'formDraftSavedAt'
    | 'onboardingStatus'
    | 'joinCompletedSteps'
    | 'joinStepTotal'
  > & { completedStep?: number },
) => {
  const response = await joinHttp.put('/join/form', data, joinAuth(accessToken));
  return response.data as JoinFormDraft;
};

export const markJoinStepComplete = async (
  accessToken: string,
  completedStep: number,
): Promise<JoinFormDraft> => {
  const response = await joinHttp.post(
    '/join/progress',
    { completedStep },
    joinAuth(accessToken),
  );
  return response.data as JoinFormDraft;
};

/** @deprecated use getJoinForm / saveJoinForm */
export const getJoinPersonal = getJoinForm;
export const saveJoinPersonal = saveJoinForm;

export type JoinDocumentItem = {
  documentType: string;
  label: string;
  required: boolean;
  allowSkip?: boolean;
  status: string;
  version: number;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string | null;
  rejectionReason?: string;
  skipReason?: string;
  reviewedAt?: string | null;
};

export type JoinDocumentsChecklist = {
  documents: JoinDocumentItem[];
  requiredCount: number;
  uploadedCount: number;
  approvedCount?: number;
};

export const getJoinDocuments = async (accessToken: string): Promise<JoinDocumentsChecklist> => {
  const response = await joinHttp.get('/join/documents', joinAuth(accessToken));
  return response.data;
};

export const uploadJoinDocument = async (
  accessToken: string,
  documentType: string,
  file: File,
): Promise<JoinDocumentsChecklist> => {
  const body = new FormData();
  body.append('file', file);
  const response = await joinHttp.post(`/join/documents/${documentType}`, body, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      // Let the browser set multipart boundary; do not force JSON.
      'Content-Type': undefined as unknown as string,
    },
    transformRequest: [
      (data, headers) => {
        if (data instanceof FormData && headers) {
          delete (headers as Record<string, unknown>)['Content-Type'];
        }
        return data;
      },
    ],
  });
  return response.data;
};

export const deleteJoinDocument = async (
  accessToken: string,
  documentType: string,
): Promise<JoinDocumentsChecklist> => {
  const response = await joinHttp.delete(`/join/documents/${documentType}`, joinAuth(accessToken));
  return response.data;
};

export const skipJoinDocument = async (
  accessToken: string,
  documentType: string,
  reason: string,
): Promise<JoinDocumentsChecklist> => {
  const response = await joinHttp.post(
    `/join/documents/${documentType}/skip`,
    { reason },
    joinAuth(accessToken),
  );
  return response.data;
};

/** Private preview blob. Caller must revokeObjectURL when done. */
export const fetchJoinDocumentBlob = async (
  accessToken: string,
  documentType: string,
): Promise<{ blob: Blob; mimeType: string }> => {
  const response = await joinHttp.get(`/join/documents/${documentType}/file`, {
    ...joinAuth(accessToken),
    responseType: 'blob',
  });
  const mimeType =
    (response.headers['content-type'] as string) ||
    response.data.type ||
    'application/octet-stream';
  return { blob: response.data as Blob, mimeType };
};

export type JoinPolicyItem = {
  policyId: string;
  version: string;
  title: string;
  summary: string;
  body: string;
  acknowledged: boolean;
  acknowledgedAt: string | null;
};

export type JoinPoliciesState = {
  policies: JoinPolicyItem[];
  requiredCount: number;
  acknowledgedCount: number;
  allPoliciesAcknowledged: boolean;
  declaration: {
    version: string;
    title: string;
    body: string;
    accepted: boolean;
    acceptedAt: string | null;
  };
};

export const getJoinPolicies = async (accessToken: string): Promise<JoinPoliciesState> => {
  const response = await joinHttp.get('/join/policies', joinAuth(accessToken));
  return response.data;
};

export const acknowledgeJoinPolicy = async (
  accessToken: string,
  policyId: string,
): Promise<JoinPoliciesState> => {
  const response = await joinHttp.post(
    `/join/policies/${policyId}/acknowledge`,
    {},
    joinAuth(accessToken),
  );
  return response.data;
};

export const acceptJoinDeclaration = async (
  accessToken: string,
): Promise<JoinPoliciesState> => {
  const response = await joinHttp.post(
    '/join/declaration',
    { accepted: true },
    joinAuth(accessToken),
  );
  return response.data;
};

export type JoinReadinessState = {
  ready: boolean;
  alreadySubmitted: boolean;
  onboardingStatus: string;
  packageSubmittedAt: string | null;
  packageCorrectionReason?: string;
  form: { ready: boolean; issues: string[] };
  documents: {
    ready: boolean;
    issues: string[];
    requiredCount: number;
    uploadedCount: number;
  };
  policies: {
    ready: boolean;
    issues: string[];
    requiredCount: number;
    acknowledgedCount: number;
    declarationAccepted: boolean;
  };
};

export const getJoinReadiness = async (accessToken: string): Promise<JoinReadinessState> => {
  const response = await joinHttp.get('/join/readiness', joinAuth(accessToken));
  return response.data;
};

export const submitJoinPackage = async (accessToken: string): Promise<JoinReadinessState> => {
  const response = await joinHttp.post('/join/submit', {}, joinAuth(accessToken));
  return response.data;
};

// Site visits — daily unique-visitor tracker
export const getSiteVisitsSummary = async () => {
  const response = await http.get('/site-visits/summary');
  return response.data;
};


export const searchProjects = (searchItem: string) => {
  return http.get("/projects/search", { params: { searchItem } });
};

export const updateProject = (projectId: string, data: any) => {
  return http.put(`/projects/${projectId}`, data);
};

export const updateProjectOcReceived = (slug: string, ocReceived: boolean) => {
  return http.put(`/projects/${slug}/oc-received`, { ocReceived });
};

export const deleteProject = (projectId: string) => {
  return http.delete(`/projects/${projectId}`);
};




export interface BlogSection {
  title?: string;
  description?: string;
  type?: string;
}

export interface BlogRecord {
  _id: string;
  title: string;
  slug: string;
  metaTitle?: string;
  metaDescription?: string;
  imageurl?: string;
  posturl?: string;
  embedposturl?: string;
  Linkedinprofileurl?: string;
  sections?: BlogSection[];
  published?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BlogInput {
  title: string;
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  imageurl?: string;
  posturl?: string;
  embedposturl?: string;
  Linkedinprofileurl?: string;
  sections?: BlogSection[];
  published?: boolean;
}

export const getAdminBlogs = async (): Promise<BlogRecord[]> => {
  const response = await http.get('/blogs/admin');
  return response.data;
};

export const createBlog = (data: BlogInput) => {
  return http.post('/blogs', data);
};

export const updateBlog = (blogId: string, data: BlogInput) => {
  return http.patch(`/blogs/${blogId}`, data);
};

export const deleteBlog = (blogId: string) => {
  return http.delete(`/blogs/${blogId}`);
};

export const importDprBlogs = async () => {
  const response = await http.post('/blogs/import');
  return response.data as { imported: number; skipped: number; total: number };
};

export const FileUpload = (folderName: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file); // Append the file to FormData
  return http.post(`/bunny/upload/${folderName}`, formData);
};

export interface GalleryPhotoRecord {
  _id: string;
  url: string;
  filename?: string;
  title?: string;
  caption?: string;
  alt?: string;
  sortOrder?: number;
  published?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface GalleryPhotoInput {
  url: string;
  filename?: string;
  title?: string;
  caption?: string;
  alt?: string;
  sortOrder?: number;
  published?: boolean;
}

export const getAdminGalleryPhotos = async (): Promise<GalleryPhotoRecord[]> => {
  const response = await http.get('/gallery-photos/admin');
  return response.data;
};

export const createGalleryPhoto = (data: GalleryPhotoInput) => {
  return http.post('/gallery-photos', data);
};

export const updateGalleryPhoto = (photoId: string, data: Partial<GalleryPhotoInput>) => {
  return http.patch(`/gallery-photos/${photoId}`, data);
};

export const deleteGalleryPhoto = (photoId: string) => {
  return http.delete(`/gallery-photos/${photoId}`);
};

/** Hiring posters on the website careers pages (Urgent hiring strip and popup). */
export interface HiringPostRecord {
  _id: string;
  title: string;
  location?: string;
  line?: string;
  imageUrl?: string;
  filename?: string;
  startsOn?: string;
  until?: string;
  sortOrder?: number;
  published?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type HiringPostInput = Partial<Omit<HiringPostRecord, '_id' | 'createdAt' | 'updatedAt'>>;

export const getAdminHiringPosts = async (): Promise<HiringPostRecord[]> => {
  const response = await http.get('/hiring-posts/admin');
  return response.data;
};

export const createHiringPost = (data: HiringPostInput) => http.post('/hiring-posts', data);

export const updateHiringPost = (postId: string, data: HiringPostInput) =>
  http.patch(`/hiring-posts/${postId}`, data);

export const deleteHiringPost = (postId: string) => http.delete(`/hiring-posts/${postId}`);

/** An open role HR can pick for a hiring poster, with text to prefill the strip. */
export interface CareerRoleOption {
  title: string;
  category: string;
  location: string;
  line: string;
  source: 'website' | 'jobs';
}

/** The website build publishes the open roles its careers page lists. */
const SITE_ROLES_URL =
  ((import.meta as any).env?.VITE_SITE_URL || 'https://www.rajivwilliams.com').replace(/\/+$/, '') +
  '/careers-roles.json';

const LINE_MAX = 200;

/** First sentence of the role description, plus its salary sentence if it has one. */
const stripLine = (description: string, pay?: string): string => {
  const text = String(description || '').replace(/\s+/g, ' ').trim();
  const sentences = text.match(/[^.!?]+[.!?]?/g)?.map((s) => s.trim()).filter(Boolean) || [];
  const salary = sentences.find((s) => /salary|₹|ctc|lpa/i.test(s));
  const first = sentences.find((s) => s !== salary) || '';
  const payText = salary || (pay && !/not disclosed/i.test(pay) ? `Salary ${pay}.` : '');
  // Never cut a sentence in half: drop the salary sentence if both do not fit,
  // and only shorten the first sentence (at a word) when it is too long on its own.
  const both = [first, payText].filter(Boolean).join(' ');
  if (both.length <= LINE_MAX) return both;
  if (first.length <= LINE_MAX) return first;
  return `${first.slice(0, LINE_MAX - 1).replace(/\s+\S*$/, '').replace(/[,;:]$/, '')}…`;
};

/**
 * Open roles for the Hiring posters picker: the careers page list first, then any live job
 * from the jobs API that the page list does not already have. Either source may fail.
 */
export const getCareerRoleOptions = async (): Promise<CareerRoleOption[]> => {
  const [site, jobs] = await Promise.allSettled([
    fetch(SITE_ROLES_URL, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)),
    http.get('/jobs').then((r) => r.data),
  ]);
  const out: CareerRoleOption[] = [];
  const seen = new Set<string>();
  const add = (row: CareerRoleOption) => {
    const key = row.title.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(row);
  };
  if (site.status === 'fulfilled' && Array.isArray(site.value?.roles)) {
    for (const role of site.value.roles) {
      add({
        title: String(role.title || ''),
        category: String(role.category || 'Other'),
        location: String(role.location || 'Hyderabad'),
        line: stripLine(role.description),
        source: 'website',
      });
    }
  }
  const jobRows = jobs.status === 'fulfilled' ? (Array.isArray(jobs.value) ? jobs.value : jobs.value?.jobs) : null;
  if (Array.isArray(jobRows)) {
    for (const job of jobRows) {
      add({
        title: String(job.jobTitle || job.title || ''),
        category: 'Live jobs',
        location: String(job.location || 'Hyderabad'),
        line: stripLine(job.description, job.package),
        source: 'jobs',
      });
    }
  }
  return out;
};






































































































































































































































/** Expected company fees. Confidential: the API opens these only to the people allowed. */
export type ProjectionStatus = 'open' | 'won' | 'lost';

export type ProjectionInput = {
  client: string;
  project: string;
  service: string;
  /** yyyy-mm-dd, empty when not decided. Same for the other two dates. */
  closureDate: string;
  projectedFee: number | null;
  invoiceDate: string;
  nextFollowUp: string;
  remarks: string;
  source: string;
  status: ProjectionStatus;
  leadId: string | null;
};

export type Projection = ProjectionInput & {
  _id: string;
  leadName: string;
  createdAt?: string;
  updatedAt?: string;
};

export const getProjections = async (leadId?: string): Promise<Projection[]> => {
  const response = await http.get('/projections', { params: leadId ? { leadId } : undefined });
  return response.data;
};

export const createProjection = (data: ProjectionInput) => http.post('/projections', data);

export const updateProjection = (id: string, data: Partial<ProjectionInput>) =>
  http.patch(`/projections/${id}`, data);

export const deleteProjection = (id: string) => http.delete(`/projections/${id}`);

/** Sidebar menus the signed-in person tucked away. */
export const getHiddenMenus = async (): Promise<string[]> => {
  const response = await http.get('/my-menus');
  return response.data.hidden;
};

export const saveHiddenMenus = async (hidden: string[]): Promise<string[]> => {
  const response = await http.patch('/my-menus', { hidden });
  return response.data.hidden;
};

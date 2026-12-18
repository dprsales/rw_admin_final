import { getLeads, type GetLeadsParams } from '../api/services';
import { mapApiLeadToCrmRow, type CrmLeadRow } from './crmLeadRows';

export async function loadCrmDeskLeads(limit = 100): Promise<{
  rows: CrmLeadRow[];
  totalCount: number;
}> {
  const data = await getLeads({ page: 1, limit });
  const leads = Array.isArray(data?.leads) ? data.leads : [];
  const rows = leads
    .map((lead: unknown) => mapApiLeadToCrmRow(lead as Parameters<typeof mapApiLeadToCrmRow>[0]))
    .filter((row: CrmLeadRow | null): row is CrmLeadRow => Boolean(row));
  return {
    rows,
    totalCount: Number(data?.totalCount) || rows.length,
  };
}

/**
 * One My Day card: the real total from the server plus the first few leads, so a count is
 * never capped by what the browser loaded.
 */
export async function loadCrmBucket(params: GetLeadsParams, show = 6): Promise<{
  rows: CrmLeadRow[];
  total: number;
}> {
  const data = await getLeads({ ...params, page: 1, limit: show });
  const leads = Array.isArray(data?.leads) ? data.leads : [];
  const rows = leads
    .map((lead: unknown) => mapApiLeadToCrmRow(lead as Parameters<typeof mapApiLeadToCrmRow>[0]))
    .filter((row: CrmLeadRow | null): row is CrmLeadRow => Boolean(row));
  return { rows, total: Number(data?.totalCount) || 0 };
}

export function bucketOverdue(rows: CrmLeadRow[]) {
  return rows.filter((row) => row.followUpDue);
}

export function bucketToday(rows: CrmLeadRow[]) {
  return rows.filter((row) => row.followUp.startsWith('Today') && !row.followUpDue);
}

export function bucketHot(rows: CrmLeadRow[]) {
  return rows.filter((row) => row.temperature === 'hot');
}

export function bucketFresh(rows: CrmLeadRow[]) {
  return rows.filter(
    (row) => row.stageKey === 'new_lead' || row.stageKey === 'attempted_contact',
  );
}

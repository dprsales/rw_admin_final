import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Pagination,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  type SvgIconProps,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  DescriptionOutlined,
  EditOutlined,
  EventNoteOutlined,
  MoreVert,
  PrintOutlined,
  Search,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import Cookies from 'js-cookie';
import { getAssignableLeadOwners, getLeads, type GetLeadsParams } from '../../api/services';
import EmptyState from '../../Components/EmptyState';
import { TableSkeleton } from '../../Components/LoadingState';
import { tokens } from '../../Theme/tokens';
import AddLeadDialog from '../Leads/AddLeadDialog';
import ImportLeadsDialog from '../Leads/ImportLeadsDialog';
import LeadModal, { type LeadModalTab } from '../Leads/LeadModal';
import { MARKETING_STAGE_OPTIONS, stageDeskLabel, type Lead } from '../Leads/Leads';
import {
  ActiveLeadFilterChips,
  EMPTY_LEAD_FILTERS,
  LeadFiltersButton,
  LeadFiltersDrawer,
  countActiveLeadFilters,
  leadFiltersToParams,
  type LeadFilterField,
  type LeadFilterValues,
  type OwnerOption,
} from '../Leads/LeadFilters';
import { HeatChip, SourceChip, StageChip } from '../Leads/leadChips';
import { errorMessage, formatDate } from './shared';
import { LeadBriefEditor, hasFormDetails, hasLeadBrief, leadBriefDocs } from './leadBrief';
import { printBrief } from './printBrief';
import { useCanWrite } from '../../utils/menuWrite';

const PAGE_SIZE = 25;

/** Stays in view while the table scrolls sideways on small screens. */
const ACTIONS_CELL = { position: 'sticky', right: 0, zIndex: 1, bgcolor: tokens.panel, whiteSpace: 'nowrap' } as const;

type ListResponse = {
  leads: Lead[];
  totalCount?: number;
  totalPages?: number;
};

export type MarketingLeadsPanelProps = {
  /** Cache key part, e.g. 'mandate' or 'contact'. */
  listKey: string;
  /** Which slice of the company lead book this tab shows. */
  baseParams: Pick<GetLeadsParams, 'type' | 'source' | 'service' | 'track'>;
  /** Singular noun for the count chip, e.g. "mandate lead". */
  noun: string;
  icon: React.ComponentType<SvgIconProps>;
  searchPlaceholder: string;
  filterTitle: string;
  filterSubtitle: string;
  filterFields: LeadFilterField[];
  /** Column after Name (Project for mandate, Interest for contact). */
  detailColumn: { header: string; render: (lead: Lead) => React.ReactNode };
  showSourceColumn?: boolean;
  allowAdd?: boolean;
  allowImport?: boolean;
  errorTitle: string;
  emptyTitle: string;
  emptyText: string;
  /** Sales Mandate / Contact: Hand to sales in the lead panel (M5). */
  allowHandToSales?: boolean;
  /** M6: home card opened this tab with a filter already set (for example stage New). */
  initialFilters?: Partial<LeadFilterValues>;
  /** Brand / Social / HH: short stage list (New, Contacted, Proposal sent...). */
  marketingStages?: boolean;
  /** Brand / Social / HH: Actions column with form details, follow-up, edit and print. */
  showActions?: boolean;
};

function isManagerSeat(): boolean {
  const role = String(Cookies.get('user_type') || '').toLowerCase();
  return role === 'admin' || role === 'super_admin';
}

/** Marketing CRM M2: marketing head sees every marketing person's leads (set in People and access). */
function isMarketingHead(): boolean {
  return (
    String(Cookies.get('user_type') || '').toLowerCase() === 'marketing' &&
    Cookies.get('marketing_head') === '1'
  );
}

export function displayEmail(email?: string): string {
  const value = String(email || '').trim();
  if (!value) return '';
  if (/@no-email\.invalid$/i.test(value)) return '';
  if (/^(import|sheet|desk)\+/i.test(value)) return '';
  return value;
}

/**
 * One marketing lead list for Branding and Marketing tabs (Sales Mandate, Contact).
 * Same company leads as admin Leads, not a copy. Same filters, colours and lead side panel
 * (notes, status, heat, follow-up, files, WhatsApp). Marketing works leads that are theirs
 * or unassigned; the API enforces that.
 */
const MarketingLeadsPanel: React.FC<MarketingLeadsPanelProps> = ({
  listKey,
  baseParams,
  noun,
  icon: Icon,
  searchPlaceholder,
  filterTitle,
  filterSubtitle,
  filterFields,
  detailColumn,
  showSourceColumn = true,
  allowAdd = false,
  allowImport = false,
  errorTitle,
  emptyTitle,
  emptyText,
  marketingStages = false,
  showActions = false,
  allowHandToSales = false,
  initialFilters,
}) => {
  const manager = isManagerSeat();
  const head = !manager && isMarketingHead();
  const [editLead, setEditLead] = useState<Lead | null>(null);
  const [menu, setMenu] = useState<{ anchor: HTMLElement; lead: Lead } | null>(null);
  const [openTab, setOpenTab] = useState<LeadModalTab>('form');
  const canWrite = useCanWrite();
  const showAdd = allowAdd && canWrite;
  const showImport = allowImport && canWrite;
  const [search, setSearch] = useState('');
  const [phone, setPhone] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<LeadFilterValues>(() => ({ ...EMPTY_LEAD_FILTERS, ...(initialFilters || {}) }));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const ownersQuery = useQuery({
    queryKey: ['assignable-lead-owners', 'admin'],
    queryFn: () => getAssignableLeadOwners('admin'),
    enabled: manager,
  });

  // Managers pick any person; marketing picks between their own book and the open pool.
  const ownerOptions = useMemo<OwnerOption[]>(() => {
    if (head) {
      return [
        { value: '', label: 'All marketing' },
        { value: 'me', label: 'Mine only' },
        { value: 'unassigned', label: 'Unassigned pool' },
      ];
    }
    if (!manager) {
      return [
        { value: '', label: 'Mine and unassigned' },
        { value: 'me', label: 'Mine only' },
        { value: 'unassigned', label: 'Unassigned pool' },
      ];
    }
    const people = (ownersQuery.data || []).map((owner) => ({
      value: owner._id,
      label: owner.name || owner.email || owner._id,
    }));
    return [
      { value: '', label: 'All owners' },
      { value: 'unassigned', label: 'Unassigned pool' },
      ...people,
    ];
  }, [manager, head, ownersQuery.data]);

  // Digits go to the phone search; words wait for a short pause, then search name / email / project.
  useEffect(() => {
    const digits = search.replace(/\D/g, '');
    const nextPhone = digits.length >= 4 ? digits : '';
    setPhone(nextPhone);
    const timer = window.setTimeout(() => setNameQuery(nextPhone ? '' : search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const serverFilters = useMemo(() => leadFiltersToParams(filters), [filters]);

  // Key starts with 'leads' so saves in the lead side panel refresh this list too.
  const listQuery = useQuery<ListResponse>({
    queryKey: ['leads', listKey, baseParams, page, serverFilters, phone, nameQuery],
    queryFn: () =>
      getLeads({
        page,
        limit: PAGE_SIZE,
        ...baseParams,
        ...serverFilters,
        ...(phone ? { phone } : {}),
        ...(nameQuery ? { q: nameQuery } : {}),
      }),
    placeholderData: (prev) => prev,
  });

  const rows = listQuery.data?.leads || [];
  const totalCount = listQuery.data?.totalCount ?? rows.length;
  const totalPages = Math.max(1, listQuery.data?.totalPages || Math.ceil(totalCount / PAGE_SIZE) || 1);
  const activeCount = countActiveLeadFilters(filters);
  const narrowed = Boolean(activeCount || search.trim());

  // Keep the open side panel on the freshest copy after a save.
  useEffect(() => {
    if (!selected?._id || !rows.length) return;
    const fresh = rows.find((row) => row._id === selected._id);
    if (fresh && fresh !== selected) setSelected(fresh);
  }, [rows, selected]);

  const applyFilters = (next: LeadFilterValues) => {
    setFilters(next);
    setPage(1);
  };

  const openLead = (lead: Lead, tab: LeadModalTab = 'form') => {
    setMenu(null);
    setOpenTab(tab);
    setSelected(lead);
  };

  if (listQuery.isLoading) {
    return <TableSkeleton rows={6} />;
  }

  if (listQuery.isError) {
    return <EmptyState icon={Icon} title={errorTitle} description={errorMessage(listQuery.error)} />;
  }

  const headers = [
    'Name',
    detailColumn.header,
    ...(showSourceColumn ? ['Source'] : []),
    'Stage',
    'Status',
    'Phone',
    'Next follow-up',
    'Added',
  ];

  return (
    <>
      <Paper
        sx={{
          border: `1px solid ${tokens.border}`,
          borderRadius: 2,
          overflow: 'hidden',
          bgcolor: tokens.panel,
        }}
      >
        <Box sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
            {head ? (
              <ToggleButtonGroup
                size="small"
                exclusive
                value={filters.owner === 'me' ? 'me' : 'all'}
                onChange={(_, next) => {
                  if (!next) return;
                  setPage(1);
                  setFilters((f) => ({ ...f, owner: next === 'me' ? 'me' : '' }));
                }}
                sx={{
                  '& .MuiToggleButton-root': {
                    textTransform: 'none',
                    px: 1.5,
                    color: tokens.textMuted,
                    borderColor: tokens.border,
                  },
                  '& .Mui-selected': { color: `${tokens.gold} !important`, bgcolor: 'rgba(201,162,39,0.12) !important' },
                }}
              >
                <ToggleButton value="me">My list</ToggleButton>
                <ToggleButton value="all">All marketing</ToggleButton>
              </ToggleButtonGroup>
            ) : null}
            <TextField
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              size="small"
              sx={{
                width: { xs: '100%', sm: 340 },
                '& .MuiOutlinedInput-root': { borderRadius: '8px', height: 40, bgcolor: tokens.input },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />
            <LeadFiltersButton count={activeCount} onClick={() => setFiltersOpen(true)} />
            <Box sx={{ flex: 1 }} />
            <Chip
              icon={<Icon />}
              label={`${totalCount} ${noun}${totalCount === 1 ? '' : 's'}`}
              sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
            />
            {showImport ? (
              <Button
                variant="outlined"
                size="small"
                onClick={() => setImportOpen(true)}
                sx={{ height: 40, textTransform: 'none', fontWeight: 600 }}
              >
                Import
              </Button>
            ) : null}
            {showAdd ? (
              <Button
                variant="contained"
                size="small"
                onClick={() => setAddOpen(true)}
                sx={{ height: 40, textTransform: 'none', fontWeight: 600 }}
              >
                Add Lead
              </Button>
            ) : null}
          </Box>
          <ActiveLeadFilterChips value={filters} ownerOptions={ownerOptions} onChange={applyFilters} />
        </Box>
        <Divider />

        {rows.length === 0 ? (
          <EmptyState
            icon={Icon}
            title={narrowed ? 'No leads match these filters' : emptyTitle}
            description={narrowed ? 'Try changing or clearing the filters.' : emptyText}
            actionLabel={!narrowed && showAdd ? 'Add Lead' : undefined}
            onAction={!narrowed && showAdd ? () => setAddOpen(true) : undefined}
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 900 }}>
              <TableHead sx={{ bgcolor: tokens.surfaceAlt }}>
                <TableRow>
                  {headers.map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {h}
                    </TableCell>
                  ))}
                  {showActions ? (
                    <TableCell align="right" sx={{ ...ACTIONS_CELL, bgcolor: tokens.surfaceAlt, fontWeight: 700 }}>
                      Actions
                    </TableCell>
                  ) : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row._id} hover onClick={() => openLead(row)} sx={{ cursor: 'pointer' }}>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{row.name || 'Unnamed'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {displayEmail(row.email) || '-'}
                      </Typography>
                      {row.handedToSalesAt ? (
                        <Box>
                          <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            sx={{ mt: 0.5, height: 20, fontSize: 11 }}
                            label={`With sales${row.handedToSalesName ? `: ${row.handedToSalesName}` : ''}`}
                          />
                        </Box>
                      ) : null}
                    </TableCell>
                    <TableCell>{detailColumn.render(row)}</TableCell>
                    {showSourceColumn ? (
                      <TableCell>
                        <SourceChip lead={row} />
                      </TableCell>
                    ) : null}
                    <TableCell>
                      {marketingStages ? (
                        <Chip size="small" variant="outlined" label={stageDeskLabel(row.stage, true)} />
                      ) : (
                        <StageChip stage={row.stage} />
                      )}
                    </TableCell>
                    <TableCell>
                      <HeatChip temperature={row.temperature} />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{row.phoneNumber || '-'}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {row.nextFollowUpAt ? formatDate(row.nextFollowUpAt) : '-'}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(row.createdAt)}</TableCell>
                    {showActions ? (
                      <TableCell align="right" onClick={(event) => event.stopPropagation()} sx={{ ...ACTIONS_CELL, cursor: 'default' }}>
                        <Tooltip title="More actions">
                          <IconButton
                            aria-label={`More actions for ${row.name || 'this lead'}`}
                            aria-haspopup="menu"
                            aria-expanded={menu?.lead._id === row._id}
                            onClick={(event) => setMenu({ anchor: event.currentTarget, lead: row })}
                          >
                            <MoreVert fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2, flexWrap: 'wrap', py: 2 }}>
          <Typography variant="caption" color="text.secondary">
            {totalCount} lead{totalCount === 1 ? '' : 's'} · page {page} of {totalPages}
          </Typography>
          {totalPages > 1 ? (
            <Pagination count={totalPages} page={page} onChange={(_e, next) => setPage(next)} shape="rounded" size="small" />
          ) : null}
        </Box>
      </Paper>

      <LeadFiltersDrawer
        open={filtersOpen}
        title={filterTitle}
        subtitle={filterSubtitle}
        fields={filterFields}
        value={filters}
        ownerOptions={ownerOptions}
        stageOptions={marketingStages ? MARKETING_STAGE_OPTIONS : undefined}
        onClose={() => setFiltersOpen(false)}
        onApply={applyFilters}
      />

      {selected ? (
        <LeadModal
          lead={selected}
          open={Boolean(selected)}
          handleClose={() => setSelected(null)}
          allowHandToSales={allowHandToSales}
          initialTab={openTab}
          showFormTab={showActions}
        />
      ) : null}

      <Menu
        open={Boolean(menu)}
        anchorEl={menu?.anchor}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 220, border: `1px solid ${tokens.border}` } } }}
      >
        {menu && hasFormDetails(menu.lead) ? (
          <MenuItem onClick={() => openLead(menu.lead, 'form')}>
            <ListItemIcon><DescriptionOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>View form details</ListItemText>
          </MenuItem>
        ) : null}
        {menu ? (
          <MenuItem onClick={() => openLead(menu.lead, 'followup')}>
            <ListItemIcon><EventNoteOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>Follow-up and notes</ListItemText>
          </MenuItem>
        ) : null}
        {menu && canWrite && !menu.lead.viewOnly && hasLeadBrief(menu.lead) ? (
          <MenuItem
            onClick={() => {
              setEditLead(menu.lead);
              setMenu(null);
            }}
          >
            <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>Edit form details</ListItemText>
          </MenuItem>
        ) : null}
        {menu && hasFormDetails(menu.lead) ? (
          <MenuItem
            onClick={() => {
              printBrief(leadBriefDocs(menu.lead)[0].doc);
              setMenu(null);
            }}
          >
            <ListItemIcon><PrintOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>Print form</ListItemText>
          </MenuItem>
        ) : null}
      </Menu>

      {editLead ? <LeadBriefEditor key={editLead._id} lead={editLead} onClose={() => setEditLead(null)} /> : null}

      {showAdd ? (
        <AddLeadDialog
          open={addOpen}
          onClose={() => setAddOpen(false)}
          formTrack={baseParams.track as 'branding' | 'social_media' | 'happening_hyderabad' | undefined}
        />
      ) : null}
      {showImport ? <ImportLeadsDialog open={importOpen} onClose={() => setImportOpen(false)} /> : null}
    </>
  );
};

export default MarketingLeadsPanel;

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { Close, DeleteOutline, EditOutlined, PrintOutlined, Search, ShareOutlined } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Lead } from '../Leads/Leads';
import { updateLeadBrief } from '../../api/services';
import { toast } from 'react-toastify';
import {
  deleteSocialMediaEnquiry,
  getSocialMediaEnquiries,
  updateSocialMediaEnquiry,
} from '../../api/services';
import EmptyState from '../../Components/EmptyState';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { TableSkeleton } from '../../Components/LoadingState';
import { useTableSort, SortableHeadCell } from '../../Components/TableSort';
import { tokens } from '../../Theme/tokens';
import {
  AssetMatrix,
  ChoiceChips,
  Detail,
  errorMessage,
  FieldGrid,
  formatDate,
  joinList,
  rowsPerPage,
  splitLines,
  splitPicks,
  StepSection,
} from './shared';
import { printBrief, type PrintDoc } from './printBrief';

export interface CreativeAssetRow {
  key: string;
  label: string;
  status: string;
}

export interface SocialMediaEnquiryRow {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  company?: string;
  projectName?: string;
  location?: string;
  role?: string;
  primaryNeeds?: string[];
  primaryNeed?: string;
  platforms?: string[];
  platformLinks?: string;
  helpAreas?: string[];
  goals?: string[];
  cadence?: string;
  projectStage?: string;
  timeline?: string;
  assetsMode?: string;
  assetsSkipReason?: string;
  creativeAssets?: CreativeAssetRow[];
  challenge?: string;
  moreDetail?: string;
  pageSource?: string;
  createdAt: string;
  updatedAt?: string;
}

export const socialPrintDoc = (row: SocialMediaEnquiryRow): PrintDoc => ({
  kind: 'Social media brief',
  title: row.name || 'Social media brief',
  subtitle: row.projectName || row.company || '',
  meta: [`Submitted ${formatDate(row.createdAt)}`, row.pageSource ? `Source: ${row.pageSource}` : ''],
  sections: [
    {
      step: '01',
      title: 'Details',
      fields: [
        { label: 'Name', value: row.name },
        { label: 'Role', value: row.role },
        { label: 'Email', value: row.email },
        { label: 'Phone', value: row.phoneNumber },
        { label: 'Company', value: row.company },
        { label: 'Project', value: row.projectName },
        { label: 'Location', value: row.location },
        { label: 'Source', value: row.pageSource },
      ],
    },
    {
      step: '02',
      title: 'Need',
      chips: [
        {
          label: 'Primary need',
          items: row.primaryNeeds?.length ? row.primaryNeeds : row.primaryNeed ? [row.primaryNeed] : [],
        },
        { label: 'Platforms', items: row.platforms },
        { label: 'Areas of help', items: row.helpAreas },
        { label: 'Goals', items: row.goals },
        { label: 'Cadence', items: row.cadence ? [row.cadence] : [] },
        { label: 'Project stage', items: row.projectStage ? [row.projectStage] : [] },
        { label: 'Timeline', items: row.timeline ? [row.timeline] : [] },
      ],
      texts: [{ label: 'Handles / links', value: row.platformLinks }],
    },
    {
      step: '03',
      title: 'Assets',
      assets: {
        items: row.creativeAssets,
        skipped: row.assetsMode === 'skipped',
        skipReason: row.assetsSkipReason,
      },
    },
    {
      step: '04',
      title: 'Challenge',
      chips: [
        { label: 'Biggest challenge', items: splitPicks(row.challenge) },
        { label: 'Anything else', items: splitPicks(row.moreDetail) },
      ],
    },
  ],
});

const EMPTY: SocialMediaEnquiryRow[] = [];

const SORT = {
  name: (row: SocialMediaEnquiryRow) => row.name,
  project: (row: SocialMediaEnquiryRow) => row.projectName,
  need: (row: SocialMediaEnquiryRow) =>
    row.primaryNeeds?.length ? row.primaryNeeds.join('; ') : row.primaryNeed,
  submitted: (row: SocialMediaEnquiryRow) => row.createdAt,
};

type EditForm = {
  name: string;
  email: string;
  phoneNumber: string;
  company: string;
  projectName: string;
  location: string;
  role: string;
  primaryNeeds: string;
  platforms: string;
  platformLinks: string;
  helpAreas: string;
  goals: string;
  cadence: string;
  projectStage: string;
  timeline: string;
  assetsMode: string;
  assetsSkipReason: string;
  challenge: string;
  moreDetail: string;
  creativeAssets: CreativeAssetRow[];
};

const toForm = (row: SocialMediaEnquiryRow): EditForm => ({
  name: row.name || '',
  email: row.email || '',
  phoneNumber: row.phoneNumber || '',
  company: row.company || '',
  projectName: row.projectName || '',
  location: row.location || '',
  role: row.role || '',
  primaryNeeds: (row.primaryNeeds?.length ? row.primaryNeeds : [row.primaryNeed].filter(Boolean)).join('\n'),
  platforms: (row.platforms || []).join('\n'),
  platformLinks: row.platformLinks || '',
  helpAreas: (row.helpAreas || []).join('\n'),
  goals: (row.goals || []).join('\n'),
  cadence: row.cadence || '',
  projectStage: row.projectStage || '',
  timeline: row.timeline || '',
  assetsMode: row.assetsMode === 'skipped' ? 'skipped' : 'detailed',
  assetsSkipReason: row.assetsSkipReason || '',
  challenge: row.challenge || '',
  moreDetail: row.moreDetail || '',
  creativeAssets: (row.creativeAssets || []).map((item) => ({ ...item })),
});

/** With briefLead: only the edit window for the form kept on that lead (reading it is the lead drawer's job). */
export type BriefDialogProps = { briefLead?: Lead; onClose?: () => void };

const SocialMediaEnquiriesPanel: React.FC<BriefDialogProps> = ({ briefLead, onClose: onBriefClosed }) => {
  const dialogOnly = Boolean(briefLead);
  const briefOpenedRef = useRef(false);
  const briefShownRef = useRef(false);
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<SocialMediaEnquiryRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SocialMediaEnquiryRow | null>(null);
  const queryClient = useQueryClient();

  const { data, isPending, error } = useQuery<SocialMediaEnquiryRow[], Error>({
    queryKey: ['social-media-enquiries'],
    enabled: !dialogOnly,
    queryFn: getSocialMediaEnquiries,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      briefLead ? updateLeadBrief(briefLead._id, payload) : updateSocialMediaEnquiry(id, payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['social-media-enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      if (briefLead) {
        queryClient.invalidateQueries({ queryKey: ['lead-activities', briefLead._id] });
        toast.success('Form details updated');
        setSelected(null);
        return;
      }
      const updated = response.data as SocialMediaEnquiryRow;
      setSelected(updated);
      setForm(toForm(updated));
      setEditing(false);
      toast.success('Social media brief updated');
    },
    onError: (err: any) => toast.error(errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSocialMediaEnquiry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['social-media-enquiries'] });
      setSelected(null);
      setDeleteTarget(null);
      setEditing(false);
      toast.success('Social media brief deleted');
    },
    onError: (err: any) => {
      setDeleteTarget(null);
      toast.error(errorMessage(err));
    },
  });

  const rows = data || EMPTY;
  const filtered = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) =>
      [
        row.name,
        row.email,
        row.phoneNumber,
        row.company,
        row.projectName,
        row.primaryNeed,
        ...(row.primaryNeeds || []),
        ...(row.platforms || []),
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [rows, searchText]);

  const { sorted, order, orderBy, toggle } = useTableSort(filtered, SORT);
  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const visible = sorted.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const openRow = (row: SocialMediaEnquiryRow) => {
    setSelected(row);
    setForm(toForm(row));
    setEditing(false);
  };

  const saveEdit = () => {
    if (!selected || !form) return;
    updateMutation.mutate({
      id: selected._id,
      payload: {
        name: form.name.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
        company: form.company.trim(),
        projectName: form.projectName.trim(),
        location: form.location.trim(),
        role: form.role.trim(),
        primaryNeeds: splitLines(form.primaryNeeds),
        platforms: splitLines(form.platforms),
        platformLinks: form.platformLinks.trim(),
        helpAreas: splitLines(form.helpAreas),
        goals: splitLines(form.goals),
        cadence: form.cadence.trim(),
        projectStage: form.projectStage.trim(),
        timeline: form.timeline.trim(),
        assetsMode: form.assetsMode,
        assetsSkipReason: form.assetsSkipReason.trim(),
        creativeAssets: form.creativeAssets,
        challenge: form.challenge.trim(),
        moreDetail: form.moreDetail.trim(),
      },
    });
  };

  // Lead mode: open the brief kept on the lead; closing it closes this mode.
  useEffect(() => {
    if (!briefLead || briefOpenedRef.current) return;
    briefOpenedRef.current = true;
    if (briefLead.brief) {
      const row = {
        ...briefLead.brief,
        _id: String(briefLead.brief._id || briefLead.briefId || briefLead._id),
      } as unknown as SocialMediaEnquiryRow;
      openRow(row);
      setEditing(true);
    } else {
      toast.error('No brief is saved on this lead.');
      onBriefClosed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [briefLead]);

  useEffect(() => {
    // Only after it has been on screen: on the first pass selected is still empty.
    if (selected) briefShownRef.current = true;
    else if (dialogOnly && briefShownRef.current) onBriefClosed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  if (dialogOnly && !selected) return null;

  if (!dialogOnly && isPending) {
    return (
      <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <TableSkeleton rows={7} columns={6} />
      </Paper>
    );
  }

  if (!dialogOnly && error) {
    return (
      <Paper sx={{ p: 4, borderRadius: 3 }}>
        <Typography color="error">Unable to load social media briefs. Please try again.</Typography>
      </Paper>
    );
  }

  return (
    <Box>
      {dialogOnly ? null : (
      <>
      <Paper sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: tokens.shadowSoft }}>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search name, email, project, need or platform"
            size="small"
            sx={{ width: { xs: '100%', sm: 380 }, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <Chip
            icon={<ShareOutlined />}
            label={`${rows.length} total`}
            sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
          />
        </Box>
        <Divider />

        {visible.length === 0 ? (
          <EmptyState
            icon={ShareOutlined}
            title="No social media briefs"
            description="New Social Media form submissions will appear here."
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 780 }}>
              <TableHead sx={{ bgcolor: tokens.surfaceAlt }}>
                <TableRow>
                  <SortableHeadCell label="Name" sortKey="name" order={order} activeKey={orderBy} onSort={toggle} />
                  <SortableHeadCell label="Project" sortKey="project" order={order} activeKey={orderBy} onSort={toggle} />
                  <SortableHeadCell label="Primary need" sortKey="need" order={order} activeKey={orderBy} onSort={toggle} />
                  <TableCell sx={{ fontWeight: 700 }}>Platforms</TableCell>
                  <SortableHeadCell label="Submitted" sortKey="submitted" order={order} activeKey={orderBy} onSort={toggle} />
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={row._id} hover onClick={() => openRow(row)} sx={{ cursor: 'pointer' }}>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{row.name || 'Unnamed'}</Typography>
                      <Typography variant="caption" color="text.secondary">{row.email}</Typography>
                    </TableCell>
                    <TableCell>{row.projectName || '-'}</TableCell>
                    <TableCell>
                      {row.primaryNeeds?.length
                        ? row.primaryNeeds.join('; ')
                        : row.primaryNeed || '-'}
                    </TableCell>
                    <TableCell>{joinList(row.platforms)}</TableCell>
                    <TableCell>{formatDate(row.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {filtered.length > rowsPerPage && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
          <Pagination
            count={totalPages}
            page={Math.min(currentPage, totalPages)}
            onChange={(_, page) => setCurrentPage(page)}
            color="primary"
            shape="rounded"
          />
        </Box>
      )}

      </>
      )}

      <Dialog
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setEditing(false);
        }}
        fullWidth
        maxWidth="md"
      >
        {selected && form && (
          <>
            <DialogTitle sx={{ pr: 6, fontWeight: 700 }}>
              {selected.name || 'Social media brief'}
              <IconButton
                onClick={() => {
                  setSelected(null);
                  setEditing(false);
                }}
                aria-label="Close"
                sx={{ position: 'absolute', right: 12, top: 12 }}
              >
                <Close />
              </IconButton>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {selected.projectName || 'No project'} · {formatDate(selected.createdAt)}
              </Typography>
            </DialogTitle>
            <DialogContent dividers sx={{ bgcolor: tokens.panel }}>
              {!editing ? (
                <>
                  <StepSection step="01" title="Details" hint="Who filled the Social Media form">
                    <FieldGrid>
                      <Detail label="Name" value={selected.name} />
                      <Detail label="Role" value={selected.role} />
                      <Detail label="Email" value={selected.email} link={`mailto:${selected.email}`} />
                      <Detail label="Phone" value={selected.phoneNumber} link={`tel:${selected.phoneNumber}`} />
                      <Detail label="Company" value={selected.company} />
                      <Detail label="Project" value={selected.projectName} />
                      <Detail label="Location" value={selected.location} />
                      <Detail label="Source" value={selected.pageSource} />
                    </FieldGrid>
                  </StepSection>

                  <StepSection step="02" title="Need" hint="Primary need, platforms, goals and cadence they selected">
                    <ChoiceChips
                      label="Primary need"
                      items={
                        selected.primaryNeeds?.length
                          ? selected.primaryNeeds
                          : selected.primaryNeed
                            ? [selected.primaryNeed]
                            : []
                      }
                    />
                    <ChoiceChips label="Platforms" items={selected.platforms} />
                    <Detail label="Handles / links" value={selected.platformLinks} />
                    <Box sx={{ mt: 1.75 }}>
                      <ChoiceChips label="Areas of help" items={selected.helpAreas} />
                      <ChoiceChips label="Goals" items={selected.goals} />
                      <FieldGrid>
                        <ChoiceChips label="Cadence" items={selected.cadence ? [selected.cadence] : []} />
                        <ChoiceChips label="Project stage" items={selected.projectStage ? [selected.projectStage] : []} />
                        <ChoiceChips label="Timeline" items={selected.timeline ? [selected.timeline] : []} />
                      </FieldGrid>
                    </Box>
                  </StepSection>

                  <StepSection step="03" title="Assets" hint="Have / Need marks from the creative assets matrix">
                    <AssetMatrix
                      title="Creative assets"
                      items={selected.creativeAssets}
                      skipped={selected.assetsMode === 'skipped'}
                      skipReason={selected.assetsSkipReason}
                    />
                  </StepSection>

                  <StepSection step="04" title="Challenge" hint="Challenges and extra notes they selected">
                    <ChoiceChips label="Biggest challenge" items={splitPicks(selected.challenge)} />
                    <ChoiceChips label="Anything else" items={splitPicks(selected.moreDetail)} tone="muted" />
                  </StepSection>
                </>
              ) : (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                  {(
                    [
                      ['name', 'Name'],
                      ['email', 'Email'],
                      ['phoneNumber', 'Phone'],
                      ['company', 'Company'],
                      ['projectName', 'Project'],
                      ['location', 'Location'],
                      ['role', 'Role'],
                      ['cadence', 'Cadence'],
                      ['projectStage', 'Project stage'],
                      ['timeline', 'Timeline'],
                    ] as const
                  ).map(([key, label]) => (
                    <TextField
                      key={key}
                      label={label}
                      size="small"
                      value={form[key]}
                      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                      fullWidth
                    />
                  ))}
                  {(
                    [
                      ['primaryNeeds', 'Primary needs (one per line)'],
                      ['platforms', 'Platforms (one per line)'],
                      ['helpAreas', 'Help areas (one per line)'],
                      ['goals', 'Goals (one per line)'],
                      ['platformLinks', 'Handles / links'],
                    ] as const
                  ).map(([key, label]) => (
                    <TextField
                      key={key}
                      label={label}
                      size="small"
                      value={form[key]}
                      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                      fullWidth
                      multiline
                      minRows={key === 'platformLinks' ? 2 : 2}
                      sx={{ gridColumn: '1 / -1' }}
                    />
                  ))}
                  <FormControl size="small" fullWidth>
                    <InputLabel>Assets mode</InputLabel>
                    <Select
                      label="Assets mode"
                      value={form.assetsMode}
                      onChange={(event) => setForm({ ...form, assetsMode: event.target.value })}
                    >
                      <MenuItem value="detailed">Detailed Have / Need</MenuItem>
                      <MenuItem value="skipped">Skipped</MenuItem>
                    </Select>
                  </FormControl>
                  {form.assetsMode === 'skipped' ? (
                    <TextField
                      label="Skip reason"
                      size="small"
                      value={form.assetsSkipReason}
                      onChange={(event) => setForm({ ...form, assetsSkipReason: event.target.value })}
                      fullWidth
                    />
                  ) : (
                    <Box sx={{ gridColumn: '1 / -1' }}>
                      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Creative assets</Typography>
                      <Box sx={{ display: 'grid', gap: 1 }}>
                        {form.creativeAssets.map((asset, index) => (
                          <Box key={`${asset.key}-${index}`} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                            <Typography variant="body2" sx={{ flex: 1 }}>{asset.label}</Typography>
                            <FormControl size="small" sx={{ minWidth: 120 }}>
                              <Select
                                value={asset.status}
                                onChange={(event) => {
                                  const next = [...form.creativeAssets];
                                  next[index] = { ...asset, status: event.target.value };
                                  setForm({ ...form, creativeAssets: next });
                                }}
                              >
                                <MenuItem value="have">Have</MenuItem>
                                <MenuItem value="need">Need</MenuItem>
                                <MenuItem value="unset">Not set</MenuItem>
                              </Select>
                            </FormControl>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  )}
                  <TextField
                    label="Challenge"
                    size="small"
                    value={form.challenge}
                    onChange={(event) => setForm({ ...form, challenge: event.target.value })}
                    fullWidth
                    multiline
                    minRows={3}
                    sx={{ gridColumn: '1 / -1' }}
                  />
                  <TextField
                    label="More detail"
                    size="small"
                    value={form.moreDetail}
                    onChange={(event) => setForm({ ...form, moreDetail: event.target.value })}
                    fullWidth
                    multiline
                    minRows={3}
                    sx={{ gridColumn: '1 / -1' }}
                  />
                </Box>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
              {dialogOnly ? <span /> : (
              <Button
                color="error"
                startIcon={<DeleteOutline />}
                onClick={() => setDeleteTarget(selected)}
                disabled={deleteMutation.isPending || updateMutation.isPending}
              >
                Delete
              </Button>
              )}
              <Box sx={{ display: 'flex', gap: 1 }}>
                {!editing ? (
                  <Button
                    variant="outlined"
                    startIcon={<PrintOutlined />}
                    onClick={() => printBrief(socialPrintDoc(selected))}
                  >
                    Print
                  </Button>
                ) : null}
                {!editing ? (
                  <Button variant="contained" startIcon={<EditOutlined />} onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        if (dialogOnly) {
                          setSelected(null);
                          return;
                        }
                        setForm(toForm(selected));
                        setEditing(false);
                      }}
                      disabled={updateMutation.isPending}
                    >
                      Cancel
                    </Button>
                    <Button variant="contained" onClick={saveEdit} disabled={updateMutation.isPending}>
                      {updateMutation.isPending ? 'Saving...' : 'Save changes'}
                    </Button>
                  </>
                )}
              </Box>
            </DialogActions>
          </>
        )}
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete social media brief?"
        description="This Social Media submission will be permanently removed. This cannot be undone."
        confirmLabel="Delete brief"
        tone="danger"
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </Box>
  );
};

export default SocialMediaEnquiriesPanel;

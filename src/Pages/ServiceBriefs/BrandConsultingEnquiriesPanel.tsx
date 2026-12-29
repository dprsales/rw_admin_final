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
import { Close, DeleteOutline, EditOutlined, PrintOutlined, Search, StyleOutlined } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Lead } from '../Leads/Leads';
import { updateLeadBrief } from '../../api/services';
import { toast } from 'react-toastify';
import {
  deleteBrandConsultingEnquiry,
  getBrandConsultingEnquiries,
  updateBrandConsultingEnquiry,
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
  rowsPerPage,
  splitLines,
  splitPicks,
  StepSection,
} from './shared';
import { printBrief, type PrintDoc } from './printBrief';

export interface BrandAssetRow {
  key: string;
  label: string;
  status: string;
}

export interface BrandConsultingEnquiryRow {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  company?: string;
  projectName?: string;
  location?: string;
  role?: string;
  brandNeed?: string;
  helpAreas?: string[];
  projectStage?: string;
  timeline?: string;
  assetsMode?: string;
  assetsSkipReason?: string;
  brandAssets?: BrandAssetRow[];
  challenge?: string;
  moreDetail?: string;
  pageSource?: string;
  createdAt: string;
  updatedAt?: string;
}

export const brandPrintDoc = (row: BrandConsultingEnquiryRow): PrintDoc => ({
  kind: 'Brand consulting brief',
  title: row.name || 'Brand consulting brief',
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
        { label: 'What you need', items: row.brandNeed ? [row.brandNeed] : [] },
        { label: 'Areas of help', items: row.helpAreas },
        { label: 'Project stage', items: row.projectStage ? [row.projectStage] : [] },
        { label: 'Timeline', items: row.timeline ? [row.timeline] : [] },
      ],
    },
    {
      step: '03',
      title: 'Assets',
      assets: {
        items: row.brandAssets,
        skipped: row.assetsMode === 'skipped',
        skipReason: row.assetsSkipReason,
      },
    },
    {
      step: '04',
      title: 'Challenge',
      chips: [
        { label: 'Biggest brand challenge', items: splitPicks(row.challenge) },
        { label: 'Anything else', items: splitPicks(row.moreDetail) },
      ],
    },
  ],
});

const EMPTY: BrandConsultingEnquiryRow[] = [];

const SORT = {
  name: (row: BrandConsultingEnquiryRow) => row.name,
  project: (row: BrandConsultingEnquiryRow) => row.projectName,
  need: (row: BrandConsultingEnquiryRow) => row.brandNeed,
  submitted: (row: BrandConsultingEnquiryRow) => row.createdAt,
};

type EditForm = {
  name: string;
  email: string;
  phoneNumber: string;
  company: string;
  projectName: string;
  location: string;
  role: string;
  brandNeed: string;
  helpAreas: string;
  projectStage: string;
  timeline: string;
  assetsMode: string;
  assetsSkipReason: string;
  challenge: string;
  moreDetail: string;
  brandAssets: BrandAssetRow[];
};

const toForm = (row: BrandConsultingEnquiryRow): EditForm => ({
  name: row.name || '',
  email: row.email || '',
  phoneNumber: row.phoneNumber || '',
  company: row.company || '',
  projectName: row.projectName || '',
  location: row.location || '',
  role: row.role || '',
  brandNeed: row.brandNeed || '',
  helpAreas: (row.helpAreas || []).join('\n'),
  projectStage: row.projectStage || '',
  timeline: row.timeline || '',
  assetsMode: row.assetsMode === 'skipped' ? 'skipped' : 'detailed',
  assetsSkipReason: row.assetsSkipReason || '',
  challenge: row.challenge || '',
  moreDetail: row.moreDetail || '',
  brandAssets: (row.brandAssets || []).map((item) => ({ ...item })),
});

/** With briefLead: only the edit window for the form kept on that lead (reading it is the lead drawer's job). */
export type BriefDialogProps = { briefLead?: Lead; onClose?: () => void };

const BrandConsultingEnquiriesPanel: React.FC<BriefDialogProps> = ({ briefLead, onClose: onBriefClosed }) => {
  const dialogOnly = Boolean(briefLead);
  const briefOpenedRef = useRef(false);
  const briefShownRef = useRef(false);
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<BrandConsultingEnquiryRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BrandConsultingEnquiryRow | null>(null);
  const queryClient = useQueryClient();

  const { data, isPending, error } = useQuery<BrandConsultingEnquiryRow[], Error>({
    queryKey: ['brand-consulting-enquiries'],
    enabled: !dialogOnly,
    queryFn: getBrandConsultingEnquiries,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      briefLead ? updateLeadBrief(briefLead._id, payload) : updateBrandConsultingEnquiry(id, payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['brand-consulting-enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      if (briefLead) {
        queryClient.invalidateQueries({ queryKey: ['lead-activities', briefLead._id] });
        toast.success('Form details updated');
        setSelected(null);
        return;
      }
      const updated = response.data as BrandConsultingEnquiryRow;
      setSelected(updated);
      setForm(toForm(updated));
      setEditing(false);
      toast.success('Brand brief updated');
    },
    onError: (err: any) => toast.error(errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBrandConsultingEnquiry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand-consulting-enquiries'] });
      setSelected(null);
      setDeleteTarget(null);
      setEditing(false);
      toast.success('Brand brief deleted');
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
        row.location,
        row.brandNeed,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [rows, searchText]);

  const { sorted, order, orderBy, toggle } = useTableSort(filtered, SORT);
  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const visible = sorted.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const openRow = (row: BrandConsultingEnquiryRow) => {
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
        brandNeed: form.brandNeed.trim(),
        helpAreas: splitLines(form.helpAreas),
        projectStage: form.projectStage.trim(),
        timeline: form.timeline.trim(),
        assetsMode: form.assetsMode,
        assetsSkipReason: form.assetsSkipReason.trim(),
        brandAssets: form.brandAssets,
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
      } as unknown as BrandConsultingEnquiryRow;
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
        <Typography color="error">Unable to load brand consulting briefs. Please try again.</Typography>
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
            placeholder="Search name, email, project or need"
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
            icon={<StyleOutlined />}
            label={`${rows.length} total`}
            sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
          />
        </Box>
        <Divider />

        {visible.length === 0 ? (
          <EmptyState
            icon={StyleOutlined}
            title="No brand consulting briefs"
            description="New Brand Consulting form submissions will appear here."
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 780 }}>
              <TableHead sx={{ bgcolor: tokens.surfaceAlt }}>
                <TableRow>
                  <SortableHeadCell label="Name" sortKey="name" order={order} activeKey={orderBy} onSort={toggle} />
                  <SortableHeadCell label="Project" sortKey="project" order={order} activeKey={orderBy} onSort={toggle} />
                  <SortableHeadCell label="Brand need" sortKey="need" order={order} activeKey={orderBy} onSort={toggle} />
                  <TableCell sx={{ fontWeight: 700 }}>Contact</TableCell>
                  <SortableHeadCell label="Submitted" sortKey="submitted" order={order} activeKey={orderBy} onSort={toggle} />
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={row._id} hover onClick={() => openRow(row)} sx={{ cursor: 'pointer' }}>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{row.name || 'Unnamed'}</Typography>
                      <Typography variant="caption" color="text.secondary">{row.company || '-'}</Typography>
                    </TableCell>
                    <TableCell>{row.projectName || '-'}</TableCell>
                    <TableCell>{row.brandNeed || '-'}</TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.email}</Typography>
                      <Typography variant="caption" color="text.secondary">{row.phoneNumber}</Typography>
                    </TableCell>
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
              {selected.name || 'Brand consulting brief'}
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
                  <StepSection step="01" title="Details" hint="Who filled the Brand Consulting form">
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

                  <StepSection step="02" title="Need" hint="What they picked for brand need, help, stage and timeline">
                    <ChoiceChips label="What you need" items={selected.brandNeed ? [selected.brandNeed] : []} />
                    <ChoiceChips label="Areas of help" items={selected.helpAreas} />
                    <FieldGrid>
                      <ChoiceChips label="Project stage" items={selected.projectStage ? [selected.projectStage] : []} />
                      <ChoiceChips label="Timeline" items={selected.timeline ? [selected.timeline] : []} />
                    </FieldGrid>
                  </StepSection>

                  <StepSection step="03" title="Assets" hint="Have / Need marks from the brand assets matrix">
                    <AssetMatrix
                      title="Brand assets"
                      items={selected.brandAssets}
                      skipped={selected.assetsMode === 'skipped'}
                      skipReason={selected.assetsSkipReason}
                    />
                  </StepSection>

                  <StepSection step="04" title="Challenge" hint="Challenges and extra notes they selected">
                    <ChoiceChips label="Biggest brand challenge" items={splitPicks(selected.challenge)} />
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
                      ['brandNeed', 'Brand need'],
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
                  <TextField
                    label="Help areas (one per line)"
                    size="small"
                    value={form.helpAreas}
                    onChange={(event) => setForm({ ...form, helpAreas: event.target.value })}
                    fullWidth
                    multiline
                    minRows={2}
                    sx={{ gridColumn: '1 / -1' }}
                  />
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
                      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Brand assets</Typography>
                      <Box sx={{ display: 'grid', gap: 1 }}>
                        {form.brandAssets.map((asset, index) => (
                          <Box key={`${asset.key}-${index}`} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                            <Typography variant="body2" sx={{ flex: 1 }}>{asset.label}</Typography>
                            <FormControl size="small" sx={{ minWidth: 120 }}>
                              <Select
                                value={asset.status}
                                onChange={(event) => {
                                  const next = [...form.brandAssets];
                                  next[index] = { ...asset, status: event.target.value };
                                  setForm({ ...form, brandAssets: next });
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
                    onClick={() => printBrief(brandPrintDoc(selected))}
                  >
                    Print
                  </Button>
                ) : null}
                {!editing ? (
                  <Button
                    variant="contained"
                    startIcon={<EditOutlined />}
                    onClick={() => setEditing(true)}
                  >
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
                    <Button
                      variant="contained"
                      onClick={saveEdit}
                      disabled={updateMutation.isPending}
                    >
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
        title="Delete brand brief?"
        description="This Brand Consulting submission will be permanently removed. This cannot be undone."
        confirmLabel="Delete brief"
        tone="danger"
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </Box>
  );
};

export default BrandConsultingEnquiriesPanel;

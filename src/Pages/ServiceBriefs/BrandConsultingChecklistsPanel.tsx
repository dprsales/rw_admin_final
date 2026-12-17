import React, { useMemo, useState } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Pagination,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ChecklistRtlOutlined, Close, DeleteOutline, EditOutlined, Search } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  deleteBrandConsultingChecklist,
  getBrandConsultingChecklists,
  getChecklistOwners,
  setChecklistOwner,
  updateBrandConsultingChecklist,
  type ChecklistOwner,
} from '../../api/services';
import EmptyState from '../../Components/EmptyState';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { TableSkeleton } from '../../Components/LoadingState';
import { useTableSort, SortableHeadCell } from '../../Components/TableSort';
import { tokens } from '../../Theme/tokens';
import { ChoiceChips, Detail, errorMessage, FieldGrid, formatDate, rowsPerPage, StepSection } from './shared';

export interface ChecklistItemRow {
  no: number;
  sectionNo: number;
  sectionTitle: string;
  text: string;
  checked: boolean;
  notes?: string;
}

export interface BrandConsultingChecklistRow {
  _id: string;
  clientProjectName: string;
  location: string;
  visitedAt: string;
  visitedBy: string;
  personMet: string;
  items?: ChecklistItemRow[];
  overallNotes?: string;
  checkedCount?: number;
  totalCount?: number;
  createdAt: string;
  updatedAt?: string;
  /** M8: optional follow-up owner from the marketing team. */
  ownerId?: string;
  ownerName?: string;
  ownerSetAt?: string;
  ownerSetByName?: string;
}

const EMPTY: BrandConsultingChecklistRow[] = [];

const SORT = {
  project: (row: BrandConsultingChecklistRow) => row.clientProjectName,
  location: (row: BrandConsultingChecklistRow) => row.location,
  visited: (row: BrandConsultingChecklistRow) => row.visitedAt,
  score: (row: BrandConsultingChecklistRow) => row.checkedCount ?? 0,
  submitted: (row: BrandConsultingChecklistRow) => row.createdAt,
};

type EditForm = {
  clientProjectName: string;
  location: string;
  visitedAt: string;
  visitedBy: string;
  personMet: string;
  overallNotes: string;
  items: ChecklistItemRow[];
};

const toForm = (row: BrandConsultingChecklistRow): EditForm => ({
  clientProjectName: row.clientProjectName || '',
  location: row.location || '',
  visitedAt: row.visitedAt || '',
  visitedBy: row.visitedBy || '',
  personMet: row.personMet || '',
  overallNotes: row.overallNotes || '',
  items: (row.items || []).map((item) => ({ ...item, notes: item.notes || '' })),
});

const BrandConsultingChecklistsPanel: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<BrandConsultingChecklistRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BrandConsultingChecklistRow | null>(null);
  const queryClient = useQueryClient();

  const [mine, setMine] = useState(false);
  const { data, isPending, error } = useQuery<BrandConsultingChecklistRow[], Error>({
    queryKey: ['brand-consulting-checklists', mine ? 'mine' : 'all'],
    queryFn: () => getBrandConsultingChecklists(mine),
  });
  const ownersQuery = useQuery({
    queryKey: ['brand-consulting-checklists', 'owners'],
    queryFn: getChecklistOwners,
    staleTime: 5 * 60_000,
  });
  const ownerMutation = useMutation({
    mutationFn: ({ id, ownerId }: { id: string; ownerId: string | null }) => setChecklistOwner(id, ownerId),
    onSuccess: (updated: BrandConsultingChecklistRow) => {
      queryClient.invalidateQueries({ queryKey: ['brand-consulting-checklists'] });
      setSelected((current) => (current ? { ...current, ...updated, _id: current._id } : current));
      toast.success(updated?.ownerName ? `Owner set to ${updated.ownerName}` : 'Owner cleared');
    },
    onError: (err) => toast.error(errorMessage(err as Error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateBrandConsultingChecklist(id, payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['brand-consulting-checklists'] });
      const updated = response.data as BrandConsultingChecklistRow;
      setSelected(updated);
      setForm(toForm(updated));
      setEditing(false);
      toast.success('Checklist updated');
    },
    onError: (err: any) => toast.error(errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBrandConsultingChecklist(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand-consulting-checklists'] });
      setSelected(null);
      setDeleteTarget(null);
      setEditing(false);
      toast.success('Checklist deleted');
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
        row.clientProjectName,
        row.location,
        row.visitedBy,
        row.personMet,
        row.visitedAt,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [rows, searchText]);

  const { sorted, order, orderBy, toggle } = useTableSort(filtered, SORT);
  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const visible = sorted.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const openRow = (row: BrandConsultingChecklistRow) => {
    setSelected(row);
    setForm(toForm(row));
    setEditing(false);
  };

  const saveEdit = () => {
    if (!selected || !form) return;
    updateMutation.mutate({
      id: selected._id,
      payload: {
        clientProjectName: form.clientProjectName.trim(),
        location: form.location.trim(),
        visitedAt: form.visitedAt.trim(),
        visitedBy: form.visitedBy.trim(),
        personMet: form.personMet.trim(),
        overallNotes: form.overallNotes.trim(),
        items: form.items,
      },
    });
  };

  if (isPending) {
    return (
      <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <TableSkeleton rows={7} columns={6} />
      </Paper>
    );
  }

  if (error) {
    return (
      <Paper sx={{ p: 4, borderRadius: 3 }}>
        <Typography color="error">Unable to load brand checklists. Please try again.</Typography>
      </Paper>
    );
  }

  return (
    <Box>
      <Paper sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: tokens.shadowSoft }}>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search project, location, visitor or person met"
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
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', ml: 'auto' }}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={mine ? 'mine' : 'all'}
            onChange={(_, next) => {
              if (!next) return;
              setMine(next === 'mine');
              setCurrentPage(1);
            }}
            sx={{ '& .MuiToggleButton-root': { textTransform: 'none', px: 1.5 } }}
          >
            <ToggleButton value="mine">Mine</ToggleButton>
            <ToggleButton value="all">All</ToggleButton>
          </ToggleButtonGroup>
          <Chip
            icon={<ChecklistRtlOutlined />}
            label={`${rows.length} total`}
            sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
          />
          </Box>
        </Box>
        <Divider />

        {visible.length === 0 ? (
          <EmptyState
            icon={ChecklistRtlOutlined}
            title="No brand checklists"
            description="Internal site-visit branding checklists will appear here."
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 820 }}>
              <TableHead sx={{ bgcolor: tokens.surfaceAlt }}>
                <TableRow>
                  <SortableHeadCell label="Project" sortKey="project" order={order} activeKey={orderBy} onSort={toggle} />
                  <SortableHeadCell label="Location" sortKey="location" order={order} activeKey={orderBy} onSort={toggle} />
                  <SortableHeadCell label="Visited" sortKey="visited" order={order} activeKey={orderBy} onSort={toggle} />
                  <TableCell sx={{ fontWeight: 700 }}>Visited by</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Owner</TableCell>
                  <SortableHeadCell label="Checked" sortKey="score" order={order} activeKey={orderBy} onSort={toggle} />
                  <SortableHeadCell label="Saved" sortKey="submitted" order={order} activeKey={orderBy} onSort={toggle} />
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={row._id} hover onClick={() => openRow(row)} sx={{ cursor: 'pointer' }}>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{row.clientProjectName || 'Unnamed'}</Typography>
                      <Typography variant="caption" color="text.secondary">Met: {row.personMet || '-'}</Typography>
                    </TableCell>
                    <TableCell>{row.location || '-'}</TableCell>
                    <TableCell>{row.visitedAt || '-'}</TableCell>
                    <TableCell>{row.visitedBy || '-'}</TableCell>
                    <TableCell>{row.ownerName || '-'}</TableCell>
                    <TableCell>
                      {row.checkedCount ?? 0}/{row.totalCount ?? row.items?.length ?? 0}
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
              {selected.clientProjectName || 'Brand checklist'}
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
                {selected.checkedCount ?? 0}/{selected.totalCount ?? selected.items?.length ?? 0} checked ·{' '}
                {formatDate(selected.createdAt)}
              </Typography>
            </DialogTitle>
            <DialogContent dividers>
              {!editing ? (
                <>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, mb: 3 }}>
                    <Detail label="Location" value={selected.location} />
                    <Detail label="Visited at" value={selected.visitedAt} />
                    <Detail label="Visited by" value={selected.visitedBy} />
                    <Detail label="Person met" value={selected.personMet} />
                  </Box>
                  <Box sx={{ mb: 3 }}>
                    <Autocomplete<ChecklistOwner>
                      size="small"
                      options={ownersQuery.data || []}
                      loading={ownersQuery.isLoading}
                      value={(ownersQuery.data || []).find((o) => o._id === String(selected.ownerId || '')) || null}
                      onChange={(_, next) => ownerMutation.mutate({ id: selected._id, ownerId: next?._id || null })}
                      getOptionLabel={(o) => o.name || o.email}
                      isOptionEqualToValue={(a, b) => a._id === b._id}
                      disabled={ownerMutation.isPending}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Owner (follow-up)"
                          placeholder="Pick someone from the marketing team"
                          helperText={
                            selected.ownerSetAt
                              ? `Set by ${selected.ownerSetByName || 'Team'} on ${formatDate(selected.ownerSetAt)}`
                              : 'Optional. Stays internal; never becomes a lead.'
                          }
                        />
                      )}
                    />
                  </Box>
                  <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Overall notes</Typography>
                  <Paper variant="outlined" sx={{ p: 2, bgcolor: tokens.surfaceAlt, whiteSpace: 'pre-wrap', mb: 3 }}>
                    <Typography variant="body2">{selected.overallNotes || '-'}</Typography>
                  </Paper>
                  <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Checklist items</Typography>
                  <Box sx={{ display: 'grid', gap: 1.25, maxHeight: 420, overflow: 'auto' }}>
                    {(selected.items || []).map((item) => (
                      <Paper
                        key={`${item.sectionNo}-${item.no}`}
                        variant="outlined"
                        sx={{
                          p: 1.5,
                          bgcolor: item.checked ? tokens.goldSoft : tokens.surfaceAlt,
                          borderColor: item.checked ? tokens.gold : tokens.line,
                        }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          Section {item.sectionNo}: {item.sectionTitle}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {item.checked ? 'Checked' : 'Open'} · {item.text}
                        </Typography>
                        {item.notes ? (
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>
                            Notes: {item.notes}
                          </Typography>
                        ) : null}
                      </Paper>
                    ))}
                  </Box>
                </>
              ) : (
                <Box sx={{ display: 'grid', gap: 2 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                    {(
                      [
                        ['clientProjectName', 'Client / project'],
                        ['location', 'Location'],
                        ['visitedAt', 'Visited at'],
                        ['visitedBy', 'Visited by'],
                        ['personMet', 'Person met'],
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
                  </Box>
                  <TextField
                    label="Overall notes"
                    size="small"
                    value={form.overallNotes}
                    onChange={(event) => setForm({ ...form, overallNotes: event.target.value })}
                    fullWidth
                    multiline
                    minRows={3}
                  />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Checklist items ({form.items.filter((item) => item.checked).length}/{form.items.length})
                  </Typography>
                  <Box sx={{ display: 'grid', gap: 1.25, maxHeight: 380, overflow: 'auto' }}>
                    {form.items.map((item, index) => (
                      <Paper key={`${item.sectionNo}-${item.no}`} variant="outlined" sx={{ p: 1.5 }}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={item.checked}
                              onChange={(event) => {
                                const next = [...form.items];
                                next[index] = { ...item, checked: event.target.checked };
                                setForm({ ...form, items: next });
                              }}
                            />
                          }
                          label={
                            <Box>
                              <Typography variant="caption" color="text.secondary">
                                Section {item.sectionNo}: {item.sectionTitle}
                              </Typography>
                              <Typography variant="body2">{item.text}</Typography>
                            </Box>
                          }
                        />
                        <TextField
                          label="Item notes"
                          size="small"
                          value={item.notes || ''}
                          onChange={(event) => {
                            const next = [...form.items];
                            next[index] = { ...item, notes: event.target.value };
                            setForm({ ...form, items: next });
                          }}
                          fullWidth
                          sx={{ mt: 1 }}
                        />
                      </Paper>
                    ))}
                  </Box>
                </Box>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
              <Button
                color="error"
                startIcon={<DeleteOutline />}
                onClick={() => setDeleteTarget(selected)}
                disabled={deleteMutation.isPending || updateMutation.isPending}
              >
                Delete
              </Button>
              <Box sx={{ display: 'flex', gap: 1 }}>
                {!editing ? (
                  <Button variant="contained" startIcon={<EditOutlined />} onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outlined"
                      onClick={() => {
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
        title="Delete checklist?"
        description="This internal brand checklist will be permanently removed. This cannot be undone."
        confirmLabel="Delete checklist"
        tone="danger"
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </Box>
  );
};

export default BrandConsultingChecklistsPanel;

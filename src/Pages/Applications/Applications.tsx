import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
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
  Typography,
} from '@mui/material';
import { CampaignOutlined, DeleteOutline, FolderSharedOutlined, Search, StickyNote2Outlined, WorkOutline } from '@mui/icons-material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { deleteApplication, getApplications } from '../../api/services';
import PageHeader from '../../Components/PageHeader';
import EmptyState from '../../Components/EmptyState';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { TableSkeleton } from '../../Components/LoadingState';
import { useTableSort, SortableHeadCell } from '../../Components/TableSort';
import { tokens } from '../../Theme/tokens';
import { WriteOnly } from '../../utils/menuWrite';
import {
  Application,
  formatApplicationDate,
} from './applicationShared';
import type { ResumeStatus } from '../../api/services';
import { RESUME_STATUS_LABELS } from './resumeBankShared';
import { StatusChip } from './ResumeBankParts';

const HIRING_STATUSES = Object.keys(RESUME_STATUS_LABELS) as ResumeStatus[];
const hiringStatusOf = (row: Application): ResumeStatus => row.hiring?.status || 'new';

const rowsPerPage = 12;
const EMPTY_APPLICATIONS: Application[] = [];

const APPLICATION_SORT = {
  candidate: (row: Application) => row.name,
  role: (row: Application) => row.jobTitle,
  experience: (row: Application) => row.experience,
  applied: (row: Application) => row.createdAt,
  status: (row: Application) => HIRING_STATUSES.indexOf(hiringStatusOf(row)),
};

const Applications: React.FC = () => {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<ResumeStatus | ''>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data, isPending, error } = useQuery<Application[], Error>({
    queryKey: ['applications'],
    queryFn: getApplications,
  });

  const applications = data || EMPTY_APPLICATIONS;
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    applications.forEach((a) => {
      const s = hiringStatusOf(a);
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [applications]);
  const filteredApplications = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    const byStatus = statusFilter ? applications.filter((a) => hiringStatusOf(a) === statusFilter) : applications;
    if (!query) return byStatus;
    return byStatus.filter((application) => [
      application.name,
      application.email,
      application.number,
      application.jobTitle,
      application.experience,
      application.experienceLevel,
      application.referenceNo,
      Array.isArray(application.aiTools) ? application.aiTools.join(' ') : '',
    ].some((value) => value?.toLowerCase().includes(query)));
  }, [applications, searchText, statusFilter]);

  const { sorted: sortedApplications, order, orderBy, toggle: toggleSort } = useTableSort(filteredApplications, APPLICATION_SORT);
  const totalPages = Math.max(1, Math.ceil(sortedApplications.length / rowsPerPage));
  const visibleApplications = sortedApplications.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);
  const filteredIds = filteredApplications.map((application) => application._id);
  const selectedCount = selectedIds.length;
  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
  const someFilteredSelected = filteredIds.some((id) => selectedIds.includes(id));

  const toggleOne = (applicationId: string) => {
    setSelectedIds((current) => (
      current.includes(applicationId)
        ? current.filter((id) => id !== applicationId)
        : [...current, applicationId]
    ));
  };

  const toggleAllFiltered = () => {
    setSelectedIds((current) => (
      allFilteredSelected
        ? current.filter((id) => !filteredIds.includes(id))
        : [...new Set([...current, ...filteredIds])]
    ));
  };

  const confirmBulkDelete = async () => {
    if (!selectedIds.length || bulkDeleting) return;
    setBulkDeleting(true);
    try {
      const ids = [...selectedIds];
      const failed: string[] = [];
      for (const applicationId of ids) {
        try {
          await deleteApplication(applicationId);
        } catch {
          failed.push(applicationId);
        }
      }
      const deletedCount = ids.length - failed.length;
      setSelectedIds(failed);
      await queryClient.invalidateQueries({ queryKey: ['applications'] });
      if (failed.length) {
        toast.error(`${failed.length} application${failed.length === 1 ? '' : 's'} could not be deleted.`);
      }
      if (deletedCount) {
        toast.success(`${deletedCount} application${deletedCount === 1 ? '' : 's'} deleted.`);
      }
    } finally {
      setBulkDeleting(false);
      setBulkConfirmOpen(false);
    }
  };

  const handleSearch = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchText(event.target.value);
    setCurrentPage(1);
  };

  if (isPending) {
    return (
      <Box sx={{ p: { xs: 1, sm: 2 } }}>
        <PageHeader title="Careers" description="Review candidates who have applied to join the team." crumbs={[{ label: 'Careers' }]} />
        <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <TableSkeleton rows={7} columns={6} />
        </Paper>
      </Box>
    );
  }

  if (error) {
    return <Paper sx={{ p: 4, borderRadius: 3 }}><Typography color="error">Unable to load applications. Please try again.</Typography></Paper>;
  }

  return (
    <Box sx={{ p: { xs: 1, sm: 2 } }}>
      <PageHeader
        title="Careers"
        description="Review candidates who have applied to join the team."
        crumbs={[{ label: 'Careers' }]}
        actions={
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button variant="outlined" startIcon={<FolderSharedOutlined />} onClick={() => navigate('/applications/resume-bank')}>
              Resume bank
            </Button>
            <Button variant="outlined" startIcon={<CampaignOutlined />} onClick={() => navigate('/applications/hiring-posters')}>
              Hiring posters
            </Button>
            <Chip icon={<WorkOutline />} label={`${applications.length} total`} sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }} />
          </Box>
        }
      />

      <Paper sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: tokens.shadowSoft }}>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            value={searchText}
            onChange={handleSearch}
            placeholder="Search name, email, role or experience"
            size="small"
            sx={{ width: { xs: '100%', sm: 380 }, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
          />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <Typography variant="caption" color="text.secondary">{filteredApplications.length} matching applications</Typography>
            {selectedCount > 0 && (
              <WriteOnly>
                <Button
                  variant="contained"
                  color="error"
                  size="small"
                  startIcon={<DeleteOutline />}
                  disabled={bulkDeleting}
                  onClick={() => setBulkConfirmOpen(true)}
                >
                  {bulkDeleting ? 'Deleting...' : `Delete selected (${selectedCount})`}
                </Button>
              </WriteOnly>
            )}
          </Box>
        </Box>
        <Box sx={{ px: 2, pb: 2, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }} role="group" aria-label="Filter by hiring status">
          <Chip
            size="small"
            label={`All ${applications.length}`}
            onClick={() => { setStatusFilter(''); setCurrentPage(1); }}
            sx={{
              fontWeight: 600,
              color: statusFilter ? tokens.textMuted : tokens.goldText,
              bgcolor: statusFilter ? 'transparent' : tokens.goldSoft,
              border: `1px solid ${statusFilter ? tokens.border : 'rgba(195,155,83,0.45)'}`,
            }}
          />
          {HIRING_STATUSES.map((s) => (
            <Box key={s} component="span" sx={{ display: 'inline-flex' }}>
              <StatusChip
                status={s}
                selected={statusFilter === s}
                onClick={() => { setStatusFilter(statusFilter === s ? '' : s); setCurrentPage(1); }}
              />
              <Typography component="span" variant="caption" sx={{ ml: 0.5, alignSelf: 'center', color: tokens.textMuted }}>
                {statusCounts[s] || 0}
              </Typography>
            </Box>
          ))}
        </Box>
        <Divider />

        {visibleApplications.length === 0 ? (
          <EmptyState
            icon={WorkOutline}
            title="No applications found"
            description="New career submissions will appear here automatically. Try a different search."
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 760 }}>
              <TableHead sx={{ bgcolor: tokens.surfaceAlt }}>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={allFilteredSelected}
                      indeterminate={!allFilteredSelected && someFilteredSelected}
                      onChange={toggleAllFiltered}
                      inputProps={{ 'aria-label': 'Select all matching applications' }}
                    />
                  </TableCell>
                  <SortableHeadCell label="Candidate" sortKey="candidate" order={order} activeKey={orderBy} onSort={toggleSort} />
                  <SortableHeadCell label="Role" sortKey="role" order={order} activeKey={orderBy} onSort={toggleSort} />
                  <SortableHeadCell label="Status" sortKey="status" order={order} activeKey={orderBy} onSort={toggleSort} />
                  <SortableHeadCell label="Experience" sortKey="experience" order={order} activeKey={orderBy} onSort={toggleSort} />
                  <TableCell sx={{ fontWeight: 700, color: tokens.text }}>Resume</TableCell>
                  <SortableHeadCell label="Applied" sortKey="applied" order={order} activeKey={orderBy} onSort={toggleSort} />
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleApplications.map((application) => (
                  <TableRow
                    key={application._id}
                    hover
                    onClick={() => navigate(`/applications/${application._id}`)}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell padding="checkbox" onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        size="small"
                        checked={selectedIds.includes(application._id)}
                        onChange={() => toggleOne(application._id)}
                        inputProps={{ 'aria-label': `Select ${application.name || 'application'}` }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{application.name || 'Unnamed candidate'}</Typography>
                      <Typography variant="caption" color="text.secondary">{application.email}</Typography>
                    </TableCell>
                    <TableCell>{application.jobTitle || 'General application'}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <StatusChip status={hiringStatusOf(application)} />
                        {!!application.hiring?.notes && (
                          <Box component="span" title={`${application.hiring.notes} note${application.hiring.notes === 1 ? '' : 's'}`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: tokens.textMuted, fontSize: 12 }}>
                            <StickyNote2Outlined sx={{ fontSize: 15 }} />
                            {application.hiring.notes}
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>{application.experience || '-'}{application.experienceLevel ? ` (${application.experienceLevel})` : ''}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={application.resumeFileName ? 'Attached' : 'Not attached'}
                        color={application.resumeFileName ? 'success' : 'default'}
                        variant={application.resumeFileName ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatApplicationDate(application.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {filteredApplications.length > rowsPerPage && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
          <Pagination count={totalPages} page={Math.min(currentPage, totalPages)} onChange={(_, page) => setCurrentPage(page)} color="primary" shape="rounded" />
        </Box>
      )}

      <ConfirmDialog
        open={bulkConfirmOpen}
        title={`Delete ${selectedCount} application${selectedCount === 1 ? '' : 's'}?`}
        description="The selected applications and any stored resumes will be permanently removed. This cannot be undone."
        confirmLabel={`Delete ${selectedCount} application${selectedCount === 1 ? '' : 's'}`}
        tone="danger"
        loading={bulkDeleting}
        onClose={() => setBulkConfirmOpen(false)}
        onConfirm={confirmBulkDelete}
      />
    </Box>
  );
};

export default Applications;

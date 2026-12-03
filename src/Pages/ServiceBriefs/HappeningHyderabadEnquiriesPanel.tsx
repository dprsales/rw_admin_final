import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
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
import { Close, DeleteOutline, Search } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  deleteHappeningHyderabadEnquiry,
  getHappeningHyderabadEnquiries,
} from '../../api/services';
import EmptyState from '../../Components/EmptyState';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { TableSkeleton } from '../../Components/LoadingState';
import { Detail, errorMessage, formatDate } from './shared';

export interface HappeningHyderabadEnquiryRow {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  businessName: string;
  promoteGoal: string;
  preferredMonth?: string;
  message?: string;
  brief?: Record<string, unknown>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  createdAt: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function briefText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  return String(value).trim();
}

function briefBlock(detail: HappeningHyderabadEnquiryRow): string {
  const brief = detail.brief;
  if (!brief || !Object.keys(brief).length) return '';
  try {
    return JSON.stringify(brief, null, 2);
  } catch {
    return '';
  }
}

function directorFields(detail: HappeningHyderabadEnquiryRow) {
  const director = asRecord(detail.brief?.director);
  const feature = asRecord(detail.brief?.feature);
  return {
    includeDirector: briefText(director.includeDirector) || 'No',
    directorName: briefText(director.directorName),
    directorDesignation: briefText(director.directorDesignation),
    tagOnPost: briefText(feature.tagOnPost) || briefText(director.tagOnPost),
  };
}

const HappeningHyderabadEnquiriesPanel: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<HappeningHyderabadEnquiryRow | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['happening-hyderabad-enquiries'],
    queryFn: getHappeningHyderabadEnquiries,
  });

  const rows: HappeningHyderabadEnquiryRow[] = Array.isArray(data) ? data : [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.name?.toLowerCase().includes(q)
        || row.email?.toLowerCase().includes(q)
        || row.businessName?.toLowerCase().includes(q)
        || row.promoteGoal?.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteHappeningHyderabadEnquiry(id),
    onSuccess: () => {
      toast.success('Enquiry removed');
      setDeleteId(null);
      setDetail(null);
      queryClient.invalidateQueries({ queryKey: ['happening-hyderabad-enquiries'] });
    },
    onError: (err) => toast.error(errorMessage(err, 'Could not delete enquiry')),
  });

  if (isLoading) return <TableSkeleton rows={6} />;
  if (isError) {
    return <Typography color="error">Could not load Happening Hyderabad enquiries.</Typography>;
  }

  return (
    <Box>
      <TextField
        size="small"
        placeholder="Search name, email, business…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 2, maxWidth: 360 }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Search fontSize="small" />
            </InputAdornment>
          ),
        }}
      />

      {!filtered.length ? (
        <EmptyState title="No enquiries yet" description="HH feature requests appear here, not in the main leads desk." />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Business</TableCell>
                <TableCell>Promote</TableCell>
                <TableCell>Submitted</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((row) => (
                <TableRow
                  key={row._id}
                  hover
                  sx={{ cursor: 'pointer' }}
                  onClick={() => setDetail(row)}
                >
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{row.businessName}</TableCell>
                  <TableCell>{row.promoteGoal}</TableCell>
                  <TableCell>{formatDate(row.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={!!detail} onClose={() => setDetail(null)} maxWidth="sm" fullWidth>
        {detail && (
          <>
            <DialogTitle sx={{ pr: 5 }}>
              {detail.name}
              <IconButton onClick={() => setDetail(null)} sx={{ position: 'absolute', right: 8, top: 8 }} aria-label="Close">
                <Close />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Detail label="Email" value={detail.email} />
              <Detail label="Phone" value={detail.phoneNumber} />
              <Detail label="Business" value={detail.businessName} />
              <Detail label="Promote" value={detail.promoteGoal} />
              <Detail label="Preferred month" value={detail.preferredMonth || '—'} />
              <Detail label="Message" value={detail.message || '—'} />
              {(() => {
                const director = directorFields(detail);
                return (
                  <>
                    <Detail label="Director feature" value={director.includeDirector} />
                    {director.directorName ? (
                      <Detail label="Person to feature" value={director.directorName} />
                    ) : null}
                    {director.directorDesignation ? (
                      <Detail label="Designation" value={director.directorDesignation} />
                    ) : null}
                    <Detail
                      label="Whom to tag on the post"
                      value={director.tagOnPost || '—'}
                    />
                  </>
                );
              })()}
              {briefBlock(detail) ? (
                <Detail label="Brief (JSON)" value={briefBlock(detail)} />
              ) : null}
              <Detail label="Submitted" value={formatDate(detail.createdAt)} />
              {(detail.utmSource || detail.utmMedium || detail.utmCampaign || detail.utmContent) && (
                <Detail
                  label="UTM"
                  value={[
                    detail.utmSource && `source=${detail.utmSource}`,
                    detail.utmMedium && `medium=${detail.utmMedium}`,
                    detail.utmCampaign && `campaign=${detail.utmCampaign}`,
                    detail.utmContent && `content=${detail.utmContent}`,
                  ].filter(Boolean).join(' · ')}
                />
              )}
            </DialogContent>
            <DialogActions>
              <Button color="error" startIcon={<DeleteOutline />} onClick={() => setDeleteId(detail._id)}>
                Delete
              </Button>
              <Button onClick={() => setDetail(null)}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete this HH enquiry?"
        message="This only removes the brief record. It does not affect the main leads desk."
        confirmLabel="Delete"
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && removeMutation.mutate(deleteId)}
        loading={removeMutation.isPending}
      />
    </Box>
  );
};

export default HappeningHyderabadEnquiriesPanel;
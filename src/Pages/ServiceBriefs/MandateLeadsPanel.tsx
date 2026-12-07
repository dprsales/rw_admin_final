import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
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
import { Search, ApartmentOutlined } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { getLeads } from '../../api/services';
import EmptyState from '../../Components/EmptyState';
import { TableSkeleton } from '../../Components/LoadingState';
import { tokens } from '../../Theme/tokens';
import AddLeadDialog from '../Leads/AddLeadDialog';
import ImportLeadsDialog from '../Leads/ImportLeadsDialog';
import { CRM_SOURCE_LABEL, SOURCE_LABEL, stageDeskLabel } from '../Leads/Leads';
import { visibleFormAnswers, visitorMessageText } from '../../utils/sheetLeadNote';
import { Detail, errorMessage, formatDate } from './shared';

type MandateLead = {
  _id: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  projectName?: string;
  message?: string;
  source?: string;
  crmSource?: string;
  stage?: string;
  createdAt?: string;
  formAnswers?: Record<string, unknown>;
};

const EMPTY: MandateLead[] = [];

function displayEmail(email?: string): string {
  const value = String(email || '').trim();
  if (!value) return '';
  if (/@no-email\.invalid$/i.test(value)) return '';
  if (/^(import|sheet|desk)\+/i.test(value)) return '';
  return value;
}

function sourceLabel(lead: MandateLead): string {
  if (lead.crmSource) return CRM_SOURCE_LABEL[lead.crmSource] || lead.crmSource;
  if (lead.source) return SOURCE_LABEL[lead.source] || lead.source;
  return 'Not set';
}

/**
 * Marketing Day 2: one Sales Mandate list + Add Lead.
 * Same company leads (type=project). Not a second pipeline.
 */
const MandateLeadsPanel: React.FC = () => {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [selected, setSelected] = useState<MandateLead | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const listQuery = useQuery({
    queryKey: ['marketing-mandate-leads'],
    queryFn: () => getLeads({ page: 1, limit: 100, type: 'project' }),
  });

  const rows = (listQuery.data?.leads as MandateLead[] | undefined) || EMPTY;

  const sourceChips = useMemo(() => {
    const keys = new Set<string>();
    rows.forEach((row) => {
      const key = row.crmSource || row.source;
      if (key) keys.add(key);
    });
    return ['all', ...Array.from(keys).sort()];
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (sourceFilter !== 'all') {
        const key = row.crmSource || row.source || '';
        if (key !== sourceFilter) return false;
      }
      if (!q) return true;
      return (
        String(row.name || '').toLowerCase().includes(q) ||
        String(row.email || '').toLowerCase().includes(q) ||
        String(row.phoneNumber || '').includes(q) ||
        String(row.projectName || '').toLowerCase().includes(q) ||
        sourceLabel(row).toLowerCase().includes(q)
      );
    });
  }, [rows, query, sourceFilter]);

  const chipLabel = (key: string) => {
    if (key === 'all') return 'All sources';
    return CRM_SOURCE_LABEL[key] || SOURCE_LABEL[key] || key;
  };

  if (listQuery.isLoading) {
    return <TableSkeleton rows={6} />;
  }

  if (listQuery.isError) {
    return (
      <EmptyState
        icon={ApartmentOutlined}
        title="Could not load Sales Mandate leads"
        description={errorMessage(listQuery.error)}
      />
    );
  }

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
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            p: 2,
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <TextField
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone, project, or source"
            size="small"
            sx={{ width: { xs: '100%', sm: 360 }, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Chip
              icon={<ApartmentOutlined />}
              label={`${visible.length} mandate`}
              sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
            />
            <Button variant="outlined" size="small" onClick={() => setImportOpen(true)}>
              Import
            </Button>
            <Button variant="contained" size="small" onClick={() => setAddOpen(true)}>
              Add Lead
            </Button>
          </Box>
        </Box>
        <Box sx={{ px: 2, pb: 1.5, display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
          {sourceChips.map((key) => (
            <Chip
              key={key}
              label={chipLabel(key)}
              size="small"
              onClick={() => setSourceFilter(key)}
              color={sourceFilter === key ? 'primary' : 'default'}
              variant={sourceFilter === key ? 'filled' : 'outlined'}
            />
          ))}
        </Box>
        <Divider />

        {visible.length === 0 ? (
          <EmptyState
            icon={ApartmentOutlined}
            title="No Sales Mandate leads yet"
            description="Website realty enquiries, Add Lead, and file import land here. Same company lead as admin Leads, not a copy."
            actionLabel="Add Lead"
            onAction={() => setAddOpen(true)}
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 780 }}>
              <TableHead sx={{ bgcolor: tokens.surfaceAlt }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Project</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Source</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Stage</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Phone</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Added</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((row) => (
                  <TableRow
                    key={row._id}
                    hover
                    onClick={() => setSelected(row)}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{row.name || 'Unnamed'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {displayEmail(row.email) || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell>{row.projectName || '-'}</TableCell>
                    <TableCell>{sourceLabel(row)}</TableCell>
                    <TableCell>{row.stage ? stageDeskLabel(row.stage) : '-'}</TableCell>
                    <TableCell>{row.phoneNumber || '-'}</TableCell>
                    <TableCell>{formatDate(row.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle>Sales Mandate lead</DialogTitle>
        <DialogContent dividers>
          {selected ? (
            <Box sx={{ display: 'grid', gap: 2 }}>
              <Detail label="Name" value={selected.name} />
              <Detail label="Email" value={displayEmail(selected.email)} />
              <Detail label="Phone" value={selected.phoneNumber} />
              <Detail label="Project" value={selected.projectName} />
              <Detail label="Source" value={sourceLabel(selected)} />
              <Detail
                label="Stage"
                value={selected.stage ? stageDeskLabel(selected.stage) : '-'}
              />
              <Detail label="Notes" value={visitorMessageText(selected.message)} />
              {visibleFormAnswers(selected.formAnswers).map((row) => (
                <Detail key={row.key} label={row.label} value={row.value} />
              ))}
              <Detail label="Added" value={formatDate(selected.createdAt)} />
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <AddLeadDialog open={addOpen} onClose={() => setAddOpen(false)} />
      <ImportLeadsDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </>
  );
};

export default MandateLeadsPanel;

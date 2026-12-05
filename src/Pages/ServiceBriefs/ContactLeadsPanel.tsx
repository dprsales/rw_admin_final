import React, { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Button,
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
import { Search, MailOutline } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { getLeads } from '../../api/services';
import EmptyState from '../../Components/EmptyState';
import { TableSkeleton } from '../../Components/LoadingState';
import { tokens } from '../../Theme/tokens';
import { visitorMessageText } from '../../utils/sheetLeadNote';
import { Detail, errorMessage, formatDate } from './shared';

type ContactLead = {
  _id: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  message?: string;
  source?: string;
  createdAt?: string;
};

const EMPTY: ContactLead[] = [];

function interestFromMessage(message?: string): string {
  const hit = String(message || '').match(/Interested in:\s*(.+)/i);
  return hit ? hit[1].split('\n')[0].trim() : '-';
}

/**
 * Marketing Day 1: website /contact people in Branding & Marketing.
 * Same company leads (source=contact). Hand to sales comes later.
 */
const ContactLeadsPanel: React.FC = () => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ContactLead | null>(null);

  const listQuery = useQuery({
    queryKey: ['marketing-contact-leads'],
    queryFn: () => getLeads({ page: 1, limit: 100, source: 'contact' }),
  });

  const rows = (listQuery.data?.leads as ContactLead[] | undefined) || EMPTY;
  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!q) return rows;
    return rows.filter((row) => {
      const interest = interestFromMessage(row.message).toLowerCase();
      return (
        String(row.name || '').toLowerCase().includes(q) ||
        String(row.email || '').toLowerCase().includes(q) ||
        String(row.phoneNumber || '').includes(q) ||
        interest.includes(q)
      );
    });
  }, [rows, q]);

  if (listQuery.isLoading) {
    return <TableSkeleton rows={6} />;
  }

  if (listQuery.isError) {
    return (
      <EmptyState
        icon={MailOutline}
        title="Could not load Contact leads"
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
            placeholder="Search name, phone, email, or interest"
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
            icon={<MailOutline />}
            label={`${visible.length} contact`}
            sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
          />
        </Box>
        <Divider />

        {visible.length === 0 ? (
          <EmptyState
            icon={MailOutline}
            title="No Contact page people yet"
            description="Website /contact submissions land here first. Hand to sales comes in a later sitting."
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 720 }}>
              <TableHead sx={{ bgcolor: tokens.surfaceAlt }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Interest</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Contact</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Submitted</TableCell>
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
                    </TableCell>
                    <TableCell>{interestFromMessage(row.message)}</TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.email || '-'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.phoneNumber || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatDate(row.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle>Contact enquiry</DialogTitle>
        <DialogContent dividers>
          {selected ? (
            <Box sx={{ display: 'grid', gap: 2 }}>
              <Detail label="Name" value={selected.name} />
              <Detail label="Email" value={selected.email} />
              <Detail label="Phone" value={selected.phoneNumber} />
              <Detail label="Interest" value={interestFromMessage(selected.message)} />
              <Detail label="Message" value={visitorMessageText(selected.message)} />
              <Detail label="Submitted" value={formatDate(selected.createdAt)} />
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ContactLeadsPanel;

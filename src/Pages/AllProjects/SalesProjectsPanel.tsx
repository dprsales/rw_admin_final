import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  InputAdornment,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  getSalesProjectsAll,
  updateSalesProject,
  type SalesProject,
} from '../../api/services';
import { AddSalesProjectDialog } from '../../Components/Inputs/ProjectPicker';
import { useCanWrite } from '../../utils/menuWrite';
import { tokens } from '../../Theme/tokens';

/**
 * One Projects list for the website and for sales.
 * - Shown on website: the public site lists it (off for sales-only mandates).
 * - Active for sales: offered in Add Lead, lead edit and CRM project ticks.
 */
const SalesProjectsPanel: React.FC = () => {
  const queryClient = useQueryClient();
  const canWrite = useCanWrite('/projects');
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const listQuery = useQuery({
    queryKey: ['sales-projects', 'all'],
    queryFn: getSalesProjectsAll,
  });

  const toggle = useMutation({
    mutationFn: (args: { id: string; patch: { showOnSite?: boolean; salesActive?: boolean } }) =>
      updateSalesProject(args.id, args.patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sales-projects'] });
      void queryClient.invalidateQueries({ queryKey: ['getProjects'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message;
      toast.error(typeof msg === 'string' ? msg : 'Could not update the project');
    },
  });

  const rows = useMemo<SalesProject[]>(() => {
    const all = listQuery.data || [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter((p) =>
      [p.title, p.location, p.developer].some((v) => String(v || '').toLowerCase().includes(q)),
    );
  }, [listQuery.data, search]);

  const counts = useMemo(() => {
    const all = listQuery.data || [];
    return {
      total: all.length,
      sales: all.filter((p) => p.salesActive).length,
      site: all.filter((p) => p.showOnSite).length,
    };
  }, [listQuery.data]);

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="body2" color="text.secondary">
            {counts.total} projects · {counts.sales} active for sales · {counts.site} on the website
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Active for sales = shows in lead project search. Shown on website = public site lists it.
          </Typography>
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ minWidth: { sm: 420 } }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Search project, area or developer"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          {canWrite ? (
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={() => setAddOpen(true)}
              sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Add sales project
            </Button>
          ) : null}
        </Stack>
      </Stack>

      {listQuery.isError ? (
        <Alert severity="error">Could not load projects. Refresh to try again.</Alert>
      ) : listQuery.isPending ? (
        <Typography variant="body2" color="text.secondary">
          Loading projects…
        </Typography>
      ) : !rows.length ? (
        <Typography variant="body2" color="text.secondary">
          {search ? 'No project matches that search.' : 'No projects yet.'}
        </Typography>
      ) : (
        <Box
          sx={{
            border: `1px solid ${tokens.border}`,
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          {rows.map((p, i) => (
            <Box
              key={p._id}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 170px 170px' },
                gap: { xs: 1, md: 2 },
                alignItems: 'center',
                px: 2,
                py: 1.25,
                borderTop: i ? `1px solid ${tokens.border}` : 'none',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                    {p.title}
                  </Typography>
                  {p.salesOnly ? <Chip size="small" label="Sales only" /> : null}
                </Stack>
                <Typography variant="caption" color="text.secondary" noWrap component="div">
                  {[p.location, p.developer, p.propertyType].filter(Boolean).join(' · ') || 'No area added'}
                </Typography>
              </Box>
              <Tooltip title="Offered when adding or editing a lead, and in CRM project ticks">
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Switch
                    size="small"
                    checked={p.salesActive}
                    disabled={!canWrite || toggle.isPending}
                    onChange={(e) => toggle.mutate({ id: p._id, patch: { salesActive: e.target.checked } })}
                  />
                  <Typography variant="caption">Active for sales</Typography>
                </Stack>
              </Tooltip>
              <Tooltip
                title={
                  p.salesOnly
                    ? 'Sales-only project with no landing page. Build the landing before showing it.'
                    : 'Public website lists this project'
                }
              >
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Switch
                    size="small"
                    checked={p.showOnSite}
                    disabled={!canWrite || toggle.isPending}
                    onChange={(e) => toggle.mutate({ id: p._id, patch: { showOnSite: e.target.checked } })}
                  />
                  <Typography variant="caption">Shown on website</Typography>
                </Stack>
              </Tooltip>
            </Box>
          ))}
        </Box>
      )}

      <AddSalesProjectDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={(row) => toast.success(`${row.title} added for sales`)}
      />
    </Box>
  );
};

export default SalesProjectsPanel;

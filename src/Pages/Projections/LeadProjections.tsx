import React, { useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useQuery } from '@tanstack/react-query';
import { CardGridSkeleton } from '../../Components/LoadingState';
import { getProjections, type Projection } from '../../api/services';
import { useCanWrite } from '../../utils/menuWrite';
import type { Lead } from '../Leads/Leads';
import ProjectionDialog from './ProjectionDialog';
import ProjectionRows from './ProjectionRows';

/** One lead's projections. Mounted only once its tab is clicked, so fees are not even fetched before. */
const LeadProjections: React.FC<{ lead: Lead }> = ({ lead }) => {
  const canWrite = useCanWrite('/projections');
  const [dialog, setDialog] = useState<{ row: Projection | null } | null>(null);
  const query = useQuery({ queryKey: ['projections', 'lead', lead._id], queryFn: () => getProjections(lead._id) });
  const rows = query.data || [];

  return (
    <>
      {query.isLoading ? (
        <CardGridSkeleton cards={1} height={180} />
      ) : query.isError ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => query.refetch()}>Try again</Button>}>
          Projections could not be loaded.
        </Alert>
      ) : (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {rows.length ? 'Also listed on the Projection page.' : 'No projection for this lead yet.'}
            </Typography>
            {canWrite ? (
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddRoundedIcon />}
                onClick={() => setDialog({ row: null })}
                sx={{ flexShrink: 0 }}
              >
                Add projection
              </Button>
            ) : null}
          </Box>
          <ProjectionRows rows={rows} canWrite={canWrite} layout="cards" onEdit={(row) => setDialog({ row })} />
        </>
      )}
      <ProjectionDialog open={Boolean(dialog)} row={dialog?.row} lead={lead} onClose={() => setDialog(null)} />
    </>
  );
};

export default LeadProjections;

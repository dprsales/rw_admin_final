import React from 'react';
import { Paper } from '@mui/material';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import EmptyState from '../../Components/EmptyState';
import { tokens } from '../../Theme/tokens';

/**
 * Marketing Day 1: Sales Mandate tab chrome.
 * List + Add Lead (same company leads, filter by source) is the next sitting.
 */
const MandateLeadsPanel: React.FC = () => (
  <Paper
    sx={{
      border: `1px solid ${tokens.border}`,
      borderRadius: 2,
      bgcolor: tokens.panel,
    }}
  >
    <EmptyState
      icon={ApartmentOutlined}
      title="Sales Mandate list comes next"
      description="This tab will list realty / Sales Mandate leads marketing may see, filtered by source (Brand, Social, Happening Hyderabad, website, Contact, manual). One Add Lead form. Same company lead as admin Leads, not a copy."
    />
  </Paper>
);

export default MandateLeadsPanel;

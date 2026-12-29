import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { Close, DeleteOutline, PrintOutlined, Search } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Lead } from '../Leads/Leads';
import { toast } from 'react-toastify';
import {
  deleteHappeningHyderabadEnquiry,
  getHappeningHyderabadEnquiries,
} from '../../api/services';
import EmptyState from '../../Components/EmptyState';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { TableSkeleton } from '../../Components/LoadingState';
import { tokens } from '../../Theme/tokens';
import {
  ChoiceChips,
  Detail,
  errorMessage,
  FieldGrid,
  formatDate,
  StepSection,
} from './shared';
import { printBrief, type PrintDoc } from './printBrief';
import HappeningHyderabadBriefEdit from './HappeningHyderabadBriefEdit';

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

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function briefText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean).join(', ');
  return String(value).trim();
}

function briefList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean);
  }
  const text = briefText(value);
  return text ? [text] : [];
}

/** Read nested brief sections, with flat-key fallback for older rows. */
export function briefView(detail: HappeningHyderabadEnquiryRow) {
  const brief = asRecord(detail.brief);
  const brand = asRecord(brief.brandDetails);
  const about = asRecord(brief.about);
  const feature = asRecord(brief.feature);
  const director = asRecord(brief.director);
  const timeline = asRecord(brief.timeline);
  const additional = asRecord(brief.additional);

  const pick = (...values: unknown[]) => {
    for (const value of values) {
      const text = briefText(value);
      if (text) return text;
    }
    return '';
  };

  const featureTypes = [
    ...briefList(feature.featureTypes),
    ...briefList(brief.featureTypes),
  ];
  const featureOther = pick(feature.featureTypesOther, brief.featureTypesOther);
  if (featureOther && !featureTypes.includes(featureOther)) {
    featureTypes.push(featureOther);
  }

  const includeDirectorRaw = director.includeDirector ?? brief.includeDirector;
  const includeDirector =
    typeof includeDirectorRaw === 'boolean'
      ? includeDirectorRaw
        ? 'Yes'
        : 'No'
      : pick(includeDirectorRaw) || 'No';

  return {
    linkedIn: pick(brand.linkedIn, brief.linkedIn),
    websiteUrl: pick(brand.websiteUrl, brief.websiteUrl),
    aboutBrand: pick(about.aboutBrand, brief.aboutBrand),
    whyFeature: pick(feature.whyFeature, brief.whyFeature),
    featureTypes,
    tagOnPost: pick(feature.tagOnPost, director.tagOnPost, brief.tagOnPost),
    includeDirector,
    directorName: pick(director.directorName, brief.directorName),
    directorDesignation: pick(director.directorDesignation, brief.directorDesignation),
    preferredMonth: pick(
      detail.preferredMonth,
      timeline.preferredTimeline,
      brief.preferredTimeline,
      brief.preferredMonth,
    ),
    additionalNotes: pick(additional.additionalNotes, brief.additionalNotes, detail.message),
  };
}

export const hhPrintDoc = (detail: HappeningHyderabadEnquiryRow): PrintDoc => {
  const brief = briefView(detail);
  const utmBits = [
    detail.utmSource && `source=${detail.utmSource}`,
    detail.utmMedium && `medium=${detail.utmMedium}`,
    detail.utmCampaign && `campaign=${detail.utmCampaign}`,
    detail.utmContent && `content=${detail.utmContent}`,
  ].filter(Boolean) as string[];
  return {
    kind: 'Happening Hyderabad brief',
    title: detail.name || 'Happening Hyderabad brief',
    subtitle: detail.businessName || '',
    meta: [`Submitted ${formatDate(detail.createdAt)}`, brief.preferredMonth ? `Month: ${brief.preferredMonth}` : ''],
    sections: [
      {
        step: '01',
        title: 'Contact',
        fields: [
          { label: 'Name', value: detail.name },
          { label: 'Business', value: detail.businessName },
          { label: 'Email', value: detail.email },
          { label: 'Phone', value: detail.phoneNumber },
          { label: 'Website', value: brief.websiteUrl },
          { label: 'LinkedIn', value: brief.linkedIn },
        ],
      },
      {
        step: '02',
        title: 'Feature request',
        fields: [
          { label: 'Promote', value: detail.promoteGoal },
          { label: 'Preferred month', value: brief.preferredMonth },
          { label: 'Director feature', value: brief.includeDirector },
          { label: 'Whom to tag on the post', value: brief.tagOnPost },
          { label: 'Person to feature', value: brief.directorName },
          { label: 'Designation', value: brief.directorDesignation },
        ],
        chips: [{ label: 'Feature type', items: brief.featureTypes }],
        texts: [
          { label: 'About the brand', value: brief.aboutBrand },
          { label: 'Why feature', value: brief.whyFeature },
          { label: 'Notes', value: brief.additionalNotes },
        ],
      },
      {
        step: '03',
        title: 'Source',
        fields: [{ label: 'UTM', value: utmBits.join(' · '), full: true }],
      },
    ],
  };
};

/** With briefLead: only the edit window for the form kept on that lead (reading it is the lead drawer's job). */
export type BriefDialogProps = { briefLead?: Lead; onClose?: () => void };

const HappeningHyderabadEnquiriesPanel: React.FC<BriefDialogProps> = ({ briefLead, onClose: onBriefClosed }) => {
  const dialogOnly = Boolean(briefLead);
  const briefOpenedRef = useRef(false);
  const briefShownRef = useRef(false);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<HappeningHyderabadEnquiryRow | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['happening-hyderabad-enquiries'],
    enabled: !dialogOnly,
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
    onError: (err) => toast.error(errorMessage(err)),
  });

  // Lead mode: open the brief kept on the lead; closing it closes this mode.
  useEffect(() => {
    if (!briefLead || briefOpenedRef.current) return;
    briefOpenedRef.current = true;
    if (briefLead.brief) {
      const row = {
        ...briefLead.brief,
        _id: String(briefLead.brief._id || briefLead.briefId || briefLead._id),
      } as unknown as HappeningHyderabadEnquiryRow;
      setDetail(row);
    } else {
      toast.error('No brief is saved on this lead.');
      onBriefClosed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [briefLead]);

  useEffect(() => {
    // Only after it has been on screen: on the first pass detail is still empty.
    if (detail) briefShownRef.current = true;
    else if (dialogOnly && briefShownRef.current) onBriefClosed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail]);

  if (briefLead) {
    return detail ? (
      <HappeningHyderabadBriefEdit leadId={briefLead._id} row={detail} onClose={() => setDetail(null)} />
    ) : null;
  }

  if (!dialogOnly && isLoading) return <TableSkeleton rows={6} />;
  if (!dialogOnly && isError) {
    return <Typography color="error">Could not load Happening Hyderabad enquiries.</Typography>;
  }

  return (
    <Box>
      {dialogOnly ? null : (
      <>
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

      </>
      )}

      <Dialog open={!!detail} onClose={() => setDetail(null)} maxWidth="md" fullWidth>
        {detail && (() => {
          const brief = briefView(detail);
          const utmBits = [
            detail.utmSource && `source=${detail.utmSource}`,
            detail.utmMedium && `medium=${detail.utmMedium}`,
            detail.utmCampaign && `campaign=${detail.utmCampaign}`,
            detail.utmContent && `content=${detail.utmContent}`,
          ].filter(Boolean) as string[];

          return (
            <>
              <DialogTitle sx={{ pr: 6, pb: 1.5 }}>
                <Typography component="span" sx={{ fontSize: 20, fontWeight: 700, color: tokens.text }}>
                  {detail.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {detail.businessName || 'No brand'} · {formatDate(detail.createdAt)}
                </Typography>
                <IconButton
                  onClick={() => setDetail(null)}
                  sx={{ position: 'absolute', right: 12, top: 12 }}
                  aria-label="Close"
                >
                  <Close />
                </IconButton>
              </DialogTitle>
              <DialogContent dividers sx={{ bgcolor: tokens.panel }}>
                <StepSection step="01" title="Contact" hint="Who wrote in">
                  <FieldGrid>
                    <Detail label="Name" value={detail.name} />
                    <Detail label="Business" value={detail.businessName} />
                    <Detail label="Email" value={detail.email} link={`mailto:${detail.email}`} />
                    <Detail
                      label="Phone"
                      value={detail.phoneNumber}
                      link={detail.phoneNumber ? `tel:${detail.phoneNumber}` : undefined}
                    />
                    <Detail
                      label="Website"
                      value={brief.websiteUrl || 'Not set'}
                      link={brief.websiteUrl || undefined}
                    />
                    <Detail
                      label="LinkedIn"
                      value={brief.linkedIn || 'Not set'}
                      link={brief.linkedIn || undefined}
                    />
                  </FieldGrid>
                </StepSection>

                <StepSection step="02" title="Feature request" hint="What they want on Happening Hyderabad">
                  <FieldGrid>
                    <Detail label="Promote" value={detail.promoteGoal || 'Not set'} />
                    <Detail label="Preferred month" value={brief.preferredMonth || 'Not set'} />
                    <Detail label="Director feature" value={brief.includeDirector} />
                    <Detail label="Whom to tag on the post" value={brief.tagOnPost || 'Not set'} />
                    {brief.directorName ? (
                      <Detail label="Person to feature" value={brief.directorName} />
                    ) : null}
                    {brief.directorDesignation ? (
                      <Detail label="Designation" value={brief.directorDesignation} />
                    ) : null}
                  </FieldGrid>
                  <Box sx={{ mt: 1.75 }}>
                    <ChoiceChips
                      label="Feature type"
                      items={brief.featureTypes}
                      emptyText="Not set"
                    />
                  </Box>
                  <Box sx={{ mt: 1.75 }}>
                    <Detail label="About the brand" value={brief.aboutBrand || 'Not set'} />
                  </Box>
                  <Box sx={{ mt: 1.75 }}>
                    <Detail label="Why feature" value={brief.whyFeature || 'Not set'} />
                  </Box>
                  {brief.additionalNotes ? (
                    <Box sx={{ mt: 1.75 }}>
                      <Detail label="Notes" value={brief.additionalNotes} />
                    </Box>
                  ) : null}
                </StepSection>

                {(utmBits.length > 0) && (
                  <StepSection step="03" title="Source" hint="UTM from the form link">
                    <Detail label="UTM" value={utmBits.join(' · ')} />
                  </StepSection>
                )}
              </DialogContent>
              <DialogActions>
                <Button color="error" startIcon={<DeleteOutline />} onClick={() => setDeleteId(detail._id)} sx={dialogOnly ? { display: 'none' } : undefined}>
                  Delete
                </Button>
                <Button variant="outlined" startIcon={<PrintOutlined />} onClick={() => printBrief(hhPrintDoc(detail))}>
                  Print
                </Button>
                <Button onClick={() => setDetail(null)}>Close</Button>
              </DialogActions>
            </>
          );
        })()}
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete this HH enquiry?"
        description="This only removes the brief. The lead stays on the Happening Hyderabad tab."
        confirmLabel="Delete"
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && removeMutation.mutate(deleteId)}
        loading={removeMutation.isPending}
      />
    </Box>
  );
};

export default HappeningHyderabadEnquiriesPanel;
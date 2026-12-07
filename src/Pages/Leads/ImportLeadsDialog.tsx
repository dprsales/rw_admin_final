import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  importStaffLeads,
  type StaffLeadImportRow,
} from '../../api/services';
import { tokens } from '../../Theme/tokens';
import {
  fileToDeskImportRows,
  type DeskImportPreviewRow,
} from '../../utils/importDeskLeads';

type ImportLeadsDialogProps = {
  open: boolean;
  onClose: () => void;
};

const BATCH_SIZE = 50;

const chunkRows = <T,>(items: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

const ImportLeadsDialog: React.FC<ImportLeadsDialogProps> = ({ open, onClose }) => {
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<DeskImportPreviewRow[]>([]);
  const [parseError, setParseError] = useState('');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({
    doneBatches: 0,
    totalBatches: 0,
    processed: 0,
    total: 0,
    created: 0,
    updated: 0,
    skippedDuplicate: 0,
    skippedInvalid: 0,
  });

  const readyRows = useMemo(
    () => preview.filter((row) => row.status === 'ready'),
    [preview],
  );
  const badCount = preview.length - readyRows.length;
  const kind = preview[0]?.importKind;
  const batchCount = Math.max(1, Math.ceil(readyRows.length / BATCH_SIZE));

  const onPickFile = async (file?: File | null) => {
    setParseError('');
    setPreview([]);
    setFileName('');
    if (!file) return;
    setFileName(file.name);
    try {
      const mapped = await fileToDeskImportRows(file);
      if (!mapped.length) {
        setParseError(
          'Could not read that file. Use a Privyr CSV or the Meta / Google Sheet realty export (xlsx or csv). Need name and phone columns.',
        );
        return;
      }
      setPreview(mapped);
    } catch {
      setParseError('Could not read that file. Try CSV, or Excel .xlsx from the realty sheet.');
    }
  };

  const handleClose = () => {
    if (importing) return;
    setPreview([]);
    setFileName('');
    setParseError('');
    setProgress({ doneBatches: 0, totalBatches: 0, processed: 0, total: 0, created: 0, updated: 0, skippedDuplicate: 0, skippedInvalid: 0 });
    onClose();
  };

  const handleImport = async () => {
    const payload: StaffLeadImportRow[] = readyRows.map(
      ({ line: _line, status: _status, reason: _reason, ownerLabel: _ol, ...row }) => row,
    );
    const batches = chunkRows(payload, BATCH_SIZE);
    const totals = { created: 0, updated: 0, skippedDuplicate: 0, skippedInvalid: 0 };
    setImporting(true);
    setProgress({
      doneBatches: 0,
      totalBatches: batches.length,
      processed: 0,
      total: payload.length,
      ...totals,
    });

    let failedMessage = '';
    let completedBatches = 0;
    for (let i = 0; i < batches.length; i++) {
      try {
        const result = await importStaffLeads(batches[i]);
        totals.created += result.created || 0;
        totals.updated += result.updated || 0;
        totals.skippedDuplicate += result.skippedDuplicate || 0;
        totals.skippedInvalid += result.skippedInvalid || 0;
        completedBatches = i + 1;
        setProgress({
          doneBatches: completedBatches,
          totalBatches: batches.length,
          processed: Math.min((i + 1) * BATCH_SIZE, payload.length),
          total: payload.length,
          ...totals,
        });
      } catch (error: any) {
        const message = error?.response?.data?.message;
        failedMessage = Array.isArray(message)
          ? message.join(' ')
          : message || 'Import failed. Sign in as admin or a marketer.';
        break;
      }
    }

    setImporting(false);
    queryClient.invalidateQueries({ queryKey: ['leads'] });
    queryClient.invalidateQueries({ queryKey: ['marketing-mandate-leads'] });

    const summary = `Imported ${totals.created}. Updated ${totals.updated}. Skipped duplicates ${totals.skippedDuplicate}. Invalid ${totals.skippedInvalid}.`;
    if (failedMessage) {
      if (completedBatches > 0) {
        toast.warn(`${summary} Stopped at batch ${completedBatches + 1}/${batches.length}: ${failedMessage}`);
      } else {
        toast.error(failedMessage);
      }
      return;
    }

    toast.success(summary);
    setPreview([]);
    setFileName('');
    setProgress({ doneBatches: 0, totalBatches: 0, processed: 0, total: 0, created: 0, updated: 0, skippedDuplicate: 0, skippedInvalid: 0 });
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
      <DialogTitle>Import Sales Mandate leads</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <Typography variant="body2" sx={{ color: tokens.textMuted }}>
            One import for both files. Privyr CSV, or any Meta / Google Sheet export
            (xlsx or csv). Every useful column is kept: name, phone, notes, Role,
            campaign, tags, owner, and the form answers. Ad ids stay off the screen.
            Matching phones already on the desk are skipped. Old rows do not get a
            WhatsApp welcome.
          </Typography>

          <Button
            variant="outlined"
            component="label"
            sx={{ textTransform: 'none', alignSelf: 'flex-start', fontWeight: 600 }}
          >
            Choose CSV or Excel
            <input
              hidden
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                void onPickFile(e.target.files?.[0] || null);
                e.target.value = '';
              }}
            />
          </Button>

                    {fileName ? (
            <Typography variant=""caption"" sx={{ color: tokens.textMuted }}>
              File: {fileName}
              {kind ?  - ${kind === 'meta' ? 'Meta sheet' : 'Privyr'} : ''} - {preview.length}{' '}
              row{preview.length === 1 ? '' : 's'} - {readyRows.length} ready
              {badCount ?  - ${badCount} need fix : ''}
              {readyRows.length > BATCH_SIZE ?  - will upload in ${batchCount} batches of ${BATCH_SIZE} : ''}
            </Typography>
          ) : null}

          {parseError ? <Alert severity=""warning"">{parseError}</Alert> : null}

          {importing || progress.total > 0 ? (
            <Box>
              <Typography variant=""caption"" sx={{ color: tokens.textMuted, display: 'block', mb: 0.5 }}>
                {importing
                  ? Uploading batch ${Math.min(progress.doneBatches + 1, progress.totalBatches)}/${progress.totalBatches} (${Math.min(progress.processed, progress.total)}/${progress.total} rows)
                  : Processed ${progress.processed}/${progress.total} rows}
                {progress.total > 0
                  ?  - Imported ${progress.created} - Updated ${progress.updated} - Duplicates ${progress.skippedDuplicate} - Invalid ${progress.skippedInvalid}
                  : ''}
              </Typography>
              <LinearProgress
                variant=""determinate""
                value={progress.total ? (progress.processed / progress.total) * 100 : 0}
              />
            </Box>
          ) : null}

          {preview.length > 0 ? (
            <TableContainer
              sx={{
                maxHeight: 360,
                border: `1px solid ${tokens.border}`,
                borderRadius: 1.5,
              }}
            >
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>Line</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell>Phone</TableCell>
                    <TableCell>{kind === 'meta' ? 'Campaign' : 'Owner'}</TableCell>
                    <TableCell>Source</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {preview.slice(0, 80).map((row) => (
                    <TableRow key={`${row.line}-${row.phoneNumber}`}>
                      <TableCell>{row.line}</TableCell>
                      <TableCell>{row.name || '-'}</TableCell>
                      <TableCell>{row.phoneNumber || '-'}</TableCell>
                      <TableCell>
                        {kind === 'meta'
                          ? row.pageSource || '-'
                          : row.ownerEmail || row.ownerLabel || 'Unassigned'}
                      </TableCell>
                      <TableCell>{row.crmSource}</TableCell>
                      <TableCell>
                        {row.status === 'ready' ? (
                          <Box component="span" sx={{ color: tokens.successText }}>
                            Ready{row.stage === 'lost' ? ' · lost' : ''}
                          </Box>
                        ) : (
                          <Box component="span" sx={{ color: tokens.dangerText }}>
                            {row.reason || 'Bad'}
                          </Box>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
                <Button
          variant="contained"
          disabled={!readyRows.length || importing}
          onClick={() => void handleImport()}
          sx={{ textTransform: 'none', fontWeight: 700 }}
        >
          {importing
            ? `Importing... ${progress.processed}/${progress.total}`
            : `Import ${readyRows.length || ''} ready`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ImportLeadsDialog;

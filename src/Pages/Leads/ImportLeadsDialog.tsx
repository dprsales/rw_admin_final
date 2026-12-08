import React, { useEffect, useMemo, useState } from 'react';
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

/** Max rows per request. */
const BATCH_SIZE = 50;
/** Max JSON bytes per request. API accepts 5 MB; stay far under it. */
const BATCH_MAX_BYTES = 400 * 1024;
const MAX_RETRIES = 2;

const EMPTY_PROGRESS = {
  doneBatches: 0,
  totalBatches: 0,
  processed: 0,
  total: 0,
  created: 0,
  updated: 0,
  skippedDuplicate: 0,
  skippedInvalid: 0,
  retrying: 0,
};

/** Split by row count AND by payload size, so wide Meta rows never make one request too large. */
const chunkRows = <T,>(items: T[], maxRows: number, maxBytes: number): T[][] => {
  const out: T[][] = [];
  let current: T[] = [];
  let currentBytes = 0;
  for (const item of items) {
    const size = new Blob([JSON.stringify(item)]).size + 1;
    if (current.length && (current.length >= maxRows || currentBytes + size > maxBytes)) {
      out.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(item);
    currentBytes += size;
  }
  if (current.length) out.push(current);
  return out;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Retry only network errors, timeouts, 429 and 5xx. A 400/401/403 will not fix itself. */
const isRetryable = (error: any) => {
  const status = error?.response?.status;
  return !status || status === 429 || status >= 500;
};

const ImportLeadsDialog: React.FC<ImportLeadsDialogProps> = ({ open, onClose }) => {
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<DeskImportPreviewRow[]>([]);
  const [parseError, setParseError] = useState('');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(EMPTY_PROGRESS);

  const readyRows = useMemo(
    () => preview.filter((row) => row.status === 'ready'),
    [preview],
  );
  const badCount = preview.length - readyRows.length;
  const kind = preview[0]?.importKind;

  const payload: StaffLeadImportRow[] = useMemo(
    () =>
      readyRows.map(
        ({ line: _line, status: _status, reason: _reason, ownerLabel: _ol, ...row }) => row,
      ),
    [readyRows],
  );
  const batches = useMemo(
    () => chunkRows(payload, BATCH_SIZE, BATCH_MAX_BYTES),
    [payload],
  );
  const batchCount = batches.length;

  // Warn before refresh / tab close while batches are still uploading.
  useEffect(() => {
    if (!importing) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [importing]);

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
    setProgress(EMPTY_PROGRESS);
    onClose();
  };

  const handleImport = async () => {
    const totals = { created: 0, updated: 0, skippedDuplicate: 0, skippedInvalid: 0 };
    setImporting(true);
    setProgress({
      ...EMPTY_PROGRESS,
      totalBatches: batches.length,
      total: payload.length,
    });

    let failedMessage = '';
    let completedBatches = 0;
    let processed = 0;
    for (let i = 0; i < batches.length; i++) {
      let attempt = 0;
      let done = false;
      while (!done) {
        try {
          const result = await importStaffLeads(batches[i]);
          totals.created += result.created || 0;
          totals.updated += result.updated || 0;
          totals.skippedDuplicate += result.skippedDuplicate || 0;
          totals.skippedInvalid += result.skippedInvalid || 0;
          completedBatches = i + 1;
          processed += batches[i].length;
          setProgress({
            doneBatches: completedBatches,
            totalBatches: batches.length,
            processed,
            total: payload.length,
            retrying: 0,
            ...totals,
          });
          done = true;
        } catch (error: any) {
          // Safe to resend: the API skips phones already on the desk.
          if (attempt < MAX_RETRIES && isRetryable(error)) {
            attempt += 1;
            setProgress((prev) => ({ ...prev, retrying: attempt }));
            await sleep(1500 * attempt);
            continue;
          }
          const status = error?.response?.status;
          const message = error?.response?.data?.message;
          failedMessage =
            status === 413
              ? 'File batch too large for the server.'
              : Array.isArray(message)
                ? message.join(' ')
                : message || 'Import failed. Check your connection, or sign in as admin or a marketer.';
          break;
        }
      }
      if (failedMessage) break;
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
    setProgress(EMPTY_PROGRESS);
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
            <Typography variant="caption" sx={{ color: tokens.textMuted }}>
              File: {fileName}
              {kind ? ` · ${kind === 'meta' ? 'Meta sheet' : 'Privyr'}` : ''} · {preview.length}{' '}
              row{preview.length === 1 ? '' : 's'} · {readyRows.length} ready
              {badCount ? ` · ${badCount} need fix` : ''}
              {batchCount > 1 ? ` · will upload in ${batchCount} batches` : ''}
            </Typography>
          ) : null}

          {parseError ? <Alert severity="warning">{parseError}</Alert> : null}

          {importing || progress.total > 0 ? (
            <Box>
              <Typography variant="caption" sx={{ color: tokens.textMuted, display: 'block', mb: 0.5 }}>
                {importing
                  ? `Uploading batch ${Math.min(progress.doneBatches + 1, progress.totalBatches)}/${progress.totalBatches} (${Math.min(progress.processed, progress.total)}/${progress.total} rows done)`
                  : `Processed ${progress.processed}/${progress.total} rows`}
                {progress.retrying ? ` · network hiccup, retrying (${progress.retrying}/${MAX_RETRIES})` : ''}
                {progress.total > 0
                  ? ` · Imported ${progress.created} · Updated ${progress.updated} · Duplicates ${progress.skippedDuplicate} · Invalid ${progress.skippedInvalid}`
                  : ''}
              </Typography>
              <LinearProgress
                variant={importing && progress.processed === 0 ? 'indeterminate' : 'determinate'}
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

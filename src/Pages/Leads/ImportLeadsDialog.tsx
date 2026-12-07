import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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

const ImportLeadsDialog: React.FC<ImportLeadsDialogProps> = ({ open, onClose }) => {
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<DeskImportPreviewRow[]>([]);
  const [parseError, setParseError] = useState('');

  const readyRows = useMemo(
    () => preview.filter((row) => row.status === 'ready'),
    [preview],
  );
  const badCount = preview.length - readyRows.length;
  const kind = preview[0]?.importKind;

  const importMutation = useMutation({
    mutationFn: (rows: StaffLeadImportRow[]) => importStaffLeads(rows),
    onSuccess: (result) => {
      toast.success(
        `Imported ${result.created}. Updated ${result.updated || 0}. Skipped duplicates ${result.skippedDuplicate}. Invalid ${result.skippedInvalid}.`,
      );
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['marketing-mandate-leads'] });
      setPreview([]);
      setFileName('');
      onClose();
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message;
      toast.error(
        Array.isArray(message)
          ? message.join(' ')
          : message || 'Import failed. Sign in as admin or a marketer.',
      );
    },
  });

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
    if (importMutation.isPending) return;
    setPreview([]);
    setFileName('');
    setParseError('');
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
            </Typography>
          ) : null}

          {parseError ? <Alert severity="warning">{parseError}</Alert> : null}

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
          disabled={!readyRows.length || importMutation.isPending}
          onClick={() => {
            const payload: StaffLeadImportRow[] = readyRows.map(
              ({
                line: _line,
                status: _status,
                reason: _reason,
                ownerLabel: _ol,
                ...row
              }) => row,
            );
            importMutation.mutate(payload);
          }}
          sx={{ textTransform: 'none', fontWeight: 700 }}
        >
          {importMutation.isPending
            ? 'Importing…'
            : `Import ${readyRows.length || ''} ready`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ImportLeadsDialog;

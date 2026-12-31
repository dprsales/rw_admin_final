import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Add, DeleteOutline } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  getEmployeeOnboardingConfig,
  updateEmployeeOnboardingConfig,
  type OnboardingConfigDeclaration,
  type OnboardingConfigDocument,
  type OnboardingConfigPolicy,
} from '../../api/services';
import { tokens } from '../../Theme/tokens';

type Props = {
  open: boolean;
  onClose: () => void;
};

const errorMessage = (error: any): string => {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.join(' ');
  return message || 'Something went wrong. Please try again.';
};

const emptyDoc = (): OnboardingConfigDocument => ({
  type: '',
  label: '',
  required: true,
  skipIfFresher: false,
});

const emptyPolicy = (): OnboardingConfigPolicy => ({
  policyId: '',
  version: '2026.1',
  title: '',
  summary: '',
  body: '',
  published: true,
});

const OnboardingConfigDialog: React.FC<Props> = ({ open, onClose }) => {
  const queryClient = useQueryClient();
  const [documents, setDocuments] = useState<OnboardingConfigDocument[]>([]);
  const [policies, setPolicies] = useState<OnboardingConfigPolicy[]>([]);
  const [declaration, setDeclaration] = useState<OnboardingConfigDeclaration>({
    version: '',
    title: '',
    body: '',
  });

  const configQuery = useQuery({
    queryKey: ['employee-onboarding-config'],
    queryFn: getEmployeeOnboardingConfig,
    enabled: open,
  });

  useEffect(() => {
    if (!configQuery.data) return;
    setDocuments(configQuery.data.documents || []);
    setPolicies(configQuery.data.policies || []);
    setDeclaration(configQuery.data.declaration);
  }, [configQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateEmployeeOnboardingConfig({
        documents: documents.map((row) => ({
          ...row,
          type: row.type.trim(),
          label: row.label.trim(),
        })),
        policies: policies.map((row) => ({
          ...row,
          policyId: row.policyId.trim(),
          version: row.version.trim(),
          title: row.title.trim(),
          summary: row.summary.trim(),
          body: row.body.trim(),
        })),
        declaration: {
          version: declaration.version.trim(),
          title: declaration.title.trim(),
          body: declaration.body.trim(),
        },
      }),
    onSuccess: () => {
      toast.success('Onboarding settings saved');
      queryClient.invalidateQueries({ queryKey: ['employee-onboarding-config'] });
      onClose();
    },
    onError: (error: any) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Joining checklist and policies</DialogTitle>
      <Divider />
      <DialogContent>
        {configQuery.isPending && (
          <Stack alignItems="center" py={4}>
            <CircularProgress size={28} />
          </Stack>
        )}
        {configQuery.error && <Alert severity="error">{errorMessage(configQuery.error)}</Alert>}
        {!configQuery.isPending && !configQuery.error && (
          <Stack spacing={3} sx={{ pt: 1 }}>
            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography fontWeight={700}>Document checklist</Typography>
                <Button size="small" startIcon={<Add />} onClick={() => setDocuments((rows) => [...rows, emptyDoc()])}>
                  Add document
                </Button>
              </Stack>
              <Stack spacing={1.5}>
                {documents.map((row, index) => (
                  <PaperRow key={`doc-${index}`}>
                    <TextField
                      size="small"
                      label="Type key"
                      value={row.type}
                      onChange={(event) =>
                        setDocuments((rows) =>
                          rows.map((item, i) => (i === index ? { ...item, type: event.target.value } : item)),
                        )
                      }
                      sx={{ minWidth: 140 }}
                    />
                    <TextField
                      size="small"
                      label="Label"
                      value={row.label}
                      onChange={(event) =>
                        setDocuments((rows) =>
                          rows.map((item, i) => (i === index ? { ...item, label: event.target.value } : item)),
                        )
                      }
                      fullWidth
                    />
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={row.required}
                          onChange={(event) =>
                            setDocuments((rows) =>
                              rows.map((item, i) =>
                                i === index ? { ...item, required: event.target.checked } : item,
                              ),
                            )
                          }
                        />
                      }
                      label="Required"
                    />
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={Boolean(row.skipIfFresher)}
                          onChange={(event) =>
                            setDocuments((rows) =>
                              rows.map((item, i) =>
                                i === index ? { ...item, skipIfFresher: event.target.checked } : item,
                              ),
                            )
                          }
                        />
                      }
                      label="Skip fresher"
                    />
                    <IconButton
                      aria-label="Remove document"
                      onClick={() => setDocuments((rows) => rows.filter((_, i) => i !== index))}
                    >
                      <DeleteOutline />
                    </IconButton>
                  </PaperRow>
                ))}
              </Stack>
            </Box>

            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography fontWeight={700}>Published policies</Typography>
                <Button
                  size="small"
                  startIcon={<Add />}
                  onClick={() => setPolicies((rows) => [...rows, emptyPolicy()])}
                >
                  Add policy
                </Button>
              </Stack>
              <Stack spacing={2}>
                {policies.map((row, index) => (
                  <Box
                    key={`policy-${index}`}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: `1px solid ${tokens.border}`,
                      bgcolor: tokens.panelAlt,
                    }}
                  >
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} mb={1.5}>
                      <TextField
                        size="small"
                        label="Policy id"
                        value={row.policyId}
                        onChange={(event) =>
                          setPolicies((rows) =>
                            rows.map((item, i) =>
                              i === index ? { ...item, policyId: event.target.value } : item,
                            ),
                          )
                        }
                      />
                      <TextField
                        size="small"
                        label="Version"
                        value={row.version}
                        onChange={(event) =>
                          setPolicies((rows) =>
                            rows.map((item, i) =>
                              i === index ? { ...item, version: event.target.value } : item,
                            ),
                          )
                        }
                      />
                      <TextField
                        size="small"
                        label="Title"
                        value={row.title}
                        onChange={(event) =>
                          setPolicies((rows) =>
                            rows.map((item, i) =>
                              i === index ? { ...item, title: event.target.value } : item,
                            ),
                          )
                        }
                        fullWidth
                      />
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={row.published !== false}
                            onChange={(event) =>
                              setPolicies((rows) =>
                                rows.map((item, i) =>
                                  i === index ? { ...item, published: event.target.checked } : item,
                                ),
                              )
                            }
                          />
                        }
                        label="Published"
                      />
                      <IconButton
                        aria-label="Remove policy"
                        onClick={() => setPolicies((rows) => rows.filter((_, i) => i !== index))}
                      >
                        <DeleteOutline />
                      </IconButton>
                    </Stack>
                    <TextField
                      size="small"
                      label="Summary"
                      value={row.summary}
                      onChange={(event) =>
                        setPolicies((rows) =>
                          rows.map((item, i) =>
                            i === index ? { ...item, summary: event.target.value } : item,
                          ),
                        )
                      }
                      fullWidth
                      sx={{ mb: 1.5 }}
                    />
                    <TextField
                      size="small"
                      label="Body"
                      value={row.body}
                      onChange={(event) =>
                        setPolicies((rows) =>
                          rows.map((item, i) =>
                            i === index ? { ...item, body: event.target.value } : item,
                          ),
                        )
                      }
                      fullWidth
                      multiline
                      minRows={3}
                    />
                  </Box>
                ))}
              </Stack>
            </Box>

            <Box>
              <Typography fontWeight={700} sx={{ mb: 1 }}>
                Joining declaration
              </Typography>
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField
                    size="small"
                    label="Version"
                    value={declaration.version}
                    onChange={(event) =>
                      setDeclaration((prev) => ({ ...prev, version: event.target.value }))
                    }
                  />
                  <TextField
                    size="small"
                    label="Title"
                    value={declaration.title}
                    onChange={(event) =>
                      setDeclaration((prev) => ({ ...prev, title: event.target.value }))
                    }
                    fullWidth
                  />
                </Stack>
                <TextField
                  size="small"
                  label="Body"
                  value={declaration.body}
                  onChange={(event) =>
                    setDeclaration((prev) => ({ ...prev, body: event.target.value }))
                  }
                  fullWidth
                  multiline
                  minRows={4}
                />
              </Stack>
            </Box>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={saveMutation.isPending || configQuery.isPending}
          onClick={() => saveMutation.mutate()}
        >
          {saveMutation.isPending ? 'Saving…' : 'Save settings'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const PaperRow = ({ children }: { children: React.ReactNode }) => (
  <Stack
    direction={{ xs: 'column', md: 'row' }}
    spacing={1}
    alignItems={{ xs: 'stretch', md: 'flex-end' }}
    sx={{
      p: 1.5,
      borderRadius: 2,
      border: `1px solid ${tokens.border}`,
      bgcolor: tokens.panelAlt,
    }}
  >
    {children}
  </Stack>
);

export default OnboardingConfigDialog;

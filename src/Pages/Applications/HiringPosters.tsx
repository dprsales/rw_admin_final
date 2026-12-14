import React, { useMemo, useState } from 'react';
import DateField from '../../Components/Inputs/DateField';
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  AddRounded,
  DeleteOutline,
  EditOutlined,
  CampaignOutlined,
  KeyboardArrowDown,
  KeyboardArrowUp,
} from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-toastify';
import {
  FileUpload,
  createHiringPost,
  getCareerRoleOptions,
  type CareerRoleOption,
  deleteHiringPost,
  getAdminHiringPosts,
  updateHiringPost,
  type HiringPostInput,
  type HiringPostRecord,
} from '../../api/services';
import PageHeader from '../../Components/PageHeader';
import ConfirmDialog from '../../Components/ConfirmDialog';
import EmptyState from '../../Components/EmptyState';
import { CardGridSkeleton } from '../../Components/LoadingState';
import { tokens } from '../../Theme/tokens';
import { WriteOnly } from '../../utils/menuWrite';

/** Bunny folder. The API only deletes files it finds under this folder. */
const FOLDER = 'careers';
/** Posters are shrunk in the browser before upload so the website stays fast. */
const MAX_WIDTH = 1400;
const MAX_RAW_MB = 15;

const errorMessage = (error: any): string => {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.join(' ');
  return message || error?.message || 'Something went wrong. Please try again.';
};

/** Today as YYYY-MM-DD in India, the same rule the API uses. */
const todayInIndia = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

type Status = { label: string; color: 'success' | 'default' | 'warning' | 'info' };

const statusOf = (post: HiringPostRecord): Status => {
  if (post.published === false) return { label: 'Hidden', color: 'default' };
  const today = todayInIndia();
  if (post.until && post.until < today) return { label: 'Ended', color: 'warning' };
  if (post.startsOn && post.startsOn > today) return { label: `Starts ${post.startsOn}`, color: 'info' };
  return { label: 'Live on website', color: 'success' };
};

/** Resize to at most MAX_WIDTH wide and save as WebP. Falls back to the original file. */
async function shrinkImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_WIDTH / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!blob || blob.size >= file.size) return file;
    const base = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase() || 'poster';
    return new File([blob], `${base}.webp`, { type: 'image/webp' });
  } catch {
    return file;
  }
}

type FormState = {
  id?: string;
  title: string;
  location: string;
  line: string;
  startsOn: string;
  until: string;
  published: boolean;
  imageUrl: string;
  filename: string;
};

const EMPTY_FORM: FormState = {
  title: '',
  location: 'Hyderabad',
  line: '',
  startsOn: '',
  until: '',
  published: true,
  imageUrl: '',
  filename: '',
};

const HiringPosters: React.FC = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const { data, isPending, error, refetch } = useQuery<HiringPostRecord[], Error>({
    queryKey: ['hiring-posts'],
    queryFn: getAdminHiringPosts,
  });

  const { data: roleOptions = [], isPending: rolesLoading } = useQuery<CareerRoleOption[], Error>({
    queryKey: ['career-role-options'],
    queryFn: getCareerRoleOptions,
    staleTime: 5 * 60 * 1000,
  });
  const roleByTitle = useMemo(
    () => new Map(roleOptions.map((role) => [role.title.trim().toLowerCase(), role])),
    [roleOptions],
  );
  const isOpenRole = (title: string) => roleByTitle.has(title.trim().toLowerCase());

  /** Picking an open role fills location and the strip line; HR can still edit both. */
  const pickRole = (value: string | CareerRoleOption | null) => {
    if (value && typeof value !== 'string') {
      setForm((current) =>
        current ? { ...current, title: value.title, location: value.location, line: value.line } : current,
      );
      return;
    }
    setForm((current) => (current ? { ...current, title: value || '' } : current));
  };

  const posts = useMemo(
    () => [...(data || [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [data],
  );
  const liveCount = posts.filter((post) => statusOf(post).color === 'success').length;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['hiring-posts'] });

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: HiringPostInput }) =>
      id ? updateHiringPost(id, payload) : createHiringPost(payload),
    onSuccess: (_, vars) => {
      toast.success(vars.id ? 'Hiring poster updated' : 'Hiring poster added');
      setForm(null);
      refresh();
    },
    onError: (requestError: any) => toast.error(errorMessage(requestError)),
  });

  const orderMutation = useMutation({
    mutationFn: ({ id, sortOrder }: { id: string; sortOrder: number }) => updateHiringPost(id, { sortOrder }),
    onSuccess: refresh,
    onError: (requestError: any) => toast.error(errorMessage(requestError)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteHiringPost,
    onSuccess: () => {
      toast.success('Hiring poster deleted');
      setConfirmId(null);
      refresh();
    },
    onError: (requestError: any) => toast.error(errorMessage(requestError)),
  });

  const uploadPoster = async (file: File) => {
    if (file.size > MAX_RAW_MB * 1024 * 1024) {
      toast.error(`That image is over ${MAX_RAW_MB} MB. Please use a smaller one.`);
      return;
    }
    setUploading(true);
    try {
      const small = await shrinkImage(file);
      const response = await FileUpload(FOLDER, small);
      const url = response.data?.url as string;
      if (!url) throw new Error('Upload returned no URL');
      setForm((current) =>
        current ? { ...current, imageUrl: url, filename: (response.data?.filename as string) || '' } : current,
      );
    } catch (requestError: any) {
      toast.error(errorMessage(requestError));
    } finally {
      setUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/jpeg': [], 'image/png': [], 'image/webp': [] },
    multiple: false,
    disabled: uploading,
    onDrop: (accepted) => {
      if (accepted[0]) void uploadPoster(accepted[0]);
    },
    onDropRejected: () => toast.error('Use a JPG, PNG or WebP image.'),
  });

  const move = (post: HiringPostRecord, direction: -1 | 1) => {
    const index = posts.findIndex((row) => row._id === post._id);
    const swap = posts[index + direction];
    if (!swap) return;
    orderMutation.mutate({ id: post._id, sortOrder: swap.sortOrder ?? index + direction });
    orderMutation.mutate({ id: swap._id, sortOrder: post.sortOrder ?? index });
  };

  const save = () => {
    if (!form) return;
    if (!form.title.trim()) {
      toast.error('Add the role title.');
      return;
    }
    if (form.startsOn && form.until && form.until < form.startsOn) {
      toast.error('The last day is before the first day.');
      return;
    }
    saveMutation.mutate({
      id: form.id,
      payload: {
        title: form.title.trim(),
        location: form.location.trim(),
        line: form.line.trim(),
        startsOn: form.startsOn,
        until: form.until,
        published: form.published,
        imageUrl: form.imageUrl,
        filename: form.filename,
      },
    });
  };

  const field = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => (current ? { ...current, [key]: e.target.value } : current));

  return (
    <Box sx={{ p: { xs: 1, sm: 2 } }}>
      <PageHeader
        title="Hiring posters"
        description="The Urgent hiring strip and poster popup on the website careers pages. A poster shows while it is on and inside its dates."
        crumbs={[{ label: 'Careers', to: '/applications' }, { label: 'Hiring posters' }]}
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip
              icon={<CampaignOutlined />}
              label={`${liveCount} live`}
              sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
            />
            <WriteOnly path="/applications">
              <Button variant="contained" startIcon={<AddRounded />} onClick={() => setForm({ ...EMPTY_FORM })}>
                Add poster
              </Button>
            </WriteOnly>
          </Stack>
        }
      />

      {isPending && <CardGridSkeleton cards={4} height={260} />}

      {error && (
        <Paper sx={{ p: 3 }}>
          <Typography color="error" mb={1}>
            Unable to load hiring posters.
          </Typography>
          <Button onClick={() => refetch()}>Try again</Button>
        </Paper>
      )}

      {!isPending && !error && posts.length === 0 && (
        <Paper sx={{ borderRadius: 3 }}>
          <EmptyState
            icon={CampaignOutlined}
            title="No hiring posters"
            description="Add a poster to show an Urgent hiring strip on the careers pages."
          />
        </Paper>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 2 }}>
        {posts.map((post, index) => {
          const status = statusOf(post);
          return (
            <Paper key={post._id} variant="outlined" sx={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {post.imageUrl ? (
                <Box
                  component="img"
                  src={post.imageUrl}
                  alt={`${post.title} poster`}
                  sx={{ width: '100%', height: 280, objectFit: 'contain', display: 'block', bgcolor: tokens.surfaceRaised }}
                />
              ) : (
                <Box sx={{ height: 280, display: 'grid', placeItems: 'center', bgcolor: tokens.surfaceRaised }}>
                  <Typography variant="body2" color="text.secondary">No poster image</Typography>
                </Box>
              )}
              <Box sx={{ p: 1.5, flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Typography variant="subtitle2">{post.title}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {post.location || 'Hyderabad'}
                  {post.line ? ` · ${post.line}` : ''}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {post.startsOn ? `From ${post.startsOn}` : 'From now'}
                  {' · '}
                  {post.until ? `until ${post.until}` : 'no end date'}
                </Typography>
                <Box mt={0.5}>
                  <Chip size="small" label={status.label} color={status.color} />
                </Box>
                <WriteOnly path="/applications">
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mt="auto" pt={1}>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Move up">
                        <span>
                          <IconButton size="small" aria-label="Move up" disabled={index === 0 || orderMutation.isPending} onClick={() => move(post, -1)}>
                            <KeyboardArrowUp fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Move down">
                        <span>
                          <IconButton
                            size="small"
                            aria-label="Move down"
                            disabled={index === posts.length - 1 || orderMutation.isPending}
                            onClick={() => move(post, 1)}
                          >
                            <KeyboardArrowDown fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          aria-label="Edit"
                          onClick={() =>
                            setForm({
                              id: post._id,
                              title: post.title || '',
                              location: post.location || '',
                              line: post.line || '',
                              startsOn: post.startsOn || '',
                              until: post.until || '',
                              published: post.published !== false,
                              imageUrl: post.imageUrl || '',
                              filename: post.filename || '',
                            })
                          }
                        >
                          <EditOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" aria-label="Delete" color="error" onClick={() => setConfirmId(post._id)}>
                          <DeleteOutline fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </WriteOnly>
              </Box>
            </Paper>
          );
        })}
      </Box>

      <Dialog open={!!form} onClose={() => !uploading && setForm(null)} fullWidth maxWidth="sm">
        <DialogTitle>{form?.id ? 'Edit hiring poster' : 'Add hiring poster'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <Autocomplete<CareerRoleOption, false, false, true>
              freeSolo
              options={roleOptions}
              loading={rolesLoading}
              groupBy={(role) => role.category}
              getOptionLabel={(role) => (typeof role === 'string' ? role : role.title)}
              isOptionEqualToValue={(a, b) => a.title === b.title}
              inputValue={form?.title || ''}
              onInputChange={(_, value, reason) => {
                if (reason === 'input' || reason === 'clear') pickRole(value);
              }}
              onChange={(_, value) => pickRole(value)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Role"
                  required
                  helperText={
                    !form?.title.trim()
                      ? 'Pick an open role to fill the location and strip line, or type a custom role.'
                      : isOpenRole(form.title)
                        ? 'Open role: Apply opens the careers form for this role.'
                        : 'Custom role: not in the open roles list, so Apply opens the general application form.'
                  }
                />
              )}
            />
            <TextField label="Location" value={form?.location || ''} onChange={field('location')} fullWidth />
            <TextField
              label="One line for the strip"
              value={form?.line || ''}
              onChange={field('line')}
              fullWidth
              inputProps={{ maxLength: 200 }}
              helperText={`Filled from the role when you pick one. Edit freely. ${(form?.line || '').length}/200`}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <DateField
                label="First day (optional)"
                size="medium"
                value={form?.startsOn || ''}
                onChange={(next) => setForm((current) => (current ? { ...current, startsOn: next } : current))}
              />
              <DateField
                label="Last day (optional)"
                size="medium"
                value={form?.until || ''}
                min={form?.startsOn || undefined}
                onChange={(next) => setForm((current) => (current ? { ...current, until: next } : current))}
                helperText="Hides itself after this day."
              />
            </Stack>

            <Paper
              {...getRootProps()}
              elevation={0}
              sx={{
                p: 2,
                border: '1px dashed',
                borderColor: isDragActive ? tokens.gold : tokens.border,
                bgcolor: isDragActive ? tokens.surfaceHover : tokens.panel,
                cursor: uploading ? 'wait' : 'pointer',
                textAlign: 'center',
              }}
            >
              <input {...getInputProps()} />
              {uploading ? (
                <Stack alignItems="center" gap={1}>
                  <CircularProgress size={24} />
                  <Typography variant="body2">Uploading poster…</Typography>
                </Stack>
              ) : form?.imageUrl ? (
                <Stack alignItems="center" gap={1}>
                  <Box component="img" src={form.imageUrl} alt="Poster preview" sx={{ maxHeight: 220, maxWidth: '100%' }} />
                  <Typography variant="caption" color="text.secondary">Click or drop to replace</Typography>
                </Stack>
              ) : (
                <>
                  <Typography fontWeight={600}>Drop the poster here, or click to upload</Typography>
                  <Typography variant="body2" color="text.secondary">
                    JPG, PNG or WebP. Portrait works best. It is resized before upload.
                  </Typography>
                </>
              )}
            </Paper>

            <FormControlLabel
              control={
                <Switch
                  checked={form?.published !== false}
                  onChange={(e) => setForm((current) => (current ? { ...current, published: e.target.checked } : current))}
                />
              }
              label="Show on website"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setForm(null)} disabled={uploading}>Cancel</Button>
          <Button variant="contained" disabled={!form || uploading || saveMutation.isPending} onClick={save}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmId)}
        title="Delete this hiring poster?"
        description="Removes it from the website and deletes the poster file from Bunny storage. To pause it instead, edit it and switch off Show on website."
        confirmLabel="Delete"
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => confirmId && deleteMutation.mutate(confirmId)}
        onClose={() => setConfirmId(null)}
      />
    </Box>
  );
};

export default HiringPosters;

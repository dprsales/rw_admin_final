import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  Link,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import {
  ArrowBack,
  DeleteOutline,
  Download,
  EditOutlined,
  MailOutline,
  OpenInNew,
  PhoneOutlined,
  PrintOutlined,
  WorkOutline,
} from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import PageHeader from '../../Components/PageHeader';
import EmptyState from '../../Components/EmptyState';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { PageSkeleton } from '../../Components/LoadingState';
import { tokens } from '../../Theme/tokens';
import {
  deleteApplication,
  downloadApplicationResume,
  getApplicationResumeLink,
  getApplicationDetails,
} from '../../api/services';
import { WriteOnly } from '../../utils/menuWrite';
import { printApplication } from './printApplication';
import { openSignedLink } from '../../utils/openSignedLink';
import ResumeHiringPanel from './ResumeHiringPanel';
import ApplicationEditDialog from './ApplicationEditDialog';
import CandidateEmailDialog from './CandidateEmailDialog';
import {
  Application,
  CHARACTER_PROMPTS,
  EDIT_FIELD_LABELS,
  TRAIT_KEYS,
  applicationErrorMessage,
  formatApplicationDate,
  hasCharacterAnswers,
  hasHexacoScores,
  pctToNumber,
  traitBand,
} from './applicationShared';

const ApplicationDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const { data: application, isPending, error } = useQuery<Application, Error>({
    queryKey: ['application', id],
    queryFn: async () => {
      const response = await getApplicationDetails(id!);
      return response.data;
    },
    enabled: Boolean(id),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteApplication(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success('Application deleted');
      navigate('/applications');
    },
    onError: (err: any) => {
      toast.error(applicationErrorMessage(err));
      setDeleteOpen(false);
    },
  });

  const handleResumeDownload = async () => {
    if (!application) return;
    setDownloading(true);
    try {
      const response = await downloadApplicationResume(application._id);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = application.resumeFileName || 'resume';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download the resume. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  if (isPending) {
    return (
      <Box sx={{ p: { xs: 1, sm: 2 } }}>
        <PageSkeleton />
      </Box>
    );
  }

  if (error || !application) {
    return (
      <Box sx={{ p: { xs: 1, sm: 2 } }}>
        <PageHeader
          title="Application detail"
          crumbs={[{ label: 'Careers', to: '/applications' }, { label: 'Detail' }]}
        />
        <Paper sx={{ borderRadius: 3 }}>
          <EmptyState
            icon={WorkOutline}
            title="Application not found"
            description="Unable to load this application. It may have been deleted."
            actionLabel="Back to applications"
            onAction={() => navigate('/applications')}
          />
        </Paper>
      </Box>
    );
  }

  const sourceLabel =
    application.applicationSourceOther && application.applicationSource === 'Other'
      ? `${application.applicationSource} · ${application.applicationSourceOther}`
      : application.applicationSource;
  const socialLabel =
    application.socialMediaSavvy === 'true'
      ? 'Yes'
      : application.socialMediaSavvy === 'false'
        ? 'No'
        : application.socialMediaSavvy;
  const aiTools = (Array.isArray(application.aiTools) ? application.aiTools : []).join(', ');
  const showCharacter = hasCharacterAnswers(application);
  const showHexaco = hasHexacoScores(application);
  const overallPct = pctToNumber(application.hexacoOverall);

  return (
    <Box sx={{ p: { xs: 1, sm: 2 }, pb: 6 }}>
      <PageHeader
        title={application.name || 'Candidate details'}
        description={application.jobTitle || 'General application'}
        crumbs={[
          { label: 'Careers', to: '/applications' },
          { label: application.name || 'Detail' },
        ]}
        actions={
          <>
            <Button
              startIcon={<ArrowBack />}
              onClick={() => navigate('/applications')}
              sx={{ minHeight: 44 }}
            >
              Back to applications
            </Button>
            <Button
              variant="outlined"
              startIcon={<PrintOutlined />}
              onClick={() => printApplication(application)}
              sx={{ minHeight: 44 }}
            >
              Print
            </Button>
            <WriteOnly>
              <Button
                variant="outlined"
                startIcon={<EditOutlined />}
                onClick={() => setEditOpen(true)}
                sx={{ minHeight: 44 }}
              >
                Edit
              </Button>
            </WriteOnly>
            {application.hasResume && (
              <Button
                variant="contained"
                startIcon={<OpenInNew />}
                onClick={() => openSignedLink(() => getApplicationResumeLink(application._id))}
                sx={{ minHeight: 44 }}
              >
                View resume
              </Button>
            )}
            {(application.hasResume || application.resumeFileName) && (
              <Button
                variant="outlined"
                startIcon={<Download />}
                disabled={downloading}
                onClick={handleResumeDownload}
                sx={{ minHeight: 44 }}
              >
                {downloading ? 'Downloading...' : 'Download resume'}
              </Button>
            )}
            <WriteOnly>
              <IconButton
                color="error"
                aria-label="Delete application"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteOpen(true)}
                sx={{ minWidth: 44, minHeight: 44 }}
              >
                <DeleteOutline />
              </IconButton>
            </WriteOnly>
          </>
        }
      />

      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
        {application.referenceNo && (
          <Chip size="small" label={`Ref ${application.referenceNo}`} sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }} />
        )}
        <Chip size="small" variant="outlined" label={application.jobTitle || 'General'} />
        <Chip size="small" variant="outlined" label={formatApplicationDate(application.createdAt)} />
        {application.resumeFileName ? (
          <Chip size="small" color="success" label="Resume attached" />
        ) : (
          <Chip size="small" variant="outlined" label="No resume" />
        )}
        {showHexaco && application.hexacoOverall && (
          <Chip
            size="small"
            label={`HEXACO ${application.hexacoOverall}`}
            sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 600 }}
          />
        )}
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Stack spacing={2}>
          <Section title="Applicant">
            <DetailGrid>
              <Detail label="Email" value={application.email} link={`mailto:${application.email}`} />
              <Detail label="Phone" value={application.number} link={`tel:${application.number}`} />
              <Detail label="Current location" value={application.currentLocation} />
              <Detail label="LinkedIn" value={application.linkedinUrl} link={application.linkedinUrl} />
              <Detail label="Portfolio" value={application.portfolioUrl} link={application.portfolioUrl} />
              <Detail label="Social media & AI" value={socialLabel} />
              <Detail label="AI tools they use" value={aiTools} />
              <Detail label="Application source" value={sourceLabel} />
              {application.referredBy ? <Detail label="Referred by" value={application.referredBy} /> : null}
              <Detail label="Privacy consent" value={application.privacyConsent} />
              <Detail label="Reference no." value={application.referenceNo} />
            </DetailGrid>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 2 }}>
              {application.email && (
                <WriteOnly>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<MailOutline />}
                    onClick={() => setEmailOpen(true)}
                  >
                    Email candidate
                  </Button>
                </WriteOnly>
              )}
              {application.number && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PhoneOutlined />}
                  href={`tel:${application.number}`}
                  component="a"
                >
                  Call candidate
                </Button>
              )}
            </Stack>
          </Section>

          <Section title="Role & expectations">
            <DetailGrid>
              <Detail label="Role applied for" value={application.jobTitle} />
              <Detail
                label="Experience"
                value={
                  application.experienceLevel && application.experienceLevel !== 'Fresher'
                    ? `${application.experience} · ${application.experienceLevel}`
                    : application.experience
                }
              />
              {application.relevantExperience ? (
                <Detail label="Sales or real estate experience" value={application.relevantExperience} />
              ) : null}
              <Detail label="Current CTC" value={application.currentCtc} />
              <Detail label="Expected CTC" value={application.expectedCtc} />
              <Detail label="Notice period" value={application.noticePeriod} />
              <Detail label="Open to relocate" value={application.relocation} />
              <Detail label="Preferred work mode" value={application.workMode} />
              <Detail label="Applied on" value={formatApplicationDate(application.createdAt)} />
            </DetailGrid>
          </Section>

          {showCharacter && (
            <Section title="Character & mindset">
              <Stack spacing={2}>
                {CHARACTER_PROMPTS.map((prompt) => {
                  const answer = String(application[prompt.field] || '').trim();
                  if (!answer) return null;
                  return (
                    <Box
                      key={prompt.field}
                      sx={{
                        p: 2,
                        borderRadius: 2,
                        bgcolor: tokens.surfaceAlt,
                        border: `1px solid ${tokens.line}`,
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                        {prompt.label}
                      </Typography>
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
                        {answer}
                      </Typography>
                    </Box>
                  );
                })}
              </Stack>
            </Section>
          )}

          <Section title="Cover letter / message">
            <Paper variant="outlined" sx={{ p: 2, bgcolor: tokens.surfaceAlt, whiteSpace: 'pre-wrap' }}>
              <Typography variant="body2">
                {application.coverLetter?.replace('Résumé attached.', 'Resume attached.') || 'No message provided.'}
              </Typography>
            </Paper>
          </Section>
        </Stack>

        <Stack spacing={2}>
          <ResumeHiringPanel applicationId={application._id} />
          {application.editHistory?.length ? (
            <Section title="Corrections">
              <Stack spacing={2} divider={<Divider />}>
                {[...application.editHistory].reverse().map((edit) => (
                  <Box key={`${edit.at}-${edit.by}`}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, wordBreak: 'break-word' }}>
                      {new Date(edit.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} by {edit.by}
                    </Typography>
                    {Object.entries(edit.changes || {}).map(([name, change]) => (
                      <Typography key={name} variant="body2" sx={{ wordBreak: 'break-word', lineHeight: 1.6 }}>
                        {EDIT_FIELD_LABELS[name as keyof typeof EDIT_FIELD_LABELS] || name}: <b>{String(change.to || 'blank')}</b>
                        <Box component="span" sx={{ color: 'text.secondary' }}>, was {String(change.from || 'blank')}</Box>
                      </Typography>
                    ))}
                  </Box>
                ))}
              </Stack>
            </Section>
          ) : null}
          {application.emails?.length ? (
            <Section title="Emails sent">
              <Stack spacing={2} divider={<Divider />}>
                {[...application.emails].reverse().map((email) => (
                  <Box key={email._id}>
                    <Typography variant="body2" sx={{ fontWeight: 600, wordBreak: 'break-word' }}>
                      {email.subject}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, wordBreak: 'break-word' }}>
                      {new Date(email.sentAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      {email.sentBy ? ` by ${email.sentBy}` : ''}
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.6 }}>
                      {email.body}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Section>
          ) : null}
          {showHexaco && (
            <Section title="HEXACO scorecard">
              {application.hexacoOverall && (
                <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.5, mb: 2 }}>
                  <Typography sx={{ fontFamily: 'serif', fontSize: 42, lineHeight: 1, color: tokens.goldText, fontWeight: 500 }}>
                    {application.hexacoOverall}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: 0.08, textTransform: 'uppercase', pb: 0.5 }}>
                    Overall trait match
                  </Typography>
                  <Box sx={{ flex: 1 }} />
                  <Chip
                    size="small"
                    label={overallPct >= 70 ? 'Strong match' : overallPct >= 45 ? 'Solid match' : 'Explore in interview'}
                    sx={{ bgcolor: tokens.goldSoft, color: tokens.goldText }}
                  />
                </Box>
              )}
              <Stack spacing={1.5}>
                {TRAIT_KEYS.map((trait) => {
                  const score = String(application[trait.field] || '').trim();
                  if (!score) return null;
                  const band = traitBand(trait.bandIndex, score);
                  const pct = pctToNumber(score);
                  return (
                    <Box
                      key={trait.field}
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        border: `1px solid ${tokens.line}`,
                        bgcolor: 'background.paper',
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{trait.label}</Typography>
                        <Typography variant="body2" sx={{ color: tokens.goldText, fontWeight: 700 }}>{score}</Typography>
                      </Box>
                      <Box sx={{ height: 6, borderRadius: 99, bgcolor: tokens.surfaceAlt, overflow: 'hidden', mb: band ? 1 : 0 }}>
                        <Box sx={{ width: `${Math.min(100, Math.max(0, pct))}%`, height: '100%', bgcolor: tokens.gold }} />
                      </Box>
                      {band && (
                        <>
                          <Typography variant="caption" sx={{ fontWeight: 700, color: tokens.goldText }}>{band.tag}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.35, lineHeight: 1.5 }}>
                            {band.text}
                          </Typography>
                        </>
                      )}
                    </Box>
                  );
                })}
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2, lineHeight: 1.6 }}>
                Treat this as a prompt for the interview, not a verdict. The applicant never sees these scores.
              </Typography>
            </Section>
          )}

          <Section title="Professional references">
            <Stack spacing={1.5}>
              <Detail
                label="Reference 1"
                value={[application.ref1Name, application.ref1Number, application.ref1Relationship].filter(Boolean).join(' · ')}
              />
              <Detail
                label="Reference 2"
                value={[application.ref2Name, application.ref2Number, application.ref2Relationship].filter(Boolean).join(' · ')}
              />
            </Stack>
          </Section>

          <Section title="Attachments">
            <Detail label="Resume file" value={application.resumeFileName || 'No resume attached'} />
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 2 }}>
              {application.hasResume && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<OpenInNew />}
                  onClick={() => openSignedLink(() => getApplicationResumeLink(application._id))}
                >
                  Open resume
                </Button>
              )}
              {(application.hasResume || application.resumeFileName) && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Download />}
                  disabled={downloading}
                  onClick={handleResumeDownload}
                >
                  {downloading ? 'Downloading...' : 'Download'}
                </Button>
              )}
            </Stack>
          </Section>

          <WriteOnly>
            <Section title="Danger zone">
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Permanently remove this application and any stored resume.
              </Typography>
              <Button
                color="error"
                variant="outlined"
                startIcon={<DeleteOutline />}
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteOpen(true)}
              >
                Delete application
              </Button>
            </Section>
          </WriteOnly>
        </Stack>
      </Box>

      <ApplicationEditDialog open={editOpen} application={application} onClose={() => setEditOpen(false)} />

      <CandidateEmailDialog
        open={emailOpen}
        application={application}
        onClose={() => setEmailOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete application?"
        description="This application and its stored resume will be permanently removed. This cannot be undone."
        confirmLabel="Delete application"
        tone="danger"
        loading={deleteMutation.isPending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </Box>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <Paper
    sx={{
      borderRadius: 3,
      border: `1px solid ${tokens.line}`,
      boxShadow: tokens.shadowSoft,
      overflow: 'hidden',
    }}
  >
    <Box sx={{ px: 2.5, py: 1.75, bgcolor: tokens.surfaceAlt, borderBottom: `1px solid ${tokens.line}` }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{title}</Typography>
    </Box>
    <Box sx={{ p: 2.5 }}>{children}</Box>
  </Paper>
);

const DetailGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
      gap: 2,
    }}
  >
    {children}
  </Box>
);

const Detail: React.FC<{ label: string; value?: string; link?: string }> = ({ label, value, link }) => (
  <Box>
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.4 }}>
      {label}
    </Typography>
    {link && value ? (
      <Link
        href={link}
        target={link.startsWith('http') ? '_blank' : undefined}
        rel="noreferrer"
        underline="hover"
        sx={{ color: tokens.goldText, wordBreak: 'break-word', fontSize: 14 }}
      >
        {value}
      </Link>
    ) : (
      <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
        {value || '-'}
      </Typography>
    )}
  </Box>
);

export default ApplicationDetail;

import React, { useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
  Tooltip,
  Typography,
} from '@mui/material';
import { InfoOutlined } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { getMarketingHome, type MarketingHome } from '../../api/services';
import { tokens } from '../../Theme/tokens';

/**
 * Marketing CRM M6: home counts on Branding and Marketing, with a plain note on each card
 * and a short guide. Counts follow the same rules as the tabs below.
 */
export type HomeCardTarget = 'brand' | 'social' | 'hh' | 'contact' | 'realty' | 'mandate';

const WHOSE: Record<MarketingHome['scope'], string> = {
  mine: 'Your leads and unassigned leads.',
  team: 'Every marketing person’s leads and unassigned leads (marketing head).',
  all: 'Everyone’s leads (admin view).',
};

function formatDay(ymd?: string): string {
  if (!ymd) return 'Monday';
  const d = new Date(`${ymd}T00:00:00+05:30`);
  return Number.isNaN(d.getTime())
    ? 'Monday'
    : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

type CardProps = {
  label: string;
  value: number | undefined;
  hint: string;
  info: string;
  onClick: () => void;
  loading: boolean;
};

function CountCard({ label, value, hint, info, onClick, loading }: CardProps) {
  return (
    <Box sx={{ position: 'relative' }}>
      <ButtonBase
        onClick={onClick}
        sx={{
          display: 'block',
          width: '100%',
          height: '100%',
          textAlign: 'left',
          p: 1.75,
          pr: 4,
          borderRadius: 2,
          border: `1px solid ${tokens.border}`,
          bgcolor: tokens.panel,
          transition: 'border-color 120ms ease',
          '&:hover, &:focus-visible': { borderColor: tokens.gold },
        }}
      >
        <Typography variant="caption" sx={{ color: tokens.textMuted, display: 'block' }}>
          {label}
        </Typography>
        {loading ? (
          <Skeleton width={48} height={40} />
        ) : (
          <Typography sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25, color: tokens.gold }}>
            {value ?? 0}
          </Typography>
        )}
        <Typography variant="caption" sx={{ color: tokens.textMuted, display: 'block', minHeight: 18 }}>
          {hint}
        </Typography>
      </ButtonBase>
      <Tooltip title={info} arrow enterTouchDelay={0} leaveTouchDelay={4000}>
        <InfoOutlined
          aria-label={`What ${label} counts`}
          tabIndex={0}
          sx={{ position: 'absolute', top: 10, right: 10, fontSize: 18, color: tokens.textMuted, cursor: 'help' }}
        />
      </Tooltip>
    </Box>
  );
}

const MarketingHomeCards: React.FC<{ onOpen: (target: HomeCardTarget, home: MarketingHome) => void }> = ({
  onOpen,
}) => {
  const [guideOpen, setGuideOpen] = useState(false);
  const home = useQuery({
    queryKey: ['leads', 'marketing-home'],
    queryFn: getMarketingHome,
    staleTime: 60_000,
  });
  // Never show a number we cannot stand behind: on error the cards stay hidden.
  if (home.isError) return null;
  const d = home.data;
  const loading = home.isLoading || !d;
  const since = formatDay(d?.weekStartDay);
  const whose = d ? WHOSE[d.scope] : '';
  const briefs = d?.briefsThisWeek;
  const firstBrief: HomeCardTarget = !briefs || briefs.brand ? 'brand' : briefs.social ? 'social' : briefs.hh ? 'hh' : 'brand';
  const realtyLabel = d?.scope === 'mine' ? 'My open realty leads' : 'Open realty leads';
  const open = (target: HomeCardTarget) => d && onOpen(target, d);

  const notes = {
    briefs: `Brand Consulting, Social Media and Happening Hyderabad leads received since ${since} (India time), any stage. ${whose}`,
    contact: `Website Contact page leads received since ${since} (India time), any stage. ${whose}`,
    realty:
      d?.scope === 'mine'
        ? 'Sales Mandate (realty) leads you own that are not Won or Lost yet. Any date.'
        : `Sales Mandate (realty) leads that are not Won or Lost yet, any date. ${whose}`,
    handed: `Leads handed from marketing to a salesperson since ${since} (India time). ${
      d?.scope === 'mine' ? 'Only the ones you handed.' : d?.scope === 'team' ? 'Handed by anyone in marketing.' : 'Handed by anyone.'
    }`,
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
          gap: 1.25,
        }}
      >
        <CountCard
          label="Briefs this week"
          value={briefs?.total}
          hint={briefs ? `Brand ${briefs.brand} · Social ${briefs.social} · HH ${briefs.hh}` : ''}
          info={notes.briefs}
          onClick={() => open(firstBrief)}
          loading={loading}
        />
        <CountCard
          label="Contact leads this week"
          value={d?.contactThisWeek}
          hint={`Since ${since}`}
          info={notes.contact}
          onClick={() => open('contact')}
          loading={loading}
        />
        <CountCard
          label={realtyLabel}
          value={d?.openRealty}
          hint="Not Won or Lost yet"
          info={notes.realty}
          onClick={() => open('realty')}
          loading={loading}
        />
        <CountCard
          label="Handed to sales this week"
          value={d?.handedThisWeek}
          hint={`Since ${since}`}
          info={notes.handed}
          onClick={() => open('mandate')}
          loading={loading}
        />
      </Box>
      <Button size="small" onClick={() => setGuideOpen(true)} sx={{ mt: 0.75, textTransform: 'none', color: tokens.textMuted }}>
        What do these numbers mean?
      </Button>

      <Dialog open={guideOpen} onClose={() => setGuideOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>How the Branding and Marketing numbers work</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            "This week" means from Monday 00:00 India time ({since}). You see: {whose || 'your own view'}
          </Typography>
          {[
            ['Briefs this week', notes.briefs],
            ['Contact leads this week', notes.contact],
            [realtyLabel, notes.realty],
            ['Handed to sales this week', notes.handed],
          ].map(([title, text]) => (
            <Box key={title} sx={{ mb: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {text}
              </Typography>
            </Box>
          ))}
          <Typography variant="body2" color="text.secondary">
            Tap a card to open its tab with the same filter, so the list matches the number. Counts refresh after every
            save. A salesperson’s own leads are never counted here.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGuideOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MarketingHomeCards;

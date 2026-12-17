import React from 'react';
import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { getMarketingHome } from '../../api/services';
import { tokens } from '../../Theme/tokens';

/**
 * Marketing CRM M6: home counts on Branding and Marketing. Same visibility as the tabs:
 * executive own + unassigned, marketing head the team, admin everyone. Each card opens its tab.
 */
export type HomeCardTarget = 'brand' | 'social' | 'hh' | 'contact' | 'mandate-mine' | 'mandate';

type CardProps = {
  label: string;
  value: number | undefined;
  hint: string;
  onClick: () => void;
  loading: boolean;
};

function CountCard({ label, value, hint, onClick, loading }: CardProps) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        display: 'block',
        textAlign: 'left',
        p: 1.75,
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
  );
}

const MarketingHomeCards: React.FC<{ onOpen: (target: HomeCardTarget) => void }> = ({ onOpen }) => {
  const home = useQuery({
    queryKey: ['leads', 'marketing-home'],
    queryFn: getMarketingHome,
    staleTime: 60_000,
  });
  if (home.isError) return null;
  const d = home.data;
  const briefs = d?.newBriefs;
  const firstBrief: HomeCardTarget = !briefs || briefs.brand ? 'brand' : briefs.social ? 'social' : briefs.hh ? 'hh' : 'brand';

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
        gap: 1.25,
        mb: 2,
      }}
    >
      <CountCard
        label="New briefs"
        value={briefs?.total}
        hint={briefs ? `Brand ${briefs.brand} · Social ${briefs.social} · HH ${briefs.hh}` : ''}
        onClick={() => onOpen(firstBrief)}
        loading={home.isLoading}
      />
      <CountCard
        label="New Contact leads"
        value={d?.newContact}
        hint="From the website Contact page"
        onClick={() => onOpen('contact')}
        loading={home.isLoading}
      />
      <CountCard
        label="My realty leads"
        value={d?.myRealty}
        hint="Sales Mandate, still open"
        onClick={() => onOpen('mandate-mine')}
        loading={home.isLoading}
      />
      <CountCard
        label="Handed to sales"
        value={d?.handedThisWeek}
        hint="This week, from Monday"
        onClick={() => onOpen('mandate')}
        loading={home.isLoading}
      />
    </Box>
  );
};

export default MarketingHomeCards;

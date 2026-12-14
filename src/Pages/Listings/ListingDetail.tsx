import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  Link,
  Menu,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  AddPhotoAlternateOutlined,
  ArrowBack,
  CheckCircleOutline,
  ChevronLeft,
  ChevronRight,
  CloudUploadOutlined,
  Close,
  DeleteOutline,
  EditOutlined,
  ExpandMore,
  OpenInNew,
  PlayCircleOutline,
  SaveOutlined,
  VisibilityOffOutlined,
  VisibilityOutlined,
  ZoomIn,
} from '@mui/icons-material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import PageHeader from '../../Components/PageHeader'
import EmptyState from '../../Components/EmptyState'
import ConfirmDialog from '../../Components/ConfirmDialog'
import { PageSkeleton } from '../../Components/LoadingState'
import { tokens } from '../../Theme/tokens'
import { ListingStatus, StatusAction, StatusChip, StatusNoteDialog, statusActions, statusLabel } from './listingStatus'
import {
  approveAdminListing,
  uploadAdminListingMedia,
  setAdminListingStatus,
  deleteAdminListing,
  getAdminListing,
  updateAdminListing,
} from '../../api/services'


interface AdminListing {
  _id: string
  title?: string
  city?: string
  locality?: string
  listingType?: string
  propertyType?: string
  bhk?: string
  status: ListingStatus
  priceValue?: number
  coverImage?: string
  hiddenMedia?: string[]
  email?: string
  mobile?: string
  ownerName?: string
  slug?: string
  views?: number
  enquiryCount?: number
  commissionAccepted?: boolean
  commissionAcceptedAt?: string
  commissionTermsVersion?: string
  commissionTermsText?: string
  listingConsents?: {
    displayOnWebsite?: boolean
    useDetails?: boolean
    useMedia?: boolean
    runAds?: boolean
  }
  listingConsentsText?: string[]
  listingConsentsAcceptedAt?: string
  listingConsentsVersion?: string
  details?: Record<string, any>
  createdAt?: string
  updatedAt?: string
  approvedAt?: string
  reviewedAt?: string
  rejectionReason?: string
  enquiries?: {
    _id: string
    name: string
    email: string
    phone?: string
    message?: string
    createdAt?: string
  }[]
}

type EditForm = {
  ownerName: string
  email: string
  mobile: string
  city: string
  listingType: string
  locality: string
  bhk: string
  propertyType: string
  buildingType: string
  price: string
  priceType: string
  areaSize: string
  areaType: string
  areaUnit: string
  possessionStatus: string
  propertyAge: string
  bathrooms: string
  coveredParking: string
  openParking: string
  balcony: string
  furnishingStatus: string
  powerBackup: string
  facing: string
  view: string
  floorNumber: string
  totalFloors: string
  transactionType: string
  ownershipType: string
  tower: string
  unitNo: string
  keepPrivate: boolean
  projectName: string
  reraNumber: string
  possessionDate: string
  roadWidth: string
  roadWidthUnit: string
  flooring: string
  oneLineDescription: string
  description: string
  negativeNote: string
  imagesText: string
  videosText: string
  hiddenMedia: string[]
  additionalSpaces: string
  propertyHighlights: string
  priceAdvantages: string
  negativeHighlights: string
  amenitiesText: string
  locationAdvantagesText: string
}


const LISTING_TYPES = ['Sale', 'Rent']
const PROPERTY_TYPES = ['Apartment', 'Villa', 'Plot', 'Builder Floor', 'Penthouse', 'Independent House']
const BHK_OPTIONS = [
  'Studio', '1 RK', '1 BHK', '1.5 BHK', '2 BHK', '2.5 BHK', '3 BHK', '3.5 BHK', '4 BHK', '5 BHK', '6 BHK', '6+ BHK',
]
const CITY_OPTIONS = [
  'Hyderabad', 'Bengaluru', 'Mumbai', 'Pune', 'Chennai', 'Delhi NCR', 'Kolkata', 'Ahmedabad', 'Vijayawada', 'Visakhapatnam',
]
const FURNISHING = ['Furnished', 'Semi-Furnished', 'Unfurnished']
const POSSESSION = ['Ready To Move', 'Under Construction']
const POWER = ['No Back-up', 'Partial', 'Full']
const TRANSACTION = ['Resale', 'New Booking']
const OWNERSHIP = ['Free Hold', 'Leasehold', 'Power of attorney']
const AREA_TYPES = ['Carpet Area', 'Built-up Area', 'Super Built-up Area', 'Plot Area']
const AREA_UNITS = ['sq.ft', 'sq.yd', 'sq.m', 'acres']
const PRICE_TYPES = ['All Inclusive', 'Base Price']
const BUILDING_TYPES = ['Residential', 'Commercial']
const ROAD_UNITS = ['Feet', 'Meter']

const formatPrice = (value?: number) => {
  if (!value || value <= 0) return '-'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

const formatDate = (value?: string) => {
  if (!value) return '-'
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

const joinList = (value: unknown) =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string' && v.trim()).join(', ') : ''

/** Shows owner text the way they wrote it: paragraphs, **bold**, and "- " bullets. Long text folds. */
function RichText({ text, clampLines = 8 }: { text?: string; clampLines?: number }) {
  const [open, setOpen] = useState(false)
  const value = typeof text === 'string' ? text.trim() : ''
  if (!value) {
    return <Typography variant="body2" sx={{ color: tokens.textMuted, opacity: 0.6 }}>Not added</Typography>
  }
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      /^\*\*[^*]+\*\*$/.test(part) ? (
        <Box key={i} component="strong" sx={{ fontWeight: 700, color: tokens.text }}>{part.slice(2, -2)}</Box>
      ) : (
        <React.Fragment key={i}>{part.replace(/\*\*/g, '')}</React.Fragment>
      ),
    )
  const blocks = value.split(/\n\s*\n/)
  const long = value.length > 600 || value.split('\n').length > clampLines
  return (
    <Box>
      <Box
        sx={{
          maxWidth: 820,
          position: 'relative',
          ...(long && !open
            ? {
                maxHeight: `${clampLines * 1.7}em`,
                overflow: 'hidden',
                maskImage: 'linear-gradient(to bottom, black 70%, transparent)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 70%, transparent)',
              }
            : {}),
        }}
      >
        <Stack spacing={1.25}>
          {blocks.map((block, bi) => {
            const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
            const bullets = lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l))
            if (bullets) {
              return (
                <Stack key={bi} spacing={0.5} component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {lines.map((l, li) => (
                    <Typography key={li} component="li" variant="body2" sx={{ lineHeight: 1.7 }}>
                      {inline(l.replace(/^[-•*]\s+/, ''))}
                    </Typography>
                  ))}
                </Stack>
              )
            }
            return (
              <Typography key={bi} variant="body2" sx={{ lineHeight: 1.7, color: tokens.text, wordBreak: 'break-word' }}>
                {lines.map((l, li) => (
                  <React.Fragment key={li}>
                    {li > 0 && <br />}
                    {inline(l)}
                  </React.Fragment>
                ))}
              </Typography>
            )
          })}
        </Stack>
      </Box>
      {long && (
        <Button size="small" onClick={() => setOpen((v) => !v)} sx={{ mt: 1, px: 0, minWidth: 0 }}>
          {open ? 'Show less' : 'Show full description'}
        </Button>
      )}
    </Box>
  )
}


const HiddenTag = () => (
  <Box
    sx={{
      position: 'absolute',
      top: 8,
      right: 8,
      zIndex: 2,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 0.5,
      px: 1,
      py: 0.25,
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 700,
      bgcolor: 'rgba(12,14,18,0.85)',
      color: tokens.goldText,
      border: `1px solid ${tokens.gold}`,
    }}
  >
    <VisibilityOffOutlined sx={{ fontSize: 13 }} /> Hidden
  </Box>
)

/** Dimmed look for a photo / video hidden from the website. */
const hiddenMediaSx = { opacity: 0.35, filter: 'grayscale(1)' } as const

const MediaEditor: React.FC<{
  title: string
  helper: string
  accept: string
  kind: 'image' | 'video'
  value: string
  onChange: (v: string) => void
  upload: (files: File[]) => Promise<{ url: string }[]>
  /** URLs hidden from the website (file kept). */
  hidden: string[]
  onHiddenChange: (next: string[]) => void
}> = ({ title, helper, accept, kind, value, onChange, upload, hidden, onHiddenChange }) => {
  const [busy, setBusy] = useState(false)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const [dropActive, setDropActive] = useState(false)
  const inputId = `media-upload-${kind}`
  const urls = textToUrls(value)
  const isImage = kind === 'image'
  const set = (list: string[]) => onChange(list.join('\n'))
  const hiddenSet = new Set(hidden)
  const coverUrl = isImage ? urls.find((u) => !hiddenSet.has(u)) : undefined
  const hiddenCount = urls.filter((u) => hiddenSet.has(u)).length
  const toggleHidden = (u: string) => {
    if (hiddenSet.has(u)) return onHiddenChange(hidden.filter((h) => h !== u))
    if (isImage && urls.filter((x) => !hiddenSet.has(x)).length <= 1) {
      toast.error('Keep at least one photo visible on the website.')
      return
    }
    onHiddenChange([...hidden, u])
  }

  const moveTo = (from: number, to: number) => {
    if (from === to || to < 0 || to >= urls.length) return
    const next = [...urls]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    set(next)
  }

  const sendFiles = async (list: File[]) => {
    const files = list.filter((f) => (isImage ? f.type.startsWith('image/') : f.type.startsWith('video/')))
    if (!files.length) {
      toast.error(isImage ? 'Choose image files (JPG, PNG, WebP).' : 'Choose video files (MP4, WebM, MOV).')
      return
    }
    setBusy(true)
    try {
      const done = await upload(files)
      set([...urls, ...done.map((f) => f.url)])
      toast.success(`${done.length} ${isImage ? 'photo' : 'video'}${done.length === 1 ? '' : 's'} added. Save to keep the change.`)
    } catch (err: any) {
      const msg = err?.response?.data?.message
      toast.error(Array.isArray(msg) ? msg[0] : msg || 'Upload failed')
    } finally {
      setBusy(false)
    }
  }

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length) sendFiles(files)
  }

  const ctrlSx = {
    width: 32,
    height: 32,
    bgcolor: 'rgba(12,14,18,0.78)',
    color: tokens.text,
    border: `1px solid ${tokens.border}`,
    '&:hover': { bgcolor: tokens.hover },
    '&.Mui-disabled': { opacity: 0.35, color: tokens.textMuted, bgcolor: 'rgba(12,14,18,0.6)' },
  } as const

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        sx={{ mb: 1.5 }}
      >
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {title} <Box component="span" sx={{ color: tokens.textMuted, fontWeight: 500 }}>({urls.length}{hiddenCount ? ` · ${hiddenCount} hidden` : ''})</Box>
          </Typography>
          <Typography variant="caption" color="text.secondary">{helper}</Typography>
        </Box>
        <Button
          component="label"
          htmlFor={inputId}
          size="small"
          variant="outlined"
          disabled={busy}
          startIcon={busy ? <CircularProgress size={14} color="inherit" /> : <CloudUploadOutlined />}
          sx={{ minHeight: 40, flexShrink: 0, width: { xs: '100%', sm: 'auto' } }}
        >
          {busy ? 'Uploading...' : `Upload ${isImage ? 'photos' : 'videos'}`}
          <input id={inputId} hidden type="file" multiple accept={accept} onChange={onPick} />
        </Button>
      </Stack>

      <Box
        onDragOver={(e) => {
          if (dragFrom === null && e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDropActive(true)
          }
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => {
          if (dragFrom !== null || !e.dataTransfer.files.length) return
          e.preventDefault()
          setDropActive(false)
          sendFiles(Array.from(e.dataTransfer.files))
        }}
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
            lg: 'repeat(5, minmax(0, 1fr))',
          },
          gap: { xs: 1.25, sm: 1.5 },
          p: dropActive ? 1 : 0,
          borderRadius: 2,
          outline: dropActive ? `2px dashed ${tokens.gold}` : 'none',
          transition: 'padding 120ms ease',
        }}
      >
        {urls.map((u, i) => {
          const isHidden = hiddenSet.has(u)
          const isCover = isImage && u === coverUrl
          return (
            <Box
              key={`${u}-${i}`}
              draggable
              onDragStart={(e) => {
                setDragFrom(i)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                if (dragFrom === null) return
                e.preventDefault()
                setDragOver(i)
              }}
              onDrop={(e) => {
                if (dragFrom === null) return
                e.preventDefault()
                e.stopPropagation()
                moveTo(dragFrom, i)
                setDragFrom(null)
                setDragOver(null)
              }}
              onDragEnd={() => {
                setDragFrom(null)
                setDragOver(null)
              }}
              sx={{
                position: 'relative',
                borderRadius: 2,
                overflow: 'hidden',
                border: '1px solid',
                borderColor: isCover ? tokens.gold : dragOver === i ? tokens.goldHover : tokens.border,
                borderStyle: isHidden ? 'dashed' : 'solid',
                bgcolor: tokens.panelAlt,
                opacity: dragFrom === i ? 0.45 : 1,
                cursor: 'grab',
                transition: 'border-color 120ms ease, opacity 120ms ease',
              }}
            >
              <Box sx={{ position: 'relative', aspectRatio: '4 / 3', bgcolor: tokens.black }}>
                {isImage ? (
                  <Box component="img" src={u} alt={`${title} ${i + 1}`} loading="lazy" draggable={false}
                    sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...(isHidden ? hiddenMediaSx : {}) }} />
                ) : (
                  <Box component="video" src={u} muted preload="metadata"
                    sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...(isHidden ? hiddenMediaSx : {}) }} />
                )}
                <Box
                  sx={{
                    position: 'absolute',
                    top: 8,
                    left: 8,
                    px: 1,
                    py: 0.25,
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 0.3,
                    bgcolor: isCover ? tokens.gold : 'rgba(12,14,18,0.78)',
                    color: isCover ? tokens.black : isHidden ? tokens.textMuted : tokens.text,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.5,
                  }}
                >
                  {isHidden && <VisibilityOffOutlined sx={{ fontSize: 13 }} />}
                  {isCover ? 'Cover' : isHidden ? 'Hidden' : i + 1}
                </Box>
                <Tooltip title={isHidden ? 'Show on website' : 'Hide from website (file is kept)'}>
                  <IconButton
                    size="small"
                    aria-label={isHidden ? `Show ${isImage ? 'photo' : 'video'} ${i + 1} on website` : `Hide ${isImage ? 'photo' : 'video'} ${i + 1} from website`}
                    aria-pressed={isHidden}
                    onClick={() => toggleHidden(u)}
                    sx={{
                      ...ctrlSx,
                      position: 'absolute',
                      top: 6,
                      right: 44,
                      ...(isHidden ? { bgcolor: tokens.goldSoft, color: tokens.goldText, borderColor: tokens.gold } : {}),
                    }}
                  >
                    {isHidden ? <VisibilityOffOutlined sx={{ fontSize: 18 }} /> : <VisibilityOutlined sx={{ fontSize: 18 }} />}
                  </IconButton>
                </Tooltip>
                <IconButton
                  size="small"
                  aria-label={`Remove ${isImage ? 'photo' : 'video'} ${i + 1}`}
                  onClick={() => set(urls.filter((_, k) => k !== i))}
                  sx={{ ...ctrlSx, position: 'absolute', top: 6, right: 6, '&:hover': { bgcolor: tokens.danger, color: '#fff' } }}
                >
                  <Close sx={{ fontSize: 18 }} />
                </IconButton>
              </Box>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 0.75, py: 0.75, gap: 0.5 }}>
                <IconButton size="small" aria-label="Move earlier" disabled={i === 0} onClick={() => moveTo(i, i - 1)} sx={ctrlSx}>
                  <ChevronLeft sx={{ fontSize: 20 }} />
                </IconButton>
                {isImage && !isCover && !isHidden ? (
                  <Button size="small" onClick={() => moveTo(i, 0)} sx={{ minWidth: 0, px: 1, fontSize: 12, whiteSpace: 'nowrap' }}>
                    Make cover
                  </Button>
                ) : (
                  <Box />
                )}
                <IconButton size="small" aria-label="Move later" disabled={i === urls.length - 1} onClick={() => moveTo(i, i + 1)} sx={ctrlSx}>
                  <ChevronRight sx={{ fontSize: 20 }} />
                </IconButton>
              </Stack>
            </Box>
          )
        })}

        <Box
          component="label"
          htmlFor={inputId}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.75,
            minHeight: { xs: 140, sm: 160 },
            borderRadius: 2,
            border: `1px dashed ${tokens.borderStrong}`,
            color: tokens.textMuted,
            textAlign: 'center',
            px: 1.5,
            cursor: busy ? 'progress' : 'pointer',
            transition: 'border-color 120ms ease, color 120ms ease',
            '&:hover': { borderColor: tokens.gold, color: tokens.goldHover },
          }}
        >
          {busy ? <CircularProgress size={22} color="inherit" /> : <AddPhotoAlternateOutlined />}
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'inherit' }}>
            {busy ? 'Uploading...' : `Add ${isImage ? 'photos' : 'videos'}`}
          </Typography>
          <Typography variant="caption" sx={{ fontSize: 11, color: tokens.textMuted, display: { xs: 'none', sm: 'block' } }}>
            Click or drop files here
          </Typography>
        </Box>
      </Box>
    </Box>
  )
}

const splitList = (value: string) =>
  value
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean)

const urlsToText = (value: unknown) =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string' && v.trim()).join('\n') : ''

const textToUrls = (value: string) =>
  value
    .split(/\n/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s))

const amenitiesToText = (amenities: unknown) => {
  if (!amenities || typeof amenities !== 'object') return ''
  return Object.entries(amenities as Record<string, string[]>)
    .flatMap(([group, list]) => (Array.isArray(list) ? list.map((item) => `${group}: ${item}`) : []))
    .join('\n')
}

const textToAmenities = (value: string) => {
  const out: Record<string, string[]> = {}
  value.split('\n').map((line) => line.trim()).filter(Boolean).forEach((line) => {
    const idx = line.indexOf(':')
    if (idx === -1) {
      out.other = [...(out.other || []), line]
      return
    }
    const group = line.slice(0, idx).trim() || 'other'
    const item = line.slice(idx + 1).trim()
    if (!item) return
    out[group] = [...(out[group] || []), item]
  })
  return out
}

const locationAdvantagesToText = (value: unknown) => {
  if (!value || typeof value !== 'object') return ''
  return Object.entries(value as Record<string, string>)
    .filter(([, v]) => typeof v === 'string' && v.trim())
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n')
}

const textToLocationAdvantages = (value: string) => {
  const out: Record<string, string> = {}
  value.split('\n').map((line) => line.trim()).filter(Boolean).forEach((line) => {
    const idx = line.indexOf(':')
    if (idx === -1) return
    const key = line.slice(0, idx).trim()
    const dist = line.slice(idx + 1).trim()
    if (key && dist) out[key] = dist
  })
  return out
}

function toForm(listing: AdminListing): EditForm {
  const d = listing.details || {}
  return {
    ownerName: listing.ownerName || '',
    email: listing.email || '',
    mobile: listing.mobile || '',
    city: listing.city || d.city || '',
    listingType: listing.listingType || d.listingType || 'Sale',
    locality: listing.locality || d.locality || '',
    bhk: listing.bhk || d.bhk || '',
    propertyType: listing.propertyType || (Array.isArray(d.propertyTypes) ? d.propertyTypes[0] : '') || '',
    buildingType: d.buildingType || '',
    price: d.price != null ? String(d.price) : '',
    priceType: d.priceType || '',
    areaSize: d.areaSize != null ? String(d.areaSize) : '',
    areaType: d.areaType || '',
    areaUnit: d.areaUnit || '',
    possessionStatus: d.possessionStatus || '',
    propertyAge: d.propertyAge || '',
    bathrooms: d.bathrooms != null ? String(d.bathrooms) : '',
    coveredParking: d.coveredParking != null ? String(d.coveredParking) : '',
    openParking: d.openParking != null ? String(d.openParking) : '',
    balcony: d.balcony != null ? String(d.balcony) : '',
    furnishingStatus: d.furnishingStatus || '',
    powerBackup: d.powerBackup || '',
    facing: d.facing || '',
    view: d.view || '',
    floorNumber: d.floorNumber != null ? String(d.floorNumber) : '',
    totalFloors: d.totalFloors != null ? String(d.totalFloors) : '',
    transactionType: d.transactionType || '',
    ownershipType: d.ownershipType || '',
    tower: d.tower || '',
    unitNo: d.unitNo || '',
    keepPrivate: Boolean(d.keepPrivate),
    projectName: d.projectName || '',
    reraNumber: d.reraNumber || '',
    possessionDate: d.possessionDate || '',
    roadWidth: d.roadWidth != null ? String(d.roadWidth) : '',
    roadWidthUnit: d.roadWidthUnit || '',
    flooring: d.flooring || '',
    oneLineDescription: d.oneLineDescription || '',
    description: d.description || '',
    negativeNote: d.negativeNote || '',
    imagesText: urlsToText(d.images),
    videosText: urlsToText(d.videos),
    hiddenMedia: Array.isArray(listing.hiddenMedia) ? listing.hiddenMedia : [],
    additionalSpaces: joinList(d.additionalSpaces),
    propertyHighlights: joinList(d.propertyHighlights),
    priceAdvantages: joinList(d.priceAdvantages),
    negativeHighlights: joinList(d.negativeHighlights),
    amenitiesText: amenitiesToText(d.amenities),
    locationAdvantagesText: locationAdvantagesToText(d.locationAdvantages),
  }
}

function formToPayload(form: EditForm) {
  const images = textToUrls(form.imagesText)
  const videos = textToUrls(form.videosText)
  const all = new Set([...images, ...videos])
  return {
    hiddenMedia: form.hiddenMedia.filter((u) => all.has(u)),
    city: form.city.trim(),
    listingType: form.listingType,
    ownerName: form.ownerName.trim(),
    email: form.email.trim().toLowerCase(),
    mobile: form.mobile.trim(),
    details: {
      listingType: form.listingType,
      city: form.city.trim(),
      locality: form.locality.trim(),
      bhk: form.bhk,
      propertyTypes: form.propertyType ? [form.propertyType] : [],
      buildingType: form.buildingType,
      price: form.price,
      priceType: form.priceType,
      areaSize: form.areaSize,
      areaType: form.areaType,
      areaUnit: form.areaUnit,
      possessionStatus: form.possessionStatus,
      propertyAge: form.propertyAge,
      bathrooms: form.bathrooms,
      coveredParking: form.coveredParking,
      openParking: form.openParking,
      balcony: form.balcony,
      furnishingStatus: form.furnishingStatus,
      powerBackup: form.powerBackup,
      facing: form.facing,
      view: form.view,
      floorNumber: form.floorNumber,
      totalFloors: form.totalFloors,
      transactionType: form.transactionType,
      ownershipType: form.ownershipType,
      tower: form.tower.trim(),
      unitNo: form.unitNo.trim(),
      keepPrivate: form.keepPrivate,
      projectName: form.projectName.trim(),
      reraNumber: form.reraNumber.trim(),
      possessionDate: form.possessionDate.trim(),
      roadWidth: form.roadWidth,
      roadWidthUnit: form.roadWidthUnit,
      flooring: form.flooring,
      oneLineDescription: form.oneLineDescription.trim(),
      description: form.description.trim(),
      negativeNote: form.negativeNote.trim(),
      images,
      videos,
      additionalSpaces: splitList(form.additionalSpaces),
      propertyHighlights: splitList(form.propertyHighlights),
      priceAdvantages: splitList(form.priceAdvantages),
      negativeHighlights: splitList(form.negativeHighlights),
      amenities: textToAmenities(form.amenitiesText),
      locationAdvantages: textToLocationAdvantages(form.locationAdvantagesText),
    },
  }
}

const isEmptyValue = (value: unknown) =>
  value === undefined || value === null || (typeof value === 'string' && (!value.trim() || value.trim() === '-'))

function FieldRow({ label, value, placeholder = 'Not added' }: { label: string; value?: React.ReactNode; placeholder?: string }) {
  const empty = isEmptyValue(value)
  return (
    <Box sx={{ py: 0.5, minWidth: 0 }}>
      <Typography variant="caption" sx={{ display: 'block', mb: 0.25, color: tokens.textMuted, letterSpacing: 0.2 }}>
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          fontWeight: empty ? 400 : 500,
          color: empty ? tokens.textMuted : tokens.text,
          opacity: empty ? 0.6 : 1,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {empty ? placeholder : value}
      </Typography>
    </Box>
  )
}

/** Read-only list (highlights, advantages): bullets, or a muted line when empty. */
function ListField({ label, items, tone }: { label: string; items: unknown; tone?: 'warning' }) {
  const list = Array.isArray(items)
    ? items.filter((v) => typeof v === 'string' && v.trim())
    : typeof items === 'string' && items.trim()
      ? [items.trim()]
      : []
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" sx={{ display: 'block', mb: 0.75, color: tokens.textMuted, letterSpacing: 0.2 }}>
        {label}
      </Typography>
      {list.length === 0 ? (
        <Typography variant="body2" sx={{ color: tokens.textMuted, opacity: 0.6 }}>Not added</Typography>
      ) : (
        <Stack spacing={0.75}>
          {list.map((item, i) => (
            <Stack key={`${label}-${i}`} direction="row" spacing={1} alignItems="flex-start">
              <Box
                sx={{
                  mt: '7px',
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  flexShrink: 0,
                  bgcolor: tone === 'warning' ? tokens.warning : tokens.gold,
                }}
              />
              <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{item as string}</Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="subtitle2"
      sx={{ fontWeight: 700, color: tokens.goldText, lineHeight: 1.3, m: 0 }}
    >
      {children}
    </Typography>
  )
}

export default function ListingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<EditForm | null>(null)
  const [formError, setFormError] = useState('')
  const [expanded, setExpanded] = useState<string[]>(['overview', 'owner', 'basic'])
  const [mediaPreview, setMediaPreview] = useState<{ kind: 'image' | 'video'; index: number } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<AdminListing | null>(null)
  const formRef = useRef<HTMLFormElement | null>(null)
  // The save bar lives in the admin scroll area itself so it can span its full width.
  const [scrollArea, setScrollArea] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setScrollArea(document.querySelector('.content-container') as HTMLElement | null)
  }, [])

  const { data: listing, isPending, error, isFetching } = useQuery<AdminListing>({
    queryKey: ['admin-listing', id],
    queryFn: () => getAdminListing(id!),
    enabled: !!id,
  })

  useEffect(() => {
    if (listing && !editing) setForm(toForm(listing))
  }, [listing, editing])

  // Snapshot of the form when editing started. "Unsaved changes" = form differs from it.
  const [editBaseline, setEditBaseline] = useState<string | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)
  const dirty = useMemo(
    () => editing && !!form && editBaseline !== null && JSON.stringify(form) !== editBaseline,
    [editing, form, editBaseline],
  )

  // In-app navigation (Back, sidebar, links) while there are unsaved changes asks first.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  )

  // Closing the tab or reloading shows the browser's own "Leave site?" warning.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Opened from the list with "Edit then accept": go straight into edit mode.
  useEffect(() => {
    if (listing && searchParams.get('edit') === '1') {
      setForm(toForm(listing))
      setEditBaseline(JSON.stringify(toForm(listing)))
      setEditing(true)
      setExpanded(['overview', 'owner', 'basic', 'config', 'location', 'highlights', 'media', 'description'])
      setSearchParams({}, { replace: true })
    }
  }, [listing, searchParams, setSearchParams])

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-listing', id] })
    queryClient.invalidateQueries({ queryKey: ['admin-listings'] })
  }

  const setField = <K extends keyof EditForm>(key: K, value: EditForm[K]) => {
    setForm((cur) => (cur ? { ...cur, [key]: value } : cur))
    if (formError) setFormError('')
  }

  const toggleSection = (key: string) => {
    setExpanded((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]))
  }

  const [noteAction, setNoteAction] = useState<StatusAction | null>(null)
  const [statusMenu, setStatusMenu] = useState<HTMLElement | null>(null)
  const statusMut = useMutation({
    mutationFn: ({ to, note }: { to: ListingStatus; note?: string }) => setAdminListingStatus(id!, to, note),
    onSuccess: (_res, vars) => {
      toast.success(`Status changed to ${statusLabel(vars.to)}`)
      setNoteAction(null)
      invalidate()
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message
      toast.error(Array.isArray(msg) ? msg[0] : msg || 'Could not change status')
    },
  })
  const runAction = (action: StatusAction) => {
    setStatusMenu(null)
    if (action.note) setNoteAction(action)
    else statusMut.mutate({ to: action.to })
  }

  const deleteMut = useMutation({
    mutationFn: () => deleteAdminListing(id!),
    onSuccess: () => {
      toast.success('Listing deleted')
      navigate('/listings')
    },
    onError: () => toast.error('Could not delete listing'),
  })

  const saveMut = useMutation({
    mutationFn: (payload: ReturnType<typeof formToPayload>) => updateAdminListing(id!, payload),
    onSuccess: () => {
      toast.success('Listing updated')
      setEditing(false)
      setFormError('')
      invalidate()
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message
      toast.error(Array.isArray(msg) ? msg[0] : msg || 'Could not save listing')
    },
  })

  const saveAcceptMut = useMutation({
    mutationFn: async (payload: ReturnType<typeof formToPayload>) => {
      await updateAdminListing(id!, payload)
      return approveAdminListing(id!)
    },
    onSuccess: () => {
      toast.success('Listing saved and accepted. It is live.')
      setEditing(false)
      setFormError('')
      invalidate()
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message
      toast.error(Array.isArray(msg) ? msg[0] : msg || 'Could not save and accept listing')
    },
  })

  const d = listing?.details || {}
  const images = Array.isArray(d.images) ? d.images.filter((u: unknown) => typeof u === 'string') : []
  const videos = Array.isArray(d.videos) ? d.videos.filter((u: unknown) => typeof u === 'string') : []
  const hiddenSet = new Set<string>(Array.isArray(listing?.hiddenMedia) ? listing!.hiddenMedia : [])
  const hiddenCount = [...images, ...videos].filter((u: string) => hiddenSet.has(u)).length
  const amenityEntries = useMemo(() => {
    if (!d.amenities || typeof d.amenities !== 'object') return [] as [string, string[]][]
    return Object.entries(d.amenities as Record<string, string[]>).filter(([, list]) => Array.isArray(list) && list.length)
  }, [d.amenities])

  const locationEntries = useMemo(() => {
    if (!d.locationAdvantages || typeof d.locationAdvantages !== 'object') return [] as [string, string][]
    return Object.entries(d.locationAdvantages as Record<string, string>).filter(([, v]) => typeof v === 'string' && v.trim())
  }, [d.locationAdvantages])

  if (isPending) {
    return (
      <Box sx={{ p: { xs: 1, sm: 2 } }}>
        <PageSkeleton />
      </Box>
    )
  }

  if (error || !listing) {
    return (
      <Box sx={{ p: { xs: 1, sm: 2 } }}>
        <PageHeader
          title="Listing detail"
          crumbs={[{ label: 'Listings', to: '/listings' }, { label: 'Listing detail' }]}
        />
        <Paper sx={{ borderRadius: '12px' }}>
          <EmptyState
            title="Listing not found"
            description="Unable to load this listing. It may have been deleted."
            actionLabel="Back to listings"
            onAction={() => navigate('/listings')}
          />
        </Paper>
      </Box>
    )
  }

  const onStartEdit = () => {
    setForm(toForm(listing))
    setEditBaseline(JSON.stringify(toForm(listing)))
    setFormError('')
    setEditing(true)
    setExpanded(['overview', 'owner', 'basic', 'config', 'location', 'highlights', 'media', 'description'])
  }

  const exitEdit = () => {
    setForm(toForm(listing))
    setFormError('')
    setEditBaseline(null)
    setEditing(false)
  }

  // Cancel closes straight away when nothing changed, otherwise asks before throwing edits away.
  const onCancelEdit = () => {
    if (dirty) setDiscardOpen(true)
    else exitEdit()
  }

  const validForm = () => {
    if (!form) return false
    if (!form.city.trim()) {
      setFormError('City is required.')
      setExpanded((cur) => (cur.includes('basic') ? cur : [...cur, 'basic']))
      return false
    }
    if (!form.email.trim()) {
      setFormError('Owner email is required.')
      setExpanded((cur) => (cur.includes('owner') ? cur : [...cur, 'owner']))
      return false
    }
    const images = textToUrls(form.imagesText)
    if (!images.length || images.every((u) => form.hiddenMedia.includes(u))) {
      setFormError(images.length ? 'Keep at least one photo visible on the website.' : 'Keep at least one photo.')
      setExpanded((cur) => (cur.includes('media') ? cur : [...cur, 'media']))
      return false
    }
    return true
  }

  const onSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!dirty) return
    if (!form || !validForm()) return
    saveMut.mutate(formToPayload(form))
  }

  const onSaveAccept = () => {
    if (!form || !validForm()) return
    saveAcceptMut.mutate(formToPayload(form))
  }

  const isLiveish = ['approved', 'sold', 'rented'].includes(listing.status)
  const allActions = statusActions(listing.status as ListingStatus, listing.listingType, !!listing.approvedAt)
  const primaryAction = allActions[0]
  const moreActions = allActions.slice(1)

  const accordionSx = {
    borderRadius: '12px !important',
    border: '1px solid',
    borderColor: 'divider',
    boxShadow: 'none',
    mb: 1.5,
    '&.Mui-expanded': { mt: 0, mb: 1.5 },
    '&:before': { display: 'none' },
    overflow: 'hidden',
    '& .MuiAccordionSummary-root': { px: { xs: 2, sm: 2.5 }, minHeight: 56 },
    '& .MuiAccordionSummary-content': { my: 1.5 },
    '& .MuiAccordionDetails-root': { px: { xs: 2, sm: 2.5 }, pt: editing ? 1 : 0, pb: { xs: 2, sm: 2.5 } },
  }

  return (
    <Box sx={{ p: { xs: 1, sm: 2 }, pb: editing ? 3 : 6 }} component="form" ref={formRef} onSubmit={onSave}>
      <PageHeader
        title={d.oneLineDescription || listing.title || 'Listing detail'}
        description={listing.title}
        crumbs={[{ label: 'Listings', to: '/listings' }, { label: 'Listing detail' }]}
        actions={
          <Button startIcon={<ArrowBack />} onClick={() => navigate('/listings')} sx={{ minHeight: 40 }}>
            Back to listings
          </Button>
        }
      />

      <Paper
        elevation={0}
        sx={{
          mb: 2,
          p: { xs: 1.5, sm: 2 },
          borderRadius: '12px',
          border: '1px solid',
          borderColor: editing ? tokens.gold : 'divider',
          bgcolor: editing ? tokens.goldSoft : 'background.paper',
          display: 'flex',
          flexDirection: { xs: 'column', lg: 'row' },
          alignItems: { xs: 'stretch', lg: 'center' },
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
          <StatusChip status={listing.status} />
          <Chip size="small" variant="outlined" label={listing.listingType || '-'} />
          {listing.bhk && <Chip size="small" variant="outlined" label={listing.bhk} />}
          <Chip size="small" variant="outlined" label={formatPrice(listing.priceValue)} />
          {isFetching && <CircularProgress size={14} sx={{ ml: 0.5 }} aria-label="Refreshing" />}
          {editing && (
            <Typography variant="body2" sx={{ color: tokens.goldText, fontWeight: 600, ml: { xs: 0, sm: 1 }, width: { xs: '100%', sm: 'auto' } }}>
              Editing. Nothing changes until you save.
            </Typography>
          )}
        </Stack>

        {!editing && (
          <Box
            sx={{
              // Buttons wrap to the next line instead of overlapping on narrow screens.
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1,
              alignItems: 'center',
              justifyContent: { xs: 'stretch', lg: 'flex-end' },
              '& > .MuiButton-root': {
                minHeight: 44,
                whiteSpace: 'nowrap',
                flex: { xs: '1 1 calc(50% - 4px)', sm: '0 0 auto' },
              },
            }}
          >
            {primaryAction && (
              <Button
                color={primaryAction.color}
                variant="contained"
                startIcon={statusMut.isPending ? <CircularProgress size={16} color="inherit" /> : <CheckCircleOutline />}
                disabled={statusMut.isPending}
                onClick={() => runAction(primaryAction)}
                sx={{ flexBasis: { xs: '100% !important', sm: 'auto !important' } }}
              >
                {primaryAction.label}
              </Button>
            )}
            <Button variant="outlined" startIcon={<EditOutlined />} onClick={onStartEdit}>
              {isLiveish ? (
                'Edit listing'
              ) : (
                <>
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Edit before accepting</Box>
                  <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>Edit details</Box>
                </>
              )}
            </Button>
            {moreActions.length > 0 && (
              <Button
                variant="outlined"
                endIcon={<ExpandMore />}
                aria-haspopup="menu"
                onClick={(e) => setStatusMenu(e.currentTarget)}
                disabled={statusMut.isPending}
              >
                Change status
              </Button>
            )}
            <Button
              color="error"
              variant="text"
              startIcon={<DeleteOutline />}
              disabled={deleteMut.isPending}
              onClick={() => setPendingDelete(listing)}
              sx={{ flexBasis: { xs: moreActions.length > 0 ? '100% !important' : undefined, sm: 'auto !important' } }}
            >
              Delete
            </Button>
            <Menu
              anchorEl={statusMenu}
              open={!!statusMenu}
              onClose={() => setStatusMenu(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{ paper: { sx: { mt: 0.75, minWidth: 320, maxWidth: 380 } } }}
            >
              {moreActions.map((action) => (
                <MenuItem key={action.to} onClick={() => runAction(action)} sx={{ alignItems: 'flex-start', py: 1.25, whiteSpace: 'normal' }}>
                  <Box sx={{ width: '100%' }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: action.color === 'error' ? tokens.dangerText : tokens.text }}>
                        {action.label}
                      </Typography>
                      <StatusChip status={action.to} />
                    </Stack>
                    <Typography variant="caption" sx={{ color: tokens.textMuted, lineHeight: 1.4, display: 'block', mt: 0.25 }}>
                      {action.help}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Menu>
          </Box>
        )}
      </Paper>

      {formError && (
        <Alert severity="error" sx={{ mb: 2 }} role="alert">
          {formError}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 1.5 }}>
        <Grid item xs={12} md={5}>
          <Paper
            elevation={0}
            sx={{ height: '100%', borderRadius: '12px', overflow: 'hidden', border: '1px solid', borderColor: 'divider', bgcolor: tokens.panelAlt }}
          >
            {listing.coverImage ? (
              <Box
                component="button"
                type="button"
                onClick={() => {
                  const coverIndex = images.findIndex((url: string) => url === listing.coverImage)
                  setMediaPreview({ kind: 'image', index: Math.max(0, coverIndex) })
                }}
                aria-label="Preview cover photo"
                sx={{
                  position: 'relative',
                  display: 'block',
                  width: '100%',
                  height: '100%',
                  minHeight: { xs: 220, sm: 280 },
                  p: 0,
                  border: 0,
                  bgcolor: tokens.black,
                  overflow: 'hidden',
                  cursor: 'pointer',
                  '&:focus-visible': { outline: `2px solid ${tokens.gold}`, outlineOffset: -2 },
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    position: 'absolute',
                    inset: '-24px',
                    backgroundImage: `url("${listing.coverImage}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(22px) brightness(0.45)',
                  }}
                />
                <Box
                  component="img"
                  src={listing.coverImage}
                  alt={listing.title || 'Listing cover'}
                  sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    left: 12,
                    bottom: 12,
                    px: 1.25,
                    py: 0.5,
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    bgcolor: 'rgba(12,14,18,0.78)',
                    color: tokens.text,
                  }}
                >
                  Cover · {images.length} photo{images.length === 1 ? '' : 's'}
                  {videos.length ? ` · ${videos.length} video${videos.length === 1 ? '' : 's'}` : ''}
                </Box>
              </Box>
            ) : (
              <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 220, color: tokens.textMuted }}>
                <Typography variant="body2">No cover photo</Typography>
              </Stack>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={7}>
          <Paper
            elevation={0}
            sx={{ height: '100%', p: { xs: 2, sm: 2.5 }, borderRadius: '12px', border: '1px solid', borderColor: 'divider' }}
          >
            <SectionTitle>Overview</SectionTitle>
            <Box sx={{ mt: 1 }}>
                <Grid container columnSpacing={2} rowSpacing={1}>
                  <Grid item xs={6} sm={4} md={6} lg={3}><FieldRow label="Status" value={statusLabel(listing.status)} /></Grid>
                  <Grid item xs={6} sm={4} md={6} lg={3}><FieldRow label="Views" value={listing.views ?? 0} /></Grid>
                  <Grid item xs={6} sm={4} md={6} lg={3}><FieldRow label="Enquiries" value={listing.enquiryCount ?? listing.enquiries?.length ?? 0} /></Grid>
                  <Grid item xs={6} sm={4} md={6} lg={3}><FieldRow label="Created" value={formatDate(listing.createdAt)} placeholder="Not yet" /></Grid>
                  <Grid item xs={6} sm={4} md={6} lg={3}><FieldRow label="Updated" value={formatDate(listing.updatedAt)} placeholder="Not yet" /></Grid>
                  <Grid item xs={6} sm={4} md={6} lg={3}><FieldRow label="Reviewed" value={formatDate(listing.reviewedAt)} placeholder="Not yet" /></Grid>
                  <Grid item xs={6} sm={4} md={6} lg={3}><FieldRow label="Went live" value={formatDate(listing.approvedAt)} placeholder="Not yet" /></Grid>
                  {listing.rejectionReason && (
                    <Grid item xs={12}>
                      <Box
                        sx={{
                          mt: 0.5,
                          p: 1.5,
                          borderRadius: '10px',
                          border: `1px solid ${tokens.warning}`,
                          bgcolor: tokens.warningSoft,
                        }}
                      >
                        <Typography variant="caption" sx={{ display: 'block', mb: 0.5, color: tokens.warningText, fontWeight: 700, letterSpacing: 0.2 }}>
                          {listing.status === 'changes_requested' ? 'Changes the owner was asked to make' : 'Note sent to the owner'}
                        </Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{listing.rejectionReason}</Typography>
                      </Box>
                    </Grid>
                  )}
                  <Grid item xs={12}>
                    {listing.slug ? (
                      <Link
                        href={`https://www.rajivwilliams.com/realty/listings/${listing.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        underline="hover"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, minHeight: 44 }}
                      >
                        Open public page <OpenInNew sx={{ fontSize: 16 }} />
                      </Link>
                    ) : (
                      <FieldRow label="Public page" value="Not published yet" />
                    )}
                  </Grid>
                </Grid>
            </Box>
          </Paper>
        </Grid>
      </Grid>


      <Accordion expanded={expanded.includes('owner')} onChange={() => toggleSection('owner')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Owner and contact</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {editing && form ? (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Owner name"
                  value={form.ownerName}
                  onChange={(e) => setField('ownerName', e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  label="Email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Mobile"
                  value={form.mobile}
                  onChange={(e) => setField('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))}
                  helperText="10 digit mobile"
                />
              </Grid>
            </Grid>
          ) : (
            <Grid container columnSpacing={2} rowSpacing={1.5}>
              <Grid item xs={12} sm={4}><FieldRow label="Owner name" value={listing.ownerName} /></Grid>
              <Grid item xs={12} sm={4}><FieldRow label="Email" value={listing.email} /></Grid>
              <Grid item xs={12} sm={4}><FieldRow label="Mobile" value={listing.mobile} /></Grid>
            </Grid>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('basic')} onChange={() => toggleSection('basic')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Basic details</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {editing && form ? (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="listing-city-label">City</InputLabel>
                  <Select
                    labelId="listing-city-label"
                    label="City"
                    value={form.city}
                    onChange={(e) => setField('city', e.target.value)}
                  >
                    {CITY_OPTIONS.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                    {form.city && !CITY_OPTIONS.includes(form.city) && (
                      <MenuItem value={form.city}>{form.city}</MenuItem>
                    )}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="listing-type-label">Listing type</InputLabel>
                  <Select
                    labelId="listing-type-label"
                    label="Listing type"
                    value={form.listingType}
                    onChange={(e) => setField('listingType', e.target.value)}
                  >
                    {LISTING_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Locality" value={form.locality} onChange={(e) => setField('locality', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="property-type-label">Property type</InputLabel>
                  <Select
                    labelId="property-type-label"
                    label="Property type"
                    value={form.propertyType}
                    onChange={(e) => setField('propertyType', e.target.value)}
                  >
                    <MenuItem value="">-</MenuItem>
                    {PROPERTY_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="building-type-label">Building type</InputLabel>
                  <Select
                    labelId="building-type-label"
                    label="Building type"
                    value={form.buildingType}
                    onChange={(e) => setField('buildingType', e.target.value)}
                  >
                    <MenuItem value="">-</MenuItem>
                    {BUILDING_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="bhk-label">BHK</InputLabel>
                  <Select labelId="bhk-label" label="BHK" value={form.bhk} onChange={(e) => setField('bhk', e.target.value)}>
                    <MenuItem value="">-</MenuItem>
                    {BHK_OPTIONS.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Price" value={form.price} onChange={(e) => setField('price', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="price-type-label">Price type</InputLabel>
                  <Select
                    labelId="price-type-label"
                    label="Price type"
                    value={form.priceType}
                    onChange={(e) => setField('priceType', e.target.value)}
                  >
                    <MenuItem value="">-</MenuItem>
                    {PRICE_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth label="Area size" value={form.areaSize} onChange={(e) => setField('areaSize', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth>
                  <InputLabel id="area-type-label">Area type</InputLabel>
                  <Select
                    labelId="area-type-label"
                    label="Area type"
                    value={form.areaType}
                    onChange={(e) => setField('areaType', e.target.value)}
                  >
                    <MenuItem value="">-</MenuItem>
                    {AREA_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth>
                  <InputLabel id="area-unit-label">Area unit</InputLabel>
                  <Select
                    labelId="area-unit-label"
                    label="Area unit"
                    value={form.areaUnit}
                    onChange={(e) => setField('areaUnit', e.target.value)}
                  >
                    <MenuItem value="">-</MenuItem>
                    {AREA_UNITS.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Project name" value={form.projectName} onChange={(e) => setField('projectName', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="RERA number" value={form.reraNumber} onChange={(e) => setField('reraNumber', e.target.value)} />
              </Grid>
            </Grid>
          ) : (
            <Grid container columnSpacing={2} rowSpacing={1.5}>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="City" value={listing.city} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Listing type" value={listing.listingType} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Locality" value={listing.locality || d.locality} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Property type" value={listing.propertyType || (Array.isArray(d.propertyTypes) ? d.propertyTypes.join(', ') : '')} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Building type" value={d.buildingType} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="BHK" value={listing.bhk || d.bhk} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Price" value={d.price ? String(d.price) : formatPrice(listing.priceValue)} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Price type" value={d.priceType} /></Grid>
              <Grid item xs={6} sm={4} md={3}>
                <FieldRow
                  label="Area"
                  value={[d.areaSize, d.areaUnit, d.areaType].filter(Boolean).join(' ') || '-'}
                />
              </Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Project name" value={d.projectName} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="RERA number" value={d.reraNumber} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Additional spaces" value={joinList(d.additionalSpaces)} /></Grid>
            </Grid>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('config')} onChange={() => toggleSection('config')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Configuration</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {editing && form ? (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="possession-label">Possession</InputLabel>
                  <Select labelId="possession-label" label="Possession" value={form.possessionStatus} onChange={(e) => setField('possessionStatus', e.target.value)}>
                    <MenuItem value="">-</MenuItem>
                    {POSSESSION.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Property age" value={form.propertyAge} onChange={(e) => setField('propertyAge', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Possession date" value={form.possessionDate} onChange={(e) => setField('possessionDate', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Bathrooms" value={form.bathrooms} onChange={(e) => setField('bathrooms', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Covered parking" value={form.coveredParking} onChange={(e) => setField('coveredParking', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Open parking" value={form.openParking} onChange={(e) => setField('openParking', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Balcony" value={form.balcony} onChange={(e) => setField('balcony', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="furnish-label">Furnishing</InputLabel>
                  <Select labelId="furnish-label" label="Furnishing" value={form.furnishingStatus} onChange={(e) => setField('furnishingStatus', e.target.value)}>
                    <MenuItem value="">-</MenuItem>
                    {FURNISHING.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="power-label">Power backup</InputLabel>
                  <Select labelId="power-label" label="Power backup" value={form.powerBackup} onChange={(e) => setField('powerBackup', e.target.value)}>
                    <MenuItem value="">-</MenuItem>
                    {POWER.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="txn-label">Transaction</InputLabel>
                  <Select labelId="txn-label" label="Transaction" value={form.transactionType} onChange={(e) => setField('transactionType', e.target.value)}>
                    <MenuItem value="">-</MenuItem>
                    {TRANSACTION.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="own-label">Ownership</InputLabel>
                  <Select labelId="own-label" label="Ownership" value={form.ownershipType} onChange={(e) => setField('ownershipType', e.target.value)}>
                    <MenuItem value="">-</MenuItem>
                    {OWNERSHIP.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Flooring" value={form.flooring} onChange={(e) => setField('flooring', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Additional spaces"
                  value={form.additionalSpaces}
                  onChange={(e) => setField('additionalSpaces', e.target.value)}
                  helperText="Comma separated"
                />
              </Grid>
            </Grid>
          ) : (
            <Grid container columnSpacing={2} rowSpacing={1.5}>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Possession" value={d.possessionStatus} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Property age" value={d.propertyAge} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Possession date" value={d.possessionDate} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Bathrooms" value={d.bathrooms} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Covered parking" value={d.coveredParking} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Open parking" value={d.openParking} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Balcony" value={d.balcony} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Furnishing" value={d.furnishingStatus} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Power backup" value={d.powerBackup} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Transaction" value={d.transactionType} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Ownership" value={d.ownershipType} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Flooring" value={d.flooring} /></Grid>
            </Grid>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('location')} onChange={() => toggleSection('location')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Location and unit</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {editing && form ? (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Tower" value={form.tower} onChange={(e) => setField('tower', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Unit no" value={form.unitNo} onChange={(e) => setField('unitNo', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControlLabel
                  control={<Switch checked={form.keepPrivate} onChange={(e) => setField('keepPrivate', e.target.checked)} />}
                  label="Keep tower / unit private on public page"
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Facing" value={form.facing} onChange={(e) => setField('facing', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="View" value={form.view} onChange={(e) => setField('view', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Floor number" value={form.floorNumber} onChange={(e) => setField('floorNumber', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField fullWidth label="Total floors" value={form.totalFloors} onChange={(e) => setField('totalFloors', e.target.value)} />
              </Grid>
              <Grid item xs={6} sm={4} md={3}>
                <TextField fullWidth label="Road width" value={form.roadWidth} onChange={(e) => setField('roadWidth', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FormControl fullWidth>
                  <InputLabel id="road-unit-label">Road width unit</InputLabel>
                  <Select
                    labelId="road-unit-label"
                    label="Road width unit"
                    value={form.roadWidthUnit}
                    onChange={(e) => setField('roadWidthUnit', e.target.value)}
                  >
                    <MenuItem value="">-</MenuItem>
                    {ROAD_UNITS.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  minRows={3}
                  label="Nearby advantages"
                  value={form.locationAdvantagesText}
                  onChange={(e) => setField('locationAdvantagesText', e.target.value)}
                  helperText="One per line as key: distance (example: schools: 1-3 km)"
                />
              </Grid>
            </Grid>
          ) : (
            <Grid container columnSpacing={2} rowSpacing={1.5}>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Tower" value={d.tower} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Unit no" value={d.unitNo} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Keep private" value={d.keepPrivate ? 'Yes' : 'No'} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Facing" value={d.facing} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="View" value={d.view} /></Grid>
              <Grid item xs={6} sm={4} md={3}><FieldRow label="Floor" value={[d.floorNumber, d.totalFloors ? `of ${d.totalFloors}` : ''].filter(Boolean).join(' ')} /></Grid>
              <Grid item xs={12} sm={6} md={4}>
                <FieldRow label="Road width" value={[d.roadWidth, d.roadWidthUnit].filter(Boolean).join(' ')} />
              </Grid>
              <Grid item xs={12}>
                <FieldRow
                  label="Nearby"
                  value={locationEntries.length ? locationEntries.map(([k, v]) => `${k}: ${v}`).join('\n') : '-'}
                />
              </Grid>
            </Grid>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('highlights')} onChange={() => toggleSection('highlights')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Highlights and amenities</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {editing && form ? (
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Property highlights"
                  value={form.propertyHighlights}
                  onChange={(e) => setField('propertyHighlights', e.target.value)}
                  helperText="Comma separated"
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Price advantages"
                  value={form.priceAdvantages}
                  onChange={(e) => setField('priceAdvantages', e.target.value)}
                  helperText="Comma separated"
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Honest disclosures"
                  value={form.negativeHighlights}
                  onChange={(e) => setField('negativeHighlights', e.target.value)}
                  helperText="Comma separated"
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  minRows={2}
                  label="Disclosure note"
                  value={form.negativeNote}
                  onChange={(e) => setField('negativeNote', e.target.value)}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  minRows={4}
                  label="Amenities"
                  value={form.amenitiesText}
                  onChange={(e) => setField('amenitiesText', e.target.value)}
                  helperText="One per line as group: item (example: sports: Gym)"
                />
              </Grid>
            </Grid>
          ) : (
            <Stack spacing={2.5}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
                  columnGap: 3,
                  rowGap: 2.5,
                }}
              >
                <ListField label="Property highlights" items={d.propertyHighlights} />
                <ListField label="Price advantages" items={d.priceAdvantages} />
                <ListField label="Honest disclosures" items={d.negativeHighlights} tone="warning" />
              </Box>
              {!isEmptyValue(d.negativeNote) && <FieldRow label="Disclosure note" value={d.negativeNote} />}
              <Divider />
              <Box>
                <Typography variant="caption" sx={{ display: 'block', mb: 1, color: tokens.textMuted, letterSpacing: 0.2 }}>
                  Amenities
                </Typography>
                {amenityEntries.length === 0 ? (
                  <Typography variant="body2" sx={{ color: tokens.textMuted, opacity: 0.6 }}>Not added</Typography>
                ) : (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
                      gap: 2,
                    }}
                  >
                    {amenityEntries.map(([group, list]) => (
                      <Box key={group}>
                        <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'capitalize', mb: 0.75 }}>{group}</Typography>
                        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
                          {list.map((item) => <Chip key={`${group}-${item}`} size="small" label={item} variant="outlined" />)}
                        </Stack>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            </Stack>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('media')} onChange={() => toggleSection('media')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Media</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {editing && form ? (
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <MediaEditor
                  title="Photos"
                  helper="Drag to reorder. The first visible photo is the cover. The eye hides a photo from the website without deleting it."
                  accept="image/*"
                  value={form.imagesText}
                  onChange={(v) => setField('imagesText', v)}
                  hidden={form.hiddenMedia}
                  onHiddenChange={(next) => setField('hiddenMedia', next)}
                  upload={(files) => uploadAdminListingMedia(id as string, files)}
                  kind="image"
                />
              </Grid>
              <Grid item xs={12}>
                <MediaEditor
                  title="Videos"
                  helper="Drag to reorder. The eye hides a video from the website without deleting it."
                  accept="video/*"
                  value={form.videosText}
                  onChange={(v) => setField('videosText', v)}
                  hidden={form.hiddenMedia}
                  onHiddenChange={(next) => setField('hiddenMedia', next)}
                  upload={(files) => uploadAdminListingMedia(id as string, files)}
                  kind="video"
                />
              </Grid>
            </Grid>
          ) : (
            <Stack spacing={2}>
              <Typography variant="caption" sx={{ color: tokens.textMuted }}>
                Photos ({images.length}){hiddenCount ? ` · ${hiddenCount} hidden from the website` : ''}{videos.length === 0 ? ' · no videos' : ''} · click a photo to see it full size
              </Typography>
              {images.length === 0 && (
                <Typography variant="body2" sx={{ color: tokens.textMuted, opacity: 0.6 }}>No photos</Typography>
              )}
              <Box
                sx={{
                  display: images.length ? 'grid' : 'none',
                  gridTemplateColumns: {
                    xs: 'repeat(2, minmax(0, 1fr))',
                    sm: 'repeat(3, minmax(0, 1fr))',
                    md: 'repeat(4, minmax(0, 1fr))',
                    lg: 'repeat(5, minmax(0, 1fr))',
                  },
                  gap: { xs: 1.25, sm: 1.5 },
                }}
              >
                {images.map((url: string, index: number) => (
                  <Box
                    key={url}
                    component="button"
                    type="button"
                    onClick={() => setMediaPreview({ kind: 'image', index })}
                    aria-label={`Preview photo ${index + 1}`}
                    sx={{
                      position: 'relative',
                      p: 0,
                      border: '1px solid',
                      borderStyle: hiddenSet.has(url) ? 'dashed' : 'solid',
                      borderColor: url === listing.coverImage ? tokens.gold : 'divider',
                      borderRadius: 2,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      bgcolor: tokens.panelAlt,
                      width: '100%',
                      aspectRatio: '4 / 3',
                      display: 'block',
                      '&:hover .media-preview-hint, &:focus-visible .media-preview-hint': { opacity: 1 },
                      '&:focus-visible': { outline: `2px solid ${tokens.gold}`, outlineOffset: 2 },
                    }}
                  >
                    <Box
                      component="img"
                      src={url}
                      alt={`Listing photo ${index + 1}`}
                      sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...(hiddenSet.has(url) ? hiddenMediaSx : {}) }}
                    />
                    {hiddenSet.has(url) && <HiddenTag />}
                    {url === listing.coverImage && (
                      <Box
                        sx={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          px: 1,
                          py: 0.25,
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700,
                          bgcolor: tokens.gold,
                          color: tokens.black,
                          zIndex: 1,
                        }}
                      >
                        Cover
                      </Box>
                    )}
                    <Box
                      className="media-preview-hint"
                      sx={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: 'rgba(12,14,18,0.55)',
                        color: tokens.text,
                        opacity: 0,
                        transition: 'opacity 160ms ease',
                      }}
                    >
                      <ZoomIn aria-hidden="true" />
                    </Box>
                  </Box>
                ))}
              </Box>
              {videos.length > 0 && <Divider />}
              {videos.length > 0 && (
                <Typography variant="caption" sx={{ color: tokens.textMuted }}>
                  Videos ({videos.length})
                </Typography>
              )}
              {videos.length === 0 ? null : (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
                  {videos.map((url: string, index: number) => (
                    <Paper key={url} variant="outlined" sx={{ p: 1.5, borderRadius: 2, position: 'relative', borderStyle: hiddenSet.has(url) ? 'dashed' : 'solid' }}>
                      {hiddenSet.has(url) && <HiddenTag />}
                      <Box
                        component="video"
                        src={url}
                        controls
                        preload="metadata"
                        sx={{
                          ...(hiddenSet.has(url) ? hiddenMediaSx : {}),
                          width: '100%',
                          aspectRatio: '16 / 9',
                          objectFit: 'contain',
                          borderRadius: 1.5,
                          bgcolor: tokens.black,
                          display: 'block',
                        }}
                      />
                      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }} alignItems="center">
                        <Button
                          size="small"
                          startIcon={<PlayCircleOutline />}
                          onClick={() => setMediaPreview({ kind: 'video', index })}
                          sx={{ minHeight: 40 }}
                        >
                          Full preview
                        </Button>
                        <Link href={url} target="_blank" rel="noreferrer" underline="hover" sx={{ fontSize: 13, wordBreak: 'break-all' }}>
                          Open file <OpenInNew sx={{ fontSize: 14, ml: 0.5, verticalAlign: 'middle' }} />
                        </Link>
                      </Stack>
                    </Paper>
                  ))}
                </Box>
              )}
            </Stack>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('description')} onChange={() => toggleSection('description')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Description</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {editing && form ? (
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="One-line description"
                  value={form.oneLineDescription}
                  onChange={(e) => setField('oneLineDescription', e.target.value)}
                  inputProps={{ maxLength: 200 }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  minRows={5}
                  label="Full description"
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                />
              </Grid>
            </Grid>
          ) : (
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="caption" sx={{ display: 'block', mb: 0.5, color: tokens.textMuted, letterSpacing: 0.2 }}>
                  Headline
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.45, color: isEmptyValue(d.oneLineDescription) ? tokens.textMuted : tokens.text }}>
                  {isEmptyValue(d.oneLineDescription) ? 'Not added' : d.oneLineDescription}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ display: 'block', mb: 0.75, color: tokens.textMuted, letterSpacing: 0.2 }}>
                  Full description
                </Typography>
                <RichText text={d.description} />
              </Box>
            </Stack>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('consents')} onChange={() => toggleSection('consents')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Publish permissions and commission</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2.5}>
            <Box>
            <Grid container columnSpacing={2} rowSpacing={1.5}>
              <Grid item xs={12} sm={6} md={3}>
                <FieldRow
                  label="Fee terms"
                  value={listing.commissionAccepted ? `Accepted ${formatDate(listing.commissionAcceptedAt)}` : 'Not recorded'}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}><FieldRow label="Fee terms version" value={listing.commissionTermsVersion} /></Grid>
              <Grid item xs={12} sm={6} md={3}>
                <FieldRow
                  label="Permissions accepted"
                  value={listing.listingConsentsAcceptedAt ? formatDate(listing.listingConsentsAcceptedAt) : 'Not recorded'}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}><FieldRow label="Permissions version" value={listing.listingConsentsVersion} /></Grid>
              <Grid item xs={12}><FieldRow label="Fee terms the owner ticked" value={listing.commissionTermsText} /></Grid>
            </Grid>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ display: 'block', mb: 1, color: tokens.textMuted, letterSpacing: 0.2 }}>
                Permissions the owner ticked
              </Typography>
              {Array.isArray(listing.listingConsentsText) && listing.listingConsentsText.length > 0 ? (
                <Stack spacing={1}>
                  {listing.listingConsentsText.map((line) => (
                    <Stack key={line} direction="row" spacing={1} alignItems="flex-start">
                      <CheckCircleOutline sx={{ fontSize: 18, mt: '1px', color: tokens.successText }} />
                      <Typography variant="body2">{line}</Typography>
                    </Stack>
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2" sx={{ color: tokens.textMuted, opacity: 0.6 }}>Not recorded</Typography>
              )}
            </Box>
          </Stack>
        </AccordionDetails>
      </Accordion>

      <Accordion expanded={expanded.includes('enquiries')} onChange={() => toggleSection('enquiries')} sx={accordionSx}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <SectionTitle>Enquiries ({listing.enquiries?.length || 0})</SectionTitle>
        </AccordionSummary>
        <AccordionDetails>
          {!listing.enquiries?.length ? (
            <Typography variant="body2" color="text.secondary">No enquiries yet. Desk-only, not sent to the lister.</Typography>
          ) : (
            <Stack spacing={1.5}>
              {listing.enquiries.map((e) => (
                <Paper key={e._id} variant="outlined" sx={{ p: 1.75, borderRadius: 2 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {e.name} · {e.email}{e.phone ? ` · ${e.phone}` : ''}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatDate(e.createdAt)} · desk only
                  </Typography>
                  {e.message && <Typography variant="body2" sx={{ mt: 0.75 }}>{e.message}</Typography>}
                </Paper>
              ))}
            </Stack>
          )}
        </AccordionDetails>
      </Accordion>

      {editing && scrollArea && (
        // Fragment wrapper: MUI Box prop types do not accept a bare portal as a child.
        <>{createPortal(
        <Box
          sx={{
            position: 'sticky',
            // The scroll area has 14px (mobile) / 20px (desktop) padding. Cancel it so the bar
            // runs edge to edge and sits on the bottom edge, like a standard form footer.
            bottom: { xs: '-14px', md: '-20px' },
            mx: { xs: '-14px', md: '-20px' },
            mb: { xs: '-14px', md: '-20px' },
            zIndex: 5,
            bgcolor: tokens.panel,
            borderTop: `1px solid ${tokens.borderStrong}`,
            boxShadow: '0 -8px 24px rgba(0,0,0,0.35)',
          }}
        >
          <Box
            sx={{
              // Full width like the form, same side padding so the buttons line up with the cards above.
              // Scroll-area padding (14 / 20px) + form padding (8 / 16px), so edges match the cards exactly.
              px: { xs: '22px', sm: '30px', md: '36px' },
              py: 1.5,
              pb: { xs: 'calc(12px + env(safe-area-inset-bottom))', sm: 1.5 },
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: { xs: 'stretch', sm: 'center' },
              justifyContent: 'space-between',
              gap: 1.5,
              '& .MuiButton-root': { whiteSpace: 'nowrap', minHeight: 44 },
            }}
          >
            {dirty ? (
              <Stack direction="row" spacing={1} alignItems="center" sx={{ display: { xs: 'none', sm: 'flex' } }}>
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: tokens.warning, flexShrink: 0 }} />
                <Typography variant="body2" sx={{ color: tokens.warningText, fontWeight: 600 }}>
                  Unsaved changes
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', lg: 'block' } }}>
                  {isLiveish ? `· Saving keeps it ${statusLabel(listing.status)}.` : '· Save keeps it waiting. Save and accept puts it live.'}
                </Typography>
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                No changes yet
              </Typography>
            )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr 1fr', sm: `repeat(${!isLiveish ? 3 : 2}, auto)` },
                gap: 1,
                ml: { sm: 'auto' },
              }}
            >
              <Button variant="outlined" onClick={onCancelEdit} disabled={saveMut.isPending || saveAcceptMut.isPending}>
                Cancel
              </Button>
              <Button
                variant={isLiveish ? 'contained' : 'outlined'}
                startIcon={saveMut.isPending ? <CircularProgress size={16} color="inherit" /> : <SaveOutlined />}
                disabled={!dirty || saveMut.isPending || saveAcceptMut.isPending}
                onClick={() => formRef.current?.requestSubmit()}
              >
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Save changes</Box>
                <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>Save</Box>
              </Button>
              {!isLiveish && (
                <Button
                  color="success"
                  variant="contained"
                  startIcon={saveAcceptMut.isPending ? <CircularProgress size={16} color="inherit" /> : <CheckCircleOutline />}
                  disabled={saveMut.isPending || saveAcceptMut.isPending}
                  onClick={onSaveAccept}
                  sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
                >
                  Save and accept
                </Button>
              )}
            </Box>
          </Box>
        </Box>,
        scrollArea,
      )}</>
      )}

      <Dialog
        open={!!mediaPreview}
        onClose={() => setMediaPreview(null)}
        maxWidth="lg"
        fullWidth
        aria-label="Media preview"
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pr: 1 }}>
          <Typography variant="h6" component="span">
            {mediaPreview?.kind === 'video'
              ? `Video ${(mediaPreview?.index ?? 0) + 1} of ${videos.length}`
              : `Photo ${(mediaPreview?.index ?? 0) + 1} of ${images.length}`}
          </Typography>
          <IconButton aria-label="Close preview" onClick={() => setMediaPreview(null)}>
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ bgcolor: tokens.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 360 }}>
          {mediaPreview?.kind === 'image' && images[mediaPreview.index] && (
            <Box
              component="img"
              src={images[mediaPreview.index]}
              alt={`Listing photo ${(mediaPreview.index ?? 0) + 1}`}
              sx={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 1 }}
            />
          )}
          {mediaPreview?.kind === 'video' && videos[mediaPreview.index] && (
            <Box
              component="video"
              src={videos[mediaPreview.index]}
              controls
              autoPlay
              sx={{ width: '100%', maxHeight: '70vh', borderRadius: 1, bgcolor: tokens.black }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 2 }}>
          <Button
            startIcon={<ChevronLeft />}
            disabled={
              !mediaPreview
              || mediaPreview.index <= 0
            }
            onClick={() =>
              setMediaPreview((cur) => (cur ? { ...cur, index: Math.max(0, cur.index - 1) } : cur))
            }
          >
            Previous
          </Button>
          <Button
            endIcon={<ChevronRight />}
            disabled={
              !mediaPreview
              || mediaPreview.index >= (mediaPreview.kind === 'image' ? images.length : videos.length) - 1
            }
            onClick={() =>
              setMediaPreview((cur) => {
                if (!cur) return cur
                const max = cur.kind === 'image' ? images.length - 1 : videos.length - 1
                return { ...cur, index: Math.min(max, cur.index + 1) }
              })
            }
          >
            Next
          </Button>
        </DialogActions>
      </Dialog>

      <StatusNoteDialog
        action={noteAction}
        loading={statusMut.isPending}
        onClose={() => setNoteAction(null)}
        onConfirm={(note) => noteAction && statusMut.mutate({ to: noteAction.to, note })}
      />

      <ConfirmDialog
        open={discardOpen || blocker.state === 'blocked'}
        title="Discard your changes?"
        description="You have edits that are not saved. If you leave now they will be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard changes"
        tone="danger"
        onConfirm={() => {
          setDiscardOpen(false)
          if (blocker.state === 'blocked') {
            setEditBaseline(null)
            setEditing(false)
            blocker.proceed()
          } else {
            exitEdit()
          }
        }}
        onClose={() => {
          setDiscardOpen(false)
          if (blocker.state === 'blocked') blocker.reset()
        }}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this listing?"
        description={`"${listing?.title || 'This listing'}" and all its photos and videos will be removed for good. This cannot be undone.`}
        confirmText="DELETE"
        confirmLabel="Delete listing"
        tone="danger"
        loading={deleteMut.isPending}
        onConfirm={() => {
          setPendingDelete(null)
          deleteMut.mutate()
        }}
        onClose={() => setPendingDelete(null)}
      />
    </Box>
  )
}

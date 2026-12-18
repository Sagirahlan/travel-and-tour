import { Platform } from 'react-native';

export const colors = {
  canvas: '#F7F3EA',
  canvasDeep: '#EFE8DA',
  surface: '#FFFFFF',
  surfaceAlt: '#FBF8F2',
  ink: '#10212F',
  inkSoft: '#3A4E5E',
  muted: '#78838D',
  line: '#E8E1D3',
  lineStrong: '#D8CEBC',
  emerald: '#0E6B5C',
  emeraldDeep: '#0A4C42',
  emeraldSoft: '#DDF0E9',
  emeraldFaint: '#EFF8F4',
  gold: '#C9A227',
  goldDeep: '#A17F14',
  goldSoft: '#F6EBCB',
  coral: '#C9544A',
  coralSoft: '#FBE4E1',
  navy: '#0D1B2A',
  navySoft: '#1B3046',
  navyFaint: '#273F56',
  white: '#FFFFFF',
  overlay: 'rgba(13,27,42,0.55)',
  overlaySoft: 'rgba(13,27,42,0.22)',
  blue: '#3D6B8E',
  blueSoft: '#E4EEF5',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 44,
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  xxl: 34,
  pill: 999,
} as const;

export const fonts = {
  display: 'DMSerifDisplay_400Regular',
  displayItalic: 'DMSerifDisplay_400Regular_Italic',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  black: 'DMSans_800ExtraBold',
} as const;

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#2A2418',
      shadowOpacity: 0.07,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
    },
    android: { elevation: 3 },
    default: {},
  }),
  floating: Platform.select({
    ios: {
      shadowColor: '#0D1B2A',
      shadowOpacity: 0.28,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
    },
    android: { elevation: 12 },
    default: {},
  }),
  soft: Platform.select({
    ios: {
      shadowColor: '#2A2418',
      shadowOpacity: 0.04,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    android: { elevation: 1 },
    default: {},
  }),
} as const;

export const TAB_BAR_SPACE = 118;

export const seasonLabels: Record<string, string> = {
  low: 'Low season',
  regular: 'Regular season',
  high: 'High season',
  peak: 'Peak season',
};

export const statusMeta: Record<
  string,
  { label: string; tone: 'emerald' | 'gold' | 'coral' | 'navy' | 'neutral' | 'blue' }
> = {
  awaiting_deposit: { label: 'Awaiting deposit', tone: 'gold' },
  active: { label: 'Active', tone: 'emerald' },
  paid: { label: 'Paid in full', tone: 'navy' },
  cancelled: { label: 'Cancelled', tone: 'coral' },
  refunded: { label: 'Refunded', tone: 'blue' },
  queued: { label: 'Queued', tone: 'gold' },
  sent: { label: 'Sent', tone: 'emerald' },
  failed: { label: 'Failed', tone: 'coral' },
  pending: { label: 'Pending', tone: 'gold' },
  submitted: { label: 'Submitted', tone: 'blue' },
  approved: { label: 'Approved', tone: 'emerald' },
  rejected: { label: 'Rejected', tone: 'coral' },
  booked: { label: 'Booked', tone: 'blue' },
  ticketed: { label: 'Ticketed', tone: 'emerald' },
  flown: { label: 'Flown', tone: 'navy' },
  reserved: { label: 'Reserved', tone: 'blue' },
  confirmed: { label: 'Confirmed', tone: 'emerald' },
};

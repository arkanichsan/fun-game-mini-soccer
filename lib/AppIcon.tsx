import {
  Archive, ArrowRight, ArrowUpRight, Award, Banana, CalendarDays, Camera, ChartLine, ChartNoAxesColumnIncreasing, Check, ChevronDown,
  CircleDot, Clock3, Crown, Download, Droplets, ExternalLink, Flag, Folder, Footprints, History, Image, ImagePlus,
  Hand, Home, MapPin, Pencil, Play, Plus, Sandwich, Share2, Shield, ShieldCheck, SlidersHorizontal, Trophy,
  Trash2, UserRound, UsersRound, Video, Wallet, X,
  type LucideIcon,
} from 'lucide-react';
import type { SVGProps } from 'react';

type Props = Omit<SVGProps<SVGSVGElement>, 'name'> & { name: string; size?: number };

const iconMap: Record<string, LucideIcon> = {
  home: Home,
  calendar: CalendarDays,
  clock: Clock3,
  'map-pin': MapPin,
  player: UserRound,
  goalkeeper: ShieldCheck,
  hand: Hand,
  shield: Shield,
  players: UsersRound,
  image: Image,
  archive: Archive,
  camera: Camera,
  video: Video,
  droplets: Droplets,
  whistle: Flag,
  banana: Banana,
  sandwich: Sandwich,
  'external-link': ExternalLink,
  folder: Folder,
  play: Play,
  'chevron-down': ChevronDown,
  'arrow-up-right': ArrowUpRight,
  'arrow-right': ArrowRight,
  edit: Pencil,
  delete: Trash2,
  history: History,
  wallet: Wallet,
  analytics: ChartLine,
  award: Award,
  trophy: Trophy,
  crown: Crown,
  boot: Footprints,
  'image-plus': ImagePlus,
  'chart-no-axes-column-increasing': ChartNoAxesColumnIncreasing,
  'user-round': UserRound,
  users: UsersRound,
  trash: Trash2,
  quota: SlidersHorizontal,
  close: X,
  visitor: ExternalLink,
  download: Download,
  check: Check,
  plus: Plus,
  'share-2': Share2,
  share: Share2,
  ball: CircleDot,
};

export default function AppIcon({ name, size = 20, ...props }: Props) {
  if (name === 'ball') {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      <circle cx="12" cy="12" r="9.2" />
      <path d="m12 6.8 3.1 2.25-1.18 3.65h-3.84L8.9 9.05 12 6.8Z" />
      <path d="m12 6.8-.1-3.95M8.9 9.05 5.2 7.7M9.08 12.7l-2.3 3.15M13.92 12.7l2.3 3.15M15.1 9.05l3.7-1.35M16.22 15.85l1.1 3.75M7.78 15.85l-1.1 3.75" />
    </svg>;
  }
  const Icon = iconMap[name] || CircleDot;
  return <Icon size={size} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props} />;
}

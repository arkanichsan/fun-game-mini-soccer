import {
  ArrowUpRight, Award, Banana, CalendarDays, Camera, ChartLine, ChartNoAxesColumnIncreasing, Check, ChevronDown,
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
  const Icon = iconMap[name] || CircleDot;
  return <Icon size={size} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props} />;
}

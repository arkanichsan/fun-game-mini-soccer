import {
  ArrowUpRight, Banana, CalendarDays, Camera, ChartLine, Check, ChevronDown,
  CircleDot, Clock3, Droplets, ExternalLink, Flag, Folder, History, Image,
  Home, MapPin, Pencil, Play, Plus, Sandwich, ShieldCheck, SlidersHorizontal,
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
  quota: SlidersHorizontal,
  close: X,
  visitor: ExternalLink,
  download: ArrowUpRight,
  check: Check,
  plus: Plus,
  ball: CircleDot,
};

export default function AppIcon({ name, size = 20, ...props }: Props) {
  const Icon = iconMap[name] || CircleDot;
  return <Icon size={size} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props} />;
}

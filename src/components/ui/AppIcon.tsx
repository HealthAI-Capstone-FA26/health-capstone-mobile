import React, { memo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  Bell,
  BellRinging,
  BellSlash,
  Calendar,
  CalendarBlank,
  CalendarCheck,
  CalendarPlus,
  CaretRight,
  Check,
  CheckCircle,
  Checks,
  ClipboardText,
  Clock,
  Copy,
  FileText,
  FirstAidKit,
  Flask,
  FolderOpen,
  Headset,
  Heartbeat,
  House,
  IdentificationCard,
  Info,
  LinkSimple,
  Lock,
  Paperclip,
  PencilSimple,
  Phone,
  Pill,
  Plus,
  PlusCircle,
  Pulse,
  Receipt,
  Scan,
  ShieldCheck,
  SignOut,
  Sparkle,
  SquaresFour,
  User,
  UserCircle,
  WarningCircle,
  X,
  XCircle,
  type Icon,
  type IconWeight,
} from 'phosphor-react-native';
import { BrandColors } from '@/constants/theme';

export type AppIconWeight = IconWeight;

const ICON_MAP = {
  home: House,
  bell: Bell,
  bellSlash: BellSlash,
  bellRinging: BellRinging,
  grid: SquaresFour,
  userCircle: UserCircle,
  user: User,
  heartbeat: Heartbeat,
  pulse: Pulse,
  shieldCheck: ShieldCheck,
  receipt: Receipt,
  firstAidKit: FirstAidKit,
  pill: Pill,
  flask: Flask,
  scan: Scan,
  calendar: Calendar,
  calendarBlank: CalendarBlank,
  calendarCheck: CalendarCheck,
  calendarPlus: CalendarPlus,
  clock: Clock,
  caretRight: CaretRight,
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  check: Check,
  checks: Checks,
  checkCircle: CheckCircle,
  warningCircle: WarningCircle,
  x: X,
  xCircle: XCircle,
  edit: PencilSimple,
  plus: Plus,
  plusCircle: PlusCircle,
  copy: Copy,
  phone: Phone,
  signOut: SignOut,
  idCard: IdentificationCard,
  link: LinkSimple,
  sparkle: Sparkle,
  info: Info,
  lock: Lock,
  headset: Headset,
  clipboard: ClipboardText,
  arrowSquareOut: ArrowSquareOut,
  folderOpen: FolderOpen,
  fileText: FileText,
  paperclip: Paperclip,
} satisfies Record<string, Icon>;

export type AppIconName = keyof typeof ICON_MAP;

interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  weight?: AppIconWeight;
}

export const AppIcon = memo(function AppIcon({
  name,
  size = 20,
  color = BrandColors.primary,
  weight = 'duotone',
}: AppIconProps) {
  const IconComponent = ICON_MAP[name];
  return <IconComponent size={size} color={color} weight={weight} />;
});

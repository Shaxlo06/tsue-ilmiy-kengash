import {
  AlertTriangle, Archive, Bell, BookOpen, Building2, CalendarDays, ChartColumn, ClipboardCheck, FileText, Folder,
  Gavel, GraduationCap, History, Home, Landmark, ListChecks, Megaphone, MessageSquareText, Mic, MonitorPlay,
  Newspaper, Plug, Presentation, Scale, ScrollText, Settings, ShieldCheck, Sparkles, Star, UserCheck, Users, Vote, WandSparkles,
} from "lucide-react";
import type { IconName } from "./nav-config";

export const ICONS: Record<IconName, React.ComponentType<{ className?: string }>> = {
  home: Home, building: Building2, book: BookOpen, users: Users, shield: ShieldCheck, graduation: GraduationCap,
  monitor: MonitorPlay, file: FileText, chart: ChartColumn, plug: Plug, history: History, settings: Settings,
  clipboard: ClipboardCheck, newspaper: Newspaper, presentation: Presentation, scale: Scale, "user-check": UserCheck,
  landmark: Landmark, message: MessageSquareText, megaphone: Megaphone, calendar: CalendarDays, mic: Mic,
  scroll: ScrollText, gavel: Gavel, wand: WandSparkles, archive: Archive, bell: Bell, folder: Folder,
  sparkles: Sparkles, "list-checks": ListChecks, alert: AlertTriangle, vote: Vote, star: Star,
};

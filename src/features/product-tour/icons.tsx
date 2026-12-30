import { Activity, Award, Bell, Building2, Calendar, BarChart3, Check, ClipboardList, Clock, CreditCard, Database, Eye, File, Flag, Globe, HelpCircle, Key, Layers, LayoutDashboard, List, Lock, Mail, Map, MessageSquare, RefreshCw, Search, Send, Settings, Shield, Sparkles, Star, Tag, Upload, User, Users, type LucideIcon } from "lucide-react";
import type { IconName } from "./data/types";

const MAP: Record<IconName, LucideIcon> = {
  user: User, shield: Shield, lock: Lock, mail: Mail, bell: Bell, settings: Settings, help: HelpCircle, layout: LayoutDashboard, calendar: Calendar, globe: Globe,
  file: File, upload: Upload, search: Search, check: Check, users: Users, clipboard: ClipboardList, star: Star, message: MessageSquare, chart: BarChart3, award: Award,
  sparkles: Sparkles, database: Database, clock: Clock, send: Send, key: Key, building: Building2, map: Map, flag: Flag, list: List, eye: Eye,
  refresh: RefreshCw, credit: CreditCard, layers: Layers, activity: Activity, tag: Tag,
};

export function TourIcon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  const I = MAP[name] ?? Layers;
  return <I size={size} className={className} aria-hidden="true" />;
}

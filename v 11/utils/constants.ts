/**
 * Shared constants used across the application.
 * Single source of truth for icons, colors, and configuration values.
 */
import { AgentChannel, TemplateIcon } from '../types';
import type { ComponentType } from 'react';
import { MonitorIcon } from '../components/icons/MonitorIcon';
import { WhatsAppIcon } from '../components/icons/WhatsAppIcon';
import { InstagramIcon } from '../components/icons/InstagramIcon';
import { VoiceIcon } from '../components/icons/VoiceIcon';
import { FacebookIcon } from '../components/icons/FacebookIcon';
import { FlowIcon } from '../components/icons/FlowIcon';
import { SyncIcon } from '../components/icons/SyncIcon';
import { TikTokIcon } from '../components/icons/TikTokIcon';
import { TelegramIcon } from '../components/icons/TelegramIcon';
import { InboxIcon } from '../components/icons/InboxIcon';
import { MessageSquareIcon } from '../components/icons/MessageSquareIcon';
import { BotIcon } from '../components/icons/BotIcon';
import { FileIcon } from '../components/icons/FileIcon';
import { SparklesIcon } from '../components/icons/SparklesIcon';

/** Canonical channel icon mapping — import this instead of re-declaring */
export const CHANNEL_ICONS: Record<AgentChannel, ComponentType<any>> = {
  web: MonitorIcon,
  web_chat: MonitorIcon,
  whatsapp: WhatsAppIcon,
  instagram: InstagramIcon,
  instagram_dm: InstagramIcon,
  facebook: FacebookIcon,
  facebook_messenger: FacebookIcon,
  facebook_comments: FacebookIcon,
  messenger: FacebookIcon,
  gmail: InboxIcon,
  voice: VoiceIcon,
  voice_call: VoiceIcon,
  sms: WhatsAppIcon,
  telegram: TelegramIcon,
  tiktok: TikTokIcon,
  email: InboxIcon,
  chat: MessageSquareIcon,
  flows: FlowIcon,
  integrations: SyncIcon,
};

/** Template category icon mapping */
export const TEMPLATE_ICONS: Record<TemplateIcon, ComponentType<any>> = {
  support: MessageSquareIcon,
  sales: BotIcon,
  internal: FileIcon,
};

/** Channel display names */
export const CHANNEL_LABELS: Record<AgentChannel, string> = {
  web: 'Website',
  web_chat: 'Website Chat',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  instagram_dm: 'Instagram DM',
  facebook: 'Facebook',
  facebook_messenger: 'Facebook Messenger',
  facebook_comments: 'Facebook Comments',
  messenger: 'Messenger',
  gmail: 'Gmail',
  voice: 'Voice',
  voice_call: 'Voice Call',
  sms: 'SMS',
  telegram: 'Telegram',
  tiktok: 'TikTok',
  email: 'Email',
  chat: 'Live Chat',
  flows: 'Flows',
  integrations: 'Integrations',
};

/** Status badge color classes */
export const STATUS_COLORS: Record<string, string> = {
  Live: 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 ring-green-200 dark:ring-green-800',
  Draft: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 ring-gray-200 dark:ring-gray-600',
  Training: 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 ring-yellow-200 dark:ring-yellow-800',
};

/** Plan limits */
export const AGENT_LIMITS: Record<string, number> = {
  starter: 2,
  pro: 10,
  agency: 50,
  enterprise: 100,
};

export const WORKSPACE_LIMITS: Record<string, number> = {
  starter: 1,
  pro: 3,
  agency: 10,
  enterprise: 50,
};

/** Brand preset colors */
export const PRESET_COLORS = ['#6366f1', '#ec4899', '#22c55e', '#f97316', '#3b82f6', '#8b5cf6', '#1f2937'] as const;

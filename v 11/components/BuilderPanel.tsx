import React, { useState, useRef, useEffect } from 'react';
import { useConfig } from '../context/ConfigContext';
import { useWorkspaceData } from '../context/WorkspaceDataContext';
import { AgentNode, FlowEdge, NODE_TEMPLATE_REGISTRY, createNodeFromTemplate } from '../utils/flowTypes';
import { PlusIcon } from './icons/PlusIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { UserIcon } from './icons/UserIcon';
import { SettingsIcon } from './icons/SettingsIcon';
import { ZapIcon } from './icons/ZapIcon';
import { PaintRollerIcon } from './icons/PaintRollerIcon';
import { MaximizeIcon } from './icons/MaximizeIcon';
import { GlobeIcon } from './icons/GlobeIcon';
import { UploadIcon } from './icons/UploadIcon';
import { TrashIcon } from './icons/TrashIcon';
import { EditIcon } from './icons/EditIcon';
import { ClipboardCheckIcon } from './icons/ClipboardCheckIcon';
import { MessageSquareIcon } from './icons/MessageSquareIcon';
import { CloseIcon } from './icons/CloseIcon';
import { AgentChannel } from '../types';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { FacebookIcon } from './icons/FacebookIcon';
import { InstagramIcon } from './icons/InstagramIcon';
import { TikTokIcon } from './icons/TikTokIcon';
import { TelegramIcon } from './icons/TelegramIcon';
import { InboxIcon } from './icons/InboxIcon';
import { PhoneIcon } from './icons/PhoneIcon';
import { ExternalLinkIcon } from './icons/ExternalLinkIcon';
import { supabase } from '../lib/supabase';

const SOCIAL_HANDLES = [
    {
        key: 'whatsapp',
        label: 'WhatsApp',
        Icon: WhatsAppIcon,
        credentials: [
            { key: 'phoneNumberId', label: 'Phone Number ID', placeholder: 'e.g. 1234567890', type: 'text' as const },
            { key: 'accessToken', label: 'Access Token', placeholder: 'Meta API token', type: 'password' as const },
            { key: 'webhookVerifyToken', label: 'Webhook Verify Token', placeholder: 'Custom verify token', type: 'password' as const },
        ]
    },
    {
        key: 'facebook',
        label: 'Facebook Page',
        Icon: FacebookIcon,
        credentials: [
            { key: 'pageId', label: 'Page ID', placeholder: 'Facebook page ID', type: 'text' as const },
            { key: 'pageAccessToken', label: 'Page Access Token', placeholder: 'EAAG...', type: 'password' as const },
            { key: 'appSecret', label: 'App Secret', placeholder: 'Meta app secret', type: 'password' as const },
        ]
    },
    {
        key: 'instagram',
        label: 'Instagram',
        Icon: InstagramIcon,
        credentials: [
            { key: 'instagramBusinessId', label: 'Business Account ID', placeholder: 'Instagram business ID', type: 'text' as const },
            { key: 'accessToken', label: 'Access Token', placeholder: 'Instagram Graph token', type: 'password' as const },
            { key: 'appSecret', label: 'App Secret', placeholder: 'Meta app secret', type: 'password' as const },
        ]
    },
    {
        key: 'tiktok',
        label: 'TikTok',
        Icon: TikTokIcon,
        credentials: [
            { key: 'appId', label: 'App ID', placeholder: 'TikTok app id', type: 'text' as const },
            { key: 'appSecret', label: 'App Secret', placeholder: 'TikTok app secret', type: 'password' as const },
            { key: 'webhookSecret', label: 'Webhook Secret', placeholder: 'Webhook signing secret', type: 'password' as const },
        ]
    },
    {
        key: 'telegram',
        label: 'Telegram Bot',
        Icon: TelegramIcon,
        credentials: [
            { key: 'botToken', label: 'Bot Token', placeholder: '123456:ABC-DEF...', type: 'password' as const },
            { key: 'botUsername', label: 'Bot Username', placeholder: '@your_bot', type: 'text' as const },
            { key: 'webhookSecret', label: 'Webhook Secret', placeholder: 'Optional secret token', type: 'password' as const },
        ]
    },
    {
        key: 'email',
        label: 'Email',
        Icon: InboxIcon,
        credentials: [
            { key: 'smtpHost', label: 'SMTP Host', placeholder: 'smtp.gmail.com', type: 'text' as const },
            { key: 'smtpPort', label: 'SMTP Port', placeholder: '587', type: 'text' as const },
            { key: 'smtpUser', label: 'SMTP Email', placeholder: 'you@domain.com', type: 'text' as const },
            { key: 'smtpPassword', label: 'SMTP Password / App Password', placeholder: 'App password', type: 'password' as const },
            { key: 'imapHost', label: 'IMAP Host (Receive)', placeholder: 'imap.gmail.com', type: 'text' as const },
        ]
    },
];

// Stable portrait URLs sourced from randomuser.me (open API, no ToS issues)
const PRESET_AVATARS = [
    "https://randomuser.me/api/portraits/women/44.jpg",
    "https://randomuser.me/api/portraits/women/68.jpg",
    "https://randomuser.me/api/portraits/women/83.jpg",
    "https://randomuser.me/api/portraits/men/32.jpg",
    "https://randomuser.me/api/portraits/women/14.jpg",
    "https://randomuser.me/api/portraits/men/75.jpg",
    "https://randomuser.me/api/portraits/women/90.jpg",
    "https://randomuser.me/api/portraits/men/12.jpg",
    "https://randomuser.me/api/portraits/men/26.jpg",
    "https://randomuser.me/api/portraits/women/4.jpg",
    "https://randomuser.me/api/portraits/men/58.jpg",
    "https://randomuser.me/api/portraits/women/33.jpg",
    "https://randomuser.me/api/portraits/men/41.jpg",
    "https://randomuser.me/api/portraits/women/62.jpg",
    "https://randomuser.me/api/portraits/men/19.jpg",
    "https://randomuser.me/api/portraits/women/22.jpg",
    "https://randomuser.me/api/portraits/men/55.jpg",
    "https://randomuser.me/api/portraits/women/77.jpg",
    "https://randomuser.me/api/portraits/men/88.jpg",
    "https://randomuser.me/api/portraits/women/50.jpg",
    "https://randomuser.me/api/portraits/men/3.jpg"
];

// Default field values for a handle config entry — single source of truth
const DEFAULT_HANDLE_FIELDS = {
    welcomeMessage: '',
    tone: 'Professional',
    businessHours: 'Always On',
    fallback: 'Human Handoff',
    commentsPolicy: 'dm_only',
    verificationStatus: 'pending',
    webhookUrl: '',
    phoneNumberId: '',
    accessToken: '',
    webhookVerifyToken: '',
    pageId: '',
    pageAccessToken: '',
    appSecret: '',
    instagramBusinessId: '',
    appId: '',
    webhookSecret: '',
    botToken: '',
    botUsername: '',
    smtpHost: '',
    smtpPort: '',
    smtpUser: '',
    smtpPassword: '',
    imapHost: '',
} as const;

const AccordionSection: React.FC<{ title: string, children: React.ReactNode, icon?: React.ReactNode, defaultOpen?: boolean }> = ({ title, children, icon, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="border-b border-gray-100 dark:border-white/5 pb-4 mb-4 last:border-none last:pb-0 last:mb-0">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center py-2 group">
                <div className="flex items-center gap-3">
                    {icon && <div className="text-gray-400 group-hover:text-primary-600 transition-all">{icon}</div>}
                    <h3 className="text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em] group-hover:text-gray-900 dark:group-hover:text-white">{title}</h3>
                </div>
                <ChevronDownIcon className={`w-3.5 h-3.5 text-gray-300 transition-transform duration-500 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="pt-5 space-y-6 fade-in slide-in-from-top-2 duration-500">{children}</div>}
        </div>
    );
};

const ToggleRow: React.FC<{ label: string; checked: boolean; onChange: (val: boolean) => void }> = ({ label, checked, onChange }) => (
    <div className="flex justify-between items-center bg-gray-50 dark:bg-white/[0.02] p-4 rounded-2xl border border-gray-100 dark:border-white/5 shadow-sm">
        <span className="text-[10px] font-black text-gray-700 dark:text-gray-300 uppercase tracking-widest">{label}</span>
        <button 
            onClick={() => onChange(!checked)} 
            className={`relative w-11 h-6 rounded-full p-[3px] transition-colors duration-300 focus:outline-none ${checked ? 'bg-primary-600' : 'bg-gray-300 dark:bg-gray-600'}`}
            role="switch"
            aria-checked={checked}
        >
            <div className={`w-[18px] h-[18px] bg-white rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${checked ? 'translate-x-[20px]' : 'translate-x-0'}`} />
        </button>
    </div>
);

const PRESET_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#f472b6', '#0f172a'];

const WebDesigner: React.FC = () => {
    const { config, setConfig } = useConfig();
    const [showFullGallery, setShowFullGallery] = useState(false);
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    const avatarRef = useRef<HTMLInputElement>(null);
    // DB avatars uploaded by admin — merged with PRESET_AVATARS as fallback
    const [dbAvatars, setDbAvatars] = useState<{ id: string; url: string; name: string }[]>([]);

    useEffect(() => {
        supabase.from('avatar_gallery').select('id, url, name').order('id')
            .then(({ data }) => { if (data && data.length > 0) setDbAvatars(data); });
    }, []);

    // What the gallery shows: DB avatars first, then preset fallbacks if DB empty
    const galleryUrls: string[] = dbAvatars.length > 0
        ? dbAvatars.map(a => a.url)
        : PRESET_AVATARS;

    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingAvatar(true);
        try {
            // Try Supabase Storage first for a permanent public URL
            const ext = file.name.split('.').pop() || 'jpg';
            const path = `portraits/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
            const { data, error } = await supabase.storage
                .from('avatars')
                .upload(path, file, { upsert: true, contentType: file.type });
            if (!error && data) {
                const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(data.path);
                setConfig(prev => ({ ...prev, avatarUrl: publicUrl }));
                setUploadingAvatar(false);
                return;
            }
        } catch {/* bucket may not exist — fall back to base64 */}
        // Fallback: inline base64 (works without storage bucket)
        const reader = new FileReader();
        reader.onload = (ev) => {
            setConfig(prev => ({ ...prev, avatarUrl: ev.target?.result as string }));
            setUploadingAvatar(false);
        };
        reader.readAsDataURL(file);
    };

    // Validation helpers
    const isValidUrl = (url: string): boolean => {
        if (!url) return true; // Optional field
        try {
            const urlObj = new URL(url);
            return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
        } catch {
            return false;
        }
    };

    const validateUrl = (field: string, url: string, isRequired: boolean = false) => {
        if (!url && isRequired) {
            setValidationErrors(prev => ({ ...prev, [field]: 'This field is required' }));
            return false;
        }
        if (url && !isValidUrl(url)) {
            setValidationErrors(prev => ({ ...prev, [field]: 'Please enter a valid URL (https://example.com)' }));
            return false;
        }
        // Clear error
        setValidationErrors(prev => {
            const updated = { ...prev };
            delete updated[field];
            return updated;
        });
        return true;
    };

    const handleWebsiteUrlChange = (value: string) => {
        setConfig(p => ({...p, websiteUrl: value}));
        validateUrl('websiteUrl', value, false);
    };

    const handleAvatarUrlChange = (url: string) => {
        setConfig(p => ({...p, avatarUrl: url}));
        validateUrl('avatarUrl', url, true);
    };

    return (
        <div className="space-y-8 pb-10">
            <AccordionSection title="Environment Preview" icon={<GlobeIcon className="w-4 h-4" />} defaultOpen={false}>
                <div>
                    <label htmlFor="builderWebsiteUrl" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Development Origin</label>
                    <input 
                        id="builderWebsiteUrl"
                        name="website_url"
                        type="url" 
                        autoComplete="url"
                        value={config.websiteUrl || ''} 
                        onChange={e => handleWebsiteUrlChange(e.target.value)} 
                        className={`w-full bg-gray-50 dark:bg-[#1A1D23] border-2 rounded-2xl p-4 text-xs font-bold outline-none placeholder-gray-400 transition ${
                          validationErrors.websiteUrl
                            ? 'border-red-500 focus:ring-2 focus:ring-red-500/20'
                            : 'border-gray-200 dark:border-white/5 focus:ring-2 focus:ring-primary-500/20'
                        }`}
                        placeholder="https://yourwebsite.com" 
                    />
                    {validationErrors.websiteUrl && (
                      <div className="mt-2 p-2.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-2">
                        <span className="text-red-500 dark:text-red-400 text-[9px] font-black mt-0.5">!</span>
                        <p className="text-red-700 dark:text-red-400 text-[9px] font-semibold">{validationErrors.websiteUrl}</p>
                      </div>
                    )}
                </div>
            </AccordionSection>

            <AccordionSection title="Brand Identity" icon={<UserIcon className="w-4 h-4" />} defaultOpen={true}>
                <div className="space-y-6">
                    <div>
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Agent Portrait</label>

                        {/* ── Live portrait preview with click-to-upload ── */}
                        <div className="flex items-center gap-4 mb-4">
                            <button
                                onClick={() => avatarRef.current?.click()}
                                className="relative w-20 h-20 rounded-full overflow-hidden border-4 border-primary-200 dark:border-primary-800 shadow-xl hover:border-primary-500 transition-all group shrink-0"
                                title="Click to upload your photo"
                            >
                                <img src={config.avatarUrl} className="w-full h-full object-cover" alt="Current portrait" />
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    {uploadingAvatar
                                        ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        : <UploadIcon className="w-5 h-5 text-white" />}
                                </div>
                            </button>
                            <div className="flex-1 min-w-0">
                                <p className="text-[10px] font-black text-gray-700 dark:text-gray-200 uppercase tracking-wide mb-1">Current Portrait</p>
                                <p className="text-[9px] text-gray-400 leading-relaxed">Click the photo to upload your own image, or pick from the gallery below.</p>
                                <button
                                    onClick={() => avatarRef.current?.click()}
                                    disabled={uploadingAvatar}
                                    className="mt-2 px-3 py-1.5 rounded-lg bg-primary-600 text-white text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 hover:bg-primary-700 transition-colors disabled:opacity-50"
                                >
                                    {uploadingAvatar ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <UploadIcon className="w-3 h-3" />}
                                    {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
                                </button>
                            </div>
                        </div>
                        <input type="file" ref={avatarRef} hidden accept="image/*" onChange={handleFileUpload} />

                        {/* ── Preset gallery grid ── */}
                        <div className="grid grid-cols-5 gap-2">
                            {galleryUrls.slice(0, 4).map((url, i) => (
                                <button key={i} onClick={() => handleAvatarUrlChange(url)} className={`aspect-square rounded-xl overflow-hidden border-2 transition-all ${config.avatarUrl === url ? 'border-primary-500 scale-105 shadow-lg' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                                    <img src={url} className="w-full h-full object-cover" alt="avatar" />
                                </button>
                            ))}
                            <button onClick={() => setShowFullGallery(true)} className="aspect-square rounded-xl bg-primary-50 dark:bg-primary-900/20 border-2 border-dashed border-primary-200 dark:border-primary-800 flex flex-col items-center justify-center text-primary-600 dark:text-primary-400 hover:bg-primary-100 transition-colors">
                                <span className="text-[8px] font-black uppercase">+ All</span>
                            </button>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="builderPrimaryColorHex" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Primary Color</label>
                        <div className="flex flex-wrap gap-3 mb-3">
                            {PRESET_COLORS.map(c => (
                                <button key={c} onClick={() => setConfig(p => ({...p, headerColor: c}))} className={`w-8 h-8 rounded-full transition-all ${config.headerColor === c ? 'ring-2 ring-primary-500 ring-offset-4 ring-offset-white dark:ring-offset-[#0F1115] scale-110 shadow-lg' : 'hover:scale-110'}`} style={{ backgroundColor: c }} />
                            ))}
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full border-2 border-gray-200 dark:border-white/10 overflow-hidden shrink-0 shadow-sm" style={{ backgroundColor: config.headerColor }}></div>
                            <input
                                id="builderPrimaryColorPicker"
                                name="primary_color_picker"
                                type="color"
                                value={config.headerColor || '#6366f1'}
                                onChange={e => setConfig(p => ({...p, headerColor: e.target.value}))}
                                className="h-9 w-full rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#1A1D23] cursor-pointer px-1"
                                title="Custom color"
                            />
                            <input
                                id="builderPrimaryColorHex"
                                name="primary_color_hex"
                                type="text"
                                autoComplete="off"
                                value={config.headerColor || '#6366f1'}
                                onChange={e => { if (/^#[0-9a-fA-F]{0,6}$/.test(e.target.value)) setConfig(p => ({...p, headerColor: e.target.value})); }}
                                maxLength={7}
                                className="w-28 bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-[11px] font-mono font-bold outline-none uppercase"
                                placeholder="#6366f1"
                            />
                        </div>
                    </div>
                </div>
            </AccordionSection>

            <AccordionSection title="UI & Layout" icon={<MaximizeIcon className="w-4 h-4" />} defaultOpen={false}>
                <div className="space-y-6">
                    {/* ── Launcher Position ──────────────────────────── */}
                    <div>
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Launcher Position</label>
                        <div className="grid grid-cols-2 gap-2">
                            {(['Left', 'Right'] as const).map(pos => {
                                const isActive = (config.launcherPosition || 'Right') === pos;
                                return (
                                    <button
                                        key={pos}
                                        onClick={() => setConfig(p => ({...p, launcherPosition: pos}))}
                                        className={`flex items-center justify-center gap-2.5 py-3 rounded-xl border transition-all text-[9px] font-black uppercase tracking-widest ${
                                            isActive
                                                ? 'bg-primary-600 text-white border-transparent shadow-lg shadow-primary-500/30'
                                                : 'bg-gray-50 dark:bg-white/5 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/10 hover:border-primary-300'
                                        }`}
                                    >
                                        <svg viewBox="0 0 20 20" fill="currentColor" className={`w-4 h-4 ${pos === 'Left' ? '' : 'scale-x-[-1]'}`}>
                                            <rect x="2" y="14" width="8" height="4" rx="4"/>
                                            <path d="M2 10h10M2 6h6"/>
                                        </svg>
                                        {pos}
                                        {isActive && <span className="text-[7px] bg-white/20 px-1.5 py-0.5 rounded-full">Active</span>}
                                    </button>
                                );
                            })}
                        </div>
                        <p className="text-[9px] text-gray-400 mt-2 px-1">Where the chat bubble appears on your website</p>
                    </div>

                    {/* ── Interface Density ───────────────────────────── */}
                    <div>
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Interface Density</label>
                        <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5">
                            {['Minimal', 'Compact', 'Full'].map(l => (
                                <button key={l} onClick={() => setConfig(p => ({...p, layout: l as any}))} className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all ${config.layout === l ? 'bg-white dark:bg-primary-600 shadow-lg text-primary-600 dark:text-white' : 'text-gray-400'}`}>{l}</button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Preview Theme</label>
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { value: 'coreply', label: 'Coreply', hint: 'Current design' },
                                { value: 'style2', label: 'Style 2', hint: 'Alternate style' },
                                { value: 'style3', label: 'Style 3', hint: 'Soft modern' },
                            ].map((theme) => {
                                const currentTheme = config.previewTheme || 'coreply';
                                const isActive = theme.value === 'style2'
                                    ? currentTheme === 'style2' || currentTheme === 'jotform'
                                    : currentTheme === theme.value;
                                return (
                                    <button
                                        key={theme.value}
                                        onClick={() => setConfig((p) => ({ ...p, previewTheme: theme.value as any }))}
                                        className={`rounded-2xl border px-4 py-3 text-left transition-all ${
                                            isActive
                                                ? 'border-transparent bg-primary-600 text-white shadow-lg shadow-primary-500/30'
                                                : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-primary-300 dark:border-white/10 dark:bg-white/[0.02] dark:text-gray-300'
                                        }`}
                                    >
                                        <div className="text-[11px] font-black uppercase tracking-wider">{theme.label}</div>
                                        <div className={`mt-1 text-[10px] font-medium ${isActive ? 'text-white/80' : 'text-gray-400'}`}>{theme.hint}</div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Launcher Size ───────────────────────────────── */}
                    <div>
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Launcher Size</label>
                        <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5">
                            {['Small', 'Medium', 'Large'].map(s => (
                                <button key={s} onClick={() => setConfig(p => ({...p, launcherSize: s as any}))} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all ${config.launcherSize === s ? 'bg-white dark:bg-primary-600 shadow-lg text-primary-600 dark:text-white' : 'text-gray-400'}`}>{s}</button>
                            ))}
                        </div>
                    </div>

                    <ToggleRow label="Large Launcher Button" checked={!!config.useLargeLauncher} onChange={v => setConfig(p => ({...p, useLargeLauncher: v}))} />
                    <ToggleRow label="Launcher Pulse" checked={config.useBluePulse} onChange={v => setConfig(p => ({...p, useBluePulse: v}))} />
                </div>
            </AccordionSection>

            <AccordionSection title="Lead Capture" icon={<ClipboardCheckIcon className="w-5 h-5" />} >
                <div className="space-y-4">
                    <ToggleRow label="Enable Pre-Chat Form" checked={!!config.enablePreChat} onChange={v => setConfig(p => ({...p, enablePreChat: v}))} />
                    {config.enablePreChat && (
                        <>
                            <ToggleRow label="Require Name" checked={!!config.requireName} onChange={v => setConfig(p => ({...p, requireName: v}))} />
                            <ToggleRow label="Require Email" checked={!!config.requireEmail} onChange={v => setConfig(p => ({...p, requireEmail: v}))} />
                            <ToggleRow label="Require Phone" checked={!!config.requirePhone} onChange={v => setConfig(p => ({...p, requirePhone: v}))} />
                            <ToggleRow label="Require Address" checked={!!config.requireAddress} onChange={v => setConfig(p => ({...p, requireAddress: v}))} />
                            <div>
                                <label htmlFor="builderPreChatTitle" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Form Title</label>
                                <input
                                    id="builderPreChatTitle"
                                    name="prechat_title"
                                    autoComplete="off"
                                    value={config.preChatTitle || ''}
                                    onChange={e => setConfig(p => ({...p, preChatTitle: e.target.value}))}
                                    placeholder="e.g. Welcome! Let's get started"
                                    className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-bold outline-none"
                                />
                            </div>
                            <div>
                                <label htmlFor="builderPreChatDisclaimer" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Disclaimer / Subtitle</label>
                                <textarea
                                    id="builderPreChatDisclaimer"
                                    name="prechat_disclaimer"
                                    autoComplete="off"
                                    value={config.preChatDisclaimer || ''}
                                    onChange={e => setConfig(p => ({...p, preChatDisclaimer: e.target.value}))}
                                    rows={3}
                                    placeholder="e.g. Your info is safe with us."
                                    className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-bold outline-none resize-none"
                                />
                            </div>
                        </>
                    )}
                </div>
            </AccordionSection>

            {showFullGallery && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-6 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-[95vw] sm:max-w-2xl rounded-[40px] shadow-2xl border border-gray-100 dark:border-white/10 flex flex-col max-h-[80vh] overflow-hidden text-left">
                        <div className="p-8 border-b border-gray-100 dark:border-white/5 flex justify-between items-center bg-gray-50 dark:bg-white/[0.02]">
                            <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Identity Gallery</h3>
                            <button onClick={() => setShowFullGallery(false)} className="p-2 hover:bg-gray-200 dark:hover:bg-white/10 rounded-full transition-colors"><CloseIcon className="w-6 h-6 text-gray-500" /></button>
                        </div>
                        <div className="p-8 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4 custom-scrollbar">
                            {galleryUrls.map((url, i) => (
                                <button key={i} onClick={() => { handleAvatarUrlChange(url); setShowFullGallery(false); }} className={`aspect-square rounded-[24px] overflow-hidden border-2 transition-all hover:scale-105 ${config.avatarUrl === url ? 'border-primary-500 shadow-xl' : 'border-transparent opacity-80 hover:opacity-100'}`}>
                                    <img src={url} className="w-full h-full object-cover" alt="avatar" />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const ModuleSettings: React.FC<{ channel: AgentChannel }> = ({ channel }) => {
    const { config, setConfig } = useConfig();
    const { workspaceId } = useWorkspaceData();
    const voiceBehavior = (config.integrationConfig?.voice || {}) as Record<string, unknown>;

    // ── Brain Model: dynamic model list ───────────────────────────────────────
    const [availableModels, setAvailableModels] = React.useState<Array<{
        provider: string; model_id: string; displayName: string; isRecommended: boolean;
    }>>([]);
    const [isLoadingModels, setIsLoadingModels] = React.useState(false);

    React.useEffect(() => {
        if (!workspaceId) return;
        setIsLoadingModels(true);
        supabase.auth.getSession().then(({ data }) => {
            const token = data.session?.access_token || '';
            return fetch('/api/llm/available-models', {
                headers: { Authorization: `Bearer ${token}`, 'x-workspace-id': workspaceId },
            });
        }).then(r => r.json()).then(data => {
            if (data.success && Array.isArray(data.models)) {
                setAvailableModels(data.models);
            }
        }).catch(() => {}).finally(() => setIsLoadingModels(false));
    }, [workspaceId]);

    const fallbackChain: string[] = Array.isArray(config.llmFallbackChain) ? config.llmFallbackChain : [];
    const isAutoMode = fallbackChain.length === 0;

    const toggleModel = (modelId: string) => {
        const next = fallbackChain.includes(modelId)
            ? fallbackChain.filter(id => id !== modelId)
            : [...fallbackChain, modelId];
        setConfig(p => ({ ...p, llmFallbackChain: next }));
    };

    const PROVIDER_LABELS: Record<string, string> = {
        google: 'Google', openai: 'OpenAI', anthropic: 'Anthropic',
        groq: 'Groq', mistral: 'Mistral', openrouter: 'OpenRouter',
    };
    const PROVIDER_COLORS: Record<string, string> = {
        google: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
        openai: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
        anthropic: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
        groq: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
        mistral: 'bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300',
        openrouter: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
    };

    const getHandleConfig = (handleKey: string) => {
        const existing = (config.integrationConfig?.[handleKey] || {}) as Record<string, unknown>;
        const defaults: Record<string, string> = {
            ...DEFAULT_HANDLE_FIELDS,
            welcomeMessage: `Hi! Thanks for reaching out on ${handleKey}.`,
        };
        const fields = Object.fromEntries(
            Object.keys(defaults).map(k => [k, (existing[k] as string) || defaults[k]])
        );
        return {
            connected: config.activeIntegrations.includes(handleKey),
            ...fields,
            ...(existing.credentialsStoredSecurely !== undefined && { credentialsStoredSecurely: existing.credentialsStoredSecurely }),
            ...(existing.savedWebhookUrl !== undefined && { savedWebhookUrl: existing.savedWebhookUrl }),
        } as { connected: boolean; credentialsStoredSecurely?: unknown; savedWebhookUrl?: unknown } & Record<keyof typeof DEFAULT_HANDLE_FIELDS, string>;
    };

    const setHandleConnection = (handleKey: string, connected: boolean) => {
        setConfig(prev => {
            const isAlreadyConnected = prev.activeIntegrations.includes(handleKey);
            const activeIntegrations = connected
                ? Array.from(new Set([...prev.activeIntegrations, handleKey]))
                : prev.activeIntegrations.filter(id => id !== handleKey);

            const existing = prev.integrationConfig?.[handleKey] || {};
            const integrationConfig = {
                ...prev.integrationConfig,
                [handleKey]: {
                    welcomeMessage: `Hi! Thanks for reaching out on ${handleKey}.`,
                    ...DEFAULT_HANDLE_FIELDS,
                    ...existing,
                    connected,
                    verificationStatus: connected && !isAlreadyConnected
                        ? 'pending'
                        : (existing.verificationStatus || 'pending'),
                },
            };

            return { ...prev, activeIntegrations, integrationConfig };
        });
    };

    const updateHandleField = (handleKey: string, field: string, value: string) => {
        setConfig(prev => ({
            ...prev,
            integrationConfig: {
                ...prev.integrationConfig,
                [handleKey]: {
                    ...(prev.integrationConfig?.[handleKey] || {}),
                    [field]: value,
                }
            }
        }));
    };

    const updateVoiceField = (field: string, value: string) => {
        setConfig(prev => ({
            ...prev,
            integrationConfig: {
                ...prev.integrationConfig,
                voice: {
                    ...(prev.integrationConfig?.voice || {}),
                    [field]: value,
                }
            }
        }));
    };

    const setVoiceAssignment = (assigned: boolean) => {
        setConfig(prev => {
            const activeIntegrations = assigned
                ? Array.from(new Set([...(prev.activeIntegrations || []), 'voice']))
                : (prev.activeIntegrations || []).filter(id => id !== 'voice');

            return {
                ...prev,
                activeIntegrations,
                integrationConfig: {
                    ...prev.integrationConfig,
                    voice: {
                        ...(prev.integrationConfig?.voice || {}),
                        assigned,
                    }
                }
            };
        });
    };

    const handleAddButton = () => {
        const newBtn = { id: `btn-${Date.now()}`, text: 'New Option' };
        setConfig(prev => ({ ...prev, greetingButtons: [...(prev.greetingButtons || []), newBtn] }));
    };

    const handleRemoveButton = (id: string) => {
        setConfig(prev => ({ ...prev, greetingButtons: prev.greetingButtons.filter(b => b.id !== id) }));
    };

    const handleUpdateButton = (id: string, text: string) => {
        setConfig(prev => ({ ...prev, greetingButtons: prev.greetingButtons.map(b => b.id === id ? { ...b, text } : b) }));
    };

    const scopedHandleKey = SOCIAL_HANDLES.some(h => h.key === channel) ? channel : null;
    const isSocialChannel = scopedHandleKey !== null;
    const isVoiceChannel = channel === 'voice';
    const isWebChannel = channel === 'web' || channel === 'chat';
    const visibleHandles = isSocialChannel
        ? SOCIAL_HANDLES.filter(handle => handle.key === scopedHandleKey)
        : [];

    const webConfig = (config.integrationConfig?.web || {}) as Record<string, unknown>;
    const updateWebField = (field: string, value: unknown) => {
        setConfig(prev => ({
            ...prev,
            integrationConfig: {
                ...prev.integrationConfig,
                web: {
                    ...(prev.integrationConfig?.web || {}),
                    [field]: value,
                }
            }
        }));
    };

    return (
        <div className="space-y-6 text-left">
            <AccordionSection title="Greeting Message" icon={<MessageSquareIcon className="w-4 h-4" />} defaultOpen={true}>
                <div className="space-y-6">
                    <ToggleRow label="Show Greeting Message" checked={config.showGreeting} onChange={v => setConfig(p => ({...p, showGreeting: v}))} />
                    {config.showGreeting && (
                        <textarea id="builderWelcomeMessage" name="welcome_message" autoComplete="off" aria-label="Greeting message" value={config.welcomeMessage || ''} onChange={e => setConfig(p => ({...p, welcomeMessage: e.target.value}))} rows={4} className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-bold outline-none resize-none" />
                    )}
                    <ToggleRow label="Show Buttons" checked={config.showButtons} onChange={v => setConfig(p => ({...p, showButtons: v}))} />
                    {config.showButtons && (
                        <div className="space-y-3">
                            {(config.greetingButtons || []).map((btn) => (
                                <div key={btn.id} className="flex items-center gap-2">
                                    <input id={`builderGreetingButton-${btn.id}`} name="greeting_button_text" autoComplete="off" aria-label="Greeting button text" value={btn.text} onChange={e => handleUpdateButton(btn.id, e.target.value)} className="flex-1 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/5 rounded-xl px-4 py-3 text-[10px] font-bold outline-none" />
                                    <button onClick={() => handleRemoveButton(btn.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors"><TrashIcon className="w-4 h-4" /></button>
                                </div>
                            ))}
                            <button onClick={handleAddButton} className="w-full py-3 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-[9px] font-black uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center justify-center gap-2 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all"><PlusIcon className="w-3 h-3" /> Add Button</button>
                        </div>
                    )}
                </div>
            </AccordionSection>
            <AccordionSection title="Brain Model" icon={<SettingsIcon className="w-4 h-4" />}>
                {isLoadingModels ? (
                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 py-2">Loading available models...</p>
                ) : availableModels.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-200 dark:border-white/10 p-4 text-center">
                        <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">No models available</p>
                        <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 mt-1">Add an API key in Settings → AI Model</p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        <p className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3">
                            Select models for fallback chain — if the first hits quota, it auto-switches to the next
                        </p>
                        {/* Auto option */}
                        <label className="flex items-center gap-3 p-3 rounded-2xl border border-gray-200 dark:border-white/5 bg-gray-50 dark:bg-white/[0.02] cursor-pointer hover:border-primary-300 dark:hover:border-primary-500/40 transition-all">
                            <input
                                type="radio"
                                name="brainModelMode"
                                checked={isAutoMode}
                                onChange={() => setConfig(p => ({ ...p, llmFallbackChain: [] }))}
                                className="accent-primary-600"
                            />
                            <div className="flex-1 min-w-0">
                                <p className="text-[10px] font-black text-gray-900 dark:text-white uppercase tracking-widest">Auto (workspace default)</p>
                                <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 mt-0.5">Uses the first configured API key</p>
                            </div>
                        </label>
                        {/* Individual models */}
                        {availableModels.map(m => {
                            const checked = fallbackChain.includes(m.model_id);
                            const order = checked ? fallbackChain.indexOf(m.model_id) + 1 : null;
                            return (
                                <label key={m.model_id} className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${checked ? 'border-primary-400 dark:border-primary-500/60 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-200 dark:border-white/5 bg-gray-50 dark:bg-white/[0.02] hover:border-primary-300 dark:hover:border-primary-500/40'}`}>
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleModel(m.model_id)}
                                        className="accent-primary-600"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-black text-gray-900 dark:text-white truncate">{m.displayName}</p>
                                        <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 font-mono truncate">{m.model_id}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {m.isRecommended && (
                                            <span className="text-[8px] font-black uppercase tracking-widest bg-primary-100 dark:bg-primary-900/40 text-primary-600 dark:text-primary-300 px-1.5 py-0.5 rounded-lg">Best</span>
                                        )}
                                        <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-lg ${PROVIDER_COLORS[m.provider] || 'bg-gray-100 text-gray-600'}`}>
                                            {PROVIDER_LABELS[m.provider] || m.provider}
                                        </span>
                                        {order !== null && (
                                            <span className="text-[9px] font-black text-white bg-primary-600 rounded-full w-5 h-5 flex items-center justify-center shrink-0">{order}</span>
                                        )}
                                    </div>
                                </label>
                            );
                        })}
                        {fallbackChain.length > 1 && (
                            <p className="text-[9px] font-bold text-primary-500 dark:text-primary-400 mt-2">
                                ✓ {fallbackChain.length} models in fallback chain — auto-switches on quota errors
                            </p>
                        )}
                    </div>
                )}
            </AccordionSection>
            <AccordionSection title="Capabilities" icon={<ZapIcon className="w-4 h-4" />} defaultOpen={false}>
                <div className="space-y-3">
                    <ToggleRow label="Chat UI" checked={config.enableChat !== false} onChange={v => setConfig(p => ({...p, enableChat: v}))} />
                    <ToggleRow label="Suggested actions" checked={config.showSuggestedActions !== false} onChange={v => setConfig(p => ({...p, showSuggestedActions: v}))} />
                    <ToggleRow label="Store product cards" checked={!!config.showProductCards} onChange={v => setConfig(p => ({...p, showProductCards: v}))} />
                    <ToggleRow label="Interactive booking calendar" checked={!!config.bookingSchedule} onChange={v => setConfig(p => ({ ...p, bookingSchedule: v ? {
                        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                        start: '09:00', end: '17:00', minutes: 30, days: [1, 2, 3, 4, 5],
                    } : undefined }))} />
                    {config.bookingSchedule && (
                        <fieldset className="grid gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                            <legend>Booking hours</legend>
                            <p>Use the same timezone and slot length across this workspace. One booking per slot.</p>
                            <label>Timezone (IANA)
                                <input className="w-full rounded border bg-transparent p-2" value={config.bookingSchedule.timezone}
                                    onChange={e => setConfig(p => ({ ...p, bookingSchedule: { ...p.bookingSchedule!, timezone: e.target.value } }))} />
                            </label>
                            <div className="flex flex-wrap gap-2">
                                {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day, index) => (
                                    <label key={day}><input type="checkbox" checked={config.bookingSchedule!.days.includes(index)}
                                        onChange={e => setConfig(p => {
                                            const s = p.bookingSchedule!;
                                            return { ...p, bookingSchedule: { ...s, days: e.target.checked ? [...s.days, index] : s.days.filter(d => d !== index) } };
                                        })} /> {day}</label>
                                ))}
                            </div>
                            {(['start', 'end'] as const).map(field => (
                                <label key={field} className="flex justify-between">{field === 'start' ? 'Open' : 'Close'}
                                    <input type="time" className="bg-transparent" value={config.bookingSchedule![field]}
                                        onChange={e => setConfig(p => ({ ...p, bookingSchedule: { ...p.bookingSchedule!, [field]: e.target.value } }))} />
                                </label>
                            ))}
                            <label>Duration <select className="bg-transparent" value={config.bookingSchedule.minutes}
                                onChange={e => setConfig(p => ({ ...p, bookingSchedule: { ...p.bookingSchedule!, minutes: Number(e.target.value) } }))}>
                                {[15,30,60,90,120].map(n => <option key={n} value={n}>{n} minutes</option>)}
                            </select></label>
                        </fieldset>
                    )}
                    <ToggleRow label="Voice UI" checked={config.enableVoice !== false} onChange={v => setConfig(p => ({...p, enableVoice: v}))} />
                    <ToggleRow label="History Tab" checked={config.enableHistory !== false} onChange={v => setConfig(p => ({...p, enableHistory: v}))} />
                </div>
            </AccordionSection>

            {/* Voice Channel Setup - Only shown when PHONE CALL is selected */}
            {isVoiceChannel && (
                <AccordionSection title="Inbound Call Behavior" icon={<PhoneIcon className="w-4 h-4" />} defaultOpen={true}>
                    <div className="space-y-6">
                        <div className="rounded-2xl border border-sky-100 dark:border-sky-500/20 bg-sky-50/70 dark:bg-sky-900/10 p-4">
                            <p className="text-[9px] font-black text-sky-600 dark:text-sky-300 uppercase tracking-widest mb-2">📞 Inbound Voice Agent</p>
                            <p className="text-[10px] font-bold text-sky-700/80 dark:text-sky-200/80 leading-relaxed">
                                This panel is only for how this agent behaves on incoming calls. Phone numbers, providers, and outbound dialing now belong in the workspace Calls app.
                            </p>
                        </div>

                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] px-4 py-3">
                            <div>
                                <p className="text-[10px] font-black text-gray-900 dark:text-white uppercase tracking-widest">Use this agent for calls</p>
                                <p className="mt-1 text-[10px] font-bold text-gray-500 dark:text-gray-400">Assign or remove this agent from voice call handling without touching workspace telephony credentials.</p>
                            </div>
                            <button
                                onClick={() => setVoiceAssignment(!config.activeIntegrations.includes('voice'))}
                                className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${config.activeIntegrations.includes('voice') ? 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300' : 'bg-sky-600 text-white shadow-lg shadow-sky-500/20'}`}
                            >
                                {config.activeIntegrations.includes('voice') ? 'Remove Agent' : 'Use Agent'}
                            </button>
                        </div>

                        <div>
                            <label htmlFor="builderIncomingCallGreeting" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Incoming Call Greeting</label>
                            <textarea
                                id="builderIncomingCallGreeting"
                                name="incoming_call_greeting"
                                autoComplete="off"
                                rows={3}
                                value={String(voiceBehavior.incomingGreeting || config.welcomeMessage || `Hello, this is ${config.assistantName || 'your assistant'}. How can I help you today?`)}
                                onChange={(e) => updateVoiceField('incomingGreeting', e.target.value)}
                                className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-semibold outline-none resize-none"
                            />
                        </div>

                        <div>
                            <label htmlFor="builderPhonePrompt" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Phone Conversation Prompt</label>
                            <textarea
                                id="builderPhonePrompt"
                                name="phone_conversation_prompt"
                                autoComplete="off"
                                rows={5}
                                value={String(voiceBehavior.systemPrompt || config.systemPrompt || '')}
                                onChange={(e) => updateVoiceField('systemPrompt', e.target.value)}
                                className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-semibold outline-none resize-none"
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="builderVoiceFallback" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Fallback Action</label>
                                <select
                                    id="builderVoiceFallback"
                                    name="voice_fallback"
                                    value={String(voiceBehavior.fallback || 'Human Handoff')}
                                    onChange={(e) => updateVoiceField('fallback', e.target.value)}
                                    className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[10px] font-bold uppercase tracking-wide outline-none"
                                >
                                    <option>Human Handoff</option>
                                    <option>Collect Contact</option>
                                    <option>End Call Politely</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="builderVoiceTransferTarget" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Transfer Target</label>
                                <input
                                    id="builderVoiceTransferTarget"
                                    name="voice_transfer_target"
                                    autoComplete="tel"
                                    value={String(voiceBehavior.transferTarget || '')}
                                    onChange={(e) => updateVoiceField('transferTarget', e.target.value)}
                                    placeholder="Optional: +1 555 123 4567"
                                    className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[11px] font-semibold outline-none"
                                />
                            </div>
                        </div>

                        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/30 rounded-xl p-4 flex gap-3">
                            <span className="text-xl flex-shrink-0">💡</span>
                            <div>
                                <p className="text-[10px] font-black text-blue-800 dark:text-blue-300 uppercase tracking-wide mb-1">Keep connections separate</p>
                                <p className="text-[9px] text-blue-700 dark:text-blue-400 leading-relaxed">Do not enter Twilio or provider details here. Agent Builder should only control call behavior, not workspace telephony connections.</p>
                            </div>
                        </div>
                    </div>
                </AccordionSection>
            )}

            {/* Website Widget Behavior - only for web/chat channel */}
            {isWebChannel && (
            <AccordionSection title="Website Widget Behavior" icon={<GlobeIcon className="w-4 h-4" />} defaultOpen={true}>
                <div className="space-y-5">
                    <div className="rounded-2xl border border-primary-100 dark:border-primary-500/20 bg-primary-50/70 dark:bg-primary-900/10 p-3.5">
                        <p className="text-[9px] font-black text-primary-600 dark:text-primary-300 uppercase tracking-widest">🌐 Widget Channel</p>
                        <p className="mt-1 text-[10px] font-bold text-primary-700/80 dark:text-primary-200/80">
                            These settings control how the chat widget behaves on your website. The visual design is managed in the Web UI designer tab.
                        </p>
                    </div>

                    <ToggleRow
                        label="Collect Lead Info"
                        checked={webConfig.collectLeadInfo === true}
                        onChange={v => updateWebField('collectLeadInfo', v)}
                    />
                    {webConfig.collectLeadInfo === true && (
                        <div className="space-y-3 pl-2">
                            <ToggleRow label="Require Name" checked={webConfig.requireName !== false} onChange={v => updateWebField('requireName', v)} />
                            <ToggleRow label="Require Email" checked={webConfig.requireEmail !== false} onChange={v => updateWebField('requireEmail', v)} />
                        </div>
                    )}

                    <ToggleRow
                        label="Auto-Open Widget"
                        checked={webConfig.autoOpen === true}
                        onChange={v => updateWebField('autoOpen', v)}
                    />
                    {webConfig.autoOpen === true && (
                        <div>
                            <label htmlFor="builderAutoOpenDelay" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Auto-Open Delay (seconds)</label>
                            <input
                                id="builderAutoOpenDelay"
                                name="auto_open_delay"
                                type="number"
                                min={0}
                                max={60}
                                value={String(webConfig.autoOpenDelay ?? 3)}
                                onChange={e => updateWebField('autoOpenDelay', parseInt(e.target.value, 10) || 0)}
                                className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[11px] font-semibold outline-none"
                            />
                        </div>
                    )}

                    <div>
                        <label htmlFor="builderAllowedDomains" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Allowed Domains</label>
                        <input
                            id="builderAllowedDomains"
                            name="allowed_domains"
                            autoComplete="off"
                            value={String(webConfig.allowedDomains ?? '')}
                            onChange={e => updateWebField('allowedDomains', e.target.value)}
                            placeholder="e.g. yoursite.com, app.yoursite.com"
                            className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[11px] font-semibold outline-none"
                        />
                        <p className="text-[9px] text-gray-400 mt-1 px-1">Comma-separated. Leave blank to allow all domains.</p>
                    </div>

                    <div>
                        <label htmlFor="builderOfflineMessage" className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Offline Message</label>
                        <textarea
                            id="builderOfflineMessage"
                            name="offline_message"
                            autoComplete="off"
                            rows={2}
                            value={String(webConfig.offlineMessage ?? '')}
                            onChange={e => updateWebField('offlineMessage', e.target.value)}
                            placeholder="We're currently offline. Leave a message and we'll get back to you."
                            className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-semibold outline-none resize-none"
                        />
                    </div>
                </div>
            </AccordionSection>
            )}

            {/* Flows / Integrations placeholder */}
            {!isVoiceChannel && !isWebChannel && !isSocialChannel && (
            <div className="rounded-3xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] p-6">
                <p className="text-[9px] font-black text-primary-600 dark:text-primary-300 uppercase tracking-widest mb-1">Channel Routing</p>
                <p className="text-[10px] font-bold text-gray-600 dark:text-gray-300 leading-relaxed">
                    This channel's behavior is managed outside the agent builder. Use the Flows builder or workspace Integrations panel to configure routing rules and connections for <span className="uppercase font-black text-gray-900 dark:text-white">{channel}</span>.
                </p>
            </div>
            )}

            {/* Social Channel Behavior - only shown for social channels (whatsapp, instagram, etc.) */}
            {isSocialChannel && (
            <AccordionSection title={`${String(scopedHandleKey).toUpperCase()} Behavior`} icon={<GlobeIcon className="w-4 h-4" />} defaultOpen={true}>
                <div className="space-y-4">
                    <div className="rounded-2xl border border-primary-100 dark:border-primary-500/20 bg-primary-50/70 dark:bg-primary-900/10 p-3.5">
                        <p className="text-[9px] font-black text-primary-600 dark:text-primary-300 uppercase tracking-widest">Connection Scope</p>
                        <p className="mt-1 text-[10px] font-bold text-primary-700/80 dark:text-primary-200/80">
                            Workspace connections live in Integrations and Settings. This panel should only assign this agent to a channel and define channel-specific behavior.
                        </p>
                    </div>

                    {visibleHandles.map(handle => {
                        const handleConfig = getHandleConfig(handle.key);
                        const HandleIcon = handle.Icon;
                        return (
                            <div key={handle.key} className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] p-4 space-y-4">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-700 dark:text-gray-200">
                                            <HandleIcon className="w-4 h-4" />
                                        </div>
                                        <div>
                                        <p className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wide">{handle.label}</p>
                                        <p className={`text-[10px] font-bold uppercase tracking-wider ${
                                            handleConfig.connected ? 'text-gray-500' : 'text-gray-400'
                                        }`}>
                                            {handleConfig.connected ? `Assigned · ${String(handleConfig.verificationStatus).toUpperCase()}` : 'Not Assigned'}
                                        </p>
                                        {(handleConfig as any).credentialsStoredSecurely && (
                                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-[8px] font-black uppercase tracking-wider">🔒 Secured</span>
                                        )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            onClick={() => setHandleConnection(handle.key, !handleConfig.connected)}
                                            className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${handleConfig.connected ? 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300' : 'bg-primary-600 text-white shadow-lg shadow-primary-500/20'}`}
                                        >
                                            {handleConfig.connected ? 'Remove Agent' : 'Use Agent'}
                                        </button>
                                    </div>
                                </div>

                                {handleConfig.connected && (
                                    <div className="grid grid-cols-1 gap-3">
                                        <div className="bg-primary-50/70 dark:bg-primary-900/10 border border-primary-100 dark:border-primary-500/20 rounded-xl px-3 py-2.5">
                                            <p className="text-[9px] font-black text-primary-700 dark:text-primary-300 uppercase tracking-widest">Connection Setup</p>
                                            <p className="mt-1 text-[10px] font-bold text-primary-700/80 dark:text-primary-200/80">
                                                Configure credentials and webhooks in the workspace connection areas. This section controls only behavior and routing for this agent.
                                            </p>
                                        </div>

                                        <div>
                                            <label htmlFor={`socialWelcomeMessage-${handle.key}`} className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Welcome Message</label>
                                            <input
                                                id={`socialWelcomeMessage-${handle.key}`}
                                                name="social_welcome_message"
                                                autoComplete="off"
                                                value={handleConfig.welcomeMessage}
                                                onChange={(e) => updateHandleField(handle.key, 'welcomeMessage', e.target.value)}
                                                className="w-full bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[11px] font-semibold outline-none"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label htmlFor={`socialTone-${handle.key}`} className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Tone</label>
                                                <select
                                                    id={`socialTone-${handle.key}`}
                                                    name="social_tone"
                                                    value={handleConfig.tone}
                                                    onChange={(e) => updateHandleField(handle.key, 'tone', e.target.value)}
                                                    className="w-full bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[10px] font-bold uppercase tracking-wide outline-none"
                                                >
                                                    <option>Professional</option>
                                                    <option>Friendly</option>
                                                    <option>Sales</option>
                                                    <option>Support</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label htmlFor={`socialBusinessHours-${handle.key}`} className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Business Hours</label>
                                                <select
                                                    id={`socialBusinessHours-${handle.key}`}
                                                    name="social_business_hours"
                                                    value={handleConfig.businessHours}
                                                    onChange={(e) => updateHandleField(handle.key, 'businessHours', e.target.value)}
                                                    className="w-full bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[10px] font-bold uppercase tracking-wide outline-none"
                                                >
                                                    <option>Always On</option>
                                                    <option>Office Hours</option>
                                                    <option>Custom</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label htmlFor={`socialFallback-${handle.key}`} className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Fallback</label>
                                                <select
                                                    id={`socialFallback-${handle.key}`}
                                                    name="social_fallback"
                                                    value={handleConfig.fallback}
                                                    onChange={(e) => updateHandleField(handle.key, 'fallback', e.target.value)}
                                                    className="w-full bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[10px] font-bold uppercase tracking-wide outline-none"
                                                >
                                                    <option>Human Handoff</option>
                                                    <option>Collect Contact</option>
                                                    <option>Auto Close</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label htmlFor={`socialCommentsPolicy-${handle.key}`} className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Comments Policy</label>
                                                <select
                                                    id={`socialCommentsPolicy-${handle.key}`}
                                                    name="social_comments_policy"
                                                    value={handleConfig.commentsPolicy}
                                                    onChange={(e) => updateHandleField(handle.key, 'commentsPolicy', e.target.value)}
                                                    className="w-full bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-xl p-3 text-[10px] font-bold uppercase tracking-wide outline-none"
                                                >
                                                    <option value="dm_only">DM Only</option>
                                                    <option value="dm_comments">DM + Comments</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </AccordionSection>
            )}
        </div>
    );
}

// ─── Flow Tab ────────────────────────────────────────────────────────────────

export const CHANNEL_TRIGGER_MAP: Record<string, string> = {
    whatsapp: 'WhatsApp Incoming',
    instagram: 'Instagram DM',
    facebook: 'Facebook Message',
    telegram: 'Telegram Message',
};

export function buildFlowFromAgentConfig(config: any): { nodes: AgentNode[]; edges: FlowEdge[] } {
    const nodes: AgentNode[] = [];
    const edges: FlowEdge[] = [];

    const activeChannels = (config.activeIntegrations || []).filter(
        (ch: string) => CHANNEL_TRIGGER_MAP[ch],
    );

    const colSpacing = 300;
    const rowSpacing = 160;
    const totalTriggers = Math.max(activeChannels.length, 1);
    const canvasH = totalTriggers * rowSpacing;
    const triggerX = 60;
    const centerY = Math.max(canvasH / 2 - 60, 60);

    // ── Column 1: Channel triggers ──────────────────────────────────────────
    const triggerIds: string[] = [];

    if (activeChannels.length === 0) {
        const tmpl = NODE_TEMPLATE_REGISTRY.find(t => t.label === 'New Message');
        if (tmpl) {
            const node = createNodeFromTemplate(tmpl, { x: triggerX, y: centerY });
            nodes.push(node);
            triggerIds.push(node.id);
        }
    } else {
        activeChannels.forEach((ch: string, i: number) => {
            const label = CHANNEL_TRIGGER_MAP[ch];
            const tmpl = NODE_TEMPLATE_REGISTRY.find(t => t.label === label);
            if (!tmpl) return;
            const node = createNodeFromTemplate(tmpl, { x: triggerX, y: 60 + i * rowSpacing });
            nodes.push(node);
            triggerIds.push(node.id);
        });
    }

    // ── Column 2: AI Generate ───────────────────────────────────────────────
    const llmTmpl = NODE_TEMPLATE_REGISTRY.find(t => t.label === 'AI Generate');
    if (!llmTmpl || triggerIds.length === 0) return { nodes, edges };

    const llmNode = createNodeFromTemplate(llmTmpl, { x: triggerX + colSpacing, y: centerY });
    llmNode.config = { ...llmNode.config, model: config.llmModel || 'gemini-3-flash-preview' };
    if (config.systemPrompt) llmNode.label = 'AI Reply';
    nodes.push(llmNode);

    for (const tid of triggerIds) {
        edges.push({
            id: `e_${tid}_llm`,
            sourceNodeId: tid,
            sourcePinId: 'message',
            targetNodeId: llmNode.id,
            targetPinId: 'prompt',
            dataType: 'string',
        });
    }

    // ── Column 3: Booking intent check ─────────────────────────────────────
    const condTmpl = NODE_TEMPLATE_REGISTRY.find(t => t.label === 'If / Else');
    if (!condTmpl) return { nodes, edges };

    const condNode = createNodeFromTemplate(condTmpl, { x: triggerX + colSpacing * 2, y: centerY });
    condNode.label = 'Booking Intent?';
    condNode.config = { ...condNode.config, field: 'intent', operator: 'equals', compareTo: 'booking' };
    nodes.push(condNode);

    edges.push({
        id: 'e_llm_cond',
        sourceNodeId: llmNode.id,
        sourcePinId: 'response',
        targetNodeId: condNode.id,
        targetPinId: 'value',
        dataType: 'string',
    });

    // ── Column 4a: Send Reply (false branch) ────────────────────────────────
    const replyTmpl = NODE_TEMPLATE_REGISTRY.find(t => t.label === 'Send Reply');
    if (replyTmpl) {
        const replyNode = createNodeFromTemplate(replyTmpl, { x: triggerX + colSpacing * 3, y: centerY - 100 });
        nodes.push(replyNode);
        edges.push({
            id: 'e_cond_reply',
            sourceNodeId: condNode.id,
            sourcePinId: 'false',
            targetNodeId: replyNode.id,
            targetPinId: 'message',
            dataType: 'any',
        });
    }

    // ── Column 4b: Human Handoff / Booking (true branch) ───────────────────
    const anyHandoff = (config.activeIntegrations || []).some(
        (ch: string) => config.integrationConfig?.[ch]?.fallback === 'Human Handoff',
    );
    const handoffTmpl = NODE_TEMPLATE_REGISTRY.find(t => t.type === 'human_handoff');
    if (handoffTmpl) {
        const handoffNode = createNodeFromTemplate(handoffTmpl, { x: triggerX + colSpacing * 3, y: centerY + 80 });
        handoffNode.label = anyHandoff ? 'Human Handoff' : 'Book Appointment';
        nodes.push(handoffNode);
        edges.push({
            id: 'e_cond_handoff',
            sourceNodeId: condNode.id,
            sourcePinId: 'true',
            targetNodeId: handoffNode.id,
            targetPinId: 'trigger',
            dataType: 'any',
        });
    }

    return { nodes, edges };
}

// ─── BuilderPanel ─────────────────────────────────────────────────────────────

const BuilderPanel: React.FC<{ channel: AgentChannel }> = ({ channel }) => {
    const [tab, setTab] = useState<'designer' | 'modules'>('designer');
    const isWebVisualChannel = channel === 'web' || channel === 'chat';

    return (
        <div className="flex flex-col h-full">
            <div className="p-1 mx-6 mt-6 bg-gray-100 dark:bg-white/5 rounded-[20px] flex shrink-0 border border-gray-200 dark:border-white/5">
                <button onClick={() => setTab('designer')} className={`flex-1 py-3 text-[11px] font-black uppercase tracking-[0.16em] rounded-2xl transition-all ${tab === 'designer' ? 'bg-white dark:bg-primary-600 text-primary-600 dark:text-white shadow-xl' : 'text-gray-400'}`}>Web UI</button>
                <button onClick={() => setTab('modules')} className={`flex-1 py-3 text-[11px] font-black uppercase tracking-[0.16em] rounded-2xl transition-all ${tab === 'modules' ? 'bg-white dark:bg-primary-600 text-primary-600 dark:text-white shadow-xl' : 'text-gray-400'}`}>Behavior</button>
            </div>
            <div className="flex-1 px-6 py-8 overflow-y-auto scrollbar-hide">
                {tab === 'designer' ? (
                    isWebVisualChannel ? (
                        <WebDesigner />
                    ) : (
                        <div className="rounded-3xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] p-6">
                            <p className="text-[10px] font-black text-primary-600 dark:text-primary-300 uppercase tracking-[0.2em]">Shared Designer</p>
                            <h3 className="mt-2 text-sm font-black text-gray-900 dark:text-white uppercase tracking-wide">{String(channel).toUpperCase()} uses the global widget style</h3>
                            <p className="mt-2 text-xs font-bold text-gray-500 dark:text-gray-300 leading-relaxed">
                                Visual layout controls are shared from Website Chat. Use the Behavior panel for channel-specific tone, fallback, business hours, and comments policy.
                            </p>
                        </div>
                    )
                ) : (
                    <ModuleSettings channel={channel} />
                )}
            </div>
        </div>
    );
}
export default BuilderPanel;

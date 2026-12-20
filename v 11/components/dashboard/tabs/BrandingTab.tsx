import React, { useState, useEffect, useRef } from 'react';
import { Workspace } from '../../../types';
import { supabase } from '../../../lib/supabase';

interface BrandingTabProps {
    workspace: Workspace;
    showToast: (message: string) => void;
    onUpdateWorkspace: (updates: Partial<Workspace>) => void;
}

const ACCENT_PRESETS = [
    '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
    '#f97316', '#eab308', '#22c55e', '#14b8a6',
    '#06b6d4', '#3b82f6', '#1e293b', '#000000',
];

const WIDGET_THEMES = [
    { value: 'light', label: 'Light', desc: 'White background, dark text' },
    { value: 'dark',  label: 'Dark',  desc: 'Dark background, white text' },
    { value: 'auto',  label: 'Auto',  desc: 'Matches visitor system preference' },
] as const;

interface BrandingData {
    logo_url: string;
    accent_color: string;
    custom_domain: string;
    domain_verified: boolean;
    widget_theme: 'light' | 'dark' | 'auto';
    chatbot_header: string;
    chatbot_greeting: string;
}

const DEFAULT_BRANDING: BrandingData = {
    logo_url: '',
    accent_color: '#6366f1',
    custom_domain: '',
    domain_verified: false,
    widget_theme: 'light',
    chatbot_header: '',
    chatbot_greeting: '',
};

const BrandingTab: React.FC<BrandingTabProps> = ({ workspace, showToast, onUpdateWorkspace }) => {
    const [form, setForm]           = useState<BrandingData>(DEFAULT_BRANDING);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving]   = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [dirty, setDirty]         = useState(false);
    const fileInputRef              = useRef<HTMLInputElement>(null);

    /* ── Fetch existing branding ── */
    useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            const { data, error } = await supabase
                .from('workspaces')
                .select('logo_url, accent_color, custom_domain, domain_verified, widget_theme, chatbot_header, chatbot_greeting')
                .eq('id', workspace.id)
                .single();

            if (!error && data) {
                setForm({
                    logo_url:        data.logo_url        ?? '',
                    accent_color:    data.accent_color    ?? '#6366f1',
                    custom_domain:   data.custom_domain   ?? '',
                    domain_verified: !!data.domain_verified,
                    widget_theme:    (data.widget_theme   ?? 'light') as BrandingData['widget_theme'],
                    chatbot_header:  data.chatbot_header  ?? '',
                    chatbot_greeting: data.chatbot_greeting ?? '',
                });
            }
            setIsLoading(false);
        };
        load();
    }, [workspace.id]);

    const update = <K extends keyof BrandingData>(key: K, value: BrandingData[K]) => {
        setForm(prev => ({ ...prev, [key]: value }));
        setDirty(true);
    };

    /* ── Logo upload ── */
    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            showToast('Logo must be under 2 MB');
            return;
        }

        setIsUploading(true);
        try {
            const ext       = file.name.split('.').pop();
            const path      = `${workspace.id}/logo-${Date.now()}.${ext}`;
            const storagePath = `workspace-logos/${path}`;
            const { error } = await supabase.storage
                .from('avatars')
                .upload(storagePath, file, { upsert: true, contentType: file.type });

            if (error) throw error;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(storagePath);

            const { error: saveError } = await supabase
                .from('workspaces')
                .update({ logo_url: publicUrl })
                .eq('id', workspace.id);
            if (saveError) throw saveError;

            setForm(prev => ({ ...prev, logo_url: publicUrl }));
            onUpdateWorkspace({ logo_url: publicUrl });
            showToast('Logo saved');
        } catch {
            showToast('Upload failed. Use a PNG, SVG, or WebP under 2 MB, or paste a public image URL.');
        } finally {
            setIsUploading(false);
        }
    };

    /* ── Save ── */
    const handleSave = async () => {
        setIsSaving(true);
        const { error } = await supabase
            .from('workspaces')
            .update({
                logo_url:       form.logo_url       || null,
                accent_color:   form.accent_color,
                brand_color:    form.accent_color,
                custom_domain:  form.custom_domain  || null,
                widget_theme:   form.widget_theme,
                chatbot_header: form.chatbot_header || null,
                chatbot_greeting: form.chatbot_greeting || null,
            })
            .eq('id', workspace.id);

        setIsSaving(false);
        if (error) { showToast('Save failed: ' + error.message); return; }
        setDirty(false);
        showToast('Branding saved ✓');
        onUpdateWorkspace({
            logo_url:     form.logo_url,
            accent_color: form.accent_color,
        });
    };

    if (isLoading) {
        return (
            <div className="p-6 space-y-6 animate-pulse">
                {[1,2,3].map(i => (
                    <div key={i} className="h-24 rounded-2xl bg-gray-100 dark:bg-white/5" />
                ))}
            </div>
        );
    }

    /* ── Accent CSS variable preview ── */
    const accent = form.accent_color || '#6366f1';

    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 custom-scrollbar bg-bg-subtle text-fg-primary">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">Public experience</p>
                    <h2 className="mt-1 text-2xl font-semibold tracking-tight text-fg-primary">Branding</h2>
                    <p className="text-sm text-fg-secondary mt-1">Customize the customer-facing widget without changing your dashboard theme.</p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={isSaving || !dirty}
                    style={{ backgroundColor: dirty ? accent : undefined }}
                    className={`px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition-all shadow-sm active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed min-h-[44px] ${!dirty ? 'bg-gray-300 dark:bg-white/10' : 'hover:opacity-90'}`}
                >
                    {isSaving ? 'Saving…' : dirty ? 'Save Changes' : 'Saved'}
                </button>
            </div>

            {/* Logo */}
            <section className="bg-surface border border-border-default rounded-xl p-6 space-y-5">
                <h3 className="text-sm font-semibold text-fg-primary">Workspace Logo</h3>
                <div className="flex items-center gap-6 flex-wrap">
                    {/* Preview */}
                    <div
                        className="w-20 h-20 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden border-2"
                        style={{ borderColor: accent + '40', backgroundColor: accent + '15' }}
                    >
                        {form.logo_url ? (
                            <img src={form.logo_url} alt="logo" className="w-full h-full object-contain" />
                        ) : (
                            <span className="text-3xl font-black" style={{ color: accent }}>
                                {workspace.name[0]}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-col gap-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml,image/webp"
                            className="hidden"
                            onChange={handleLogoUpload}
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                            className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 transition-all disabled:opacity-50"
                        >
                            {isUploading ? 'Uploading…' : 'Upload Logo'}
                        </button>
                        {form.logo_url && (
                            <button
                                onClick={() => update('logo_url', '')}
                                className="text-xs font-bold text-red-500 hover:underline text-left"
                            >
                                Remove logo
                            </button>
                        )}
                        <p className="text-[10px] text-gray-400 dark:text-gray-500">PNG, SVG, WebP — max 2 MB</p>
                    </div>

                    {/* URL input fallback */}
                    <div className="flex-1 min-w-[200px]">
                        <label className="text-[10px] font-black uppercase tracking-[0.15em] text-gray-400 mb-2 block">Or paste URL</label>
                        <input
                            type="url"
                            placeholder="https://…"
                            value={form.logo_url}
                            onChange={e => update('logo_url', e.target.value)}
                            className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500/30 transition-all"
                        />
                    </div>
                </div>
            </section>

            {/* Accent colour */}
            <section className="bg-surface border border-border-default rounded-xl p-6 space-y-5">
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">Accent Color</h3>
                <div className="flex flex-wrap gap-3 items-center">
                    {ACCENT_PRESETS.map(c => (
                        <button
                            key={c}
                            onClick={() => update('accent_color', c)}
                            className="w-9 h-9 rounded-full transition-all no-min hover:scale-110 active:scale-95"
                            style={{
                                backgroundColor: c,
                                outline: form.accent_color === c ? `3px solid ${c}` : 'none',
                                outlineOffset: '3px',
                            }}
                            title={c}
                        />
                    ))}
                    {/* Custom HEX picker */}
                    <div className="flex items-center gap-2 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2">
                        <input
                            type="color"
                            value={form.accent_color}
                            onChange={e => update('accent_color', e.target.value)}
                            className="w-7 h-7 rounded-md border-0 bg-transparent cursor-pointer no-min"
                        />
                        <input
                            type="text"
                            value={form.accent_color}
                            onChange={e => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && update('accent_color', e.target.value)}
                            className="w-24 bg-transparent text-sm font-mono text-gray-700 dark:text-gray-300 outline-none"
                            maxLength={7}
                        />
                    </div>
                </div>
                {/* Live preview strip */}
                <div className="flex items-center gap-3 mt-2 p-4 rounded-xl" style={{ backgroundColor: accent + '12' }}>
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-sm no-min" style={{ backgroundColor: accent }}>{workspace.name[0]}</div>
                    <div>
                        <div className="text-sm font-black" style={{ color: accent }}>{workspace.name}</div>
                        <div className="text-xs text-gray-500">Live preview of accent color</div>
                    </div>
                    <span className="ml-auto rounded-xl px-4 py-2 text-xs font-semibold text-white" style={{ backgroundColor: accent }} aria-hidden="true">Preview</span>
                </div>
            </section>

            {/* Chatbot Appearance */}
            <section className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6 space-y-5">
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">Chat Widget Appearance</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                        <label className="text-[10px] font-black uppercase tracking-[0.15em] text-gray-400 mb-2 block">Widget Theme</label>
                        <div className="grid grid-cols-3 gap-2">
                            {WIDGET_THEMES.map(t => (
                                <button
                                    key={t.value}
                                    onClick={() => update('widget_theme', t.value)}
                                    className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all ${
                                        form.widget_theme === t.value
                                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                                            : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                                    }`}
                                >
                                    <span className="text-xs font-black text-gray-800 dark:text-white">{t.label}</span>
                                    <span className="text-[9px] text-gray-400 mt-0.5 leading-tight">{t.desc}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-[0.15em] text-gray-400 mb-2 block">Header Title</label>
                            <input
                                type="text"
                                placeholder={workspace.name}
                                value={form.chatbot_header}
                                onChange={e => update('chatbot_header', e.target.value)}
                                className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500/30 transition-all"
                                maxLength={60}
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-[0.15em] text-gray-400 mb-2 block">Opening Greeting</label>
                            <textarea
                                rows={3}
                                placeholder={`Hi! I'm the ${workspace.name} assistant. How can I help you today?`}
                                value={form.chatbot_greeting}
                                onChange={e => update('chatbot_greeting', e.target.value)}
                                className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500/30 transition-all resize-none custom-scrollbar"
                                maxLength={200}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Custom Domain */}
            <section className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">Custom Domain</h3>
                    {form.domain_verified && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-[10px] font-black uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                            Verified
                        </span>
                    )}
                </div>
                <div className="flex gap-3 flex-wrap">
                    <input
                        type="text"
                        placeholder="chat.yourbrand.com"
                        value={form.custom_domain}
                        onChange={e => update('custom_domain', e.target.value)}
                        className="flex-1 min-w-[200px] bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-mono text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500/30 transition-all"
                    />
                    <button
                        type="button"
                        disabled={!form.custom_domain}
                        onClick={() => {
                            void navigator.clipboard.writeText(`${form.custom_domain} CNAME widget.coreply.ai`);
                            showToast('DNS record copied');
                        }}
                        className="rounded-xl border border-gray-200 px-4 py-3 text-xs font-semibold text-gray-700 disabled:opacity-40 dark:border-white/10 dark:text-gray-200"
                    >
                        Copy DNS
                    </button>
                </div>
                {form.custom_domain && !form.domain_verified && (
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/40 rounded-xl text-sm text-amber-700 dark:text-amber-400">
                        <p className="font-black text-xs uppercase tracking-wider mb-2">DNS Verification Required</p>
                        <p className="font-medium">Add a CNAME record pointing <code className="bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 rounded font-mono text-xs">{form.custom_domain}</code> → <code className="bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 rounded font-mono text-xs">widget.coreply.ai</code></p>
                        <p className="text-xs mt-1 opacity-75">DNS propagation may take up to 48 hours.</p>
                    </div>
                )}
            </section>
        </div>
    );
};

export default BrandingTab;

import React, { useEffect, useState } from 'react';
import { AgentChannel, PrebuiltVoiceName } from '../types';
import { CloseIcon } from './icons/CloseIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';
import { MonitorIcon } from './icons/MonitorIcon';
import { BotIcon } from './icons/BotIcon';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { FacebookIcon } from './icons/FacebookIcon';
import { InstagramIcon } from './icons/InstagramIcon';
import { PhoneIcon } from './icons/PhoneIcon';
import { GlobeIcon } from './icons/GlobeIcon';
import { UploadIcon } from './icons/UploadIcon';
import { supabase } from '../lib/supabase';

const FALLBACK_AVATARS = [
    '/icons/icon-192.svg',
];

const FAVORITE_VOICES_STORAGE_KEY = 'agent_wizard_favorite_voices';

const AGENT_ROLES = [
    { value: 'support', label: 'Customer Support', icon: '🛟', prompt: 'You are a helpful customer support assistant.' },
    { value: 'sales', label: 'Sales Assistant', icon: '💰', prompt: 'You are a sales assistant helping customers find the right products.' },
    { value: 'hr', label: 'HR Assistant', icon: '👥', prompt: 'You are an HR assistant helping with employee inquiries.' },
    { value: 'scheduler', label: 'Appointment Scheduler', icon: '📅', prompt: 'You are an appointment scheduling assistant.' },
    { value: 'custom', label: 'Custom Role', icon: '✨', prompt: 'You are a helpful AI assistant.' },
];

const VOICE_STYLE_HINTS: Record<PrebuiltVoiceName, string> = {
    [PrebuiltVoiceName.ZEPHYR]: 'Bright',
    [PrebuiltVoiceName.PUCK]: 'Upbeat',
    [PrebuiltVoiceName.CHARON]: 'Informative',
    [PrebuiltVoiceName.KORE]: 'Firm',
    [PrebuiltVoiceName.FENRIR]: 'Excitable',
    [PrebuiltVoiceName.LEDA]: 'Youthful',
    [PrebuiltVoiceName.ORUS]: 'Firm',
    [PrebuiltVoiceName.AOEDE]: 'Breezy',
    [PrebuiltVoiceName.CALLIRRHOE]: 'Easy-going',
    [PrebuiltVoiceName.AUTONOE]: 'Bright',
    [PrebuiltVoiceName.ENCELADUS]: 'Breathy',
    [PrebuiltVoiceName.IAPETUS]: 'Clear',
    [PrebuiltVoiceName.UMBRIEL]: 'Easy-going',
    [PrebuiltVoiceName.ALGIEBA]: 'Smooth',
    [PrebuiltVoiceName.DESPINA]: 'Smooth',
    [PrebuiltVoiceName.ERINOME]: 'Clear',
    [PrebuiltVoiceName.ALGENIB]: 'Gravelly',
    [PrebuiltVoiceName.RASALGETHI]: 'Informative',
    [PrebuiltVoiceName.LAOMEDEIA]: 'Upbeat',
    [PrebuiltVoiceName.ACHERNAR]: 'Soft',
    [PrebuiltVoiceName.ALNILAM]: 'Firm',
    [PrebuiltVoiceName.SCHEDAR]: 'Even',
    [PrebuiltVoiceName.GACRUX]: 'Mature',
    [PrebuiltVoiceName.PULCHERRIMA]: 'Forward',
    [PrebuiltVoiceName.ACHIRD]: 'Friendly',
    [PrebuiltVoiceName.ZUBENELGENUBI]: 'Casual',
    [PrebuiltVoiceName.VINDEMIATRIX]: 'Gentle',
    [PrebuiltVoiceName.SADACHBIA]: 'Lively',
    [PrebuiltVoiceName.SADALTAGER]: 'Knowledgeable',
    [PrebuiltVoiceName.SULAFAT]: 'Warm',
};

const VOICE_OPTIONS = Object.values(PrebuiltVoiceName).map((voiceName) => ({
    value: voiceName,
    label: `${voiceName} (${VOICE_STYLE_HINTS[voiceName] || 'Balanced'})`,
    demo: '🎤',
}));

const CHANNELS = [
    { value: 'web' as AgentChannel, label: 'Website Chat', icon: GlobeIcon, desc: 'Embed on your website', popular: true },
    { value: 'whatsapp' as AgentChannel, label: 'WhatsApp', icon: WhatsAppIcon, desc: 'Business API integration', popular: true },
    { value: 'instagram' as AgentChannel, label: 'Instagram DMs', icon: InstagramIcon, desc: 'Auto-reply to messages', popular: false },
    { value: 'facebook' as AgentChannel, label: 'Facebook Messenger', icon: FacebookIcon, desc: 'Page messaging', popular: false },
    { value: 'voice' as AgentChannel, label: 'Voice Call', icon: PhoneIcon, desc: 'Phone assistant', popular: false },
];

export interface AgentCreationData {
    name: string;
    role: string;
    avatarUrl: string;
    voice: PrebuiltVoiceName;
    primaryChannel: AgentChannel;
    knowledgeFiles: File[];
    websiteUrls: string[];
}

interface AgentCreationWizardProps {
    saving?: boolean;
    onComplete: (data: AgentCreationData) => void;
    onCancel: () => void;
}

const AgentCreationWizard: React.FC<AgentCreationWizardProps> = ({ onComplete, onCancel, saving }) => {
    const [step, setStep] = useState(1);
    const [name, setName] = useState('');
    const [nameError, setNameError] = useState('');
    const [role, setRole] = useState('support');
    const [avatarUrl, setAvatarUrl] = useState('');
    const [avatarOptions, setAvatarOptions] = useState<string[]>([]);
    const [isLoadingAvatars, setIsLoadingAvatars] = useState(false);
    const [customAvatarUrl, setCustomAvatarUrl] = useState('');
    const [voice, setVoice] = useState<PrebuiltVoiceName>(PrebuiltVoiceName.KORE);
    const [voiceSearch, setVoiceSearch] = useState('');
    const [favoriteVoices, setFavoriteVoices] = useState<PrebuiltVoiceName[]>([]);
    const [knowledgeFiles, setKnowledgeFiles] = useState<File[]>([]);
    const [websiteUrls, setWebsiteUrls] = useState<string[]>([]);
    const [newUrl, setNewUrl] = useState('');
    const [primaryChannel, setPrimaryChannel] = useState<AgentChannel>('web');

    const progress = (step / 4) * 100;
    const selectedRole = AGENT_ROLES.find(r => r.value === role);

    useEffect(() => {
        const loadAvatarGallery = async () => {
            setIsLoadingAvatars(true);
            const { data, error } = await supabase
                .from('avatar_gallery')
                .select('url')
                .eq('is_active', true)
                .limit(24);

            const urls = error || !data || data.length === 0
                ? FALLBACK_AVATARS
                : data.map((row: any) => row.url).filter(Boolean);

            setAvatarOptions(urls);
            setAvatarUrl(current => current || urls[0] || FALLBACK_AVATARS[0]);
            setIsLoadingAvatars(false);
        };

        void loadAvatarGallery();
    }, []);

    useEffect(() => {
        try {
            const raw = localStorage.getItem(FAVORITE_VOICES_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return;
            const valid = parsed.filter((item): item is PrebuiltVoiceName => Object.values(PrebuiltVoiceName).includes(item));
            setFavoriteVoices(valid);
        } catch {
            // Ignore invalid local storage payloads.
        }
    }, []);

    useEffect(() => {
        localStorage.setItem(FAVORITE_VOICES_STORAGE_KEY, JSON.stringify(favoriteVoices));
    }, [favoriteVoices]);

    const toggleFavoriteVoice = (voiceName: PrebuiltVoiceName) => {
        setFavoriteVoices((prev) => {
            if (prev.includes(voiceName)) {
                return prev.filter((item) => item !== voiceName);
            }
            return [voiceName, ...prev].slice(0, 8);
        });
    };

    const normalizedVoiceSearch = voiceSearch.trim().toLowerCase();
    const filteredVoiceOptions = VOICE_OPTIONS.filter((option) => {
        if (!normalizedVoiceSearch) return true;
        return option.label.toLowerCase().includes(normalizedVoiceSearch) || option.value.toLowerCase().includes(normalizedVoiceSearch);
    }).sort((a, b) => {
        const aFav = favoriteVoices.includes(a.value) ? 0 : 1;
        const bFav = favoriteVoices.includes(b.value) ? 0 : 1;
        if (aFav !== bFav) return aFav - bFav;
        return a.value.localeCompare(b.value);
    });

    const validateStep1 = (): boolean => {
        if (!name.trim()) {
            setNameError('Agent name is required');
            return false;
        }
        if (name.trim().length < 2) {
            setNameError('Agent name must be at least 2 characters');
            return false;
        }
        if (name.trim().length > 50) {
            setNameError('Agent name must be less than 50 characters');
            return false;
        }
        setNameError('');
        return true;
    };

    const handleNameChange = (value: string) => {
        setName(value);
        if (nameError) setNameError(''); // Clear error on edit
    };

    const handleNext = () => {
        // Validate current step before proceeding
        if (step === 1 && !validateStep1()) {
            return;
        }
        if (step < 4) setStep(step + 1);
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
    };

    const handleFinish = () => {
        onComplete({
            name: name || 'New Assistant',
            role: selectedRole?.value || 'support',
            avatarUrl,
            voice,
            primaryChannel,
            knowledgeFiles,
            websiteUrls,
        });
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setKnowledgeFiles(prev => [...prev, ...Array.from(e.target.files!)]);
        }
    };

    const handleAddUrl = () => {
        if (newUrl.trim()) {
            setWebsiteUrls(prev => [...prev, newUrl.trim()]);
            setNewUrl('');
        }
    };

    const removeFile = (index: number) => {
        setKnowledgeFiles(prev => prev.filter((_, i) => i !== index));
    };

    const removeUrl = (index: number) => {
        setWebsiteUrls(prev => prev.filter((_, i) => i !== index));
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-xl p-1 sm:p-3 md:p-4 fade-in duration-300">
            <div className="w-full max-w-xs sm:max-w-2xl md:max-w-4xl max-h-[94vh] bg-white dark:bg-[#0B0C10] rounded-xl sm:rounded-[24px] md:rounded-[32px] shadow-[0_40px_100px_rgba(99,102,241,0.4)] border border-gray-100 dark:border-white/10 overflow-hidden zoom-in-95 duration-300 flex flex-col">
                {/* Progress Bar */}
                <div className="h-1 bg-gray-100 dark:bg-white/5">
                    <div className="h-full bg-gradient-to-r from-primary-500 to-purple-500 transition-all duration-500" style={{ width: `${progress}%` }} />
                </div>

                {/* Header */}
                <div className="px-2 sm:px-5 md:px-8 py-2 sm:py-4 md:py-6 border-b border-gray-100 dark:border-white/10 flex items-center justify-between bg-gradient-to-r from-primary-50 to-purple-50 dark:from-indigo-950/20 dark:to-purple-950/20">
                    <div>
                        <h2 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Create New Agent</h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider mt-0.5 sm:mt-1">Step {step} of 4</p>
                    </div>
                    <button onClick={onCancel} className="min-w-[44px] min-h-[44px] p-1 sm:p-2 rounded-xl hover:bg-white dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-all">
                        <CloseIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-2 sm:p-5 md:p-8 overflow-y-auto">
                    {/* Step 1: Agent Identity */}
                    {step === 1 && (
                        <div className="space-y-4 sm:space-y-6 md:space-y-8 fade-in duration-300">
                            <div className="text-center mb-4 sm:mb-8">
                                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-primary-500 to-purple-500 rounded-2xl flex items-center justify-center mx-auto mb-2 sm:mb-4 shadow-lg">
                                    <BotIcon className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                                </div>
                                <h3 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white mb-1 sm:mb-2">Agent Identity</h3>
                                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Give your AI assistant a name and personality</p>
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block">Agent Name <span className="text-red-500">*</span></label>
                                <input 
                                    type="text" 
                                    value={name} 
                                    onChange={e => handleNameChange(e.target.value)}
                                    placeholder="e.g., Sarah, Support Bot, AI Assistant"
                                    className={`w-full bg-white dark:bg-white/5 border-2 rounded-2xl p-3 sm:p-4 text-base font-bold outline-none dark:text-white transition-all min-h-[44px] ${
                                        nameError
                                            ? 'border-red-500 focus:ring-2 focus:ring-red-500/20'
                                            : 'border-gray-200 dark:border-white/10 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20'
                                    }`}
                                    autoFocus
                                />
                                {nameError && (
                                    <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-2">
                                        <span className="text-red-500 dark:text-red-400 text-xs font-black mt-0.5">!</span>
                                        <p className="text-red-700 dark:text-red-400 text-xs font-semibold">{nameError}</p>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block">Role</label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                                    {AGENT_ROLES.map(r => (
                                        <button
                                            key={r.value}
                                            onClick={() => setRole(r.value)}
                                            className={`p-3 sm:p-4 rounded-2xl border-2 transition-all text-left min-h-[44px] ${
                                                role === r.value 
                                                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10 shadow-lg' 
                                                    : 'border-gray-200 dark:border-white/10 hover:border-primary-300 dark:hover:border-primary-500/40'
                                            }`}
                                        >
                                            <div className="text-2xl mb-2">{r.icon}</div>
                                            <div className="text-sm font-bold text-gray-900 dark:text-white">{r.label}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block">Choose Avatar</label>
                                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-3">
                                    {avatarOptions.map(url => (
                                        <button
                                            key={url}
                                            onClick={() => setAvatarUrl(url)}
                                            className={`aspect-square rounded-2xl overflow-hidden border-4 transition-all hover:scale-105 min-h-[44px] ${
                                                avatarUrl === url 
                                                    ? 'border-primary-500 shadow-lg' 
                                                    : 'border-transparent hover:border-gray-300'
                                            }`}
                                        >
                                            <img src={url} alt="Avatar" className="w-full h-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                                {isLoadingAvatars && (
                                    <p className="mt-2 text-xs font-semibold text-gray-400">Loading avatar gallery...</p>
                                )}
                                <div className="mt-2 flex flex-col sm:flex-row gap-1 sm:gap-2">
                                    <input
                                        type="url"
                                        value={customAvatarUrl}
                                        onChange={e => setCustomAvatarUrl(e.target.value)}
                                        placeholder="Or paste your avatar URL"
                                        className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-2 sm:p-3 text-sm font-semibold outline-none dark:text-white focus:border-primary-500 min-h-[44px]"
                                    />
                                    <button
                                        onClick={() => {
                                            if (!customAvatarUrl.trim()) return;
                                            setAvatarUrl(customAvatarUrl.trim());
                                        }}
                                        className="px-3 sm:px-4 py-2 sm:py-3 bg-primary-600 text-white text-xs font-black uppercase tracking-wider rounded-xl hover:bg-primary-700 transition-colors min-h-[44px]"
                                    >
                                        Use URL
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block">Voice</label>
                                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2">Gemini TTS voices available in free tier limits: {VOICE_OPTIONS.length}</p>
                                <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 mb-2 sm:mb-3">
                                    <input
                                        type="text"
                                        value={voiceSearch}
                                        onChange={(e) => setVoiceSearch(e.target.value)}
                                        placeholder="Search voice by name or style"
                                        className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-2 sm:p-3 text-sm font-semibold outline-none dark:text-white focus:border-primary-500 min-h-[44px]"
                                    />
                                    {voiceSearch.trim() && (
                                        <button
                                            onClick={() => setVoiceSearch('')}
                                            className="px-3 sm:px-4 py-2 sm:py-3 bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 text-xs font-black uppercase tracking-wider rounded-xl hover:bg-gray-200 dark:hover:bg-white/20 transition-colors min-h-[44px]"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                                {favoriteVoices.length > 0 && (
                                    <div className="mb-2 sm:mb-3">
                                        <p className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest mb-1 sm:mb-2">Favorites</p>
                                        <div className="flex flex-wrap gap-1 sm:gap-2">
                                            {favoriteVoices.map((fav) => (
                                                <button
                                                    key={`fav-${fav}`}
                                                    onClick={() => setVoice(fav)}
                                                    className={`px-2 sm:px-3 py-2 rounded-xl border text-xs font-black transition-colors min-h-[44px] ${
                                                        voice === fav
                                                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300'
                                                            : 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20'
                                                    }`}
                                                >
                                                    {fav}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3 max-h-[280px] overflow-y-auto pr-1">
                                    {filteredVoiceOptions.map(v => {
                                        const isFavorite = favoriteVoices.includes(v.value);
                                        return (
                                            <div
                                                key={v.value}
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => setVoice(v.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        setVoice(v.value);
                                                    }
                                                }}
                                                className={`p-3 sm:p-4 rounded-2xl border-2 transition-all flex items-center gap-2 sm:gap-3 cursor-pointer min-h-[44px] ${
                                                    voice === v.value
                                                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10'
                                                        : 'border-gray-200 dark:border-white/10 hover:border-primary-300'
                                                }`}
                                            >
                                                <span className="text-lg sm:text-2xl">{v.demo}</span>
                                                <div className="flex-1 min-w-0">
                                                    <span className="text-xs font-bold text-gray-900 dark:text-white block truncate">{v.label}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleFavoriteVoice(v.value);
                                                    }}
                                                    className={`text-base sm:text-lg leading-none transition-colors ${
                                                        isFavorite ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'
                                                    }`}
                                                    aria-label={isFavorite ? `Remove ${v.value} from favorites` : `Add ${v.value} to favorites`}
                                                >
                                                    {isFavorite ? '★' : '☆'}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                                {filteredVoiceOptions.length === 0 && (
                                    <p className="mt-2 text-xs font-semibold text-gray-500 dark:text-gray-400">No voices matched your search.</p>
                                )}
                                <p className="mt-2 text-xs font-semibold text-gray-500 dark:text-gray-400">Tip: star voices to pin them on top for faster setup.</p>
                            </div>
                        </div>
                    )}

                    {/* Step 2: Knowledge Base */}
                    {step === 2 && (
                        <div className="space-y-4 sm:space-y-8 fade-in duration-300">
                            <div className="text-center mb-4 sm:mb-8">
                                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mx-auto mb-2 sm:mb-4 shadow-lg">
                                    <UploadIcon className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                                </div>
                                <h3 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white mb-1 sm:mb-2">Knowledge Base</h3>
                                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Train your agent with your content (optional)</p>
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block">Upload Files</label>
                                <div className="border-2 border-dashed border-gray-300 dark:border-white/20 rounded-2xl p-4 sm:p-8 text-center hover:border-primary-400 transition-colors">
                                    <input type="file" id="file-upload" multiple onChange={handleFileUpload} className="hidden" accept=".txt,.md,.csv,.json" />
                                    <label htmlFor="file-upload" className="cursor-pointer">
                                        <UploadIcon className="w-8 h-8 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-2 sm:mb-3" />
                                        <p className="text-xs sm:text-sm font-bold text-gray-600 dark:text-gray-300 mb-1">Drag & drop or click to upload</p>
                                        <p className="text-xs text-gray-400">TXT, Markdown, CSV and JSON</p>
                                    </label>
                                </div>
                                {knowledgeFiles.length > 0 && (
                                    <div className="mt-2 sm:mt-4 space-y-1 sm:space-y-2">
                                        {knowledgeFiles.map((file, i) => (
                                            <div key={i} className="flex items-center justify-between p-2 sm:p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                                                <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">{file.name}</span>
                                                <button onClick={() => removeFile(i)} className="text-red-500 hover:text-red-700 transition-colors min-h-[44px]">
                                                    <CloseIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest mb-2 block">Website URLs to Scrape</label>
                                <div className="flex gap-1 sm:gap-2">
                                    <input 
                                        type="url" 
                                        value={newUrl}
                                        onChange={e => setNewUrl(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAddUrl()}
                                        placeholder="https://yourwebsite.com/help"
                                        className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-2 sm:p-3 text-sm font-bold outline-none dark:text-white focus:border-primary-500 min-h-[44px]"
                                    />
                                    <button onClick={handleAddUrl} className="px-3 sm:px-6 py-2 sm:py-3 bg-primary-600 text-white font-bold rounded-xl hover:bg-primary-700 transition-colors min-h-[44px]">
                                        Add
                                    </button>
                                </div>
                                {websiteUrls.length > 0 && (
                                    <div className="mt-2 sm:mt-4 space-y-1 sm:space-y-2">
                                        {websiteUrls.map((url, i) => (
                                            <div key={i} className="flex items-center justify-between p-2 sm:p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                                                <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate flex-1">{url}</span>
                                                <button onClick={() => removeUrl(i)} className="text-red-500 hover:text-red-700 transition-colors ml-2 min-h-[44px]">
                                                    <CloseIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-500/30 rounded-2xl p-2 sm:p-4">
                                <p className="text-xs font-bold text-blue-700 dark:text-blue-300">
                                    💡 <strong>Tip:</strong> You can skip this step and add knowledge later in the Train tab.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Step 3: Primary Channel */}
                    {step === 3 && (
                        <div className="space-y-4 sm:space-y-8 fade-in duration-300">
                            <div className="text-center mb-4 sm:mb-8">
                                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-pink-500 to-red-500 rounded-2xl flex items-center justify-center mx-auto mb-2 sm:mb-4 shadow-lg">
                                    <MonitorIcon className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                                </div>
                                <h3 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white mb-1 sm:mb-2">Primary Channel</h3>
                                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Where will your agent work?</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
                                {CHANNELS.map(ch => (
                                    <button
                                        key={ch.value}
                                        onClick={() => setPrimaryChannel(ch.value)}
                                        className={`p-3 sm:p-6 rounded-2xl border-2 transition-all text-left relative min-h-[44px] ${
                                            primaryChannel === ch.value 
                                                ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10 shadow-xl' 
                                                : 'border-gray-200 dark:border-white/10 hover:border-primary-300 dark:hover:border-primary-500/40'
                                        }`}
                                    >
                                        {ch.popular && (
                                            <span className="absolute top-2 sm:top-3 right-2 sm:right-3 text-[8px] sm:text-[7px] font-black uppercase tracking-widest px-2 py-1 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300 rounded-full">
                                                Popular
                                            </span>
                                        )}
                                        <ch.icon className="w-6 h-6 sm:w-8 sm:h-8 text-primary-600 dark:text-primary-400 mb-2 sm:mb-3" />
                                        <div className="text-sm sm:text-base font-black text-gray-900 dark:text-white mb-1">{ch.label}</div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{ch.desc}</p>
                                    </button>
                                ))}
                            </div>

                            <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-500/30 rounded-2xl p-2 sm:p-4">
                                <p className="text-xs font-bold text-primary-700 dark:text-primary-300">
                                    ℹ️ <strong>Note:</strong> You can add more channels later in the Integrations tab.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Step 4: Review & Launch */}
                    {step === 4 && (
                        <div className="space-y-4 sm:space-y-8 fade-in duration-300">
                            <div className="text-center mb-4 sm:mb-8">
                                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-green-500 to-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-2 sm:mb-4 shadow-lg">
                                    <CheckCircleIcon className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                                </div>
                                <h3 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white mb-1 sm:mb-2">Review & Launch</h3>
                                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Everything looks good? Let's create your agent!</p>
                            </div>

                            <div className="bg-gradient-to-br from-primary-50 to-purple-50 dark:from-indigo-950/20 dark:to-purple-950/20 border border-primary-100 dark:border-primary-500/20 rounded-3xl p-8">
                                <div className="flex items-start gap-6">
                                    {avatarUrl ? (
                                        <img src={avatarUrl} alt="Avatar" className="w-24 h-24 rounded-2xl shadow-xl border-4 border-white dark:border-white/10 object-cover" />
                                    ) : (
                                        <div className="w-24 h-24 rounded-2xl shadow-xl border-4 border-white dark:border-white/10 bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center">
                                            <BotIcon className="w-10 h-10 text-primary-600 dark:text-primary-300" />
                                        </div>
                                    )}
                                    <div className="flex-1">
                                        <h4 className="text-2xl font-black text-gray-900 dark:text-white mb-1">{name || 'New Assistant'}</h4>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 font-bold mb-4">{selectedRole?.label} • {VOICE_OPTIONS.find(v => v.value === voice)?.label}</p>
                                        
                                        <div className="grid grid-cols-2 gap-4 text-xs">
                                            <div>
                                                <span className="text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Primary Channel</span>
                                                <p className="font-black text-gray-900 dark:text-white mt-1">{CHANNELS.find(ch => ch.value === primaryChannel)?.label}</p>
                                            </div>
                                            <div>
                                                <span className="text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Knowledge Files</span>
                                                <p className="font-black text-gray-900 dark:text-white mt-1">{knowledgeFiles.length} files</p>
                                            </div>
                                            <div>
                                                <span className="text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Website URLs</span>
                                                <p className="font-black text-gray-900 dark:text-white mt-1">{websiteUrls.length} URLs</p>
                                            </div>
                                            <div>
                                                <span className="text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Status</span>
                                                <p className="font-black text-emerald-600 dark:text-emerald-400 mt-1">Ready to Launch</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-500/30 rounded-2xl p-4">
                                <p className="text-xs font-bold text-yellow-700 dark:text-yellow-300">
                                    ⚡ <strong>What happens next:</strong> Your agent will be created and you'll be taken to the Builder to customize it further.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-5 md:px-8 py-4 md:py-6 border-t border-gray-100 dark:border-white/10 flex items-center justify-between bg-gray-50 dark:bg-white/[0.02]">
                    <button 
                        onClick={handleBack}
                        disabled={step === 1}
                        className={`px-6 py-3 rounded-xl font-bold transition-all ${
                            step === 1 
                                ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed' 
                                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10'
                        }`}
                    >
                        Back
                    </button>
                    
                    <div className="flex gap-2">
                        {[1, 2, 3, 4].map(s => (
                            <div 
                                key={s} 
                                className={`w-2 h-2 rounded-full transition-all ${
                                    s === step ? 'bg-primary-600 w-8' : s < step ? 'bg-primary-300' : 'bg-gray-300 dark:bg-gray-600'
                                }`} 
                            />
                        ))}
                    </div>

                    {step < 4 ? (
                        <button 
                            onClick={handleNext}
                            disabled={step === 1 && !name.trim()}
                            className={`px-8 py-3 font-bold rounded-xl transition-all shadow-lg flex items-center gap-2 ${
                                step === 1 && !name.trim()
                                    ? 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                                    : 'bg-primary-600 hover:bg-primary-700 text-white shadow-primary-500/30'
                            }`}
                            title={step === 1 && !name.trim() ? 'Please enter an agent name' : 'Continue to next step'}
                        >
                            Next
                            <ChevronRightIcon className="w-4 h-4" />
                        </button>
                    ) : (
                        <button 
                            onClick={handleFinish}
                            disabled={saving}
                            className="px-8 py-3 bg-primary-500 hover:bg-primary-600 text-white font-semibold rounded-xl motion-safe:transition-colors duration-150 flex items-center gap-2 disabled:opacity-60"
                        >
                            <CheckCircleIcon className="w-5 h-5" />
                            {saving ? 'Creating agent…' : 'Create Agent'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AgentCreationWizard;

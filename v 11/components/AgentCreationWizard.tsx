import React, { useState } from 'react';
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

const PRESET_AVATARS = [
    "https://randomuser.me/api/portraits/women/44.jpg",
    "https://randomuser.me/api/portraits/women/68.jpg",
    "https://randomuser.me/api/portraits/women/83.jpg",
    "https://randomuser.me/api/portraits/men/32.jpg",
    "https://randomuser.me/api/portraits/women/14.jpg",
    "https://randomuser.me/api/portraits/men/75.jpg",
    "https://randomuser.me/api/portraits/women/90.jpg",
    "https://randomuser.me/api/portraits/men/12.jpg",
];

const AGENT_ROLES = [
    { value: 'support', label: 'Customer Support', icon: '🛟', prompt: 'You are a helpful customer support assistant.' },
    { value: 'sales', label: 'Sales Assistant', icon: '💰', prompt: 'You are a sales assistant helping customers find the right products.' },
    { value: 'hr', label: 'HR Assistant', icon: '👥', prompt: 'You are an HR assistant helping with employee inquiries.' },
    { value: 'scheduler', label: 'Appointment Scheduler', icon: '📅', prompt: 'You are an appointment scheduling assistant.' },
    { value: 'custom', label: 'Custom Role', icon: '✨', prompt: 'You are a helpful AI assistant.' },
];

const VOICE_OPTIONS = [
    { value: PrebuiltVoiceName.KORE, label: 'Kore (Professional F)', demo: '🎤' },
    { value: PrebuiltVoiceName.ZEPHYR, label: 'Zephyr (Friendly F)', demo: '🎤' },
    { value: PrebuiltVoiceName.CHARON, label: 'Charon (Business M)', demo: '🎤' },
    { value: PrebuiltVoiceName.FENRIR, label: 'Fenrir (Deep M)', demo: '🎤' },
];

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
    onComplete: (data: AgentCreationData) => void;
    onCancel: () => void;
}

const AgentCreationWizard: React.FC<AgentCreationWizardProps> = ({ onComplete, onCancel }) => {
    const [step, setStep] = useState(1);
    const [name, setName] = useState('');
    const [nameError, setNameError] = useState('');
    const [role, setRole] = useState('support');
    const [avatarUrl, setAvatarUrl] = useState(PRESET_AVATARS[0]);
    const [voice, setVoice] = useState<PrebuiltVoiceName>(PrebuiltVoiceName.KORE);
    const [knowledgeFiles, setKnowledgeFiles] = useState<File[]>([]);
    const [websiteUrls, setWebsiteUrls] = useState<string[]>([]);
    const [newUrl, setNewUrl] = useState('');
    const [primaryChannel, setPrimaryChannel] = useState<AgentChannel>('web');

    const progress = (step / 4) * 100;
    const selectedRole = AGENT_ROLES.find(r => r.value === role);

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
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-xl p-4 fade-in duration-300">
            <div className="w-full max-w-4xl bg-white dark:bg-[#0B0C10] rounded-[32px] shadow-[0_40px_100px_rgba(99,102,241,0.4)] border border-gray-100 dark:border-white/10 overflow-hidden zoom-in-95 duration-300">
                {/* Progress Bar */}
                <div className="h-1 bg-gray-100 dark:bg-white/5">
                    <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500" style={{ width: `${progress}%` }} />
                </div>

                {/* Header */}
                <div className="px-8 py-6 border-b border-gray-100 dark:border-white/10 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/20 dark:to-purple-950/20">
                    <div>
                        <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Create New Agent</h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider mt-1">Step {step} of 4</p>
                    </div>
                    <button onClick={onCancel} className="min-w-[44px] min-h-[44px] p-2 rounded-xl hover:bg-white dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-all">
                        <CloseIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-8 min-h-[500px]">
                    {/* Step 1: Agent Identity */}
                    {step === 1 && (
                        <div className="space-y-8 fade-in duration-300">
                            <div className="text-center mb-8">
                                <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                                    <BotIcon className="w-8 h-8 text-white" />
                                </div>
                                <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Agent Identity</h3>
                                <p className="text-gray-500 dark:text-gray-400">Give your AI assistant a name and personality</p>
                            </div>

                            <div>
                                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Agent Name <span className="text-red-500">*</span></label>
                                <input 
                                    type="text" 
                                    value={name} 
                                    onChange={e => handleNameChange(e.target.value)}
                                    placeholder="e.g., Sarah, Support Bot, AI Assistant"
                                    className={`w-full bg-white dark:bg-white/5 border-2 rounded-2xl p-4 text-base font-bold outline-none dark:text-white transition-all ${
                                        nameError
                                            ? 'border-red-500 focus:ring-2 focus:ring-red-500/20'
                                            : 'border-gray-200 dark:border-white/10 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
                                    }`}
                                    autoFocus
                                />
                                {nameError && (
                                    <div className="mt-2 p-2.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-2">
                                        <span className="text-red-500 dark:text-red-400 text-[9px] font-black mt-0.5">!</span>
                                        <p className="text-red-700 dark:text-red-400 text-[9px] font-semibold">{nameError}</p>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Role</label>
                                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                                    {AGENT_ROLES.map(r => (
                                        <button
                                            key={r.value}
                                            onClick={() => setRole(r.value)}
                                            className={`p-4 rounded-2xl border-2 transition-all text-left ${
                                                role === r.value 
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10 shadow-lg' 
                                                    : 'border-gray-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-500/40'
                                            }`}
                                        >
                                            <div className="text-2xl mb-2">{r.icon}</div>
                                            <div className="text-sm font-bold text-gray-900 dark:text-white">{r.label}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Choose Avatar</label>
                                <div className="grid grid-cols-4 lg:grid-cols-8 gap-3">
                                    {PRESET_AVATARS.map(url => (
                                        <button
                                            key={url}
                                            onClick={() => setAvatarUrl(url)}
                                            className={`aspect-square rounded-2xl overflow-hidden border-4 transition-all hover:scale-105 ${
                                                avatarUrl === url 
                                                    ? 'border-indigo-500 shadow-lg' 
                                                    : 'border-transparent hover:border-gray-300'
                                            }`}
                                        >
                                            <img src={url} alt="Avatar" className="w-full h-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Voice</label>
                                <div className="grid grid-cols-2 gap-3">
                                    {VOICE_OPTIONS.map(v => (
                                        <button
                                            key={v.value}
                                            onClick={() => setVoice(v.value)}
                                            className={`p-4 rounded-2xl border-2 transition-all flex items-center gap-3 ${
                                                voice === v.value 
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10' 
                                                    : 'border-gray-200 dark:border-white/10 hover:border-indigo-300'
                                            }`}
                                        >
                                            <span className="text-2xl">{v.demo}</span>
                                            <span className="text-sm font-bold text-gray-900 dark:text-white">{v.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Step 2: Knowledge Base */}
                    {step === 2 && (
                        <div className="space-y-8 fade-in duration-300">
                            <div className="text-center mb-8">
                                <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                                    <UploadIcon className="w-8 h-8 text-white" />
                                </div>
                                <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Knowledge Base</h3>
                                <p className="text-gray-500 dark:text-gray-400">Train your agent with your content (optional)</p>
                            </div>

                            <div>
                                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Upload Files</label>
                                <div className="border-2 border-dashed border-gray-300 dark:border-white/20 rounded-2xl p-8 text-center hover:border-indigo-400 transition-colors">
                                    <input type="file" id="file-upload" multiple onChange={handleFileUpload} className="hidden" accept=".pdf,.doc,.docx,.txt,.csv" />
                                    <label htmlFor="file-upload" className="cursor-pointer">
                                        <UploadIcon className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                                        <p className="text-sm font-bold text-gray-600 dark:text-gray-300 mb-1">Drag & drop or click to upload</p>
                                        <p className="text-xs text-gray-400">PDF, DOC, TXT, CSV supported</p>
                                    </label>
                                </div>
                                {knowledgeFiles.length > 0 && (
                                    <div className="mt-4 space-y-2">
                                        {knowledgeFiles.map((file, i) => (
                                            <div key={i} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                                                <span className="text-sm font-bold text-gray-900 dark:text-white">{file.name}</span>
                                                <button onClick={() => removeFile(i)} className="text-red-500 hover:text-red-700 transition-colors">
                                                    <CloseIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Website URLs to Scrape</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="url" 
                                        value={newUrl}
                                        onChange={e => setNewUrl(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAddUrl()}
                                        placeholder="https://yourwebsite.com/help"
                                        className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-3 text-sm font-bold outline-none dark:text-white focus:border-indigo-500"
                                    />
                                    <button onClick={handleAddUrl} className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-colors">
                                        Add
                                    </button>
                                </div>
                                {websiteUrls.length > 0 && (
                                    <div className="mt-4 space-y-2">
                                        {websiteUrls.map((url, i) => (
                                            <div key={i} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                                                <span className="text-sm font-bold text-gray-900 dark:text-white truncate flex-1">{url}</span>
                                                <button onClick={() => removeUrl(i)} className="text-red-500 hover:text-red-700 transition-colors ml-2">
                                                    <CloseIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-500/30 rounded-2xl p-4">
                                <p className="text-xs font-bold text-blue-700 dark:text-blue-300">
                                    💡 <strong>Tip:</strong> You can skip this step and add knowledge later in the Train tab.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Step 3: Primary Channel */}
                    {step === 3 && (
                        <div className="space-y-8 fade-in duration-300">
                            <div className="text-center mb-8">
                                <div className="w-16 h-16 bg-gradient-to-br from-pink-500 to-red-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                                    <MonitorIcon className="w-8 h-8 text-white" />
                                </div>
                                <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Primary Channel</h3>
                                <p className="text-gray-500 dark:text-gray-400">Where will your agent work?</p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {CHANNELS.map(ch => (
                                    <button
                                        key={ch.value}
                                        onClick={() => setPrimaryChannel(ch.value)}
                                        className={`p-6 rounded-2xl border-2 transition-all text-left relative ${
                                            primaryChannel === ch.value 
                                                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10 shadow-xl' 
                                                : 'border-gray-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-500/40'
                                        }`}
                                    >
                                        {ch.popular && (
                                            <span className="absolute top-3 right-3 text-[7px] font-black uppercase tracking-widest px-2 py-1 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300 rounded-full">
                                                Popular
                                            </span>
                                        )}
                                        <ch.icon className="w-8 h-8 text-indigo-600 dark:text-indigo-400 mb-3" />
                                        <div className="text-base font-black text-gray-900 dark:text-white mb-1">{ch.label}</div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{ch.desc}</p>
                                    </button>
                                ))}
                            </div>

                            <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-500/30 rounded-2xl p-4">
                                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                                    ℹ️ <strong>Note:</strong> You can add more channels later in the Integrations tab.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Step 4: Review & Launch */}
                    {step === 4 && (
                        <div className="space-y-8 fade-in duration-300">
                            <div className="text-center mb-8">
                                <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                                    <CheckCircleIcon className="w-8 h-8 text-white" />
                                </div>
                                <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Review & Launch</h3>
                                <p className="text-gray-500 dark:text-gray-400">Everything looks good? Let's create your agent!</p>
                            </div>

                            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/20 dark:to-purple-950/20 border border-indigo-100 dark:border-indigo-500/20 rounded-3xl p-8">
                                <div className="flex items-start gap-6">
                                    <img src={avatarUrl} alt="Avatar" className="w-24 h-24 rounded-2xl shadow-xl border-4 border-white dark:border-white/10" />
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
                <div className="px-8 py-6 border-t border-gray-100 dark:border-white/10 flex items-center justify-between bg-gray-50 dark:bg-white/[0.02]">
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
                                    s === step ? 'bg-indigo-600 w-8' : s < step ? 'bg-indigo-300' : 'bg-gray-300 dark:bg-gray-600'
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
                                    : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/30'
                            }`}
                            title={step === 1 && !name.trim() ? 'Please enter an agent name' : 'Continue to next step'}
                        >
                            Next
                            <ChevronRightIcon className="w-4 h-4" />
                        </button>
                    ) : (
                        <button 
                            onClick={handleFinish}
                            className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/30 flex items-center gap-2"
                        >
                            <CheckCircleIcon className="w-5 h-5" />
                            Create Agent
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AgentCreationWizard;

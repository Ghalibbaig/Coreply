
import React, { useState, useRef, useEffect } from 'react';
import { ChatbotConfig } from '../types';
import { PlusIcon } from './icons/PlusIcon';
import { useConfig } from '../context/ConfigContext';
import { CalendarIcon } from './icons/CalendarIcon';
import { ZapIcon } from './icons/ZapIcon';
import { MessageSquareIcon } from './icons/MessageSquareIcon';
import { PaintRollerIcon } from './icons/PaintRollerIcon';
import { UserIcon } from './icons/UserIcon';
import { ListCheckIcon } from './icons/ListCheckIcon';
import { MaximizeIcon } from './icons/MaximizeIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { SettingsIcon } from './icons/SettingsIcon';
import { VoiceIcon } from './icons/VoiceIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { GlobeIcon } from './icons/GlobeIcon';

const AccordionSection: React.FC<{ title: string, children: React.ReactNode, icon?: React.ReactNode, defaultOpen?: boolean }> = ({ title, children, icon, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="border-b border-gray-100 dark:border-white/5 pb-3 mb-3 last:border-none last:pb-0 last:mb-0">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center py-2 group">
                <div className="flex items-center gap-2.5">
                    {icon && <div className="text-gray-400 group-hover:text-indigo-600 transition-colors w-4 h-4 flex items-center justify-center">{icon}</div>}
                    <h3 className="text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest group-hover:text-gray-900 dark:group-hover:text-white transition-colors">{title}</h3>
                </div>
                <ChevronDownIcon className={`w-3 h-3 text-gray-300 dark:text-gray-600 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
                <div className="pt-3 space-y-5 animate-in fade-in duration-300">
                    {children}
                </div>
            )}
        </div>
    );
};

const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
    <input {...props} className="block w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 text-gray-900 dark:text-white rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm ring-0" />
);

const TextArea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = (props) => (
    <textarea {...props} className="block w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 text-gray-900 dark:text-white rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm ring-0 shadow-inner resize-none" />
);

const Toggle: React.FC<{ checked: boolean; onChange: (val: boolean) => void }> = ({ checked, onChange }) => (
    <button 
        onClick={(e) => { e.preventDefault(); onChange(!checked); }} 
        className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-all duration-300 ${checked ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-white/10'}`}
    >
        <div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform duration-300 ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
    </button>
);

const ToggleRow: React.FC<{ label: string; checked: boolean; onChange: (val: boolean) => void; icon?: React.ReactNode }> = ({ label, checked, onChange, icon }) => (
    <div className="flex justify-between items-center bg-gray-50/50 dark:bg-white/[0.01] p-3 rounded-2xl border border-gray-100 dark:border-white/5 hover:border-indigo-500/20 transition-all group shadow-sm">
        <div className="flex items-center gap-3">
            {icon && <div className={`p-1.5 rounded-lg bg-white dark:bg-white/5 text-gray-400 group-hover:text-indigo-500 transition-colors shadow-sm shrink-0`}>{icon}</div>}
            <span className="text-[10px] font-black text-gray-700 dark:text-gray-300 uppercase tracking-widest">{label}</span>
        </div>
        <Toggle checked={checked} onChange={onChange} />
    </div>
);

const AVATAR_PRESETS = [
    'https://img.freepik.com/free-photo/confident-business-woman-portrait-smiling-face_53876-137693.jpg?size=626&ext=jpg',
    'https://img.freepik.com/free-photo/portrait-white-man-isolated_53876-40306.jpg?size=626&ext=jpg',
    'https://img.freepik.com/free-photo/cute-ai-generated-cartoon-bear_23-2150650682.jpg?size=626&ext=jpg',
    'https://img.freepik.com/free-photo/ai-generated-fox-picture_23-2150650743.jpg?size=626&ext=jpg',
];

const PRESET_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#1f2937', '#6366f1'];

// Helper to compress image
const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 300;
                const MAX_HEIGHT = 300;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                // Compress to JPEG at 0.7 quality
                resolve(canvas.toDataURL('image/jpeg', 0.7));
            };
            img.onerror = (err) => reject(err);
        };
        reader.onerror = (err) => reject(err);
    });
};

const WebBuilder: React.FC = () => {
    const { config, setConfig } = useConfig();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            try {
                const compressedBase64 = await compressImage(e.target.files[0]);
                setConfig(prev => ({ ...prev, avatarUrl: compressedBase64 }));
            } catch (error) {
                console.error("Image upload failed", error);
            }
            // Reset input so same file can be selected again
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    return (
        <div className="animate-fade-in space-y-6">
            <AccordionSection title="Website Preview" icon={<GlobeIcon className="w-3 h-3" />} defaultOpen={true}>
                <div className="space-y-4">
                    <div>
                        <label className="text-[9px] font-black text-gray-400 mb-2 block uppercase tracking-[0.2em]">Target Website URL</label>
                        <div className="relative">
                            <Input 
                                placeholder="https://example.com" 
                                value={config.websiteUrl || ''} 
                                onChange={(e) => setConfig(prev => ({ ...prev, websiteUrl: e.target.value }))} 
                            />
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                                <GlobeIcon className="w-3.5 h-3.5" />
                            </div>
                        </div>
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-gray-400 mb-2 block uppercase tracking-[0.2em]">Widget Position</label>
                        <div className="bg-gray-100 dark:bg-white/5 p-1 rounded-xl flex gap-1 border border-gray-200 dark:border-white/5">
                            {['Left', 'Right'].map((pos) => (
                                <button
                                    key={pos}
                                    onClick={() => setConfig(prev => ({ ...prev, launcherPosition: pos as 'Left' | 'Right' }))}
                                    className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all ${config.launcherPosition === pos ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                                >
                                    {pos}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </AccordionSection>

            <AccordionSection title="Identity & Style" icon={<UserIcon className="w-3 h-3" />} defaultOpen={true}>
                <div>
                    <label className="text-[9px] font-black text-gray-400 mb-3 block uppercase tracking-[0.2em]">Avatar</label>
                    <div className="grid grid-cols-5 gap-3 mb-4">
                        {AVATAR_PRESETS.map((url, idx) => (
                            <button 
                                key={idx} 
                                onClick={() => setConfig(prev => ({ ...prev, avatarUrl: url }))}
                                className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all transform hover:scale-105 ${config.avatarUrl === url ? 'border-indigo-600 scale-110 z-10 shadow-lg' : 'border-transparent opacity-60'}`}
                            >
                                <img src={url} alt="Avatar" className="w-full h-full object-cover" />
                            </button>
                        ))}
                        <button onClick={() => fileInputRef.current?.click()} className="aspect-square rounded-xl border-2 border-dashed border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-400 hover:text-indigo-500 hover:border-indigo-500/50 transition-all bg-gray-50 dark:bg-white/[0.01]">
                            <PlusIcon className="w-5 h-5" />
                        </button>
                        <input type="file" ref={fileInputRef} hidden accept="image/*" onChange={handleAvatarUpload} />
                    </div>
                </div>
                <div>
                    <label className="text-[9px] font-black text-gray-400 mb-3 block uppercase tracking-[0.2em]">Theme Color</label>
                    <div className="flex flex-wrap gap-3 items-center">
                        {PRESET_COLORS.map(c => (
                            <button key={c} onClick={() => setConfig(prev => ({...prev, headerColor: c}))} className={`w-8 h-8 rounded-full transition-all shadow-md ${config.headerColor === c ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-[#0F1115] scale-110' : 'hover:scale-105'}`} style={{ backgroundColor: c }} />
                        ))}
                        <div className="relative group">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 p-[2px] cursor-pointer shadow-md hover:scale-105 transition-transform">
                                <div className="w-full h-full rounded-full bg-white dark:bg-[#1A1D23] flex items-center justify-center">
                                    <span className="text-[8px] font-bold">+</span>
                                </div>
                            </div>
                            <input 
                                type="color" 
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                value={config.headerColor}
                                onChange={(e) => setConfig(prev => ({...prev, headerColor: e.target.value}))}
                            />
                        </div>
                    </div>
                </div>
            </AccordionSection>

            <AccordionSection title="Layout Precision" icon={<MaximizeIcon className="w-3 h-3" />} defaultOpen={true}>
                <div className="p-1.5 bg-gray-100 dark:bg-white/5 rounded-xl flex gap-1 border border-gray-200 dark:border-white/5">
                    {['Minimal', 'Compact', 'Full'].map((size) => (
                        <button
                            key={size}
                            onClick={() => setConfig(prev => ({ ...prev, layout: size as any }))}
                            className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all ${config.layout === size ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                        >
                            {size}
                        </button>
                    ))}
                </div>
            </AccordionSection>

            <AccordionSection title="Greetings & UX" icon={<PaintRollerIcon className="w-3 h-3" />} defaultOpen={true}>
                <ToggleRow label="Greeting Bubble" checked={config.showGreeting} onChange={v => setConfig(prev => ({...prev, showGreeting: v}))} />
                {config.showGreeting && (
                    <div className="pl-4 border-l-2 border-indigo-500/10 ml-1 space-y-3 mt-3 animate-in slide-in-from-left-2">
                        <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Message Content</label>
                            <TextArea rows={3} value={config.welcomeMessage} onChange={e => setConfig(prev => ({...prev, welcomeMessage: e.target.value}))} />
                        </div>
                    </div>
                )}
                <div className="mt-3">
                     <ToggleRow label="Launch Animation" checked={config.useBluePulse} onChange={v => setConfig(prev => ({...prev, useBluePulse: v}))} />
                </div>
            </AccordionSection>
        </div>
    )
}

const SettingsBuilder: React.FC = () => {
    const { config, setConfig } = useConfig();
    
    // Fixed: Simply update the name without trying to auto-replace content in prompts
    const handleNameChange = (newName: string) => {
        setConfig(prev => ({
            ...prev,
            assistantName: newName
        }));
    };

    return (
        <div className="animate-fade-in space-y-6">
            <AccordionSection title="Global Settings" icon={<SettingsIcon className="w-3 h-3"/>} defaultOpen={true}>
                <div className="space-y-4">
                    <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2 block px-1">Agent Alias</label>
                        <Input value={config.assistantName} onChange={e => handleNameChange(e.target.value)} />
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2 block px-1">Agent Role / Subtitle</label>
                        <Input value={config.role || ''} onChange={e => setConfig(prev => ({...prev, role: e.target.value}))} placeholder="e.g. Support Specialist" />
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2 block px-1">Brain (LLM Model)</label>
                        <div className="relative">
                            <select 
                                value={config.llmModel} 
                                onChange={e => setConfig(prev => ({ ...prev, llmModel: e.target.value as any }))}
                                className="block w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 text-gray-900 dark:text-white rounded-xl px-4 py-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm appearance-none"
                            >
                                <option value="gemini-flash-lite-latest">Gemini Flash Lite (Fastest)</option>
                                <option value="gemini-3-flash-preview">Gemini 3 Flash (Recommended)</option>
                                <option value="gemini-3-pro-preview">Gemini 3 Pro (Most Capable)</option>
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                                <ChevronDownIcon className="w-3 h-3 text-gray-400" />
                            </div>
                        </div>
                    </div>
                </div>
            </AccordionSection>

            <AccordionSection title="Core Modules" icon={<ZapIcon className="w-3 h-3" />} defaultOpen={true}>
                 <div className="space-y-3">
                    <ToggleRow label="Enable AI Chat" checked={config.enableChat} onChange={v => setConfig(prev => ({...prev, enableChat: v}))} icon={<MessageSquareIcon className="w-3 h-3" />} />
                    <ToggleRow label="Enable Voice Engine" checked={config.enableVoice} onChange={v => setConfig(prev => ({...prev, enableVoice: v}))} icon={<VoiceIcon className="w-3 h-3" />} />
                    <ToggleRow label="Enable Calendar" checked={config.enableCalendar} onChange={v => setConfig(prev => ({...prev, enableCalendar: v}))} icon={<CalendarIcon className="w-3 h-3" />} />
                 </div>
            </AccordionSection>
        </div>
    )
}

const BuilderPanel: React.FC<any> = ({ channel }) => {
    const [activeTab, setActiveTab] = useState<'designer' | 'settings'>('designer');

    return (
        <div className="w-full h-full flex flex-col">
            <div className="p-1 mx-6 mt-4 bg-gray-100 dark:bg-white/5 rounded-xl flex shrink-0 border border-gray-200 dark:border-white/5">
                <button onClick={() => setActiveTab('designer')} className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${activeTab === 'designer' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>Designer</button>
                <button onClick={() => setActiveTab('settings')} className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${activeTab === 'settings' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>Modules</button>
            </div>
            
            <div className="flex-1 min-h-0 px-6 py-6 pb-20 overflow-y-auto scrollbar-hide">
                {activeTab === 'designer' ? <WebBuilder /> : <SettingsBuilder />}
            </div>
        </div>
    )
}

export default BuilderPanel;

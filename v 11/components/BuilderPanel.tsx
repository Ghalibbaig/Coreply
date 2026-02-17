import React, { useState, useRef } from 'react';
import { useConfig } from '../context/ConfigContext';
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

const PRESET_AVATARS = [
    "https://img.freepik.com/free-photo/portrait-young-businesswoman-holding-eyeglasses-hand-against-gray-background_23-2148029483.jpg?size=626&ext=jpg",
    "https://img.freepik.com/free-photo/young-beautiful-woman-wearing-eyeglasses-white-shirt_273609-11853.jpg",
    "https://img.freepik.com/free-photo/smiling-businesswoman-holding-clipboard_23-2148160037.jpg",
    "https://img.freepik.com/free-photo/portrait-handsome-young-man-glasses_23-2148943808.jpg",
    "https://img.freepik.com/free-photo/female-worker-with-helmet-safety-vest_23-2148339414.jpg",
    "https://img.freepik.com/free-photo/confident-businessman-portrait-smiling_23-2148813251.jpg",
    "https://img.freepik.com/free-photo/charming-female-chef-uniform-holding-tablet_23-2148750436.jpg",
    "https://img.freepik.com/free-photo/friendly-waiter-uniform-holding-clipboard_23-2148750444.jpg",
    "https://img.freepik.com/free-photo/portrait-smiling-male-worker-factory_23-2148339396.jpg",
    "https://img.freepik.com/free-photo/portrait-smiling-female-nurse-uniform_23-2148750484.jpg",
    "https://img.freepik.com/free-photo/successful-medical-professional-white-coat_23-2148750478.jpg",
    "https://img.freepik.com/free-photo/portrait-confident-businessman_23-2148813255.jpg",
    "https://img.freepik.com/free-photo/portrait-smiling-male-waiter-apron_23-2148750446.jpg",
    "https://img.freepik.com/free-photo/portrait-smiling-female-artist-studio_23-2148750456.jpg",
    "https://img.freepik.com/free-photo/portrait-successful-businessman-suit_23-2148813264.jpg",
    "https://img.freepik.com/free-photo/portrait-beautiful-businesswoman-wearing-glasses_23-2148029486.jpg",
    "https://img.freepik.com/free-photo/portrait-smiling-male-chef-uniform_23-2148750431.jpg",
    "https://img.freepik.com/free-photo/smiling-businessman-portrait_23-2148813253.jpg",
    "https://img.freepik.com/free-photo/portrait-female-doctor-hospital_23-2148750480.jpg",
    "https://img.freepik.com/free-photo/portrait-smiling-male-worker_23-2148339400.jpg",
    "https://img.freepik.com/free-photo/charming-female-doctor-white-coat_23-2148750474.jpg"
];

const AccordionSection: React.FC<{ title: string, children: React.ReactNode, icon?: React.ReactNode, defaultOpen?: boolean }> = ({ title, children, icon, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="border-b border-gray-100 dark:border-white/5 pb-4 mb-4 last:border-none last:pb-0 last:mb-0">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center py-2 group">
                <div className="flex items-center gap-3">
                    {icon && <div className="text-gray-400 group-hover:text-indigo-600 transition-all">{icon}</div>}
                    <h3 className="text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em] group-hover:text-gray-900 dark:group-hover:text-white">{title}</h3>
                </div>
                <ChevronDownIcon className={`w-3.5 h-3.5 text-gray-300 transition-transform duration-500 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="pt-5 space-y-6 animate-in fade-in slide-in-from-top-2 duration-500">{children}</div>}
        </div>
    );
};

const ToggleRow: React.FC<{ label: string; checked: boolean; onChange: (val: boolean) => void }> = ({ label, checked, onChange }) => (
    <div className="flex justify-between items-center bg-gray-50 dark:bg-white/[0.02] p-4 rounded-2xl border border-gray-100 dark:border-white/5 shadow-sm">
        <span className="text-[10px] font-black text-gray-700 dark:text-gray-300 uppercase tracking-widest">{label}</span>
        <button 
            onClick={() => onChange(!checked)} 
            className={`w-10 h-5.5 rounded-full p-1 transition-all duration-300 ${checked ? 'bg-indigo-600 shadow-glow' : 'bg-gray-300 dark:bg-gray-700'}`}
        >
            <div className={`w-3.5 h-3.5 bg-white rounded-full shadow-lg transform transition-transform ${checked ? 'translate-x-4.5' : 'translate-x-0'}`} />
        </button>
    </div>
);

const PRESET_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#f472b6', '#0f172a'];

const WebDesigner: React.FC = () => {
    const { config, setConfig } = useConfig();
    const [showFullGallery, setShowFullGallery] = useState(false);
    const avatarRef = useRef<HTMLInputElement>(null);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            const reader = new FileReader();
            reader.onload = (ev) => setConfig(prev => ({ ...prev, avatarUrl: ev.target?.result as string }));
            reader.readAsDataURL(e.target.files[0]);
        }
    };

    return (
        <div className="space-y-8 pb-10">
            <AccordionSection title="Environment Preview" icon={<GlobeIcon className="w-4 h-4" />} defaultOpen={false}>
                <div>
                    <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Development Origin</label>
                    <input type="url" value={config.websiteUrl || ''} onChange={e => setConfig(p => ({...p, websiteUrl: e.target.value}))} className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-bold outline-none placeholder-gray-400" placeholder="https://yourwebsite.com" />
                </div>
            </AccordionSection>

            <AccordionSection title="Brand Identity" icon={<UserIcon className="w-4 h-4" />} defaultOpen={true}>
                <div className="space-y-6">
                    <div>
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block">Agent Portrait</label>
                        <div className="grid grid-cols-5 gap-2 mb-4">
                            {PRESET_AVATARS.slice(0, 4).map((url, i) => (
                                <button key={i} onClick={() => setConfig(p => ({...p, avatarUrl: url}))} className={`aspect-square rounded-xl overflow-hidden border-2 transition-all ${config.avatarUrl === url ? 'border-indigo-500 scale-105 shadow-lg' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                                    <img src={url} className="w-full h-full object-cover" alt="avatar" />
                                </button>
                            ))}
                            <button onClick={() => setShowFullGallery(true)} className="aspect-square rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border-2 border-dashed border-indigo-200 dark:border-indigo-800 flex flex-col items-center justify-center text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition-colors">
                                <span className="text-[8px] font-black uppercase">+ See All</span>
                            </button>
                        </div>
                        <button onClick={() => avatarRef.current?.click()} className="w-full h-12 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center gap-2 text-[9px] font-black uppercase tracking-widest text-gray-500 hover:text-indigo-600 transition-colors"><UploadIcon className="w-4 h-4" /> Custom Upload</button>
                        <input type="file" ref={avatarRef} hidden accept="image/*" onChange={handleFileUpload} />
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Primary Color</label>
                        <div className="flex flex-wrap gap-3">
                            {PRESET_COLORS.map(c => (
                                <button key={c} onClick={() => setConfig(p => ({...p, headerColor: c}))} className={`w-8 h-8 rounded-full transition-all ${config.headerColor === c ? 'ring-2 ring-indigo-500 ring-offset-4 ring-offset-white dark:ring-offset-[#0F1115] scale-110 shadow-lg' : 'hover:scale-110'}`} style={{ backgroundColor: c }} />
                            ))}
                        </div>
                    </div>
                </div>
            </AccordionSection>

            <AccordionSection title="UI & Layout" icon={<MaximizeIcon className="w-4 h-4" />} defaultOpen={false}>
                <div className="space-y-6">
                    <div>
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Interface Density</label>
                        <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5">
                            {['Minimal', 'Compact', 'Full'].map(l => (
                                <button key={l} onClick={() => setConfig(p => ({...p, layout: l as any}))} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all ${config.layout === l ? 'bg-white dark:bg-indigo-600 shadow-lg text-indigo-600 dark:text-white' : 'text-gray-400'}`}>{l}</button>
                            ))}
                        </div>
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Launcher Size</label>
                        <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5">
                            {['Small', 'Medium', 'Large'].map(s => (
                                <button key={s} onClick={() => setConfig(p => ({...p, launcherSize: s as any}))} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all ${config.launcherSize === s ? 'bg-white dark:bg-indigo-600 shadow-lg text-indigo-600 dark:text-white' : 'text-gray-400'}`}>{s}</button>
                            ))}
                        </div>
                    </div>
                    <ToggleRow label="Launcher Pulse" checked={config.useBluePulse} onChange={v => setConfig(p => ({...p, useBluePulse: v}))} />
                </div>
            </AccordionSection>

            <AccordionSection title="Lead Capture" icon={<ClipboardCheckIcon className="w-5 h-5" />} >
                <div className="space-y-6">
                    {/* content here */}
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
                            {PRESET_AVATARS.map((url, i) => (
                                <button key={i} onClick={() => { setConfig(p => ({...p, avatarUrl: url})); setShowFullGallery(false); }} className={`aspect-square rounded-[24px] overflow-hidden border-2 transition-all hover:scale-105 ${config.avatarUrl === url ? 'border-indigo-500 shadow-xl' : 'border-transparent opacity-80 hover:opacity-100'}`}>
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

const ModuleSettings: React.FC = () => {
    const { config, setConfig } = useConfig();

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

    return (
        <div className="space-y-6 text-left">
            <AccordionSection title="Greeting Message" icon={<MessageSquareIcon className="w-4 h-4" />} defaultOpen={true}>
                <div className="space-y-6">
                    <ToggleRow label="Show Greeting Message" checked={config.showGreeting} onChange={v => setConfig(p => ({...p, showGreeting: v}))} />
                    {config.showGreeting && (
                        <textarea value={config.welcomeMessage || ''} onChange={e => setConfig(p => ({...p, welcomeMessage: e.target.value}))} rows={4} className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-bold outline-none resize-none" />
                    )}
                    <ToggleRow label="Show Buttons" checked={config.showButtons} onChange={v => setConfig(p => ({...p, showButtons: v}))} />
                    {config.showButtons && (
                        <div className="space-y-3">
                            {(config.greetingButtons || []).map((btn) => (
                                <div key={btn.id} className="flex items-center gap-2">
                                    <input value={btn.text} onChange={e => handleUpdateButton(btn.id, e.target.value)} className="flex-1 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/5 rounded-xl px-4 py-3 text-[10px] font-bold outline-none" />
                                    <button onClick={() => handleRemoveButton(btn.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors"><TrashIcon className="w-4 h-4" /></button>
                                </div>
                            ))}
                            <button onClick={handleAddButton} className="w-full py-3 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-[9px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 flex items-center justify-center gap-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all"><PlusIcon className="w-3 h-3" /> Add Button</button>
                        </div>
                    )}
                </div>
            </AccordionSection>
            <AccordionSection title="Brain Model" icon={<SettingsIcon className="w-4 h-4" />}>
                 <select value={config.llmModel} onChange={e => setConfig(p => ({ ...p, llmModel: e.target.value as any }))} className="w-full bg-gray-50 dark:bg-[#1A1D23] border border-gray-200 dark:border-white/5 rounded-2xl p-4 text-xs font-black uppercase tracking-widest outline-none focus:ring-4 focus:ring-indigo-500/10">
                    <option value="gemini-flash-lite-latest">Gemini Flash Lite (Fast)</option>
                    <option value="gemini-3-flash-preview">Gemini 3 Flash (Smart)</option>
                    <option value="gemini-3-pro-preview">Gemini 3 Pro (Complex)</option>
                </select>
            </AccordionSection>
            <AccordionSection title="Capabilities" icon={<ZapIcon className="w-4 h-4" />} defaultOpen={false}>
                <div className="space-y-3">
                    <ToggleRow label="Chat UI" checked={config.enableChat} onChange={v => setConfig(p => ({...p, enableChat: v}))} />
                    <ToggleRow label="Voice UI" checked={config.enableVoice} onChange={v => setConfig(p => ({...p, enableVoice: v}))} />
                </div>
            </AccordionSection>
        </div>
    );
}

const BuilderPanel: React.FC<{ channel: AgentChannel }> = ({ channel }) => {
    const [tab, setTab] = useState<'designer' | 'modules'>('designer');
    return (
        <div className="flex flex-col h-full">
            <div className="p-1 mx-6 mt-6 bg-gray-100 dark:bg-white/5 rounded-[20px] flex shrink-0 border border-gray-200 dark:border-white/5">
                <button onClick={() => setTab('designer')} className={`flex-1 py-3 text-[10px] font-black uppercase tracking-[0.2em] rounded-2xl transition-all ${tab === 'designer' ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-xl' : 'text-gray-400'}`}>Designer</button>
                <button onClick={() => setTab('modules')} className={`flex-1 py-3 text-[10px] font-black uppercase tracking-[0.2em] rounded-2xl transition-all ${tab === 'modules' ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-xl' : 'text-gray-400'}`}>Brain</button>
            </div>
            <div className="flex-1 px-6 py-8 overflow-y-auto scrollbar-hide">
                {tab === 'designer' ? <WebDesigner /> : <ModuleSettings />}
            </div>
        </div>
    );
}
export default BuilderPanel;

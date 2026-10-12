
import React, { useState, useRef } from 'react';
import { ArrowLeftIcon } from '../icons/ArrowLeftIcon';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { EditIcon } from '../icons/EditIcon';
import { AlertTriangleIcon } from '../icons/AlertTriangleIcon';

interface CreateWorkspaceScreenProps {
    onBack: () => void;
    onCreate: (name: string, color: string, logo: string | null) => Promise<void>;
    isLoading?: boolean;
}

const PRESET_COLORS = ['#6366f1', '#ec4899', '#22c55e', '#f97316', '#3b82f6', '#8b5cf6', '#1f2937'];

const CreateWorkspaceScreen: React.FC<CreateWorkspaceScreenProps> = ({ onBack, onCreate, isLoading = false }) => {
    const [name, setName] = useState('');
    const [color, setColor] = useState('#6366f1');
    const [logo, setLogo] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const logoInputRef = useRef<HTMLInputElement>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || isLoading) return;
        
        setError(null);
        try {
            await onCreate(name.trim(), color, logo);
        } catch (err: any) {
            let errorMsg = "Failed to create workspace.";
            if (err?.message) errorMsg = err.message;
            else if (typeof err === 'object') errorMsg = JSON.stringify(err);
            else if (typeof err === 'string') errorMsg = err;
            
            setError(errorMsg);
        }
    };
    
    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = (event) => {
                setLogo(event.target?.result as string);
            };
            reader.readAsDataURL(e.target.files[0]);
        }
    };


    return (
        <div className="w-full h-full flex flex-col animate-in fade-in duration-300 bg-[#020617]">
             <header className="bg-white/5 backdrop-blur-xl border-b border-white/5 px-6 h-16 flex items-center flex-shrink-0 z-10 sticky top-0">
                <div className="flex items-center gap-3">
                    <button onClick={onBack} disabled={isLoading} className="p-2 rounded-full hover:bg-white/5 text-gray-400 transition-colors disabled:opacity-50">
                        <ArrowLeftIcon className="w-5 h-5" />
                    </button>
                    <div className="w-px h-6 bg-white/10"></div>
                    <h1 className="text-sm font-black uppercase tracking-widest text-white truncate">Create New Workspace</h1>
                </div>
            </header>
            <main className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                <div className="w-full max-w-lg">
                    <form onSubmit={handleSubmit} className="bg-[#0F1115] rounded-[40px] shadow-2xl border border-white/5 p-10">
                        <div className="text-center mb-8">
                            <div className="w-20 h-20 mx-auto rounded-3xl flex items-center justify-center mb-6 relative group shadow-2xl" style={{ backgroundColor: color }}>
                                {logo ? (
                                    <img src={logo} alt="Workspace Logo" className="w-full h-full object-cover rounded-3xl" />
                                ) : (
                                    <BriefcaseIcon className="w-10 h-10 text-white" />
                                )}
                                <input type="file" ref={logoInputRef} hidden onChange={handleLogoUpload} accept="image/*" disabled={isLoading} />
                                <button
                                    type="button"
                                    onClick={() => logoInputRef.current?.click()}
                                    disabled={isLoading}
                                    className="absolute inset-0 bg-black/60 rounded-3xl flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-0"
                                >
                                    <EditIcon className="w-5 h-5" />
                                </button>
                            </div>
                             <div className="flex justify-center gap-3 mb-8">
                                {PRESET_COLORS.map(presetColor => (
                                    <button
                                        key={presetColor}
                                        type="button"
                                        disabled={isLoading}
                                        onClick={() => setColor(presetColor)}
                                        className={`w-5 h-5 rounded-full transition-all ${color === presetColor ? 'ring-2 ring-offset-2 ring-primary-500 ring-offset-[#0F1115] scale-110' : ''} disabled:opacity-50`}
                                        style={{ backgroundColor: presetColor }}
                                    />
                                ))}
                            </div>
                            <h2 className="text-2xl font-black text-white uppercase tracking-tight">Name your workspace</h2>
                            <p className="text-gray-500 font-bold text-xs uppercase tracking-widest mt-2">Add a logo and choose a color to personalize it.</p>
                        </div>
                        
                        {error && (
                            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 animate-in shake duration-300">
                                <AlertTriangleIcon className="w-4 h-4" /> {error}
                            </div>
                        )}

                        <div className="space-y-6">
                            <div>
                                <label htmlFor="workspaceName" className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block px-1">Workspace Name</label>
                                <input
                                    type="text"
                                    id="workspaceName"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g., CoReply Inc."
                                    disabled={isLoading}
                                    className="w-full bg-white/5 border-none rounded-2xl p-4 text-sm font-bold text-white placeholder-gray-700 focus:ring-4 focus:ring-primary-500/10 outline-none ring-0 transition-all disabled:opacity-50"
                                    autoFocus
                                />
                            </div>
                        </div>

                        <div className="mt-10 flex flex-col gap-3">
                            <button 
                                type="submit" 
                                disabled={!name.trim() || isLoading} 
                                className="w-full font-black text-white py-4 rounded-2xl transition-all text-xs uppercase tracking-[0.2em] shadow-xl disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed active:scale-95 flex items-center justify-center gap-3"
                                style={{ backgroundColor: (name.trim() && !isLoading) ? color : undefined }}
                            >
                                {isLoading ? (
                                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                ) : 'Create Workspace'}
                            </button>
                             <button type="button" onClick={onBack} disabled={isLoading} className="w-full font-black text-gray-500 py-3 rounded-2xl hover:text-white transition-colors text-[10px] uppercase tracking-widest disabled:opacity-50">
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
};

export default CreateWorkspaceScreen;
        
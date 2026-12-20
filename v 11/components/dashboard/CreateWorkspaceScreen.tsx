
import React, { useState, useRef } from 'react';
import { ArrowLeftIcon } from '../icons/ArrowLeftIcon';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { EditIcon } from '../icons/EditIcon';
import { AlertTriangleIcon } from '../icons/AlertTriangleIcon';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Input } from '../atoms/Input';
import PageShell from '../layouts/foundation/PageShell';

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
        <PageShell
            title="Create New Workspace"
            actions={<Button variant="ghost" size="sm" onClick={onBack} disabled={isLoading} leftIcon={<ArrowLeftIcon className="w-5 h-5" />}>Back</Button>}
            className="animate-in fade-in duration-300"
            viewportClassName="bg-bg-subtle"
            bodyClassName="flex items-center"
        >
                <div className="w-full max-w-lg mx-auto">
                    <Card as="form" onSubmit={handleSubmit} variant="raised" padding="lg" className="p-6 sm:p-10">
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
                                        className={`w-5 h-5 rounded-full transition-all ${color === presetColor ? 'ring-2 ring-offset-2 ring-primary-500 ring-offset-surface scale-110' : ''} disabled:opacity-50`}
                                        style={{ backgroundColor: presetColor }}
                                    />
                                ))}
                            </div>
                            <h2 className="text-2xl font-bold text-fg-primary">Name your workspace</h2>
                            <p className="text-fg-muted text-sm mt-2">Add a logo and choose a color to personalize it.</p>
                        </div>
                        
                        {error && (
                            <div className="mb-6 p-4 bg-state-error/10 border border-state-error/20 text-state-error rounded-lg text-xs font-semibold flex items-center gap-3">
                                <AlertTriangleIcon className="w-4 h-4" /> {error}
                            </div>
                        )}

                        <div className="space-y-6">
                            <div>
                                <Input
                                    type="text"
                                    id="workspaceName"
                                    label="Workspace Name"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g., CoReply Inc."
                                    disabled={isLoading}
                                    autoFocus
                                />
                            </div>
                        </div>

                        <div className="mt-10 flex flex-col gap-3">
                            <Button 
                                type="submit" 
                                disabled={!name.trim() || isLoading} 
                                loading={isLoading}
                                size="lg"
                                fullWidth
                                style={{ backgroundColor: (name.trim() && !isLoading) ? color : undefined }}
                            >
                                Create Workspace
                            </Button>
                             <Button type="button" variant="ghost" onClick={onBack} disabled={isLoading} fullWidth>
                                Cancel
                            </Button>
                        </div>
                    </Card>
                </div>
        </PageShell>
    );
};

export default CreateWorkspaceScreen;
        
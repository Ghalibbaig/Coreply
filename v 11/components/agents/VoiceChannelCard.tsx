import React from 'react';
import { useConfig } from '../../context/ConfigContext';
import { PrebuiltVoiceName } from '../../types';

const VoiceChannelCard: React.FC = () => {
    const { config, setConfig } = useConfig();
    const voiceValue: unknown = config.voice;
    const validVoice = typeof voiceValue === 'string' && Object.values(PrebuiltVoiceName).some(voice => voice === voiceValue);
    const incomingGreeting = config.integrationConfig?.voice?.incomingGreeting;

    return (
        <div className="p-6 bg-white dark:bg-[#0B0C10] rounded-2xl border border-gray-100 dark:border-white/10 shadow-sm max-w-3xl">
            <h3 className="text-lg font-black mb-2">Voice Call Settings</h3>
            <p className="text-sm text-gray-500 mb-4">Choose the agent's voice and incoming call greeting. Save your changes using the builder's Save button.</p>

            {!validVoice && (
                <p role="alert" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    The saved voice setting is not a supported voice name. Select a voice and save to repair it.
                </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="voice-call-greeting" className="text-xs font-bold uppercase text-gray-500">Incoming Call Greeting</label>
                    <textarea
                        id="voice-call-greeting"
                        value={typeof incomingGreeting === 'string' ? incomingGreeting : ''}
                        placeholder={config.welcomeMessage}
                        onChange={event => setConfig(prev => ({
                            ...prev,
                            integrationConfig: {
                                ...prev.integrationConfig,
                                voice: { ...prev.integrationConfig?.voice, incomingGreeting: event.target.value },
                            },
                        }))}
                        className="w-full mt-2 p-3 rounded-lg border bg-white dark:bg-[#0F1115]"
                        rows={4}
                    />
                    <p className="mt-2 text-xs text-gray-500">Leave blank to use the agent's welcome message for incoming calls.</p>
                </div>
                <div>
                    <label htmlFor="voice-call-voice" className="text-xs font-bold uppercase text-gray-500">Agent Voice</label>
                    <select
                        id="voice-call-voice"
                        value={validVoice ? config.voice : ''}
                        onChange={event => {
                            const selectedVoice = Object.values(PrebuiltVoiceName).find(voice => voice === event.target.value);
                            if (selectedVoice) setConfig(prev => ({ ...prev, voice: selectedVoice }));
                        }}
                        className="w-full mt-2 p-2 rounded-lg border bg-white dark:bg-[#0F1115]"
                    >
                        {!validVoice && <option value="" disabled>Select a supported voice</option>}
                        {Object.values(PrebuiltVoiceName).map(voice => <option key={voice} value={voice}>{voice}</option>)}
                    </select>
                    <p className="mt-2 text-xs text-gray-500">This is the same voice selected under Train → Persona &amp; Style. Phone calls use the corresponding provider voice.</p>
                </div>
            </div>
            <p className="mt-4 text-xs text-gray-500">Call duration, call language and voicemail fallback are not configured here.</p>
        </div>
    );
};

export default VoiceChannelCard;

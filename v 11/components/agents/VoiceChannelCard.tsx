import React from 'react';
import { useConfig } from '../../context/ConfigContext';
import { AgentChannel } from '../../types';

const VoiceChannelCard: React.FC<{ onSave?: () => void }> = ({ onSave }) => {
    const { config, setConfig } = useConfig();
    const voice = config.voice || { provider: 'twilio', voiceName: 'alloy', language: 'en-US', maxDuration: 120, voicemailFallback: true, greeting: 'Hello! How can I help you today?' } as any;

    const update = (patch: any) => {
        setConfig({ ...config, voice: { ...((config as any).voice || {}), ...patch } });
    };

    return (
        <div className="p-6 bg-white dark:bg-[#0B0C10] rounded-2xl border border-gray-100 dark:border-white/10 shadow-sm max-w-3xl">
            <h3 className="text-lg font-black mb-2">Voice Call Settings</h3>
            <p className="text-sm text-gray-500 mb-4">Configure telephony settings and call behavior for this agent's voice channel.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="text-xs font-bold uppercase text-gray-500">Greeting Script</label>
                    <textarea value={voice.greeting} onChange={(e) => update({ greeting: e.target.value })} className="w-full mt-2 p-3 rounded-lg border bg-white dark:bg-[#0F1115]" rows={4} />
                </div>
                <div>
                    <label className="text-xs font-bold uppercase text-gray-500">Voice</label>
                    <select value={voice.voiceName} onChange={(e) => update({ voiceName: e.target.value })} className="w-full mt-2 p-2 rounded-lg border bg-white dark:bg-[#0F1115]">
                        <option value="alloy">Alloy (friendly)</option>
                        <option value="sage">Sage (calm)</option>
                        <option value="vivid">Vivid (energetic)</option>
                    </select>

                    <label className="text-xs font-bold uppercase text-gray-500 mt-3 block">Language</label>
                    <select value={voice.language} onChange={(e) => update({ language: e.target.value })} className="w-full mt-2 p-2 rounded-lg border bg-white dark:bg-[#0F1115]">
                        <option value="en-US">English (US)</option>
                        <option value="en-GB">English (UK)</option>
                        <option value="es-ES">Spanish</option>
                    </select>

                    <label className="text-xs font-bold uppercase text-gray-500 mt-3 block">Max Call Duration (s)</label>
                    <input type="number" value={voice.maxDuration} onChange={(e) => update({ maxDuration: Number(e.target.value) })} className="w-full mt-2 p-2 rounded-lg border bg-white dark:bg-[#0F1115]" />

                    <div className="flex items-center gap-3 mt-3">
                        <input id="voicemail_fallback" type="checkbox" checked={!!voice.voicemailFallback} onChange={(e) => update({ voicemailFallback: e.target.checked })} />
                        <label htmlFor="voicemail_fallback" className="text-sm font-bold">Enable voicemail fallback</label>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-3 mt-4">
                <button onClick={() => { onSave?.(); }} className="px-4 py-2 bg-primary-600 text-white rounded-lg font-bold">Save Voice Settings</button>
                <button onClick={() => { setConfig({ ...config, voice: voice }); }} className="px-4 py-2 bg-gray-100 dark:bg-white/5 rounded-lg font-bold">Apply</button>
            </div>
        </div>
    );
};

export default VoiceChannelCard;

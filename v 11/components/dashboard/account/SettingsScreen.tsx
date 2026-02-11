
import React, { useState, useEffect } from 'react';
import { MoonIcon } from '../../icons/MoonIcon';
import { SunIcon } from '../../icons/SunIcon';
import { BellIcon } from '../../icons/BellIcon';
import { KeyIcon } from '../../icons/KeyIcon';
import { CreditCardIcon } from '../../icons/CreditCardIcon';
import { User } from '../../../types';
import { MOCK_BILLING_PLANS } from '../../../data/mock';
import { CheckCircleIcon } from '../../icons/CheckCircleIcon';
import { ZapIcon } from '../../icons/ZapIcon';

const Toggle: React.FC<{ checked: boolean; onChange: (val: boolean) => void; }> = ({ checked, onChange }) => (
    <button onClick={() => onChange(!checked)} className={`w-11 h-6 rounded-full p-1 flex items-center transition-colors duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-900 focus:ring-indigo-500 ${checked ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'}`}>
        <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
);

interface SettingsScreenProps {
    showToast: (message: string) => void;
    themeMode: 'light' | 'dark';
    setThemeMode: (mode: 'light' | 'dark') => void;
    user: User;
    onUpdatePlan: (planId: string) => void;
}

const SettingsScreen: React.FC<SettingsScreenProps> = ({ showToast, themeMode, setThemeMode, user, onUpdatePlan }) => {
    const [updatingPlan, setUpdatingPlan] = useState<string | null>(null);
    const [usagePercentage, setUsagePercentage] = useState(42); // Mocking initial session usage

    useEffect(() => {
        // Randomly adjust usage to simulate real monitoring
        const interval = setInterval(() => {
            setUsagePercentage(prev => Math.min(95, prev + Math.floor(Math.random() * 2)));
        }, 30000);
        return () => clearInterval(interval);
    }, []);

    const handleUpgrade = (planId: string) => {
        setUpdatingPlan(planId);
        setTimeout(() => {
            onUpdatePlan(planId);
            setUpdatingPlan(null);
        }, 1000);
    };

    return (
        <div className="w-full h-full flex flex-col animate-in fade-in duration-300">
             <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 h-16 flex items-center flex-shrink-0 z-10 sticky top-0">
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">Settings</h1>
            </header>
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
                <div className="max-w-4xl mx-auto space-y-12">
                    
                    {/* API Health & Usage */}
                    <section>
                        <div className="flex items-center gap-3 mb-4">
                            <ZapIcon className="w-6 h-6 text-indigo-500" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">API Health & Usage</h2>
                        </div>
                        <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="font-semibold text-gray-800 dark:text-gray-200">Gemini Pro API Status</h3>
                                        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                                        <span className="text-[10px] font-black text-green-500 uppercase">Operational</span>
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Monitoring your current token usage and rate limits across all agents.</p>
                                </div>
                                <div className="bg-indigo-50 dark:bg-indigo-900/20 px-4 py-2 rounded-xl border border-indigo-100 dark:border-indigo-500/20">
                                    <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase block mb-1">RPM Limit</span>
                                    <span className="text-lg font-black text-indigo-700 dark:text-indigo-300">15 Requests / min</span>
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div>
                                    <div className="flex justify-between items-end mb-2">
                                        <span className="text-xs font-black text-gray-500 uppercase tracking-widest">Monthly Free Quota</span>
                                        <span className="text-sm font-bold text-gray-900 dark:text-white">{usagePercentage}% Used</span>
                                    </div>
                                    <div className="w-full h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                                        <div 
                                            className={`h-full transition-all duration-1000 ease-out rounded-full ${usagePercentage > 80 ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-indigo-600 shadow-[0_0_10px_rgba(79,70,229,0.5)]'}`}
                                            style={{ width: `${usagePercentage}%` }}
                                        />
                                    </div>
                                    <div className="mt-3 flex gap-4 text-[10px] font-bold text-gray-400 uppercase tracking-tight">
                                        <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-indigo-600"></div> Used</div>
                                        <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-gray-200 dark:bg-gray-600"></div> Available</div>
                                    </div>
                                </div>
                                
                                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-700/50 rounded-xl flex items-start gap-3">
                                    <div className="text-yellow-600 shrink-0">⚠️</div>
                                    <p className="text-xs text-yellow-800 dark:text-yellow-200/80 leading-relaxed">
                                        Aap free tier par hain. Agar aap 15 RPM cross karenge toh 429 error ayega. Zyada load ke liye Google Cloud Console mein billing enable karke usage limits barhayi ja sakti hain.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Billing & Subscription */}
                    <section>
                        <div className="flex items-center gap-3 mb-4">
                            <CreditCardIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Billing & Plans</h2>
                        </div>
                        <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                            <div className="mb-6">
                                <h3 className="font-semibold text-gray-800 dark:text-gray-200">Current Subscription</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Manage your billing and plan details.</p>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {MOCK_BILLING_PLANS.map(plan => {
                                    const isCurrent = user.planId === plan.id;
                                    return (
                                        <div key={plan.id} className={`rounded-xl border p-4 flex flex-col transition-all ${isCurrent ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 ring-1 ring-indigo-500' : 'border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-700'}`}>
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className="font-bold text-gray-900 dark:text-white">{plan.name}</h4>
                                                {isCurrent && <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 px-2 py-0.5 rounded-full">Active</span>}
                                            </div>
                                            <div className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{plan.price}<span className="text-sm font-normal text-gray-500">/mo</span></div>
                                            <ul className="space-y-2 mb-6 flex-grow">
                                                {plan.features.slice(0, 2).map((feature, i) => (
                                                    <li key={i} className="text-xs text-gray-600 dark:text-gray-300 flex items-center gap-2">
                                                        <CheckCircleIcon className="w-3 h-3 text-green-500" /> {feature}
                                                    </li>
                                                ))}
                                                <li className="text-xs text-gray-500 italic">+ more</li>
                                            </ul>
                                            <button 
                                                onClick={() => handleUpgrade(plan.id)}
                                                disabled={isCurrent || updatingPlan !== null}
                                                className={`w-full py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center ${isCurrent ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                                            >
                                                {updatingPlan === plan.id ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span> : (isCurrent ? 'Current Plan' : 'Upgrade')}
                                            </button>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </section>

                    {/* Appearance */}
                    <section>
                         <div className="flex items-center gap-3 mb-4">
                            <SunIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Appearance</h2>
                        </div>
                        <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                            <h3 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">Theme</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Choose how the dashboard looks. This will be saved for your next visit.</p>
                             <div className="flex items-center gap-2 p-1 bg-gray-100 dark:bg-gray-900 rounded-lg w-fit">
                                <button onClick={() => setThemeMode('light')} className={`px-4 py-2 text-sm font-semibold rounded-md flex items-center gap-2 transition-colors ${themeMode === 'light' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:bg-white/50 dark:hover:bg-gray-800/50'}`}>
                                    <SunIcon className="w-5 h-5" /> Light
                                </button>
                                <button onClick={() => setThemeMode('dark')} className={`px-4 py-2 text-sm font-semibold rounded-md flex items-center gap-2 transition-colors ${themeMode === 'dark' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:bg-white/50 dark:hover:bg-gray-800/50'}`}>
                                    <MoonIcon className="w-5 h-5" /> Dark
                                </button>
                            </div>
                        </div>
                    </section>
                    
                    {/* API Management */}
                    <section>
                         <div className="flex items-center gap-3 mb-4">
                            <KeyIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">API Management</h2>
                        </div>
                        <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                           <div className="p-6">
                                <label htmlFor="apiKey" className="text-sm font-medium text-gray-700 dark:text-gray-300">Your API Key</label>
                                <div className="mt-1 flex items-center gap-2">
                                    <input type="text" id="apiKey" readOnly value="********************_AbC1" className="w-full font-mono bg-gray-100 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm" />
                                    <button onClick={() => { navigator.clipboard.writeText("SECRET_API_KEY"); showToast("API Key copied!")}} className="font-semibold bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 px-4 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors text-sm">Copy</button>
                                </div>
                           </div>
                           <div className="bg-gray-50 dark:bg-gray-800 px-6 py-4 rounded-b-xl flex justify-end">
                                <button onClick={() => showToast("New key generated!")} className="font-semibold bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 px-5 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors text-sm border border-gray-300 dark:border-gray-600 shadow-sm">Generate New Key</button>
                            </div>
                        </div>
                    </section>

                </div>
            </main>
        </div>
    );
};

export default SettingsScreen;

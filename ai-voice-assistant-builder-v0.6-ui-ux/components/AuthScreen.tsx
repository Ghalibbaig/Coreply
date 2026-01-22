
import React, { useState } from 'react';
import { User } from '../types';
import { supabase } from '../lib/supabase';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { AlertTriangleIcon } from './icons/AlertTriangleIcon';

interface AuthScreenProps {
    onLoginSuccess: (user: User) => void;
    onSwitchToLanding: () => void;
}

const AuthScreen: React.FC<AuthScreenProps> = ({ onLoginSuccess, onSwitchToLanding }) => {
    const [mode, setMode] = useState<'signin' | 'signup' | 'forgot-password'>('signin');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [fullName, setFullName] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            if (mode === 'signup') {
                const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
                if (error) throw error;
                if (data.user && !data.session) setSuccessMessage(`Please confirm your email: ${email}`);
            } else if (mode === 'forgot-password') {
                const { error } = await supabase.auth.resetPasswordForEmail(email);
                if (error) throw error;
                setSuccessMessage("Check your inbox for a reset link.");
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
            }
        } catch (err: any) {
            setError(err.message || 'Authentication error.');
        } finally { setLoading(false); }
    };

    if (successMessage) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-gray-50 dark:bg-[#020617] p-4">
                <div className="w-full max-w-md bg-white dark:bg-gray-900 p-8 rounded-3xl shadow-2xl text-center border border-gray-100 dark:border-white/5">
                    <CheckCircleIcon className="w-12 h-12 text-green-500 mx-auto mb-6" />
                    <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase mb-2 tracking-tight">Success!</h2>
                    <p className="text-gray-600 dark:text-gray-300 font-bold mb-8">{successMessage}</p>
                    <button onClick={() => { setSuccessMessage(null); setMode('signin'); }} className="w-full font-black uppercase tracking-widest bg-indigo-600 text-white py-4 rounded-2xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/30">Go to Login</button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-full flex items-center justify-center bg-gray-50 dark:bg-[#020617] p-4">
             <div className="w-full max-w-md">
                 <button onClick={onSwitchToLanding} className="flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-400 hover:opacity-80 font-black uppercase tracking-widest mb-6 transition-all">
                     <ArrowLeftIcon className="w-4 h-4" /> Back Home
                 </button>
                <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-900 p-10 rounded-[40px] shadow-2xl border border-gray-100 dark:border-white/5 relative overflow-hidden">
                    <div className="text-center mb-10">
                        <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center transform rotate-[-12deg] shadow-lg mb-6 mx-auto">
                            <span className="font-black text-3xl text-white">C</span>
                        </div>
                        <h1 className="text-3xl font-black text-gray-900 dark:text-white uppercase tracking-tight">
                            {mode === 'signup' ? 'Join Us' : mode === 'forgot-password' ? 'Reset' : 'Login'}
                        </h1>
                    </div>

                    {error && <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/40 text-red-600 rounded-2xl text-xs font-black uppercase tracking-wide flex items-center gap-2">
                        <AlertTriangleIcon className="w-4 h-4" /> {error}
                    </div>}

                    <div className="space-y-5">
                        {mode === 'signup' && (
                            <div>
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Full Name</label>
                                <input name="name" type="text" required autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-sm font-black text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 outline-none ring-0 transition-all" placeholder="Jane Doe" />
                            </div>
                        )}
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Email</label>
                            <input name="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-sm font-black text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 outline-none ring-0 transition-all" placeholder="you@email.com" />
                        </div>
                        {mode !== 'forgot-password' && (
                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Password</label>
                                    {mode === 'signin' && <button type="button" onClick={() => setMode('forgot-password')} className="text-[10px] font-black text-indigo-500 hover:underline uppercase tracking-widest">Forgot?</button>}
                                </div>
                                <input name="password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-sm font-black text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 outline-none ring-0 transition-all" placeholder="••••••••" />
                            </div>
                        )}
                    </div>

                    <button type="submit" disabled={loading} className="w-full mt-10 font-black uppercase tracking-widest bg-indigo-600 text-white py-4 rounded-2xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/30 transform active:scale-95 disabled:opacity-50">
                        {loading ? 'Processing...' : (mode === 'signup' ? 'Sign Up' : mode === 'forgot-password' ? 'Send Link' : 'Login')}
                    </button>

                    <p className="text-center text-[10px] font-black text-gray-500 uppercase tracking-widest mt-8">
                        {mode === 'signup' ? 'Already have an account?' : 'New here?'} <button type="button" onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')} className="text-indigo-500 hover:underline uppercase ml-1 font-black">{mode === 'signup' ? 'Login' : 'Create Account'}</button>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default AuthScreen;

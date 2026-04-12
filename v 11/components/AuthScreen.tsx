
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

    const resolveAuthRedirectUrl = () => {
        const configured = (import.meta.env.VITE_PUBLIC_SITE_URL || '').trim();
        if (configured) return configured;
        if (typeof window !== 'undefined') {
            const host = window.location.hostname.toLowerCase();
            if (host === 'localhost' || host === '127.0.0.1') {
                return 'https://coreply.my';
            }
            return window.location.origin;
        }
        return 'https://coreply.my';
    };

    const isEmailConfirmed = (user: any) => {
        return !!(user?.email_confirmed_at || user?.confirmed_at);
    };

    const normalizeAuthError = (err: any, currentMode: 'signin' | 'signup' | 'forgot-password') => {
        const message = String(err?.message || err || '').toLowerCase();
        const status = Number(err?.status || err?.statusCode || 0);

        if (currentMode === 'signup') {
            if (message.includes('user already registered') || message.includes('already been registered')) {
                return 'This email is already registered. Please login instead.';
            }
            if (message.includes('password should be') || message.includes('password must be')) {
                return 'Password is too weak. Use at least 6 characters.';
            }
            if (message.includes('invalid email')) {
                return 'Please enter a valid email address.';
            }
        }

        if (currentMode === 'signin') {
            if (message.includes('invalid login credentials')) {
                return 'Invalid email or password.';
            }
            if (message.includes('email confirmation required') || message.includes('email not confirmed')) {
                return 'Please confirm your email before logging in.';
            }
        }

        if (currentMode === 'forgot-password') {
            if (message.includes('invalid email')) {
                return 'Please enter a valid email address.';
            }
        }

        if (status === 422) {
            return 'Request validation failed. Please check email/password and try again.';
        }

        return err?.message || 'Authentication error.';
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            if (mode === 'signup') {
                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        data: { full_name: fullName },
                        emailRedirectTo: resolveAuthRedirectUrl(),
                    },
                });
                if (error) throw error;
                if (data.user && !data.session) setSuccessMessage(`Please confirm your email: ${email}`);
            } else if (mode === 'forgot-password') {
                const { error } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo: resolveAuthRedirectUrl(),
                });
                if (error) throw error;
                setSuccessMessage("Check your inbox for a reset link.");
            } else {
                const { data, error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
                if (!isEmailConfirmed(data?.user)) {
                    await supabase.auth.signOut();
                    throw new Error('Please confirm your email before logging in.');
                }
            }
        } catch (err: any) {
            setError(normalizeAuthError(err, mode));
        } finally { setLoading(false); }
    };

    if (successMessage) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-gray-50 dark:bg-[#020617] p-4">
                <div className="w-full max-w-[95vw] sm:max-w-md bg-white dark:bg-gray-900 p-6 sm:p-8 rounded-3xl shadow-2xl text-center border border-gray-100 dark:border-white/5">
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
             <div className="w-full max-w-[95vw] sm:max-w-md">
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
                                <label htmlFor="signupName" className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Full Name</label>
                                <input id="signupName" name="name" type="text" required autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-sm font-black text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 outline-none ring-0 transition-all" placeholder="Jane Doe" />
                            </div>
                        )}
                        <div>
                            <label htmlFor="authEmail" className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Email</label>
                            <input id="authEmail" name="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-sm font-black text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 outline-none ring-0 transition-all" placeholder="you@email.com" />
                        </div>
                        {mode !== 'forgot-password' && (
                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label htmlFor="authPassword" className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Password</label>
                                    {mode === 'signin' && <button type="button" onClick={() => setMode('forgot-password')} className="text-[10px] font-black text-indigo-500 hover:underline uppercase tracking-widest">Forgot?</button>}
                                </div>
                                <input id="authPassword" name="password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-sm font-black text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 outline-none ring-0 transition-all" placeholder="••••••••" />
                            </div>
                        )}
                    </div>

                    <button type="submit" disabled={loading} className="w-full mt-10 font-black uppercase tracking-widest bg-indigo-600 text-white py-4 rounded-2xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/30 transform active:scale-95 disabled:opacity-50">
                        {loading ? 'Processing...' : (mode === 'signup' ? 'Sign Up' : mode === 'forgot-password' ? 'Send Link' : 'Login')}
                    </button>

                    {mode !== 'forgot-password' && (
                        <>
                            <div className="flex items-center gap-3 mt-8">
                                <div className="flex-1 h-px bg-gray-200 dark:bg-white/10"></div>
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Or continue with</span>
                                <div className="flex-1 h-px bg-gray-200 dark:bg-white/10"></div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 mt-5">
                                <button
                                    type="button"
                                    onClick={async () => {
                                        setLoading(true);
                                        try {
                                            const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: resolveAuthRedirectUrl() } });
                                            if (error) throw error;
                                        } catch (err: any) { setError(normalizeAuthError(err, mode)); setLoading(false); }
                                    }}
                                    disabled={loading}
                                    className="flex items-center justify-center gap-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl py-3.5 text-sm font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10 transition-all disabled:opacity-50"
                                >
                                    <svg className="w-5 h-5" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                                    Google
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        setLoading(true);
                                        try {
                                            const { error } = await supabase.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: resolveAuthRedirectUrl() } });
                                            if (error) throw error;
                                        } catch (err: any) { setError(normalizeAuthError(err, mode)); setLoading(false); }
                                    }}
                                    disabled={loading}
                                    className="flex items-center justify-center gap-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl py-3.5 text-sm font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10 transition-all disabled:opacity-50"
                                >
                                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>
                                    GitHub
                                </button>
                            </div>
                        </>
                    )}

                    <p className="text-center text-[10px] font-black text-gray-500 uppercase tracking-widest mt-8">
                        {mode === 'signup' ? 'Already have an account?' : 'New here?'} <button type="button" onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')} className="text-indigo-500 hover:underline uppercase ml-1 font-black">{mode === 'signup' ? 'Login' : 'Create Account'}</button>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default AuthScreen;

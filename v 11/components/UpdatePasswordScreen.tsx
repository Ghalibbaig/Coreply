
import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { LockIcon } from './icons/LockIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';

interface UpdatePasswordScreenProps {
    onUpdateSuccess: () => void;
}

const UpdatePasswordScreen: React.FC<UpdatePasswordScreenProps> = ({ onUpdateSuccess }) => {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (password.length < 6) {
            setError("Password must be at least 6 characters.");
            return;
        }

        setLoading(true);

        try {
            const { error } = await supabase.auth.updateUser({
                password: password
            });

            if (error) throw error;
            setSuccess(true);
        } catch (err: any) {
            console.error("Password update error:", err);
            setError(err.message || "Failed to update password.");
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="w-full h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900 animate-in fade-in duration-300">
                <div className="w-full max-w-md m-4 bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 text-center">
                    <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                        <CheckCircleIcon className="w-8 h-8 text-green-600 dark:text-green-400" />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Password Updated!</h2>
                    <p className="text-gray-600 dark:text-gray-300 mb-8">
                        Your password has been changed successfully. You can now access your dashboard.
                    </p>
                    <button 
                        onClick={onUpdateSuccess}
                        className="w-full font-semibold bg-indigo-600 text-white px-5 py-3 rounded-xl hover:bg-indigo-700 transition-colors shadow-lg"
                    >
                        Go to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900 animate-in fade-in duration-300">
            <div className="w-full max-w-md m-4">
                <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700">
                    <div className="text-center mb-8">
                        <div className="w-12 h-12 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center mx-auto mb-4 text-indigo-600 dark:text-indigo-400">
                            <LockIcon className="w-6 h-6" />
                        </div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Set New Password</h1>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                            Please enter a new password for your account.
                        </p>
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-200 rounded-xl text-sm flex items-start gap-2">
                            <span className="mt-0.5">⚠️</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="space-y-4">
                        <div>
                            <label htmlFor="new-pass" className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">New Password</label>
                            <input 
                                type="password" 
                                id="new-pass" 
                                required 
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                                placeholder="••••••••" 
                            />
                        </div>
                        <div>
                            <label htmlFor="confirm-pass" className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">Confirm Password</label>
                            <input 
                                type="password" 
                                id="confirm-pass" 
                                required 
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                                placeholder="••••••••" 
                            />
                        </div>
                    </div>

                    <div className="mt-8">
                        <button 
                            type="submit" 
                            disabled={loading}
                            className="w-full font-bold bg-indigo-600 text-white px-5 py-3.5 rounded-xl hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-500/30 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {loading ? 'Updating...' : 'Update Password'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default UpdatePasswordScreen;

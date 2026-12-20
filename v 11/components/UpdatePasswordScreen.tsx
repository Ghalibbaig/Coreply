
import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { PASSWORD_REQUIREMENTS, validateAuthPassword } from '../lib/auth';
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

        if (!validateAuthPassword(password)) {
            setError(PASSWORD_REQUIREMENTS);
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
            <div className="w-full min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900 animate-in fade-in duration-300 p-2 sm:p-0">
                <div className="w-full max-w-md m-0 sm:m-4 bg-white dark:bg-gray-800 p-4 sm:p-8 rounded-xl sm:rounded-2xl shadow-xl sm:shadow-2xl border border-gray-200 dark:border-gray-700 text-center">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
                        <CheckCircleIcon className="w-6 h-6 sm:w-8 sm:h-8 text-green-600 dark:text-green-400" />
                    </div>
                    <h2 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white mb-1 sm:mb-2">Password Updated!</h2>
                    <p className="text-gray-600 dark:text-gray-300 mb-6 sm:mb-8 text-sm sm:text-base">
                        Your password has been changed successfully. You can now access your dashboard.
                    </p>
                    <button 
                        onClick={onUpdateSuccess}
                        className="w-full font-semibold bg-primary-600 text-white px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg sm:rounded-xl hover:bg-primary-700 transition-colors shadow-md sm:shadow-lg text-base sm:text-lg"
                    >
                        Go to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900 animate-in fade-in duration-300 p-2 sm:p-0">
            <div className="w-full max-w-md m-0 sm:m-4">
                <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 p-4 sm:p-8 rounded-lg sm:rounded-2xl shadow-xl sm:shadow-2xl border border-gray-200 dark:border-gray-700">
                    <div className="text-center mb-6 sm:mb-8">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary-100 dark:bg-primary-900/30 rounded-lg sm:rounded-xl flex items-center justify-center mx-auto mb-3 sm:mb-4 text-primary-600 dark:text-primary-400">
                            <LockIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <h1 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white">Set New Password</h1>
                        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 sm:mt-2">
                            Please enter a new password for your account.
                        </p>
                    </div>

                    {error && (
                        <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-200 rounded-lg sm:rounded-xl text-xs sm:text-sm flex items-start gap-2">
                            <span className="mt-0.5">⚠️</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="space-y-3 sm:space-y-4">
                        <div>
                            <label htmlFor="new-pass" className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">New Password</label>
                            <input 
                                type="password" 
                                id="new-pass" 
                                required 
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg sm:rounded-xl p-2.5 sm:p-3 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all" 
                                placeholder="••••••••" 
                            />
                            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{PASSWORD_REQUIREMENTS}</p>
                        </div>
                        <div>
                            <label htmlFor="confirm-pass" className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">Confirm Password</label>
                            <input 
                                type="password" 
                                id="confirm-pass" 
                                required 
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg sm:rounded-xl p-2.5 sm:p-3 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all" 
                                placeholder="••••••••" 
                            />
                        </div>
                    </div>

                    <div className="mt-6 sm:mt-8">
                        <button 
                            type="submit" 
                            disabled={loading}
                            className="w-full font-bold bg-primary-600 text-white px-4 sm:px-5 py-2.5 sm:py-3.5 rounded-lg sm:rounded-xl hover:bg-primary-700 transition-all shadow-md sm:shadow-lg hover:shadow-primary-500/30 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-base sm:text-lg"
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

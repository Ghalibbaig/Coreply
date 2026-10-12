
import React, { useRef } from 'react';
import { UserIcon } from '../../icons/UserIcon';
import { LockIcon } from '../../icons/LockIcon';
import { TrashIcon } from '../../icons/TrashIcon';

interface ProfileScreenProps {
    showToast: (message: string) => void;
    userProfile: { name: string; avatar: string };
    setUserProfile: React.Dispatch<React.SetStateAction<{ name: string; avatar: string }>>;
}

const ProfileScreen: React.FC<ProfileScreenProps> = ({ showToast, userProfile, setUserProfile }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setUserProfile(prev => ({ ...prev, name: e.target.value }));
    };

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const newAvatarUrl = event.target?.result as string;
                if (newAvatarUrl) {
                    setUserProfile(prev => ({ ...prev, avatar: newAvatarUrl }));
                    showToast("Profile picture updated!");
                }
            };
            reader.readAsDataURL(e.target.files[0]);
        }
    };

    return (
        <div className="w-full h-full flex flex-col animate-in fade-in duration-300">
             <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 h-16 flex items-center flex-shrink-0 z-10 sticky top-0">
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">My Profile</h1>
            </header>
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
                <div className="max-w-4xl mx-auto space-y-12">
                    
                    {/* Personal Information */}
                    <section>
                        <div className="flex items-center gap-3 mb-4">
                            <UserIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Personal Information</h2>
                        </div>
                        <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                            <div className="p-6 space-y-4">
                                <div>
                                    <label htmlFor="fullName" className="text-sm font-medium text-gray-700 dark:text-gray-300">Full Name</label>
                                    <input type="text" id="fullName" value={userProfile.name} onChange={handleNameChange} className="mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm focus:ring-primary-500 focus:border-primary-500" />
                                </div>
                                <div>
                                    <label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300">Email Address</label>
                                    <input type="email" id="email" defaultValue="sophie@coreply.ai" readOnly className="mt-1 w-full bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm cursor-not-allowed" />
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Profile Picture</label>
                                     <div className="mt-2 flex items-center gap-4">
                                        <img src={userProfile.avatar} alt="Current Avatar" className="w-16 h-16 rounded-full object-cover" />
                                        <input type="file" ref={fileInputRef} hidden onChange={handleAvatarChange} accept="image/*" />
                                        <button onClick={() => fileInputRef.current?.click()} className="font-semibold bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 px-4 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors text-sm border border-gray-300 dark:border-gray-600">
                                            Change Picture
                                        </button>
                                     </div>
                                </div>
                            </div>
                            <div className="bg-gray-50 dark:bg-gray-800 px-6 py-4 rounded-b-xl flex justify-end">
                                <button onClick={() => showToast("Profile updated successfully!")} className="font-semibold bg-primary-600 text-white px-5 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm shadow-sm">Save Changes</button>
                            </div>
                        </div>
                    </section>

                    {/* Change Password */}
                    <section>
                         <div className="flex items-center gap-3 mb-4">
                            <LockIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Change Password</h2>
                        </div>
                        <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                            <div className="p-6 space-y-4">
                                <div>
                                    <label htmlFor="currentPassword"  className="text-sm font-medium text-gray-700 dark:text-gray-300">Current Password</label>
                                    <input type="password" id="currentPassword" placeholder="••••••••" className="mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm focus:ring-primary-500 focus:border-primary-500" />
                                </div>
                                <div>
                                    <label htmlFor="newPassword"  className="text-sm font-medium text-gray-700 dark:text-gray-300">New Password</label>
                                    <input type="password" id="newPassword" placeholder="••••••••" className="mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm focus:ring-primary-500 focus:border-primary-500" />
                                </div>
                                <div>
                                    <label htmlFor="confirmPassword"  className="text-sm font-medium text-gray-700 dark:text-gray-300">Confirm New Password</label>
                                    <input type="password" id="confirmPassword" placeholder="••••••••" className="mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm focus:ring-primary-500 focus:border-primary-500" />
                                </div>
                            </div>
                             <div className="bg-gray-50 dark:bg-gray-800 px-6 py-4 rounded-b-xl flex justify-end">
                                <button onClick={() => showToast("Password updated!")} className="font-semibold bg-primary-600 text-white px-5 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm shadow-sm">Update Password</button>
                            </div>
                        </div>
                    </section>
                    
                     {/* Danger Zone */}
                    <section>
                         <div className="flex items-center gap-3 mb-4">
                            <TrashIcon className="w-6 h-6 text-red-500" />
                            <h2 className="text-xl font-bold text-red-600 dark:text-red-500">Danger Zone</h2>
                        </div>
                         <div className="bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200 dark:border-red-800/50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div>
                                <h3 className="font-bold text-gray-800 dark:text-gray-100">Delete Your Account</h3>
                                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 max-w-xl">Once you delete your account, there is no going back. Please be certain.</p>
                            </div>
                            <button onClick={() => showToast("Account deletion initiated.")} className="font-semibold bg-red-600 text-white px-5 py-2 rounded-lg hover:bg-red-700 transition-colors text-sm shadow-sm flex-shrink-0">
                                Delete Account
                            </button>
                        </div>
                    </section>

                </div>
            </main>
        </div>
    );
};

export default ProfileScreen;
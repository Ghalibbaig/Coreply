
import React, { useRef } from 'react';
import { UserIcon } from '../../icons/UserIcon';
import { LockIcon } from '../../icons/LockIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Input } from '../../atoms/Input';
import PageShell from '../../layouts/foundation/PageShell';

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
        <PageShell title="My Profile" maxWidthClassName="max-w-4xl" className="animate-in fade-in duration-300">
                <div className="space-y-12">
                    
                    {/* Personal Information */}
                    <section>
                        <div className="flex items-center gap-3 mb-4">
                            <UserIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Personal Information</h2>
                        </div>
                        <Card variant="default" padding="none">
                            <div className="p-6 space-y-4">
                                <div>
                                    <Input type="text" id="fullName" label="Full Name" value={userProfile.name} onChange={handleNameChange} />
                                </div>
                                <div>
                                    <Input type="email" id="email" label="Email Address" defaultValue="sophie@coreply.ai" readOnly />
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Profile Picture</label>
                                     <div className="mt-2 flex items-center gap-4">
                                        <img src={userProfile.avatar} alt="Current Avatar" className="w-16 h-16 rounded-full object-cover" />
                                        <input type="file" ref={fileInputRef} hidden onChange={handleAvatarChange} accept="image/*" />
                                        <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                                            Change Picture
                                        </Button>
                                     </div>
                                </div>
                            </div>
                            <div className="bg-bg-muted px-6 py-4 rounded-b-xl flex justify-end">
                                <Button size="sm" onClick={() => showToast("Profile updated successfully!")}>Save Changes</Button>
                            </div>
                        </Card>
                    </section>

                    {/* Change Password */}
                    <section>
                         <div className="flex items-center gap-3 mb-4">
                            <LockIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Change Password</h2>
                        </div>
                        <Card variant="default" padding="none">
                            <div className="p-6 space-y-4">
                                <div>
                                    <Input type="password" id="currentPassword" label="Current Password" placeholder="••••••••" />
                                </div>
                                <div>
                                    <Input type="password" id="newPassword" label="New Password" placeholder="••••••••" />
                                </div>
                                <div>
                                    <Input type="password" id="confirmPassword" label="Confirm New Password" placeholder="••••••••" />
                                </div>
                            </div>
                             <div className="bg-bg-muted px-6 py-4 rounded-b-xl flex justify-end">
                                <Button size="sm" onClick={() => showToast("Password updated!")}>Update Password</Button>
                            </div>
                        </Card>
                    </section>
                    
                     {/* Danger Zone */}
                    <section>
                         <div className="flex items-center gap-3 mb-4">
                            <TrashIcon className="w-6 h-6 text-red-500" />
                            <h2 className="text-xl font-bold text-red-600 dark:text-red-500">Danger Zone</h2>
                        </div>
                         <Card variant="outline" padding="lg" className="border-state-error/30 bg-state-error/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div>
                                <h3 className="font-bold text-gray-800 dark:text-gray-100">Delete Your Account</h3>
                                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 max-w-xl">Once you delete your account, there is no going back. Please be certain.</p>
                            </div>
                            <Button variant="danger" size="sm" onClick={() => showToast("Account deletion initiated.")} className="flex-shrink-0">
                                Delete Account
                            </Button>
                        </Card>
                    </section>

                </div>
        </PageShell>
    );
};

export default ProfileScreen;
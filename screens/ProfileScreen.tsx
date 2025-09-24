import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/App';
import { UserProfile } from '@/types';
import { Card } from '@/components/UI';
import { UserIcon, LocationPinIcon, PhoneIcon } from '@/components/Icons';

const ProfileScreen = ({ onReplayTutorial }: { onReplayTutorial: () => void }) => {
    const { t } = useLanguage();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editedProfile, setEditedProfile] = useState<UserProfile | null>(null);

    useEffect(() => {
        const savedProfile = localStorage.getItem('krishi_mitra_user_profile');
        if (savedProfile) {
            const parsedProfile = JSON.parse(savedProfile);
            setProfile(parsedProfile);
            setEditedProfile(parsedProfile);
        }
    }, []);

    const handleEditClick = () => {
        setEditedProfile(profile);
        setIsEditing(true);
    };

    const handleCancelClick = () => setIsEditing(false);

    const handleSaveClick = () => {
        if (editedProfile) {
            localStorage.setItem('krishi_mitra_user_profile', JSON.stringify(editedProfile));
            setProfile(editedProfile);
            setIsEditing(false);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (editedProfile) {
            setEditedProfile({ ...editedProfile, [e.target.name]: e.target.value });
        }
    };

    if (!profile || !editedProfile) return null;

    if (isEditing) {
        return (
            <div className="space-y-8">
                <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('editProfileTitle')}</h2>
                <Card>
                    <form onSubmit={(e) => { e.preventDefault(); handleSaveClick(); }} className="space-y-4">
                        {(Object.keys(editedProfile) as Array<keyof UserProfile>).map(key => (
                            <div key={key}>
                                <label htmlFor={key} className="text-sm font-semibold text-brand-text-dark dark:text-dark-text-heading mb-1 block">{t(`${key}Label`)}</label>
                                <input id={key} name={key} type={key === 'phone' || key === 'pincode' ? 'tel' : 'text'} value={editedProfile[key]} onChange={handleInputChange} className="w-full bg-white/50 dark:bg-black/20 text-brand-text-dark dark:text-dark-text-heading px-4 py-2.5 rounded-lg border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all" required />
                            </div>
                        ))}
                        <div className="flex space-x-4 pt-4">
                            <button type="button" onClick={handleCancelClick} className="w-full bg-gray-200 dark:bg-gray-600 text-brand-text-dark dark:text-dark-text-heading font-semibold py-3 rounded-lg transition-colors hover:bg-gray-300 dark:hover:bg-gray-500">{t('cancel')}</button>
                            <button type="submit" className="w-full bg-brand-primary text-white font-semibold py-3 rounded-lg shadow-lg transition-all duration-300 hover:bg-brand-primary-dark hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/40%)]">{t('saveChanges')}</button>
                        </div>
                    </form>
                </Card>
            </div>
        );
    }
    
    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('profileTitle')}</h2>
            <Card>
                <div className="flex flex-col items-center">
                    <div className="w-24 h-24 rounded-full bg-brand-primary/20 flex items-center justify-center mb-4"><UserIcon className="w-16 h-16 text-brand-primary" /></div>
                    <h3 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading">{profile.name}</h3>
                    <p className="text-brand-text-light dark:text-dark-text-body">ID: MS1234</p>
                </div>
                <div className="mt-6 border-t border-black/10 dark:border-white/10 pt-6 space-y-4">
                    <div className="flex items-center space-x-3 text-brand-text-dark dark:text-dark-text-body"><LocationPinIcon className="w-5 h-5 text-brand-primary" /><span>{`${profile.city}, ${profile.state} - ${profile.pincode}`}</span></div>
                    <div className="flex items-center space-x-3 text-brand-text-dark dark:text-dark-text-body"><PhoneIcon className="w-5 h-5 text-brand-primary" /><span>{profile.phone}</span></div>
                </div>
                <button onClick={handleEditClick} className="w-full mt-6 bg-brand-surface dark:bg-dark-surface border border-brand-primary/50 text-brand-primary-dark dark:text-white font-semibold py-2.5 rounded-lg shadow-sm transition-all duration-300 hover:bg-brand-primary/10 hover:shadow-md">{t('editProfileButton')}</button>
            </Card>
            <Card>
                <button onClick={() => onReplayTutorial()} className="w-full bg-brand-secondary text-white font-semibold py-3 rounded-lg shadow-lg transition-all duration-300 hover:opacity-90 hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-secondary/40%)]">{t('replayTutorialButton')}</button>
            </Card>
        </div>
    );
};

export default ProfileScreen;

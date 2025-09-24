import React, { useState } from 'react';
import { useLanguage } from '@/App';
import { UserProfile, Language } from '@/types';
import { Card } from '@/components/UI';

const ProfileSetupScreen = ({ onComplete }: { onComplete: () => void }) => {
    const { t, language, setLanguage, languages } = useLanguage();
    const [profile, setProfile] = useState<UserProfile>({ name: 'Suresh', city: 'Anand', state: 'Gujarat', pincode: '388001', phone: '9876543210' });

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setProfile({ ...profile, [e.target.name]: e.target.value });
    };

    const handleSave = () => {
        if (Object.values(profile).some(v => (v as string).trim() === '')) {
            alert('Please fill all fields');
            return;
        }
        localStorage.setItem('krishi_mitra_user_profile', JSON.stringify(profile));
        localStorage.setItem('krishi_mitra_profile_setup_complete', 'true');
        onComplete();
    };
    
    return (
        <div className="min-h-screen w-full flex items-center justify-center p-4 bg-brand-background dark:bg-dark-background">
            <div className="w-full max-w-md">
                <h1 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center">{t('setupTitle')}</h1>
                <p className="text-brand-text-light dark:text-dark-text-body mb-8 text-center">{t('setupSubtitle')}</p>
                <Card>
                    <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-4">
                        {(Object.keys(profile) as Array<keyof UserProfile>).map(key => (
                            <div key={key}>
                                <label htmlFor={key} className="text-sm font-semibold text-brand-text-dark dark:text-dark-text-heading mb-1 block">{t(`${key}Label`)}</label>
                                <div className="relative">
                                    <input
                                        id={key}
                                        name={key}
                                        type={key === 'phone' || key === 'pincode' ? 'tel' : 'text'}
                                        value={profile[key]}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/50 dark:bg-black/20 text-brand-text-dark dark:text-dark-text-heading px-4 py-2.5 rounded-lg border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all"
                                        required
                                    />
                                </div>
                            </div>
                        ))}
                         <div>
                            <label htmlFor="language" className="text-sm font-semibold text-brand-text-dark dark:text-dark-text-heading mb-1 block">{t('languageLabel')}</label>
                             <select
                                id="language"
                                value={language}
                                onChange={(e) => setLanguage(e.target.value as Language)}
                                className="w-full bg-white/50 dark:bg-black/20 text-brand-text-dark dark:text-dark-text-heading px-4 py-2.5 rounded-lg border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all appearance-none"
                            >
                                {languages.map(lang => <option key={lang.code} value={lang.code}>{lang.name}</option>)}
                            </select>
                        </div>
                        <button type="submit" className="w-full bg-brand-primary text-white font-semibold py-3 rounded-lg shadow-lg transition-all duration-300 hover:bg-brand-primary-dark hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/40%)]">
                            {t('saveProfileButton')}
                        </button>
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default ProfileSetupScreen;
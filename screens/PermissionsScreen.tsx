import React, { useState } from 'react';
import { useLanguage } from '@/App';
import { Card } from '@/components/UI';
import { LocationPinIcon, CameraIcon, MicIcon } from '@/components/Icons';

const PermissionsScreen = ({ onComplete }: { onComplete: () => void }) => {
    const { t } = useLanguage();
    const [status, setStatus] = useState('');

    const handleGrantAccess = async () => {
        setStatus(t('statusRequesting'));
        try {
            // Request all permissions together. Some might be denied but we proceed.
            await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch (err) {
            console.warn("Camera/Mic permissions were not all granted:", err);
        }
        
        try {
            await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 });
            });
        } catch (err) {
             console.warn("Location permission was not granted:", err);
        } finally {
            localStorage.setItem('krishi_mitra_permissions_granted', 'true');
            onComplete();
        }
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center p-4 bg-brand-background dark:bg-dark-background">
            <div className="w-full max-w-md text-center">
                <div className="inline-block p-4 bg-brand-surface/80 dark:bg-dark-surface/80 rounded-full shadow-lg mb-4 border border-white/10">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" className="w-16 h-16">
                        <path fill="#6B7D3F" d="M50,15 C25,20 20,45 40,65 C30,70 30,85 50,85 C70,85 70,70 60,65 C80,45 75,20 50,15z" />
                    </svg>
                </div>
                <h1 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading">{t('permissionsTitle')}</h1>
                <p className="text-brand-text-light dark:text-dark-text-body mb-8">{t('permissionsSubtitle')}</p>

                <Card className="text-left">
                    <ul className="space-y-4 mb-6">
                        <li className="flex items-start space-x-4">
                            <LocationPinIcon className="w-8 h-8 text-brand-primary flex-shrink-0 mt-1" />
                            <div>
                                <h3 className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{t('locationPermissionTitle')}</h3>
                                <p className="text-sm text-brand-text-light dark:text-dark-text-body">{t('locationPermissionDesc')}</p>
                            </div>
                        </li>
                        <li className="flex items-start space-x-4">
                            <CameraIcon className="w-8 h-8 text-brand-primary flex-shrink-0 mt-1" />
                            <div>
                                <h3 className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{t('cameraPermissionTitle')}</h3>
                                <p className="text-sm text-brand-text-light dark:text-dark-text-body">{t('cameraPermissionDesc')}</p>
                            </div>
                        </li>
                         <li className="flex items-start space-x-4">
                            <MicIcon className="w-8 h-8 text-brand-primary flex-shrink-0 mt-1" />
                            <div>
                                <h3 className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{t('microphonePermissionTitle')}</h3>
                                <p className="text-sm text-brand-text-light dark:text-dark-text-body">{t('microphonePermissionDesc')}</p>
                            </div>
                        </li>
                    </ul>
                     <button onClick={handleGrantAccess} disabled={!!status} className="w-full bg-brand-primary text-white font-semibold py-3 rounded-lg shadow-lg transition-all duration-300 hover:bg-brand-primary-dark hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/40%)] disabled:bg-gray-400 disabled:cursor-wait">
                        {status || t('permissionsButton')}
                    </button>
                </Card>
            </div>
        </div>
    );
};

export default PermissionsScreen;
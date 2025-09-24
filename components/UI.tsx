import React from 'react';
import { useLanguage } from '@/App';
import { GroundingSource } from '@/types';
import { AlertIcon, NotificationBellIcon } from './Icons';

export const Card = React.memo(({ children, className = '', "data-tutorial-id": dataTutorialId, onClick }: { children: React.ReactNode, className?: string, "data-tutorial-id"?: string, onClick?: React.MouseEventHandler<HTMLDivElement> }) => (
    <div data-tutorial-id={dataTutorialId} onClick={onClick} className={`bg-brand-surface/70 dark:bg-dark-surface/70 backdrop-blur-sm rounded-2xl p-6 shadow-lg border border-white/10 dark:border-white/5 transition-all duration-300 ${onClick ? 'cursor-pointer hover:shadow-xl hover:border-white/20 dark:hover:border-white/10' : ''} ${className}`}>{children}</div>
));

export const SourceList = React.memo(({ sources }: { sources: GroundingSource[] }) => {
    const { t } = useLanguage();
    if (!sources || sources.length === 0) return null;
    const validSources = sources.filter(s => s.uri);
    if (validSources.length === 0) return null;

    return (
        <div className="mt-4 pt-3 border-t border-black/10 dark:border-white/10">
            <h4 className="text-xs font-semibold text-brand-text-light dark:text-dark-text-body mb-1">{t('sources')}</h4>
            <ul className="text-xs text-blue-600 dark:text-blue-400 space-y-1">
                {validSources.map((source, i) => (
                    <li key={i}><a href={source.uri} target="_blank" rel="noopener noreferrer" className="hover:underline truncate block">{source.title || source.uri}</a></li>
                ))}
            </ul>
        </div>
    );
});

export const LoadingPlaceholder = React.memo(({ lines = 3 }: { lines?: number }) => (
    <div className="space-y-3 animate-pulse">
        {Array.from({ length: lines }).map((_, i) => (
            <div key={i} className={`h-4 bg-brand-primary/10 dark:bg-white/10 rounded ${i === 0 ? 'w-1/2' : i === 1 ? 'w-5/6' : 'w-2/3'}`}></div>
        ))}
    </div>
));

export const PermissionDeniedModal = React.memo(({ permissionType, onClose }: { permissionType: 'camera' | 'microphone' | 'notifications', onClose: () => void }) => {
    const { t } = useLanguage();
    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-fade-in">
            <Card className="max-w-sm w-full text-center">
                <h3 className="text-xl font-bold text-red-600 dark:text-red-400 flex items-center justify-center">
                    <AlertIcon className="w-6 h-6 mr-2" />
                    {t('permissionDeniedTitle')}
                </h3>
                <p className="mt-2 text-brand-text-light dark:text-dark-text-body">{t('permissionDeniedBody', { permission: t(permissionType) })}</p>
                <button onClick={onClose} className="mt-6 w-full bg-brand-primary text-white font-semibold py-2.5 rounded-lg shadow-md hover:bg-brand-primary-dark transition-colors">{t('close')}</button>
            </Card>
        </div>
    );
});


export const NotificationPromptCard = React.memo(({ onEnable, onDismiss }: { onEnable: () => void, onDismiss: () => void }) => {
    const { t } = useLanguage();
    return (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto max-w-sm z-40 animate-fade-in-up">
            <Card className="!p-5 shadow-2xl">
                <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 bg-brand-primary/10 text-brand-primary rounded-full flex items-center justify-center flex-shrink-0">
                        <NotificationBellIcon className="w-6 h-6" />
                    </div>
                    <div>
                        <h4 className="font-bold text-brand-text-dark dark:text-dark-text-heading">{t('notificationPromptTitle')}</h4>
                        <p className="text-sm text-brand-text-light dark:text-dark-text-body mt-1">{t('notificationPromptBody')}</p>
                        <div className="flex space-x-3 mt-4">
                            <button onClick={onEnable} className="flex-1 bg-brand-primary text-white text-sm font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-brand-primary-dark transition-colors">{t('enable')}</button>
                            <button onClick={onDismiss} className="flex-1 bg-gray-200 dark:bg-gray-600 text-brand-text-dark dark:text-dark-text-heading text-sm font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors">{t('later')}</button>
                        </div>
                    </div>
                </div>
            </Card>
        </div>
    );
});

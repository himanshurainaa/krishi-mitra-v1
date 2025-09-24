import React from 'react';
import { Screen } from '@/types';
import { useLanguage } from '@/App';
import { HomeIcon, AIFieldDiagnosisIcon, CropIcon, ProfileIcon } from './Icons';

const BottomNav = ({ activeScreen, navigate }: { activeScreen: Screen; navigate: (screen: Screen) => void }) => {
    const { t } = useLanguage();
    const navItems = [
        { screen: Screen.Dashboard, icon: <HomeIcon />, label: t('navHome') },
        { screen: Screen.AIFieldDiagnosis, icon: <AIFieldDiagnosisIcon className="w-7 h-7" />, label: t('navAIFieldDiagnosis') },
        { screen: Screen.MyCrops, icon: <CropIcon />, label: t('navMyCrops') },
        { screen: Screen.Profile, icon: <ProfileIcon />, label: t('navProfile') },
    ];

    return (
        <nav className="fixed bottom-0 left-0 right-0 bg-brand-surface/80 dark:bg-dark-surface/80 backdrop-blur-lg border-t border-black/10 dark:border-white/10 z-30">
            <div className="flex justify-around max-w-lg mx-auto">
                {navItems.map(item => (
                    <button
                        key={item.screen}
                        onClick={() => navigate(item.screen)}
                        className={`flex flex-col items-center justify-center w-full pt-3 pb-2 text-xs font-medium transition-colors ${
                            activeScreen === item.screen ? 'text-brand-primary' : 'text-gray-500 dark:text-gray-400 hover:text-brand-primary'
                        }`}
                    >
                        {React.cloneElement(item.icon, { className: 'w-7 h-7 mb-1' })}
                        {item.label}
                    </button>
                ))}
            </div>
        </nav>
    );
};

export default BottomNav;

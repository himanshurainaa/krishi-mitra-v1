import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage, useTheme, useCrop } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { Screen, CropTask } from '@/types';
import { Card, LoadingPlaceholder, NotificationPromptCard } from '@/components/UI';
import { CropIcon, AIFieldDiagnosisIcon, SoilAnalysisIcon, WeatherIcon, PestIcon, GraphIcon, GovtSchemeIcon, ChatIcon, LanguageIcon, MoonIcon, SunIcon, NotificationBellIcon, NotificationBellSlashIcon, InfoIcon, AlertIcon, CalendarIcon, LoadingSpinnerIcon, ProfitIcon } from '@/components/Icons';
import { useAppContext } from '@/AppContext';

const DashboardScreen = ({ navigate, setPermissionDenied }: { navigate: (screen: Screen) => void, setPermissionDenied: (permission: 'notifications' | 'camera' | 'microphone') => void }) => {
    const { t, language, setLanguage, languages } = useLanguage();
    const { theme, setTheme } = useTheme();
    const { activeCrops, selectedCrop, setSelectedCrop, addCrop } = useCrop();
    const { weatherData } = useAppContext();
    const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
    const [upcomingTasks, setUpcomingTasks] = useState<Omit<CropTask, 'completed'>[]>([]);
    const [cropAdvisory, setCropAdvisory] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);
    const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
        const saved = localStorage.getItem('krishi_mitra_notification_permission') as NotificationPermission;
        return saved || ('Notification' in window ? Notification.permission : 'default');
    });
    const [showNotificationPrompt, setShowNotificationPrompt] = useState(false);
    const [showAddCropInput, setShowAddCropInput] = useState(false);
    const [cropInputValue, setCropInputValue] = useState('');
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [isFetchingSuggestions, setIsFetchingSuggestions] = useState(false);
    const [isSuggestionsVisible, setIsSuggestionsVisible] = useState(false);
    const debounceTimeout = useRef<number | null>(null);

    const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

    const showNotification = useCallback(async (title: string, body: string) => {
        if ('serviceWorker' in navigator && 'Notification' in window && Notification.permission === 'granted') {
            try {
                const registration = await navigator.serviceWorker.ready;
                registration.showNotification(title, { body, icon: 'icon.svg', badge: 'icon.svg' });
            } catch (error) { console.error('Error showing notification:', error); }
        }
    }, []);
    
    useEffect(() => {
        const cacheKey = `krishi_mitra_dashboard_cache_${language}_${selectedCrop}`;
        const cached = localStorage.getItem(cacheKey);
        const CACHE_DURATION = 1 * 60 * 60 * 1000; // 1 hour

        if (cached) {
            const { data, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp < CACHE_DURATION) {
                setUpcomingTasks(data.plan.tasks.slice(0, 2));
                setCropAdvisory(data.advisory);
                setIsLoading(false);
                return; // Use fresh cache and skip fetch
            }
        }

        setIsLoading(true);
        const fetchData = async () => {
            try {
                const cropData = await GeminiService.getDashboardCropData(selectedCrop, language);
                setUpcomingTasks(cropData.plan.tasks.slice(0, 2));
                setCropAdvisory(cropData.advisory);
                localStorage.setItem(cacheKey, JSON.stringify({ data: cropData, timestamp: Date.now() }));
            } catch (error) {
                console.error("Failed to fetch dashboard data:", error);
                setCropAdvisory(t('applyFertilizer')); 
                setUpcomingTasks([{ task: "Check irrigation system.", date: "In 3 days" }]);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [language, selectedCrop, t]);
    
    useEffect(() => {
        const promptDismissed = sessionStorage.getItem('notification_prompt_dismissed');
        if (notificationPermission === 'default' && !promptDismissed) {
            setShowNotificationPrompt(true);
        }
    }, [notificationPermission]);
    
    const handleNotificationRequest = async () => {
        if (!('Notification' in window)) return;
        const permission = await Notification.requestPermission();
        localStorage.setItem('krishi_mitra_notification_permission', permission);
        setNotificationPermission(permission);
        if (permission === 'granted') showNotification(t('notificationsEnabled'), t('notificationPermissionRequest'));
    };

    const handleNotificationClick = () => {
        if (notificationPermission === 'denied') setPermissionDenied('notifications');
        else if (notificationPermission === 'default') handleNotificationRequest();
    };
    
    const handleCropInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const query = e.target.value;
        setCropInputValue(query);
        if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
        if (query.length > 1) {
            setIsFetchingSuggestions(true);
            debounceTimeout.current = window.setTimeout(() => {
                GeminiService.getCropSuggestions(query, language)
                    .then(setSuggestions)
                    .finally(() => setIsFetchingSuggestions(false));
            }, 300);
        } else {
            setSuggestions([]);
            setIsFetchingSuggestions(false);
        }
    };

    const handleSuggestionClick = (suggestion: string) => {
        addCrop(suggestion);
        setCropInputValue(''); setSuggestions([]); setIsSuggestionsVisible(false); setShowAddCropInput(false);
    };
    
    const handleCropInputBlur = () => setTimeout(() => setIsSuggestionsVisible(false), 200);

    const menuItems = [
        { icon: <ProfitIcon />, label: t('menuSmartCropSelection'), screen: Screen.SmartCropSelection },
        { icon: <AIFieldDiagnosisIcon />, label: t('menuAIFieldDiagnosis'), screen: Screen.AIFieldDiagnosis },
        { icon: <SoilAnalysisIcon />, label: t('menuSoilAnalysis'), screen: Screen.SoilAnalysis },
        { icon: <WeatherIcon />, label: t('menuWeatherAlerts'), screen: Screen.Weather },
        { icon: <PestIcon />, label: t('menuPestDetection'), screen: Screen.PestDetection },
        { icon: <GraphIcon />, label: t('menuMarketPrices'), screen: Screen.MarketPrices },
        { icon: <GovtSchemeIcon />, label: t('menuGovtSchemes'), screen: Screen.GovtSchemes },
        { icon: <ChatIcon />, label: t('menuChatAssistant'), screen: Screen.ChatAssistant },
    ];

    return (
        <div className="space-y-8">
            <header className="flex justify-between items-center">
                 <div>
                     <h1 className="text-3xl lg:text-4xl font-bold text-brand-text-dark dark:text-dark-text-heading" data-tutorial-id="welcome-header">{t('greeting')}</h1>
                     <p className="text-lg text-brand-text-light dark:text-dark-text-body mt-1">{t('subGreeting')}</p>
                 </div>
                 <div className="flex items-center space-x-2">
                     <div className="relative" data-tutorial-id="language-switcher">
                         <button onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)} className="flex items-center space-x-2 bg-brand-surface/80 dark:bg-dark-surface/80 backdrop-blur-sm px-3 py-2 rounded-lg shadow-md border border-white/10 dark:border-white/5 hover:bg-white dark:hover:bg-dark-surface/100 transition-all duration-300 hover:shadow-lg">
                             <LanguageIcon />
                             <span className="font-semibold text-brand-text-dark dark:text-dark-text-heading text-sm">{languages.find(l => l.code === language)?.name.split(' ')[0]}</span>
                             <svg className={`w-4 h-4 text-gray-500 transition-transform ${isLangDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                         </button>
                         {isLangDropdownOpen && (
                             <div className="absolute right-0 mt-2 w-48 bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-lg shadow-xl z-10 max-h-60 overflow-y-auto border border-white/10 dark:border-white/5 hide-scrollbar">
                                 {languages.map(lang => (
                                     <a key={lang.code} href="#" onClick={(e) => { e.preventDefault(); setLanguage(lang.code); setIsLangDropdownOpen(false); }} className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-brand-primary/10 dark:hover:bg-brand-primary/20 font-medium transition-colors">{lang.name}</a>
                                 ))}
                             </div>
                         )}
                     </div>
                      <button onClick={toggleTheme} aria-label={t('toggleTheme')} className="w-10 h-10 flex items-center justify-center bg-brand-surface/80 dark:bg-dark-surface/80 backdrop-blur-sm rounded-lg shadow-md border border-white/10 dark:border-white/5 hover:bg-white dark:hover:bg-dark-surface/100 transition-all duration-300 hover:shadow-lg text-brand-primary dark:text-yellow-300">
                         {theme === 'light' ? <MoonIcon /> : <SunIcon />}
                     </button>
                      <button onClick={handleNotificationClick} aria-label={t('enableNotifications')} title={notificationPermission === 'denied' ? t('notificationsDenied') : t('enableNotifications')} className="w-10 h-10 flex items-center justify-center bg-brand-surface/80 dark:bg-dark-surface/80 backdrop-blur-sm rounded-lg shadow-md border border-white/10 dark:border-white/5 hover:bg-white dark:hover:bg-dark-surface/100 transition-all duration-300 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
                         {notificationPermission === 'granted' && <NotificationBellIcon className="text-green-500" />}
                         {notificationPermission === 'default' && <NotificationBellIcon className="text-brand-primary dark:text-yellow-300" />}
                         {notificationPermission === 'denied' && <NotificationBellSlashIcon className="text-red-500" />}
                     </button>
                 </div>
            </header>
            <Card className="!p-4 sm:!p-5">
                <div className="flex items-center space-x-2 mb-4">
                    <CropIcon className="w-6 h-6 text-brand-primary" />
                    <h3 className="text-lg font-bold text-brand-text-dark dark:text-dark-text-heading">{t('yourCrops')}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                    {activeCrops.map(crop => (
                        <button key={crop} onClick={() => setSelectedCrop(crop)} className={`px-4 py-2 text-sm font-semibold rounded-full transition-all duration-300 flex-shrink-0 ${ selectedCrop === crop ? 'bg-brand-primary text-white shadow-lg' : 'bg-brand-surface dark:bg-dark-surface text-brand-text-light dark:text-dark-text-body hover:bg-brand-primary/10 dark:hover:bg-white/5' }`}>{crop}</button>
                    ))}
                    {!showAddCropInput && <button onClick={() => setShowAddCropInput(true)} className="px-4 py-2 text-sm font-semibold rounded-full transition-all duration-300 flex-shrink-0 bg-brand-primary/10 dark:bg-white/10 text-brand-primary hover:bg-brand-primary/20">+ {t('addCrop')}</button>}
                </div>
                {showAddCropInput && (
                    <div className="relative w-full mt-4 animate-fade-in">
                        <input id="crop-selector" type="text" value={cropInputValue} onChange={handleCropInputChange} onFocus={() => setIsSuggestionsVisible(true)} onBlur={handleCropInputBlur} placeholder={t('cropSearchPlaceholder')} className="w-full bg-white/60 dark:bg-black/25 text-brand-text-dark dark:text-dark-text-heading text-lg font-semibold px-4 py-3 rounded-lg border-2 border-transparent focus:border-brand-primary focus:ring-0 focus:outline-none transition-all" autoFocus />
                        {isFetchingSuggestions && <div className="absolute right-3 top-1/2 -translate-y-1/2"><LoadingSpinnerIcon /></div>}
                        {isSuggestionsVisible && suggestions.length > 0 && (
                            <ul className="absolute z-10 w-full mt-2 bg-brand-surface/80 dark:bg-dark-surface/80 backdrop-blur-md rounded-lg shadow-xl border border-black/10 dark:border-white/10 max-h-48 overflow-y-auto">
                                {suggestions.map((s, i) => ( <li key={s + i} onMouseDown={() => handleSuggestionClick(s)} className="px-4 py-3 cursor-pointer hover:bg-brand-primary/10 dark:hover:bg-white/5 font-medium transition-colors">{s}</li> ))}
                            </ul>
                        )}
                    </div>
                )}
            </Card>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-4 gap-4 sm:gap-5 text-center" data-tutorial-id="main-menu">
                {menuItems.map(item => (
                    <div key={item.screen} onClick={() => navigate(item.screen)} className="p-4 bg-brand-surface/70 dark:bg-dark-surface/70 backdrop-blur-sm rounded-lg shadow-lg border border-white/10 dark:border-white/5 flex flex-col items-center justify-center space-y-2 cursor-pointer transition-all duration-300 hover:shadow-xl hover:shadow-brand-primary/20 hover:-translate-y-1 group" data-tutorial-id={item.screen === Screen.ChatAssistant ? 'ask-mitra' : undefined}>
                        <div className="w-14 h-14 bg-gradient-to-br from-brand-primary/20 to-brand-primary/5 text-brand-primary rounded-lg flex items-center justify-center transition-transform duration-300 group-hover:scale-110">{item.icon}</div>
                        <span className="text-xs font-semibold text-brand-text-dark dark:text-dark-text-heading">{item.label}</span>
                    </div>
                ))}
            </div>
            <Card data-tutorial-id="updates-card">
                <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('recentUpdates')}</h3>
                <ul className="space-y-4">
                     <li className="flex items-start p-4 rounded-lg bg-brand-primary/5 dark:bg-white/5 transition-colors hover:bg-brand-primary/10 dark:hover:bg-white/10">
                        <InfoIcon />
                        {isLoading ? ( <div className="w-full"><LoadingPlaceholder lines={1} /></div> ) : ( <div> <span className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{t('advisoryForCrop', { crop: selectedCrop })}</span> - <span className="text-brand-text-light dark:text-dark-text-body"> {cropAdvisory}</span> </div> )}
                    </li>
                    {isLoading ? ( <> <li className="flex items-start p-4 rounded-lg bg-orange-500/10 dark:bg-orange-500/20"><AlertIcon /><div className="w-full"><LoadingPlaceholder lines={1}/></div></li> <li className="flex items-start p-4 rounded-lg bg-blue-500/5 dark:bg-blue-500/10"><CalendarIcon /><div className="w-full"><LoadingPlaceholder lines={1}/></div></li> </> ) : ( <> {weatherData?.alert && <li className="flex items-start p-4 rounded-lg bg-orange-500/10 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300 transition-colors hover:bg-orange-500/20 dark:hover:bg-orange-500/30"><AlertIcon /><div><span className="font-semibold">{t('weatherAlerts')}</span> - <span className="text-orange-700 dark:text-orange-300">{weatherData.alert}</span></div></li>} {upcomingTasks.map(task => ( <li key={task.task + task.date} onClick={() => navigate(Screen.MyCrops)} className="flex items-start p-4 rounded-lg bg-blue-500/5 dark:bg-blue-500/10 transition-colors hover:bg-blue-500/10 dark:hover:bg-blue-500/20 cursor-pointer"> <CalendarIcon /> <div> <span className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{t('taskPrefix')}: {task.task}</span> - <span className="text-brand-text-light dark:text-dark-text-body">{t('dueDate')} {task.date}</span> </div> </li> ))} </> )}
                </ul>
            </Card>
            {showNotificationPrompt && <NotificationPromptCard onEnable={() => { handleNotificationRequest(); setShowNotificationPrompt(false); sessionStorage.setItem('notification_prompt_dismissed', 'true'); }} onDismiss={() => { setShowNotificationPrompt(false); sessionStorage.setItem('notification_prompt_dismissed', 'true'); }} />}
        </div>
    );
};

export default DashboardScreen;
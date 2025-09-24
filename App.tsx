

import React, { useState, useEffect, createContext, useContext, useCallback, Suspense, lazy } from 'react';
import { Screen, Language, UserProfile, Crop, RealtimeWeatherPayload } from '@/types';
import { translations } from '@/translations';
import * as GeminiService from '@/services/geminiService';
import { AppProvider, useAppContext } from '@/AppContext';

// --- LAZY-LOADED SCREENS ---
const PermissionsScreen = lazy(() => import('@/screens/PermissionsScreen'));
const LoginScreen = lazy(() => import('@/screens/LoginScreen'));
const ProfileSetupScreen = lazy(() => import('@/screens/ProfileSetupScreen'));
const DashboardScreen = lazy(() => import('@/screens/DashboardScreen'));
const MarketPricesScreen = lazy(() => import('@/screens/MarketPricesScreen'));
const PestDetectionScreen = lazy(() => import('@/screens/PestDetectionScreen'));
const SoilAnalysisScreen = lazy(() => import('@/screens/SoilAnalysisScreen'));
const WeatherScreen = lazy(() => import('@/screens/WeatherScreen'));
const ChatAssistantScreen = lazy(() => import('@/screens/ChatAssistantScreen'));
const MyCropsScreen = lazy(() => import('@/screens/MyCropsScreen'));
const ProfileScreen = lazy(() => import('@/screens/ProfileScreen'));
const GovtSchemesScreen = lazy(() => import('@/screens/GovtSchemesScreen'));
const AIFieldDiagnosisScreen = lazy(() => import('@/screens/AIFieldDiagnosisScreen'));
const SmartCropSelectionScreen = lazy(() => import('@/screens/SmartCropSelectionScreen'));


// --- LAZY-LOADED COMPONENTS ---
const BottomNav = lazy(() => import('@/components/BottomNav'));
const Tutorial = lazy(() => import('@/components/Tutorial'));
const PermissionDeniedModal = lazy(() => import('@/components/UI').then(module => ({ default: module.PermissionDeniedModal })));


// --- LOCALSTORAGE KEYS ---
const PERMISSIONS_KEY = 'krishi_mitra_permissions_granted';
const AUTH_KEY = 'krishi_mitra_authenticated';
const LANG_KEY = 'krishi_mitra_language';
const THEME_KEY = 'krishi_mitra_theme';
const TUTORIAL_KEY = 'krishi_mitra_tutorial_completed';
const PROFILE_SETUP_KEY = 'krishi_mitra_profile_setup_complete';
const USER_PROFILE_KEY = 'krishi_mitra_user_profile';
const ACTIVE_CROPS_KEY = 'krishi_mitra_active_crops';
const SELECTED_CROP_KEY = 'krishi_mitra_selected_crop';
const WEATHER_CACHE_KEY = 'krishi_mitra_weather_cache';

// --- THEME Context and Provider ---
type Theme = 'light' | 'dark';
type ThemeContextType = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};
const ThemeContext = createContext<ThemeContextType | null>(null);

// FIX: Destructure children from props for consistency and to avoid potential TS parsing issues.
const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
        return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const setTheme = (newTheme: Theme) => setThemeState(newTheme);

  // FIX: Use destructured children prop.
  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
};
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};

// --- I18n Context and Provider ---
type LanguageContextType = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, replacements?: { [key: string]: string }) => string;
  languages: { code: Language; name: string }[];
};

const LanguageContext = createContext<LanguageContextType | null>(null);

export const languages: { code: Language, name: string }[] = [
    { code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }, { code: 'bn', name: 'বাংলা' }, { code: 'ta', name: 'தமிழ்' }, { code: 'te', name: 'తెలుగు' }, { code: 'mr', name: 'मराठी' }, { code: 'gu', name: 'ગુજરાતી' }, { code: 'kn', name: 'ಕನ್ನಡ' }, { code: 'ml', name: 'മലയാളം' }, { code: 'pa', name: 'ਪੰਜਾਬੀ' }, { code: 'or', name: 'ଓଡ଼ିଆ' }, { code: 'ur', name: 'اردو' }, { code: 'as', name: 'অসমীয়া' }, { code: 'mai', name: 'मैथिली' }, { code: 'sat', name: 'संताली' }, { code: 'ks', name: 'कश्मीरी' }, { code: 'gom', name: 'कोंकणी' }, { code: 'ne', name: 'नेपाली' }, { code: 'sd', name: 'सिन्धी' }, { code: 'brx', name: 'बोडो' }, { code: 'doi', name: 'डोगरी' }, { code: 'sa', name: 'संस्कृतम्' },
];

const getInitialLanguage = (): Language => {
    const savedLang = localStorage.getItem(LANG_KEY) as Language;
    if (savedLang) return savedLang;
    if (typeof navigator !== 'undefined' && navigator.language) {
        const browserLang = navigator.language.split('-')[0] as Language;
        if (languages.some(l => l.code === browserLang)) return browserLang;
    }
    return 'en';
};

// FIX: Destructure children from props for consistency and to avoid potential TS parsing issues.
const LanguageProvider = ({ children }: { children: React.ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  
  const setLanguage = (lang: Language) => {
    localStorage.setItem(LANG_KEY, lang);
    setLanguageState(lang);
  };
  
  const t = useCallback((key: string, replacements?: { [key: string]: string }) => {
    let translation = translations[key]?.[language] || translations[key]?.['en'] || key;
    if (replacements) {
        Object.keys(replacements).forEach(rKey => {
            translation = translation.replace(`{${rKey}}`, replacements[rKey]);
        });
    }
    return translation;
  }, [language]);

  // FIX: Use destructured children prop.
  return <LanguageContext.Provider value={{ language, setLanguage, t, languages }}>{children}</LanguageContext.Provider>;
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
};

// --- Crop Context and Provider ---
type CropContextType = {
  activeCrops: Crop[];
  selectedCrop: Crop;
  setSelectedCrop: (crop: Crop) => void;
  addCrop: (crop: Crop) => void;
};
const CropContext = createContext<CropContextType | null>(null);

// FIX: Destructure children from props for consistency and to avoid potential TS parsing issues.
const CropProvider = ({ children }: { children: React.ReactNode }) => {
  const [activeCrops, setActiveCropsState] = useState<Crop[]>(() => {
    const saved = localStorage.getItem(ACTIVE_CROPS_KEY);
    return saved ? JSON.parse(saved) : ['Rice'];
  });

  const [selectedCrop, setSelectedCropState] = useState<Crop>(() => {
    const saved = localStorage.getItem(SELECTED_CROP_KEY) as Crop;
    const currentActiveJSON = localStorage.getItem(ACTIVE_CROPS_KEY);
    const activeList = currentActiveJSON ? JSON.parse(currentActiveJSON) : ['Rice'];
    return saved && activeList.includes(saved) ? saved : activeList[0];
  });

  const setSelectedCrop = (crop: Crop) => {
    localStorage.setItem(SELECTED_CROP_KEY, crop);
    setSelectedCropState(crop);
  };

  const addCrop = (crop: Crop) => {
    const trimmedCrop = crop.trim();
    if (!trimmedCrop || activeCrops.includes(trimmedCrop)) {
      if (activeCrops.includes(trimmedCrop)) setSelectedCrop(trimmedCrop);
      return;
    }
    const newActiveCrops = [...activeCrops, trimmedCrop];
    setActiveCropsState(newActiveCrops);
    localStorage.setItem(ACTIVE_CROPS_KEY, JSON.stringify(newActiveCrops));
    setSelectedCrop(trimmedCrop);
  };

  return (
    // FIX: Use destructured children prop.
    <CropContext.Provider value={{ activeCrops, selectedCrop, setSelectedCrop, addCrop }}>
      {children}
    </CropContext.Provider>
  );
};

export const useCrop = () => {
  const context = useContext(CropContext);
  if (!context) throw new Error('useCrop must be used within a CropProvider');
  return context;
};

const FullPageLoader = () => (
    <div className="fixed inset-0 bg-brand-background dark:bg-dark-background flex items-center justify-center z-[100]">
        <div className="flex flex-col items-center space-y-4">
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" className="w-16 h-16 animate-pulse">
                <path fill="#6B7D3F" d="M50,15 C25,20 20,45 40,65 C30,70 30,85 50,85 C70,85 70,70 60,65 C80,45 75,20 50,15z" />
            </svg>
            <p className="text-brand-text-light dark:text-dark-text-body font-semibold">Loading Krishi Mitra...</p>
        </div>
    </div>
);


const App = () => {
    const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem(AUTH_KEY));
    const [permissionsGranted, setPermissionsGranted] = useState(() => !!localStorage.getItem(PERMISSIONS_KEY));
    const [profileSetupComplete, setProfileSetupComplete] = useState(() => !!localStorage.getItem(PROFILE_SETUP_KEY));
    const [currentScreen, setCurrentScreen] = useState<Screen>(Screen.Dashboard);
    const [permissionDenied, setPermissionDeniedState] = useState<'camera' | 'microphone' | 'notifications' | null>(null);
    const [tutorialCompleted, setTutorialCompleted] = useState(() => !!localStorage.getItem(TUTORIAL_KEY));
    const { language } = useLanguage();
    const { weatherData, setWeatherData } = useAppContext();


    const fetchWeather = useCallback(async () => {
        if (weatherData) return; // Already exists in context, don't fetch again

        const WEATHER_CACHE_DURATION = 15 * 60 * 1000; // 15 minutes
        const cached = localStorage.getItem(WEATHER_CACHE_KEY);
        if (cached) {
            const { data, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp < WEATHER_CACHE_DURATION) {
                setWeatherData(data);
                return;
            }
        }
        try {
            const position = await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 });
            });
            const coords = { lat: position.coords.latitude, lon: position.coords.longitude };
            const data = await GeminiService.getRealtimeWeatherAndForecast(language, coords);
            setWeatherData(data);
            localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }));
        } catch (err) {
            console.warn("Could not get location, fetching for default.", err);
            const data = await GeminiService.getRealtimeWeatherAndForecast(language);
            setWeatherData(data);
            localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }));
        }
    }, [language, weatherData, setWeatherData]);

    useEffect(() => {
        if (permissionsGranted && isAuthenticated && profileSetupComplete) {
            fetchWeather();
        }
    }, [permissionsGranted, isAuthenticated, profileSetupComplete, fetchWeather]);

    const navigate = (screen: Screen) => setCurrentScreen(screen);

    const handleReplayTutorial = () => {
        localStorage.removeItem(TUTORIAL_KEY);
        setTutorialCompleted(false);
        setCurrentScreen(Screen.Dashboard);
    };

    const handleTutorialComplete = () => {
        localStorage.setItem(TUTORIAL_KEY, 'true');
        setTutorialCompleted(true);
    };

    const handlePermissionsComplete = () => {
        setPermissionsGranted(true);
    };

    const handleLoginSuccess = () => setIsAuthenticated(true);
    const handleProfileSetupComplete = () => setProfileSetupComplete(true);

    // FIX: Destructure children from props for consistency and to avoid potential TS parsing issues.
    const ScreenWrapper = ({ children }: { children: React.ReactNode }) => (
      <div className="pb-20">
        {children}
      </div>
    );
    
    const renderScreen = () => {
        switch (currentScreen) {
            case Screen.Dashboard: return <DashboardScreen navigate={navigate} setPermissionDenied={setPermissionDeniedState} />;
            case Screen.MarketPrices: return <MarketPricesScreen />;
            case Screen.PestDetection: return <PestDetectionScreen setPermissionDenied={setPermissionDeniedState} />;
            case Screen.SoilAnalysis: return <SoilAnalysisScreen />;
            case Screen.Weather: return <WeatherScreen />;
            case Screen.ChatAssistant: return <ChatAssistantScreen setPermissionDenied={setPermissionDeniedState} />;
            case Screen.MyCrops: return <MyCropsScreen />;
            case Screen.Profile: return <ProfileScreen onReplayTutorial={handleReplayTutorial} />;
            case Screen.GovtSchemes: return <GovtSchemesScreen />;
            case Screen.AIFieldDiagnosis: return <AIFieldDiagnosisScreen setPermissionDenied={setPermissionDeniedState} />;
            case Screen.SmartCropSelection: return <SmartCropSelectionScreen />;
            default: return <DashboardScreen navigate={navigate} setPermissionDenied={setPermissionDeniedState} />;
        }
    }

    if (!permissionsGranted) {
        return <Suspense fallback={<FullPageLoader />}><PermissionsScreen onComplete={handlePermissionsComplete} /></Suspense>;
    }
    if (!isAuthenticated) {
        return <Suspense fallback={<FullPageLoader />}><LoginScreen onLoginSuccess={handleLoginSuccess} /></Suspense>;
    }
    if (!profileSetupComplete) {
        return <Suspense fallback={<FullPageLoader />}><ProfileSetupScreen onComplete={handleProfileSetupComplete} /></Suspense>;
    }

    return (
        <div className="min-h-screen bg-brand-background dark:bg-dark-background text-brand-text-dark dark:text-dark-text-heading font-sans transition-colors duration-300">
            <main className="container mx-auto p-4 sm:p-6 lg:p-8">
                <ScreenWrapper>
                  <Suspense fallback={<FullPageLoader />}>
                    {renderScreen()}
                  </Suspense>
                </ScreenWrapper>
            </main>
            
            <Suspense fallback={null}><BottomNav activeScreen={currentScreen} navigate={navigate} /></Suspense>
            
            {!tutorialCompleted && (
                <Suspense fallback={null}>
                    <Tutorial onComplete={handleTutorialComplete} />
                </Suspense>
            )}

            {permissionDenied && (
                <Suspense fallback={null}>
                    <PermissionDeniedModal permissionType={permissionDenied} onClose={() => setPermissionDeniedState(null)} />
                </Suspense>
            )}
        </div>
    );
};

const AppWrapper = () => (
  <ThemeProvider>
    <LanguageProvider>
      <CropProvider>
        <AppProvider>
            <App />
        </AppProvider>
      </CropProvider>
    </LanguageProvider>
  </ThemeProvider>
);

export default AppWrapper;
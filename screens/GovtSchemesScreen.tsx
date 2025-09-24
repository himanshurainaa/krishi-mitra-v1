import React, { useState, useEffect } from 'react';
import { useLanguage, useCrop } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { GovernmentScheme, UserProfile } from '@/types';
import { Card, LoadingPlaceholder } from '@/components/UI';
import { useAppContext } from '@/AppContext';

const GovtSchemesScreen = () => {
    const { t, language } = useLanguage();
    const { selectedCrop } = useCrop();
    const { govtSchemes, setGovtSchemes } = useAppContext();
    const [isLoading, setIsLoading] = useState(!govtSchemes);
    const [error, setError] = useState<string | null>(null);
    const [selectedScheme, setSelectedScheme] = useState<GovernmentScheme | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);

    useEffect(() => {
        const savedProfile = localStorage.getItem('krishi_mitra_user_profile');
        if (savedProfile) setProfile(JSON.parse(savedProfile));
    }, []);

    useEffect(() => {
        if (govtSchemes) {
            setIsLoading(false);
            return;
        }
        if (!profile) return;

        const cacheKey = `govt_schemes_${language}_${selectedCrop}_${profile.state}`;
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            const { data, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp < 3600000) { // 1 hour cache
                setGovtSchemes(data);
                setIsLoading(false);
                return;
            }
        }

        setIsLoading(true);
        setError(null);
        GeminiService.getGovernmentSchemes(profile, selectedCrop, language)
            .then(data => {
                setGovtSchemes(data);
                localStorage.setItem(cacheKey, JSON.stringify({ data, timestamp: Date.now() }));
            })
            .catch(() => setError(t('couldNotLoadSchemes')))
            .finally(() => setIsLoading(false));

    }, [profile, selectedCrop, language, t, govtSchemes, setGovtSchemes]);

    const schemes = govtSchemes || [];

    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('govtSchemesTitle')}</h2>
            {profile && <p className="text-center text-brand-text-light dark:text-dark-text-body -mt-2">{t('schemesForYou', { state: profile.state, crop: selectedCrop })}</p>}
            
            {isLoading ? <LoadingPlaceholder lines={6} /> : error ? <Card className="text-red-500">{error}</Card> : schemes.length === 0 ? <Card>{t('noSchemesFound')}</Card> : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {schemes.map((scheme) => (
                        <Card key={scheme.name} onClick={() => setSelectedScheme(scheme)} className="flex flex-col">
                            <h3 className="text-lg font-bold text-brand-primary">{scheme.name}</h3>
                            <p className="text-sm text-brand-text-light dark:text-dark-text-body mt-2 flex-grow">{scheme.summary}</p>
                        </Card>
                    ))}
                </div>
            )}

            {selectedScheme && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-fade-in" onClick={() => setSelectedScheme(null)}>
                    <Card className="max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                         <button onClick={() => setSelectedScheme(null)} className="absolute top-4 right-4 text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 text-3xl leading-none">&times;</button>
                        <h2 className="text-2xl font-bold text-brand-primary mb-4">{selectedScheme.name}</h2>
                        <div className="space-y-4 text-sm">
                            <div>
                                <h3 className="font-semibold text-brand-text-dark dark:text-dark-text-heading mb-1">{t('benefits')}</h3>
                                <ul className="list-disc list-inside space-y-1 text-brand-text-light dark:text-dark-text-body">
                                    {selectedScheme.benefits.map((b, i) => <li key={b + i}>{b}</li>)}
                                </ul>
                            </div>
                             <div>
                                <h3 className="font-semibold text-brand-text-dark dark:text-dark-text-heading mb-1">{t('eligibility')}</h3>
                                <ul className="list-disc list-inside space-y-1 text-brand-text-light dark:text-dark-text-body">
                                    {selectedScheme.eligibility.map((e, i) => <li key={e + i}>{e}</li>)}
                                </ul>
                            </div>
                             <div>
                                <h3 className="font-semibold text-brand-text-dark dark:text-dark-text-heading mb-1">{t('howToApply')}</h3>
                                <p className="text-brand-text-light dark:text-dark-text-body whitespace-pre-wrap">{selectedScheme.applicationProcess}</p>
                            </div>
                            <a href={selectedScheme.officialLink} target="_blank" rel="noopener noreferrer" className="inline-block mt-4 w-full text-center bg-brand-primary text-white font-semibold py-2.5 rounded-lg shadow-md hover:bg-brand-primary-dark transition-colors">
                                {t('officialWebsite')}
                            </a>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default GovtSchemesScreen;

import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { RealtimeWeatherPayload, CropInsight } from '@/types';
import { Card, LoadingPlaceholder, SourceList } from '@/components/UI';
import { AlertIcon } from '@/components/Icons';
import { useAppContext } from '@/AppContext';

const WeatherScreen = () => {
    const { t, language } = useLanguage();
    const { weatherData, setWeatherData, weatherInsights, setWeatherInsights } = useAppContext();
    const [isLoading, setIsLoading] = useState(!weatherData);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchInsights = (data: RealtimeWeatherPayload) => {
            if (!data.forecast || data.forecast.length === 0 || weatherInsights) return;
            GeminiService.getWeatherBasedInsights(data.forecast, language)
                .then(setWeatherInsights)
                .catch(() => setWeatherInsights(null));
        };

        if (weatherData) {
            fetchInsights(weatherData);
            setIsLoading(false);
        } else {
            setIsLoading(true);
            setError(null);
            GeminiService.getRealtimeWeatherAndForecast(language)
                .then(data => { setWeatherData(data); fetchInsights(data); })
                .catch(() => setError(t('couldNotLoadWeather')))
                .finally(() => setIsLoading(false));
        }
    }, [language, t, weatherData, setWeatherData, weatherInsights, setWeatherInsights]);

    const weather = weatherData?.weather;
    const forecast = weatherData?.forecast;

    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('weatherTitle')}</h2>
            {isLoading ? <Card><LoadingPlaceholder lines={10} /></Card> : error ? <Card className="bg-red-100 dark:bg-red-900/30 border-red-300 text-red-700 dark:text-red-300">{error}</Card> : weather && forecast && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    <Card className="lg:col-span-2">
                        <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-2 text-lg">{t('currentWeather')}</h3>
                        <div className="flex justify-between items-center">
                            <div className="flex items-center space-x-4"><span className="text-5xl drop-shadow-lg">☀️</span><div><p className="text-5xl font-bold text-brand-text-dark dark:text-dark-text-heading">{weather.temp}°C</p><p className="text-brand-text-light dark:text-dark-text-body font-medium">{weather.condition}</p></div></div>
                            <div className="text-right text-sm text-brand-text-light dark:text-dark-text-body font-medium space-y-1"><p>{t('humidity')}: <span className="font-bold text-brand-text-dark dark:text-dark-text-heading">{weather.humidity}%</span></p><p>{t('wind')}: <span className="font-bold text-brand-text-dark dark:text-dark-text-heading">{weather.wind} km/h</span></p></div>
                        </div>
                    </Card>
                    <Card className="lg:col-span-2">
                        <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('fiveDayForecast')}</h3>
                        <div className="flex justify-around text-center">
                            {forecast.map((f, i) => (
                                <div key={f.day} style={{ animationDelay: `${i * 100}ms` }} className="flex flex-col items-center space-y-1 animate-fade-in-up"><span className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{f.day}</span><span className="text-4xl my-1 drop-shadow-sm">{f.icon === 'sun' ? '☀️' : f.icon === 'cloud' ? '☁️' : f.icon === 'rain' ? '🌧️' : '⛅'}</span><span className="text-xs font-medium text-brand-text-light dark:text-dark-text-body">{f.tempRange}</span><div className="w-8 h-20 bg-gray-200/50 dark:bg-gray-700/50 rounded-full mt-2 flex flex-col-reverse overflow-hidden"><div className="bg-blue-400 w-full" style={{height: `${f.precip}%`}}></div></div><span className="text-xs mt-1 text-blue-500 font-semibold">{f.precip}%</span></div>
                            ))}
                        </div>
                    </Card>
                    {weatherData.alert && (
                        <Card className="bg-orange-100/70 dark:bg-orange-900/30 border border-orange-300/50 dark:border-orange-700/50 animate-fade-in"><h3 className="font-bold text-orange-800 dark:text-orange-300 flex items-center"><AlertIcon className="mr-1 h-5 w-5"/>{t('weatherAlerts')}</h3><p className="text-orange-700 dark:text-orange-300 mt-1 font-medium">{weatherData.alert}</p></Card>
                    )}
                    <Card className={`animate-fade-in ${!weatherData.alert ? "lg:col-span-2" : ""}`}>
                        <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-3 text-lg">{t('aiCropInsights')}</h3>
                        {weatherInsights ? (
                            <div className="space-y-3">
                                {weatherInsights.map((insight, i) => (<div key={i} className="text-sm text-brand-text-dark dark:text-dark-text-body flex items-start"><span className="text-2xl mr-2">{insight.crop === 'Rice' ? '🌾' : '🌽'}</span> <div><span className="font-semibold dark:text-dark-text-heading">{insight.crop}:</span> {insight.insight}. <span className="font-medium">{t('suggested')}: {insight.suggestion}.</span></div></div>))}
                            </div>
                        ) : <p className="text-brand-text-light dark:text-dark-text-body font-medium">{t('couldNotLoadInsights')}</p>}
                    </Card>
                    {weatherData.sources && <div className="lg:col-span-2"><SourceList sources={weatherData.sources} /></div>}
                </div>
            )}
        </div>
    );
};

export default WeatherScreen;

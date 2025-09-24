
import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useLanguage, useTheme, useCrop } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { RealtimeMarketPrice, GroundingSource, MarketData } from '@/types';
import { Card, LoadingPlaceholder, SourceList } from '@/components/UI';
import { useAppContext } from '@/AppContext';

const staticMarketPriceData: MarketData[] = Array.from({ length: 8 }, (_, i) => ({ day: `Day ${i * 4 || 1}`, price: 15 + i * 2 + Math.random() * 5 }));

const MarketPricesScreen = () => {
    const { t, language } = useLanguage();
    const { theme } = useTheme();
    const { selectedCrop } = useCrop();
    const { marketPrices, setMarketPrices, marketPricePrediction, setMarketPricePrediction } = useAppContext();

    const [sources, setSources] = useState<GroundingSource[]>([]);
    const [isLoading, setIsLoading] = useState(!marketPrices);
    const [error, setError] = useState<string | null>(null);
    const [isPredicting, setIsPredicting] = useState(false);

    const tooltipStyle = theme === 'light'
      ? { backgroundColor: 'rgba(229, 227, 216, 0.8)', backdropFilter: 'blur(5px)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '0.75rem', color: '#3a3a3a' }
      : { backgroundColor: 'rgba(36, 47, 33, 0.8)', backdropFilter: 'blur(5px)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0.75rem', color: '#EAF0E5' };

    useEffect(() => {
        if (marketPrices) {
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        setError(null);
        GeminiService.getRealtimeMarketPrices(language)
            .then(data => {
                setMarketPrices(data.prices);
                setSources(data.sources);
            })
            .catch(() => setError(t('couldNotLoadMarket')))
            .finally(() => setIsLoading(false));

    }, [language, t, marketPrices, setMarketPrices]);

    useEffect(() => {
        if (marketPrices && marketPrices.length > 0 && !marketPricePrediction) {
            setIsPredicting(true);
            GeminiService.predictMarketTrend(selectedCrop, language).then(trend => {
                setMarketPricePrediction(trend);
                setIsPredicting(false);
            });
        }
    }, [marketPrices, language, selectedCrop, marketPricePrediction, setMarketPricePrediction]);
    
    const prices = marketPrices || [];

    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('marketTitle')}</h2>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-1">
                     <div className="text-sm text-brand-text-light dark:text-dark-text-body mb-2 font-medium">{t('ratesLabel')}</div>
                    {isLoading ? <LoadingPlaceholder lines={4}/> : error ? <p className="text-red-600 text-sm">{error}</p> : (
                        <table className="w-full text-sm">
                            <thead><tr className="border-b border-white/10 dark:border-white/10 text-left text-brand-text-light dark:text-dark-text-body"><th className="font-bold uppercase text-xs tracking-wider p-4">{t('commodity')}</th><th className="font-bold uppercase text-xs tracking-wider p-4 text-right">{t('priceKg')}</th></tr></thead>
                            <tbody>
                                {prices.map((item, i) => (
                                    <tr key={item.commodity} className={`transition-colors ${i % 2 !== 0 ? 'bg-brand-primary/5 dark:bg-white/5' : ''} hover:bg-brand-primary/10 dark:hover:bg-white/10`}>
                                        <td className="p-4 font-semibold text-brand-text-dark dark:text-dark-text-heading">{item.commodity}</td>
                                        <td className="p-4 text-right flex justify-end items-center">{item.price} 
                                          {item.trend === 'up' && <span className="text-green-500 ml-1 font-bold text-lg">↑</span>}
                                          {item.trend === 'down' && <span className="text-red-500 ml-1 font-bold text-lg">↓</span>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                    <SourceList sources={sources} />
                </Card>
                <Card className="lg:col-span-2">
                    <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading text-lg">{t('priceTrends', { crop: selectedCrop })}</h3>
                    <div className="h-64 w-full mt-4">
                        <ResponsiveContainer>
                            <LineChart data={staticMarketPriceData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                                <defs><linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6B7D3F" stopOpacity={0.8}/><stop offset="95%" stopColor="#6B7D3F" stopOpacity={0}/></linearGradient></defs>
                                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'light' ? '#00000020' : '#ffffff20'} />
                                <XAxis dataKey="day" tick={{ fill: theme === 'light' ? '#6b6b6b' : '#BFC9B8', fontSize: 12 }} />
                                <YAxis tick={{ fill: theme === 'light' ? '#6b6b6b' : '#BFC9B8', fontSize: 12 }} />
                                <Tooltip contentStyle={tooltipStyle} />
                                <Line type="monotone" dataKey="price" stroke="#6B7D3F" strokeWidth={3} dot={{ r: 5, strokeWidth: 2, fill: theme === 'light' ? '#fff' : '#242F21' }} activeDot={{ r: 8, stroke: '#6B7D3F', fill: theme === 'light' ? '#fff' : '#242F21' }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                     <div className="flex justify-center md:justify-end gap-4 mt-4">
                        <button className="bg-brand-primary text-white text-sm font-semibold py-2 px-6 rounded-lg shadow-lg transition-all duration-300 hover:bg-brand-primary-dark hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/40%)]">{t('compareMarkets')}</button>
                        <button className="bg-brand-secondary text-white text-sm font-semibold py-2 px-6 rounded-lg shadow-lg transition-all duration-300 hover:opacity-90 hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-secondary/40%)]">{t('setAlerts')}</button>
                    </div>
                </Card>
                 <Card className="lg:col-span-3 bg-brand-primary/10 dark:bg-white/5">
                     <div className="md:flex justify-between items-start">
                         <div className="flex-1 mb-4 md:mb-0">
                             <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-2 text-lg">{t('priceAlertsPrediction')}</h3>
                             <p className="text-sm text-brand-text-light dark:text-dark-text-body mb-3">{t('setThresholds')}</p>
                             <div className="space-y-2 text-sm">
                                 <div className="flex justify-between items-center max-w-sm bg-white/30 dark:bg-black/20 p-2 rounded-md"><span>Azadpur Mandi (5 km)</span> <span className="font-semibold">Best Price: ₹27.50</span></div>
                                 <div className="flex justify-between items-center max-w-sm bg-white/30 dark:bg-black/20 p-2 rounded-md">
                                     <span>Najafgarh Mandi (15 km)</span>
                                     <button className="bg-white dark:bg-dark-surface text-brand-text-dark dark:text-dark-text-heading font-semibold py-1 px-3 rounded-lg shadow-sm border border-black/10 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-opacity-80 transition-all hover:scale-105">Set Price: ₹29.00</button>
                                 </div>
                             </div>
                         </div>
                         <div className="bg-white/30 dark:bg-black/20 p-4 rounded-lg md:max-w-xs text-sm text-brand-text-dark dark:text-dark-text-body "><p><span className="font-bold flex items-center mb-1 dark:text-dark-text-heading">💡 {t('predictedTrend')}</span> {isPredicting ? <LoadingPlaceholder lines={2}/> : marketPricePrediction}</p></div>
                       </div>
                </Card>
            </div>
        </div>
    );
};

export default MarketPricesScreen;

import React, { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, Cell, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import { useLanguage, useTheme, useCrop } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { SoilAnalysisData, SoilAnalysisReport } from '@/types';
import { Card, LoadingPlaceholder } from '@/components/UI';
import { ShieldCheckIcon } from '@/components/Icons';
import { useAppContext } from '@/AppContext';

const SoilAnalysisScreen = () => {
    const { t, language } = useLanguage();
    const { selectedCrop } = useCrop();
    const { theme } = useTheme();
    const { latestSoilReport, setLatestSoilReport } = useAppContext();
    const [soilData, setSoilData] = useState<SoilAnalysisData>({ ph: '7.1', nitrogen: '120', phosphorus: '55', potassium: '150', organicCarbon: '0.6', sulphur: '12', zinc: '0.8' });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSoilData({ ...soilData, [e.target.name]: e.target.value });
    };

    const handleAnalyze = async () => {
        setError(null);
        if (Object.values(soilData).some(v => (v as string).trim() === '')) {
            setError(t('fillAllFields'));
            return;
        }
        setIsLoading(true);
        setLatestSoilReport(null);
        try {
            const result = await GeminiService.getSoilAnalysisReport(soilData, selectedCrop, language);
            setLatestSoilReport(result);
        } catch (err) {
            setError(t('couldNotLoadAnalysis'));
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };
    
    const getStatusColor = (status: string) => {
        const lowerStatus = status.toLowerCase();
        if (lowerStatus.includes('low')) return 'text-red-600 bg-red-100/80 dark:text-red-300 dark:bg-red-900/40';
        if (lowerStatus.includes('high')) return 'text-yellow-600 bg-yellow-100/80 dark:text-yellow-300 dark:bg-yellow-900/40';
        return 'text-green-600 bg-green-100/80 dark:text-green-300 dark:bg-green-900/40';
    };

    const getStatusHexColor = (status: string) => {
        const lowerStatus = status.toLowerCase();
        if (lowerStatus.includes('low')) return theme === 'light' ? '#ef4444' : '#f87171';
        if (lowerStatus.includes('high')) return theme === 'light' ? '#f59e0b' : '#fbbf24';
        return theme === 'light' ? '#22c55e' : '#4ade80';
    };
    
    const chartData = (latestSoilReport?.nutrientStatus || []).map(n => {
        const lowerStatus = n.status.toLowerCase();
        let statusValue = 2;
        if (lowerStatus.includes('low')) statusValue = 1;
        if (lowerStatus.includes('high')) statusValue = 3;
        return { ...n, statusValue };
    });

    const CustomTooltip = ({ active, payload, label }: any) => {
      if (active && payload && payload.length) {
        const data = payload[0].payload;
        return (
          <div className="bg-brand-surface/80 dark:bg-dark-surface/80 backdrop-blur-sm p-3 rounded-lg border border-black/10 dark:border-white/10 shadow-lg">
            <p className="font-bold text-brand-text-dark dark:text-dark-text-heading">{label}</p>
            <p className="text-sm text-brand-text-light dark:text-dark-text-body">Value: <span className="font-semibold">{data.value}</span></p>
            <p className="text-sm text-brand-text-light dark:text-dark-text-body">Status: <span className="font-semibold">{data.status}</span></p>
          </div>
        );
      }
      return null;
    };
    
    const yAxisTickFormatter = (value: number) => {
        if (value === 1) return 'Low';
        if (value === 2) return 'Adequate';
        if (value === 3) return 'High';
        return '';
    };

    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('soilAnalysisTitle')}</h2>
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-2">
                    <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('enterSoilData')} for {selectedCrop}</h3>
                    <div className="space-y-4">
                        {(Object.keys(soilData) as Array<keyof SoilAnalysisData>).map(key => (
                             <div key={key}>
                                <label htmlFor={key} className="text-xs font-semibold text-brand-text-light dark:text-dark-text-body mb-1 block">{t(`${key}Label`)}</label>
                                <input id={key} name={key} type="number" step="0.1" value={soilData[key]} onChange={handleInputChange} className="w-full bg-white/50 dark:bg-black/20 text-brand-text-dark dark:text-dark-text-heading px-3 py-2 rounded-lg border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all" />
                            </div>
                        ))}
                    </div>
                    {error && <p className="text-red-500 text-sm mt-3 text-center">{error}</p>}
                    <button onClick={handleAnalyze} disabled={isLoading} className="mt-4 w-full bg-brand-primary text-white font-semibold py-3 rounded-lg shadow-lg transition-all duration-300 hover:bg-brand-primary-dark hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/40%)] disabled:bg-gray-400 disabled:cursor-wait">
                       {isLoading ? t('analyzingSoil') : t('analyzeSoilButton')}
                    </button>
                </Card>
                 <div className="lg:col-span-3">
                    {(isLoading || latestSoilReport) && (
                        <Card className="animate-fade-in">
                            <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('analysisReport')}</h3>
                            {isLoading ? <LoadingPlaceholder lines={8} /> : latestSoilReport && (
                                <div className="space-y-5">
                                    <div>
                                        <h4 className="font-semibold text-brand-primary mb-2">{t('soilHealthSummary')}</h4>
                                        <p className="text-sm text-brand-text-light dark:text-dark-text-body">{latestSoilReport.summary}</p>
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-brand-primary mb-2">{t('nutrientStatus')}</h4>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                                            {latestSoilReport.nutrientStatus.map(n => (
                                                <div key={n.nutrient} className="bg-brand-primary/5 dark:bg-white/5 p-4 rounded-lg">
                                                    <p className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{n.nutrient}</p>
                                                    <p className="text-brand-text-light dark:text-dark-text-body">{n.value}</p>
                                                    <p className={`font-bold mt-1 px-2 py-0.5 rounded-full inline-block text-xs ${getStatusColor(n.status)}`}>{n.status}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="h-72 w-full mt-6">
                                            <ResponsiveContainer>
                                                <BarChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                                                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'light' ? '#00000020' : '#ffffff20'} />
                                                    <XAxis dataKey="nutrient" tick={{ fill: theme === 'light' ? '#6b6b6b' : '#BFC9B8', fontSize: 12 }} />
                                                    <YAxis tickFormatter={yAxisTickFormatter} domain={[0, 4]} ticks={[1, 2, 3]} tick={{ fill: theme === 'light' ? '#6b6b6b' : '#BFC9B8', fontSize: 12 }} />
                                                    <Tooltip content={<CustomTooltip />} cursor={{fill: theme === 'light' ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'}} />
                                                    <Bar dataKey="statusValue" radius={[4, 4, 0, 0]}>
                                                        {chartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={getStatusHexColor(entry.status)} />))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-brand-primary mb-2">{t('fertilizerRecommendations')}</h4>
                                        <ul className="space-y-3">
                                            {latestSoilReport.recommendations.map((r) => ( <li key={r.recommendation} className="flex items-start space-x-3 text-sm"> <span className="text-xl mt-1">🌿</span> <div> <p className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{r.recommendation}</p> <p className="text-brand-text-light dark:text-dark-text-body">{r.details}</p> </div> </li> ))}
                                        </ul>
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-brand-primary mb-2">{t('soilImprovementTips')}</h4>
                                        <ul className="space-y-2">
                                            {latestSoilReport.improvementTips.map((tip, i) => ( <li key={tip + i} className="flex items-start space-x-3 text-sm text-brand-text-light dark:text-dark-text-body"> <ShieldCheckIcon className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" /> <span>{tip}</span> </li> ))}
                                        </ul>
                                    </div>
                                </div>
                            )}
                        </Card>
                    )}
                 </div>
            </div>
        </div>
    );
};

export default SoilAnalysisScreen;
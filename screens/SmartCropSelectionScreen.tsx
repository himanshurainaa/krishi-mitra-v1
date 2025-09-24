

import React, { useState, useRef, useEffect } from 'react';
import { useLanguage, useTheme, useCrop } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { SoilAnalysisData, CropSuggestion, MultiCropAnalysis, UserProfile } from '@/types';
import { Card, LoadingPlaceholder } from '@/components/UI';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { useAppContext } from '@/AppContext';

const SmartCropSelectionScreen = () => {
    const { t, language } = useLanguage();
    const { theme } = useTheme();
    const { addCrop } = useCrop();
    const { 
        latestSoilReport,
        smartCropSuggestions, setSmartCropSuggestions,
        multiCropAnalysis, setMultiCropAnalysis 
    } = useAppContext();

    const [inputMethod, setInputMethod] = useState<'manual' | 'upload' | null>(null);
    const [soilReportFile, setSoilReportFile] = useState<File | null>(null);
    const [soilReportPreview, setSoilReportPreview] = useState<string | null>(null);
    const [manualSoilData, setManualSoilData] = useState<SoilAnalysisData>({ ph: '7.1', nitrogen: '120', phosphorus: '55', potassium: '150', organicCarbon: '0.6', sulphur: '12', zinc: '0.8' });
    const [landArea, setLandArea] = useState('5');
    
    const [status, setStatus] = useState<'idle' | 'loading' | 'results'>(smartCropSuggestions ? 'results' : 'idle');
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState<string | null>(null);
    
    const [selectedCrops, setSelectedCrops] = useState<string[]>([]);
    const [isComparing, setIsComparing] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (latestSoilReport) {
            setManualSoilData({
                ph: latestSoilReport.nutrientStatus.find(n => n.nutrient.toLowerCase().includes('ph'))?.value || '7.0',
                nitrogen: latestSoilReport.nutrientStatus.find(n => n.nutrient.toLowerCase().includes('nitrogen'))?.value || '0',
                phosphorus: latestSoilReport.nutrientStatus.find(n => n.nutrient.toLowerCase().includes('phosphorus'))?.value || '0',
                potassium: latestSoilReport.nutrientStatus.find(n => n.nutrient.toLowerCase().includes('potassium'))?.value || '0',
                organicCarbon: latestSoilReport.nutrientStatus.find(n => n.nutrient.toLowerCase().includes('carbon'))?.value || '0',
                sulphur: latestSoilReport.nutrientStatus.find(n => n.nutrient.toLowerCase().includes('sulphur'))?.value || '0',
                zinc: latestSoilReport.nutrientStatus.find(n => n.nutrient.toLowerCase().includes('zinc'))?.value || '0',
            });
            setInputMethod('manual');
        }
    }, [latestSoilReport]);
    
    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file && file.type.startsWith('image/')) {
            setSoilReportFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setSoilReportPreview(reader.result as string);
            reader.readAsDataURL(file);
        } else {
            alert('Please select an image file (JPG, PNG).');
        }
    };

    const handleGetSuggestions = async () => {
        setError(null);
        if (!landArea || parseFloat(landArea) <= 0) {
            setError(t('enterValidLandArea'));
            return;
        }
        
        let soilData: SoilAnalysisData | null = null;
        setStatus('loading');
        
        try {
            if (inputMethod === 'upload' && soilReportFile) {
                setLoadingMessage(t('analyzingReport'));
                const reader = new FileReader();
                reader.readAsDataURL(soilReportFile);
                reader.onloadend = async () => {
                    const base64data = (reader.result as string).split(',')[1];
                    soilData = await GeminiService.extractSoilDataFromReport(base64data, soilReportFile.type, language);
                    fetchSuggestions(soilData);
                };
            } else if (inputMethod === 'manual') {
                // FIX: Cast value to string to allow use of .trim(). Object.values returns `unknown[]`.
                if (Object.values(manualSoilData).some(v => (v as string).trim() === '')) {
                     setError(t('fillAllFields'));
                     setStatus('idle');
                     return;
                }
                soilData = manualSoilData;
                fetchSuggestions(soilData);
            } else {
                setError(t('selectInputMethod'));
                setStatus('idle');
            }
        } catch (err) {
            console.error(err);
            setError(t('suggestionError'));
            setStatus('idle');
        }
    };
    
    const fetchSuggestions = async (soilData: SoilAnalysisData) => {
        const profile: UserProfile = JSON.parse(localStorage.getItem('krishi_mitra_user_profile') || '{}');
        const location = `${profile.city}, ${profile.state}`;
        setLoadingMessage(t('findingBestCrops'));
        const result = await GeminiService.getProfitDrivenCropSuggestion(soilData, parseFloat(landArea), location, language);
        setSmartCropSuggestions(result);
        setStatus('results');
    };
    
    const handleCropSelectionToggle = (cropName: string) => {
        setSelectedCrops(prev => {
            if (prev.includes(cropName)) {
                return prev.filter(c => c !== cropName);
            }
            if (prev.length < 3) {
                return [...prev, cropName];
            }
            return prev;
        });
    };

    const handleCompare = async () => {
        if (selectedCrops.length < 1) return;
        setIsComparing(true);
        setMultiCropAnalysis(null);
        const profile: UserProfile = JSON.parse(localStorage.getItem('krishi_mitra_user_profile') || '{}');
        const location = `${profile.city}, ${profile.state}`;
        try {
            const result = await GeminiService.getMultiCropProfitAnalysis(selectedCrops, parseFloat(landArea), location, language);
            setMultiCropAnalysis(result);
        } catch (err) {
            console.error(err);
        } finally {
            setIsComparing(false);
        }
    };

    const reset = () => {
        setStatus('idle');
        setInputMethod(null);
        setSmartCropSuggestions(null);
        setMultiCropAnalysis(null);
        setSelectedCrops([]);
    };
    
    const isLoading = status === 'loading';

    if (isLoading) {
        return <div className="text-center p-8"><h2 className="text-xl font-bold">{loadingMessage}</h2><p className="mt-2">{t('thisMayTakeAMoment')}</p></div>;
    }
    
    if (status === 'results' && smartCropSuggestions) {
        const topSuggestion = smartCropSuggestions[0];
        const otherSuggestions = smartCropSuggestions.slice(1);
        return (
            <div className="space-y-8 animate-fade-in">
                <h2 className="text-3xl font-bold text-center">{t('cropSuggestions')}</h2>
                {topSuggestion && (
                    <Card className="!bg-brand-primary/10 dark:!bg-white/10 border-brand-primary">
                        <h3 className="text-lg font-bold text-brand-primary mb-2">{t('topSuggestion')}</h3>
                        <h4 className="text-3xl font-extrabold text-brand-text-dark dark:text-dark-text-heading">{topSuggestion.cropName}</h4>
                        <p className="font-semibold text-green-600 dark:text-green-400">{topSuggestion.expectedProfitPerAcre}</p>
                        <p className="text-sm mt-2 text-brand-text-light dark:text-dark-text-body">{topSuggestion.reasoning}</p>
                        <button onClick={() => addCrop(topSuggestion.cropName)} className="mt-4 bg-brand-primary text-white text-sm font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-brand-primary-dark transition-colors">{t('addToMyCrops')}</button>
                    </Card>
                )}
                {otherSuggestions.length > 0 && (
                     <Card>
                         <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('alternativeCrops')}</h3>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             {otherSuggestions.map(sug => (
                                 <div key={sug.cropName} className="p-4 bg-brand-surface dark:bg-dark-surface rounded-lg">
                                     <h4 className="font-bold text-lg">{sug.cropName}</h4>
                                     <p className="font-semibold text-green-600 dark:text-green-400 text-sm">{sug.expectedProfitPerAcre}</p>
                                     <p className="text-xs mt-1 text-brand-text-light dark:text-dark-text-body">{sug.reasoning}</p>
                                      <button onClick={() => addCrop(sug.cropName)} className="mt-3 bg-brand-primary/80 text-white text-xs font-semibold py-1 px-3 rounded-lg shadow-sm hover:bg-brand-primary transition-colors">{t('addToMyCrops')}</button>
                                 </div>
                             ))}
                         </div>
                     </Card>
                )}
                
                <Card>
                    <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('multiCropAnalysis')}</h3>
                    <p className="text-sm text-brand-text-light dark:text-dark-text-body mb-4">{t('selectCropsToCompare')}</p>
                    <div className="flex flex-wrap gap-3 mb-4">
                        {smartCropSuggestions.map(s => (
                            <button key={s.cropName} onClick={() => handleCropSelectionToggle(s.cropName)} className={`px-4 py-2 text-sm font-semibold rounded-full border-2 transition-all ${selectedCrops.includes(s.cropName) ? 'bg-brand-primary text-white border-transparent' : 'bg-transparent border-gray-300 dark:border-gray-600'}`}>
                                {s.cropName} {selectedCrops.includes(s.cropName) && '✓'}
                            </button>
                        ))}
                    </div>
                    <button onClick={handleCompare} disabled={isComparing || selectedCrops.length === 0} className="w-full bg-brand-secondary text-white font-semibold py-2.5 rounded-lg shadow-md hover:opacity-90 disabled:bg-gray-400 disabled:cursor-not-allowed">
                        {isComparing ? t('comparing') : t('compareSelectedCrops')}
                    </button>
                    {multiCropAnalysis && (
                         <div className="mt-6 space-y-4 animate-fade-in">
                             <div className="h-64 w-full">
                                 <ResponsiveContainer>
                                     <BarChart data={multiCropAnalysis.comparison} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                                         <XAxis type="number" hide />
                                         <YAxis type="category" dataKey="cropName" width={80} tick={{ fill: theme === 'light' ? '#3a3a3a' : '#EAF0E5', fontSize: 12 }} />
                                         <Tooltip cursor={{fill: 'rgba(0,0,0,0.05)'}} />
                                         <Bar dataKey="netProfit" name="Net Profit" unit=" INR" radius={[0, 4, 4, 0]}>
                                            {multiCropAnalysis.comparison.map((_, index) => <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#6B7D3F' : '#A35C40'} />)}
                                         </Bar>
                                     </BarChart>
                                 </ResponsiveContainer>
                             </div>
                             <p className="text-sm p-3 bg-brand-surface dark:bg-dark-surface rounded-lg"><strong>{t('aiRecommendation')}:</strong> {multiCropAnalysis.recommendation}</p>
                         </div>
                    )}
                </Card>
                <button onClick={reset} className="w-full text-center text-brand-primary font-semibold mt-4">{t('startOver')}</button>
            </div>
        )
    }

    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('smartCropSelectionTitle')}</h2>
            <p className="text-center text-brand-text-light dark:text-dark-text-body -mt-2">{t('smartCropSelectionSubtitle')}</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div onClick={() => setInputMethod('upload')} className={`p-6 rounded-2xl border-4 transition-all cursor-pointer ${inputMethod === 'upload' ? 'border-brand-primary bg-brand-primary/10' : 'border-transparent bg-brand-surface dark:bg-dark-surface'}`}>
                    <h3 className="text-xl font-bold text-center">{t('uploadSoilReport')}</h3>
                </div>
                <div onClick={() => setInputMethod('manual')} className={`p-6 rounded-2xl border-4 transition-all cursor-pointer ${inputMethod === 'manual' ? 'border-brand-primary bg-brand-primary/10' : 'border-transparent bg-brand-surface dark:bg-dark-surface'}`}>
                    <h3 className="text-xl font-bold text-center">{t('enterSoilManually')}</h3>
                </div>
            </div>

            {inputMethod === 'upload' && (
                <Card className="animate-fade-in">
                    <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                    <button onClick={() => fileInputRef.current?.click()} className="w-full p-6 border-2 border-dashed rounded-lg text-center hover:border-brand-primary hover:bg-brand-primary/5">
                        {soilReportPreview ? <img src={soilReportPreview} alt="Soil report preview" className="max-h-48 mx-auto rounded-lg"/> : <span>{t('clickToUpload')}</span>}
                    </button>
                </Card>
            )}

            {inputMethod === 'manual' && (
                <Card className="animate-fade-in">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {(Object.keys(manualSoilData) as Array<keyof SoilAnalysisData>).map(key => (
                             <div key={key}>
                                <label htmlFor={key} className="text-xs font-semibold text-brand-text-light dark:text-dark-text-body mb-1 block">{t(`${key}Label`)}</label>
                                <input id={key} name={key} type="number" step="0.1" value={manualSoilData[key]} onChange={(e) => setManualSoilData({...manualSoilData, [e.target.name]: e.target.value})} className="w-full bg-white/50 dark:bg-black/20 text-brand-text-dark dark:text-dark-text-heading px-3 py-2 rounded-lg border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all" />
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {inputMethod && (
                 <Card className="animate-fade-in">
                     <label htmlFor="landArea" className="text-sm font-semibold text-brand-text-dark dark:text-dark-text-heading mb-1 block">{t('landArea')}</label>
                     <input id="landArea" type="number" value={landArea} onChange={(e) => setLandArea(e.target.value)} className="w-full bg-white/50 dark:bg-black/20 text-brand-text-dark dark:text-dark-text-heading px-3 py-2 rounded-lg border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all" />
                      <button onClick={handleGetSuggestions} disabled={isLoading} className="mt-4 w-full bg-brand-primary text-white font-semibold py-3 rounded-lg shadow-lg transition-all hover:bg-brand-primary-dark disabled:bg-gray-400">
                        {t('getSuggestions')}
                      </button>
                      {error && <p className="text-red-500 text-sm mt-3 text-center">{error}</p>}
                 </Card>
            )}
        </div>
    );
};

export default SmartCropSelectionScreen;
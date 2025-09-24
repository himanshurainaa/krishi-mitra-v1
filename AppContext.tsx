import React, { createContext, useContext, useState, ReactNode } from 'react';
import {
    SoilAnalysisReport,
    PestDiagnosis,
    GovernmentScheme,
    RealtimeMarketPrice,
    DiagnosisResult,
    MultiCropAnalysis,
    CropSuggestion,
    PredictedRisk,
    CropPlan,
    RealtimeWeatherPayload,
    CropInsight,
    GroundingSource,
    Crop,
} from '@/types';

// Defines the shape of our global state
interface AppState {
    latestSoilReport: SoilAnalysisReport | null;
    latestPestDiagnosis: PestDiagnosis | null;
    govtSchemes: GovernmentScheme[] | null;
    marketPrices: RealtimeMarketPrice[] | null;
    marketPricePrediction: string | null;
    latestFieldDiagnosis: { result: DiagnosisResult; sources: GroundingSource[] } | null;
    smartCropSuggestions: CropSuggestion[] | null;
    multiCropAnalysis: MultiCropAnalysis | null;
    myCropsPlan: Record<string, CropPlan>;
    myCropsRisks: Record<string, PredictedRisk[]>;
    weatherData: RealtimeWeatherPayload | null;
    weatherInsights: CropInsight[] | null;
}

// Defines the context: state + functions to update it
interface AppContextType extends AppState {
    setLatestSoilReport: (report: SoilAnalysisReport | null) => void;
    setLatestPestDiagnosis: (diagnosis: PestDiagnosis | null) => void;
    setGovtSchemes: (schemes: GovernmentScheme[] | null) => void;
    setMarketPrices: (prices: RealtimeMarketPrice[] | null) => void;
    setMarketPricePrediction: (prediction: string | null) => void;
    setLatestFieldDiagnosis: (diagnosis: { result: DiagnosisResult; sources: GroundingSource[] } | null) => void;
    setSmartCropSuggestions: (suggestions: CropSuggestion[] | null) => void;
    setMultiCropAnalysis: (analysis: MultiCropAnalysis | null) => void;
    setMyCropsPlan: (crop: Crop, plan: CropPlan) => void;
    setMyCropsRisks: (crop: Crop, risks: PredictedRisk[]) => void;
    setWeatherData: (data: RealtimeWeatherPayload | null) => void;
    setWeatherInsights: (insights: CropInsight[] | null) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider = ({ children }: { children: ReactNode }) => {
    const [state, setState] = useState<AppState>({
        latestSoilReport: null,
        latestPestDiagnosis: null,
        govtSchemes: null,
        marketPrices: null,
        marketPricePrediction: null,
        latestFieldDiagnosis: null,
        smartCropSuggestions: null,
        multiCropAnalysis: null,
        myCropsPlan: {},
        myCropsRisks: {},
        weatherData: null,
        weatherInsights: null,
    });

    const setLatestSoilReport = (report: SoilAnalysisReport | null) => setState(s => ({ ...s, latestSoilReport: report }));
    const setLatestPestDiagnosis = (diagnosis: PestDiagnosis | null) => setState(s => ({ ...s, latestPestDiagnosis: diagnosis }));
    const setGovtSchemes = (schemes: GovernmentScheme[] | null) => setState(s => ({ ...s, govtSchemes: schemes }));
    const setMarketPrices = (prices: RealtimeMarketPrice[] | null) => setState(s => ({ ...s, marketPrices: prices }));
    const setMarketPricePrediction = (prediction: string | null) => setState(s => ({ ...s, marketPricePrediction: prediction }));
    const setLatestFieldDiagnosis = (diagnosis: { result: DiagnosisResult; sources: GroundingSource[] } | null) => setState(s => ({ ...s, latestFieldDiagnosis: diagnosis }));
    const setSmartCropSuggestions = (suggestions: CropSuggestion[] | null) => setState(s => ({ ...s, smartCropSuggestions: suggestions }));
    const setMultiCropAnalysis = (analysis: MultiCropAnalysis | null) => setState(s => ({ ...s, multiCropAnalysis: analysis }));
    const setMyCropsPlan = (crop: Crop, plan: CropPlan) => setState(s => ({...s, myCropsPlan: {...s.myCropsPlan, [crop]: plan }}));
    const setMyCropsRisks = (crop: Crop, risks: PredictedRisk[]) => setState(s => ({ ...s, myCropsRisks: { ...s.myCropsRisks, [crop]: risks} }));
    const setWeatherData = (data: RealtimeWeatherPayload | null) => setState(s => ({ ...s, weatherData: data }));
    const setWeatherInsights = (insights: CropInsight[] | null) => setState(s => ({ ...s, weatherInsights: insights }));

    return (
        <AppContext.Provider value={{
            ...state,
            setLatestSoilReport,
            setLatestPestDiagnosis,
            setGovtSchemes,
            setMarketPrices,
            setMarketPricePrediction,
            setLatestFieldDiagnosis,
            setSmartCropSuggestions,
            setMultiCropAnalysis,
            setMyCropsPlan,
            setMyCropsRisks,
            setWeatherData,
            setWeatherInsights,
        }}>
            {children}
        </AppContext.Provider>
    );
};

export const useAppContext = () => {
    const context = useContext(AppContext);
    if (!context) {
        throw new Error('useAppContext must be used within an AppProvider');
    }
    return context;
};
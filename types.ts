// FIX: Added all necessary type definitions for the application and removed incorrect content.
export enum Screen {
  Dashboard = 'Dashboard',
  MarketPrices = 'MarketPrices',
  PestDetection = 'PestDetection',
  SoilAnalysis = 'SoilAnalysis',
  Weather = 'Weather',
  ChatAssistant = 'ChatAssistant',
  MyCrops = 'MyCrops',
  Profile = 'Profile',
  GovtSchemes = 'GovtSchemes',
  AIFieldDiagnosis = 'AIFieldDiagnosis',
  SmartCropSelection = 'SmartCropSelection',
}

export type Language = 'en' | 'hi' | 'bn' | 'ta' | 'te' | 'mr' | 'gu' | 'kn' | 'ml' | 'pa' | 'or' | 'ur' | 'as' | 'mai' | 'sat' | 'ks' | 'gom' | 'ne' | 'sd' | 'brx' | 'doi' | 'sa';

export type Crop = string;

export interface UserProfile {
  name: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
}

export interface PestDiagnosis {
  diagnosis: string;
  confidence: number;
  description: string;
  treatment: {
    name: string;
    application: string;
  }[];
}

export interface MarketData {
  day: string;
  price: number;
}

export interface SoilData {
  ph: string;
  nitrogen: string;
  phosphorus: string;
  potassium: string;
}

export interface WeatherData {
  temp: number;
  humidity: number;
  wind: number;
  condition: string;
}

export interface ForecastData {
    day: string;
    icon: 'sun' | 'cloud' | 'rain' | 'partly-cloudy';
    tempRange: string;
    precip: number;
}

export interface FertilizerRecommendation {
  fertilizer: string;
  dosage: string;
  timing: string;
}

export interface CropInsight {
  crop: string;
  insight: string;
  suggestion: string;
}

export interface RealtimeMarketPrice {
  commodity: string;
  price: string;
  trend: 'up' | 'down' | 'stable';
}

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface RealtimeWeatherPayload {
    weather: WeatherData | null;
    forecast: ForecastData[];
    alert: string | null;
    sources: GroundingSource[];
}

export interface CropTask {
  task: string;
  date: string;
  completed: boolean;
}

export interface CropPlan {
  tasks: Omit<CropTask, 'completed'>[];
  insights: string[];
}

export interface TextPart {
    text: string;
}
export interface InlineDataPart {
    inlineData: {
        mimeType: string;
        data: string;
    };
}
export type Part = TextPart | InlineDataPart;

export interface ChatMessage {
  role: 'user' | 'model';
  parts: Part[];
}

export interface SoilAnalysisData {
  ph: string;
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  organicCarbon: string;
  sulphur: string;
  zinc: string;
}

export interface SoilAnalysisReport {
    summary: string;
    nutrientStatus: {
        nutrient: string;
        status: string;
        value: string;
    }[];
    recommendations: {
        recommendation: string;
        details: string;
    }[];
    improvementTips: string[];
}

export interface GovernmentScheme {
    name: string;
    summary: string;
    benefits: string[];
    eligibility: string[];
    applicationProcess: string;
    officialLink: string;
}

export interface DashboardCropData {
  plan: CropPlan;
  advisory: string;
}

export interface DiagnosisResult {
  diagnosis: string;
  certainty: string;
  summary: string;
  actionPlan: { step: number; instruction: string }[];
  regionalAlert?: { title: string; details: string };
  primaryTreatment: string;
}

export interface CropSuggestion {
    cropName: string;
    reasoning: string;
    expectedProfitPerAcre: string;
    suitabilityScore: number;
}

export interface MultiCropComparison {
    cropName: string;
    marketPrice: string;
    expectedYield: string;
    netProfit: string;
}

export interface MultiCropAnalysis {
    comparison: MultiCropComparison[];
    recommendation: string;
}

export interface PredictedRisk {
    riskType: 'Pest' | 'Disease' | 'Nutrient';
    name: string;
    likelihood: 'Low' | 'Medium' | 'High';
    preventiveMeasures: string[];
}

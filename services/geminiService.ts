// FIX: Removed `VideosOperation` from import as it is not an exported member of the module.
import { GoogleGenAI, Type, GenerateContentResponse, Chat, Content, Part as GeminiPart } from "@google/genai";
import type { Language, SoilData, ForecastData, RealtimeWeatherPayload, PestDiagnosis, RealtimeMarketPrice, CropPlan, CropInsight, FertilizerRecommendation, GroundingSource, SoilAnalysisData, SoilAnalysisReport, Crop, UserProfile, GovernmentScheme, DashboardCropData, ChatMessage, DiagnosisResult, Part, PredictedRisk, CropSuggestion, MultiCropAnalysis } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const model = 'gemini-2.5-flash';

// Helper to handle potential JSON parsing errors
const parseJsonResponse = <T>(jsonString: string, fallback: T): T => {
    try {
        const cleanedString = jsonString.replace(/^```json\s*|```\s*$/g, '').trim();
        return JSON.parse(cleanedString) as T;
    } catch (error) {
        console.error("Error parsing JSON response from Gemini:", error);
        console.error("Original string:", jsonString);
        return fallback;
    }
};

const isRateLimitError = (error: any): boolean => {
    if (!error) return false;
    const errorMessage = (error.message || error.toString()).toLowerCase();
    return errorMessage.includes('429') || 
           errorMessage.includes('resource_exhausted') || 
           errorMessage.includes('rate limit') ||
           errorMessage.includes('quota');
};

const withRetry = async <T>(apiCall: () => Promise<T>, retries = 5, initialDelay = 2000, context = "API call"): Promise<T> => {
    let delay = initialDelay;
    for (let i = 0; i < retries; i++) {
        try {
            return await apiCall();
        } catch (error: any) {
            if (isRateLimitError(error)) {
                if (i === retries - 1) {
                    console.error(`Rate limit error on ${context} after all retries.`, error);
                    throw error;
                }
                const jitter = Math.random() * 1000;
                const waitTime = delay + jitter;
                console.warn(`Rate limit error detected in ${context}. Retrying in ${waitTime.toFixed(0)}ms... (${retries - 1 - i} retries left)`);
                await new Promise(res => setTimeout(res, waitTime));
                delay *= 2;
            } else {
                console.error(`Non-retriable error in ${context}:`, error);
                throw error;
            }
        }
    }
    throw new Error(`API call ${context} failed after ${retries} retries.`);
};

const generateContentWithRetry = (request: any): Promise<GenerateContentResponse> => withRetry(() => ai.models.generateContent(request), 5, 2000, 'generateContent');
// FIX: Removed explicit return type `Promise<VideosOperation>` to allow TypeScript to infer it, as `VideosOperation` is not an exported type.
const generateVideosWithRetry = (request: any) => withRetry(() => ai.models.generateVideos(request), 5, 10000, 'generateVideos');
const generateContentStreamWithRetry = (request: any): Promise<AsyncGenerator<GenerateContentResponse>> => withRetry(() => ai.models.generateContentStream(request), 5, 2000, 'generateContentStream');

// 1. Weather
export const getRealtimeWeatherAndForecast = async (language: Language, coords?: { lat: number, lon: number }): Promise<RealtimeWeatherPayload> => {
    const location = coords ? `${coords.lat},${coords.lon}` : 'Anand, Gujarat, India';
    const prompt = `Using Google Search, get the current weather, a 5-day forecast, and any critical weather alerts for: ${location}.
    After getting the information, respond ONLY with a single raw JSON object, without any markdown formatting.
    The JSON object must have these exact keys:
    - "weather": An object with "temp" (number), "humidity" (number), "wind" (number), and "condition" (string).
    - "forecast": An array of 5 objects, each with "day" (string), "icon" (string: 'sun', 'cloud', 'rain', or 'partly-cloudy'), "tempRange" (string), and "precip" (number).
    - "alert": A string containing the alert message, or null if there is no alert.
    The response must be in the ${language} language where appropriate (e.g., condition string).`;

    try {
        const result = await generateContentWithRetry({
            model,
            contents: prompt,
            config: { 
                tools: [{ googleSearch: {} }],
                thinkingConfig: { thinkingBudget: 0 }
            },
        });

        const sources: GroundingSource[] = result.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((c: any) => ({ uri: c.web?.uri || '', title: c.web?.title || '' })) || [];

        const fallbackData: Omit<RealtimeWeatherPayload, 'sources'> = {
            weather: { temp: 32, humidity: 75, wind: 12, condition: 'Partly Cloudy' },
            forecast: [
                { day: 'Today', icon: 'partly-cloudy', tempRange: '32/25°C', precip: 20 },
                { day: 'Mon', icon: 'rain', tempRange: '30/24°C', precip: 70 },
                { day: 'Tue', icon: 'sun', tempRange: '33/26°C', precip: 10 },
            ],
            alert: null,
        };
        
        const parsedData = parseJsonResponse<Omit<RealtimeWeatherPayload, 'sources'>>(result.text, fallbackData);
        return { ...parsedData, sources };

    } catch (error) {
        console.error("Error fetching real-time weather:", error);
        return {
            weather: { temp: 32, humidity: 75, wind: 12, condition: 'Partly Cloudy' },
            forecast: [],
            alert: "Could not fetch weather data. Showing defaults.",
            sources: []
        };
    }
};


// 2. Dashboard Crop Data (Plan & Advisory)
export const getDashboardCropData = async (crop: Crop, language: Language): Promise<DashboardCropData> => {
    const prompt = `Create a simple crop plan and a single, short, actionable advisory tip for a farmer growing ${crop} in India. The plan should have 5-7 upcoming tasks with relative dates (e.g., "In 5 days", "Next week") and 3-4 key growth insights. The advisory tip should be relevant for the current time of year (it's currently late summer/monsoon season). Respond in ${language}.`;
    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            plan: {
                type: Type.OBJECT,
                properties: {
                    tasks: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { task: { type: Type.STRING }, date: { type: Type.STRING } } } },
                    insights: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['tasks', 'insights'],
            },
            advisory: { type: Type.STRING },
        },
        required: ['plan', 'advisory'],
    };
    try {
        const result = await generateContentWithRetry({
            model,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema,
                thinkingConfig: { thinkingBudget: 0 }
            }
        });
        const fallback: DashboardCropData = {
            plan: { tasks: [{ task: "Check irrigation system.", date: "In 3 days" }], insights: ["Use certified seeds."] },
            advisory: "Ensure proper irrigation and monitor for pests."
        };
        return parseJsonResponse<DashboardCropData>(result.text, fallback);
    } catch (error) {
        console.error("Error getting dashboard crop data:", error);
        return {
            plan: { tasks: [{ task: "Check irrigation system.", date: "In 3 days" }], insights: ["Use certified seeds."] },
            advisory: "Ensure proper irrigation and monitor for pests."
        };
    }
};

// 3. Market Prices
export const getRealtimeMarketPrices = async (language: Language): Promise<{ prices: RealtimeMarketPrice[], sources: GroundingSource[] }> => {
    const prompt = `What are the current market prices for rice, wheat, and cotton in the Anand, Gujarat, India region? Use Google Search.`;
    try {
        const result = await generateContentWithRetry({ model, contents: prompt, config: { tools: [{ googleSearch: {} }], thinkingConfig: { thinkingBudget: 0 } } });
        const sources = result.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((c: any) => ({ uri: c.web?.uri, title: c.web?.title })) || [];
        const followUpPrompt = `From the search results, create a JSON array for market prices. Each object needs: "commodity" (in ${language}), "price" (string), "trend" ("up", "down", or "stable"). Respond with ONLY the JSON array.`;
        const jsonResult = await generateContentWithRetry({ model, contents: followUpPrompt, config: { thinkingConfig: { thinkingBudget: 0 } } });
        const prices = parseJsonResponse<RealtimeMarketPrice[]>(jsonResult.text, []);
        return { prices, sources };
    } catch (error) {
        console.error("Error getting market prices:", error);
        return { prices: [], sources: [] };
    }
};

// 4. Market Trend
export const predictMarketTrend = async (commodity: Crop, language: Language): Promise<string> => {
    const prompt = `Briefly predict the market trend for ${commodity} in India for the next two weeks. Use Google Search to get the latest data. Respond in ${language}.`;
    try {
        const result = await generateContentWithRetry({ model, contents: prompt, config: { tools: [{ googleSearch: {} }], thinkingConfig: { thinkingBudget: 0 } } });
        return result.text;
    } catch (error) {
        console.error("Error predicting market trend:", error);
        return "Prediction unavailable.";
    }
};

// 5. Pest/Disease Analysis
export const analyzePestOrDisease = async (base64Image: string, mimeType: string, language: Language): Promise<PestDiagnosis> => {
    const imagePart = { inlineData: { data: base64Image, mimeType } };
    const textPart = { text: `Analyze this crop leaf. Identify any pest/disease. Provide diagnosis, confidence (0-1), description, and two treatment options (organic & chemical). Respond in ${language}.` };
    const responseSchema = {
        type: Type.OBJECT, properties: {
            diagnosis: { type: Type.STRING }, confidence: { type: Type.NUMBER }, description: { type: Type.STRING },
            treatment: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { name: { type: Type.STRING }, application: { type: Type.STRING } } } }
        }
    };
    try {
        const result = await generateContentWithRetry({ model, contents: { parts: [imagePart, textPart] }, config: { responseMimeType: 'application/json', responseSchema } });
        return parseJsonResponse<PestDiagnosis>(result.text, { diagnosis: "Could not identify", confidence: 0, description: "Please try another image.", treatment: [] });
    } catch (error) {
        console.error("Error analyzing image:", error);
        return { diagnosis: "Analysis Failed", confidence: 0, description: "An error occurred.", treatment: [] };
    }
};

// 6. Preventative Advice
export const getPreventativeAdvice = async (diagnosis: string, language: Language): Promise<string[]> => {
    const prompt = `Provide 3 short preventative measures for a farmer to avoid ${diagnosis}. Respond in ${language}.`;
    const responseSchema = { type: Type.ARRAY, items: { type: Type.STRING } };
    try {
        const result = await generateContentWithRetry({ model, contents: prompt, config: { responseMimeType: 'application/json', responseSchema, thinkingConfig: { thinkingBudget: 0 } } });
        return parseJsonResponse<string[]>(result.text, []);
    } catch (e) {
        console.error("Error getting preventative advice", e);
        return ["Ensure good field sanitation."];
    }
};

// 7. Soil Advice (Old, simplified version)
export const getSoilFertilizerAdvice = async (soilData: SoilData, language: Language): Promise<{ recommendations: FertilizerRecommendation[] }> => {
    const prompt = `Based on soil data: ${JSON.stringify(soilData)}, recommend 2-3 fertilizers for rice. Include dosage/timing. Respond in ${language}.`;
    const responseSchema = {
        type: Type.OBJECT, properties: {
            recommendations: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { fertilizer: { type: Type.STRING }, dosage: { type: Type.STRING }, timing: { type: Type.STRING } } } }
        }
    };
    try {
        const result = await generateContentWithRetry({ model, contents: prompt, config: { responseMimeType: 'application/json', responseSchema } });
        return parseJsonResponse<{ recommendations: FertilizerRecommendation[] }>(result.text, { recommendations: [] });
    } catch (e) {
        console.error("Error getting soil advice", e);
        return { recommendations: [] };
    }
};

// New Soil Analysis Report
export const getSoilAnalysisReport = async (soilData: SoilAnalysisData, crop: Crop, language: Language): Promise<SoilAnalysisReport> => {
    const prompt = `
        Analyze the following soil test results for a farmer planning to grow ${crop} in India.
        Soil Data:
        - pH: ${soilData.ph}
        - Nitrogen (N): ${soilData.nitrogen} kg/ha
        - Phosphorus (P): ${soilData.phosphorus} kg/ha
        - Potassium (K): ${soilData.potassium} kg/ha
        - Organic Carbon: ${soilData.organicCarbon}%
        - Sulphur (S): ${soilData.sulphur} ppm
        - Zinc (Zn): ${soilData.zinc} ppm

        Provide a detailed report in ${language}. The report should be a JSON object with the following structure:
        1.  "summary": A brief, easy-to-understand paragraph summarizing the overall soil health.
        2.  "nutrientStatus": An array of objects, one for each nutrient (N, P, K, S, Zn, Organic Carbon). Each object should have "nutrient", "status" ('Low', 'Adequate', 'High'), and "value" (the user's input).
        3.  "recommendations": An array of 2-3 specific fertilizer recommendations. Each object should have "recommendation" (e.g., 'Apply Urea and DAP') and "details" (including dosage in kg/ha and application timing like 'basal dose' or 'top dressing').
        4.  "improvementTips": An array of 2-3 short, actionable tips for long-term soil health improvement (e.g., 'Incorporate green manure crops').
        Respond ONLY with the raw JSON object. Do not include markdown.
    `;
    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            summary: { type: Type.STRING },
            nutrientStatus: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        nutrient: { type: Type.STRING },
                        status: { type: Type.STRING },
                        value: { type: Type.STRING },
                    }
                }
            },
            recommendations: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        recommendation: { type: Type.STRING },
                        details: { type: Type.STRING },
                    }
                }
            },
            improvementTips: { type: Type.ARRAY, items: { type: Type.STRING } },
        }
    };
    try {
        const result = await generateContentWithRetry({ model, contents: prompt, config: { responseMimeType: 'application/json', responseSchema } });
        return parseJsonResponse<SoilAnalysisReport>(result.text, { summary: "", nutrientStatus: [], recommendations: [], improvementTips: [] });
    } catch (e) {
        console.error("Error getting soil analysis report", e);
        throw new Error("Failed to generate soil analysis report.");
    }
};


// 8. Weather Insights
export const getWeatherBasedInsights = async (forecast: ForecastData[], language: Language): Promise<CropInsight[]> => {
    const prompt = `From this forecast: ${JSON.stringify(forecast)}, provide 2-3 insights/suggestions for rice/wheat farmers. Respond in ${language}.`;
    const responseSchema = {
        type: Type.ARRAY, items: {
            type: Type.OBJECT, properties: { crop: { type: Type.STRING }, insight: { type: Type.STRING }, suggestion: { type: Type.STRING } }
        }
    };
    try {
        const result = await generateContentWithRetry({ model, contents: prompt, config: { responseMimeType: 'application/json', responseSchema, thinkingConfig: { thinkingBudget: 0 } } });
        return parseJsonResponse<CropInsight[]>(result.text, []);
    } catch (e) {
        console.error("Error getting weather insights", e);
        return [];
    }
};

// 9. Start Chat
export const startChatSession = (language: Language, crop: Crop, systemInstruction?: string): Chat => {
    const defaultInstruction = `You are 'Krishi Mitra', an AI assistant for Indian farmers. Provide concise, practical advice in ${language}. The user is currently focused on growing ${crop}, so tailor your answers accordingly unless asked about another topic.`;
    return ai.chats.create({ model, config: { systemInstruction: systemInstruction || defaultInstruction } });
};

// 10. Continue Chat (Streaming)
export const continueChatStream = (chat: Chat | null, message: string) => {
    if (!chat) {
        throw new Error("Chat session not started.");
    }
    return withRetry(() => chat.sendMessageStream({ message }), 5, 2000, 'chat.sendMessageStream');
};

// 11. Crop Suggestions
export const getCropSuggestions = async (query: string, language: Language): Promise<string[]> => {
    const prompt = `List up to 5 common crop names that start with "${query}". Prioritize crops grown in India. Respond in ${language}. Respond ONLY with a JSON array of strings.`;
    const responseSchema = {
        type: Type.ARRAY,
        items: { type: Type.STRING }
    };

    if (query.length < 2) return Promise.resolve([]);

    try {
        const result = await generateContentWithRetry({
            model,
            contents: prompt,
            config: { responseMimeType: 'application/json', responseSchema, thinkingConfig: { thinkingBudget: 0 } }
        });
        return parseJsonResponse<string[]>(result.text, []);
    } catch (error) {
        console.error("Error getting crop suggestions:", error);
        return [];
    }
};

// 12. Personalized Crop Plan (for MyCropsScreen)
export const getPersonalizedCropPlan = async (crop: Crop, language: Language, soilReport: SoilAnalysisReport | null): Promise<CropPlan> => {
    let prompt = `Create a simple crop plan for ${crop} in India. Provide 5-7 upcoming tasks with relative dates (e.g., "In 5 days", "Next week") and 3-4 key growth insights. Respond in ${language}.`;
    if (soilReport?.summary) {
        prompt += `\n\nPERSONALIZATION CONTEXT: The farmer's soil report summary states: "${soilReport.summary}". Tailor the tasks and insights, especially regarding fertilization and soil management, to this context.`;
    }

    const responseSchema = {
        type: Type.OBJECT, properties: {
            tasks: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { task: { type: Type.STRING }, date: { type: Type.STRING } } } },
            insights: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
    };
    try {
        const result = await generateContentWithRetry({ model, contents: prompt, config: { responseMimeType: 'application/json', responseSchema, thinkingConfig: { thinkingBudget: 0 } } });
        return parseJsonResponse<CropPlan>(result.text, { tasks: [], insights: [] });
    } catch (error) {
        console.error("Error getting crop plan:", error);
        return { tasks: [{ task: "Check irrigation system.", date: "In 3 days" }], insights: ["Use certified seeds."] };
    }
};

// 13. Government Schemes
export const getGovernmentSchemes = async (profile: UserProfile, crop: Crop, language: Language): Promise<GovernmentScheme[]> => {
    const prompt = `Using Google Search, find the top 3-4 most relevant government agricultural schemes for a farmer growing ${crop} in ${profile.state}, India. For each scheme, provide its name, a brief one-sentence summary, a bulleted list of key benefits, eligibility criteria as a bulleted list, a step-by-step application process, and the official website link. Respond with ONLY the raw JSON array of objects. Do not wrap it in markdown or any other text.`;

    const responseSchema = {
        type: Type.ARRAY,
        items: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING },
                summary: { type: Type.STRING },
                benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
                eligibility: { type: Type.ARRAY, items: { type: Type.STRING } },
                applicationProcess: { type: Type.STRING },
                officialLink: { type: Type.STRING },
            },
        },
    };

    try {
        const result = await generateContentWithRetry({
            model,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema,
                tools: [{ googleSearch: {} }],
            },
        });
        return parseJsonResponse<GovernmentScheme[]>(result.text, []);
    } catch (error) {
        console.error("Error fetching government schemes:", error);
        return [];
    }
};

// 14. Krishi Mitra Live Streaming Response
export const streamLiveResponse = async (
    history: ChatMessage[], 
    prompt: string, 
    frameDataUrl: string | null,
    systemInstruction: string
) => {
    const historyForApi: Content[] = history.map(msg => ({
        role: msg.role,
        parts: msg.parts.map(p => ('text' in p ? {text: p.text} : {inlineData: p.inlineData!}))
    }));

    const newUserParts: GeminiPart[] = [];
    if (frameDataUrl) {
        const base64Image = frameDataUrl.split(',')[1];
        newUserParts.push({ inlineData: { data: base64Image, mimeType: 'image/jpeg' } });
    }
    newUserParts.push({ text: prompt });
    
    const contents = [...historyForApi, { role: 'user', parts: newUserParts }];

    return generateContentStreamWithRetry({
        model,
        contents,
        config: { systemInstruction }
    });
};

// 15. AI Field Diagnosis (New)
export const getAIFieldDiagnosis = async (videoBase64: string, videoMimeType: string, userDescription: string, language: Language): Promise<{result: DiagnosisResult, sources: GroundingSource[]}> => {
    const videoPart = { inlineData: { data: videoBase64, mimeType: videoMimeType } };
    const textPart = { text: `A farmer is showing a crop issue and describing it.
User's spoken description: "${userDescription}".
Analyze the video and the description to identify the crop problem.
Use Google Search to check for regional outbreaks that might be related.
Provide a detailed diagnosis, an action plan, and identify the primary treatment method.
Respond ONLY with a raw JSON object in ${language} with this exact structure, ensuring all text is in ${language}.` };

    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            diagnosis: { type: Type.STRING },
            certainty: { type: Type.STRING },
            summary: { type: Type.STRING },
            actionPlan: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        step: { type: Type.NUMBER },
                        instruction: { type: Type.STRING },
                    }
                }
            },
            regionalAlert: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    details: { type: Type.STRING },
                },
                nullable: true,
            },
            primaryTreatment: { type: Type.STRING },
        }
    };

    try {
        const result = await generateContentWithRetry({
            model: 'gemini-2.5-flash',
            contents: { parts: [videoPart, textPart] },
            config: {
                responseMimeType: "application/json",
                responseSchema,
                tools: [{ googleSearch: {} }]
            }
        });
        
        const sources: GroundingSource[] = result.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((c: any) => ({ uri: c.web?.uri || '', title: c.web?.title || '' })) || [];
        const fallbackResult: DiagnosisResult = { diagnosis: "Analysis Failed", certainty: "Low", summary: "Could not analyze the video.", actionPlan: [], primaryTreatment: "" };
        const diagnosisResult = parseJsonResponse<DiagnosisResult>(result.text, fallbackResult);
        
        return { result: diagnosisResult, sources };
    } catch (error) {
        console.error("Error getting AI Field Diagnosis:", error);
        throw new Error("Failed to get diagnosis from AI.");
    }
};

// 16. Generate Tutorial Video (New)
export const generateTutorialVideo = async (primaryTreatment: string, language: Language): Promise<string> => {
    const prompt = `Create a simple, 10-second animated instructional video for a farmer in India. The video should be silent and visually clear. It should demonstrate how to prepare and apply "${primaryTreatment}". For example, if it's 'Neem Oil Spray', show hands mixing neem oil and a few drops of soap with water in a spray bottle, shaking it, and then spraying the underside of a plant's leaves. The language of the prompt is ${language} but the video should be language-agnostic.`;
    
    try {
        let operation = await generateVideosWithRetry({
            model: 'veo-2.0-generate-001',
            prompt: prompt,
            config: {
                numberOfVideos: 1
            }
        });

        while (!operation.done) {
            await new Promise(resolve => setTimeout(resolve, 10000)); // Poll every 10 seconds
            operation = await ai.operations.getVideosOperation({ operation: operation });
        }

        const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (downloadLink) {
            return downloadLink; // The component will fetch this URI with the API key
        }
        throw new Error("Video generation completed but no download link was found.");
    } catch (error) {
        console.error("Error generating tutorial video:", error);
        throw new Error("Failed to generate tutorial video.");
    }
};

export const getRiskPrediction = async (crop: Crop, location: string, language: Language): Promise<PredictedRisk[]> => {
    const prompt = `
        Based on current conditions and historical data for the location "${location}", what are the top 3-4 potential risks (Pests, Diseases, or Nutrient deficiencies) for a farmer growing ${crop}?
        Use Google Search to find information about recent pest outbreaks or weather patterns in the region that could affect the crop.
        For each risk, provide:
        - riskType: 'Pest', 'Disease', or 'Nutrient'
        - name: The specific name of the risk (e.g., 'Bacterial Blight', 'Aphids', 'Nitrogen Deficiency').
        - likelihood: 'Low', 'Medium', or 'High'.
        - preventiveMeasures: An array of 2-3 short, actionable preventive measures.
        Respond ONLY with a raw JSON array of objects in the ${language} language. Do not wrap it in markdown.
    `;
    const responseSchema = {
        type: Type.ARRAY,
        items: {
            type: Type.OBJECT,
            properties: {
                riskType: { type: Type.STRING },
                name: { type: Type.STRING },
                likelihood: { type: Type.STRING },
                preventiveMeasures: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['riskType', 'name', 'likelihood', 'preventiveMeasures'],
        }
    };
    try {
        const result = await generateContentWithRetry({
            model,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema,
                tools: [{ googleSearch: {} }],
            }
        });
        return parseJsonResponse<PredictedRisk[]>(result.text, []);
    } catch (error) {
        console.error("Error fetching risk prediction:", error);
        return [];
    }
};

export const extractSoilDataFromReport = async (base64Image: string, mimeType: string, language: Language): Promise<SoilAnalysisData> => {
    const imagePart = { inlineData: { data: base64Image, mimeType } };
    const textPart = {
        text: `
            Analyze this image of a soil test report. Extract the following values. If a value is not present, use a reasonable default.
            - pH
            - Nitrogen (N) in kg/ha
            - Phosphorus (P) in kg/ha
            - Potassium (K) in kg/ha
            - Organic Carbon in %
            - Sulphur (S) in ppm
            - Zinc (Zn) in ppm
            Respond ONLY with a raw JSON object with keys: "ph", "nitrogen", "phosphorus", "potassium", "organicCarbon", "sulphur", "zinc". Values should be strings. The language of the prompt is ${language}.
        `
    };
    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            ph: { type: Type.STRING },
            nitrogen: { type: Type.STRING },
            phosphorus: { type: Type.STRING },
            potassium: { type: Type.STRING },
            organicCarbon: { type: Type.STRING },
            sulphur: { type: Type.STRING },
            zinc: { type: Type.STRING },
        },
        required: ['ph', 'nitrogen', 'phosphorus', 'potassium', 'organicCarbon', 'sulphur', 'zinc'],
    };
    try {
        const result = await generateContentWithRetry({
            model,
            contents: { parts: [imagePart, textPart] },
            config: {
                responseMimeType: 'application/json',
                responseSchema,
            }
        });
        const fallback: SoilAnalysisData = { ph: '7.0', nitrogen: '0', phosphorus: '0', potassium: '0', organicCarbon: '0', sulphur: '0', zinc: '0' };
        return parseJsonResponse<SoilAnalysisData>(result.text, fallback);
    } catch (error) {
        console.error("Error extracting soil data from report:", error);
        throw new Error("Failed to extract soil data from the report image.");
    }
};

export const getProfitDrivenCropSuggestion = async (soilData: SoilAnalysisData, landArea: number, location: string, language: Language): Promise<CropSuggestion[]> => {
    const prompt = `
        A farmer in "${location}" has ${landArea} acres of land with the following soil test results: ${JSON.stringify(soilData)}.
        Using Google Search to get current market data and regional suitability, suggest 3-4 profitable crops.
        For each suggestion, provide:
        - cropName: Name of the crop.
        - reasoning: A brief explanation of why this crop is a good choice (considering soil, climate, and market price).
        - expectedProfitPerAcre: A string representing the estimated net profit per acre (e.g., "₹50,000 - ₹70,000").
        - suitabilityScore: A number from 1 to 10 indicating how suitable the crop is for the given conditions.
        Respond ONLY with a raw JSON array of objects in the ${language} language. Do not wrap it in markdown.
    `;
    const responseSchema = {
        type: Type.ARRAY,
        items: {
            type: Type.OBJECT,
            properties: {
                cropName: { type: Type.STRING },
                reasoning: { type: Type.STRING },
                expectedProfitPerAcre: { type: Type.STRING },
                suitabilityScore: { type: Type.NUMBER },
            },
            required: ['cropName', 'reasoning', 'expectedProfitPerAcre', 'suitabilityScore'],
        }
    };
    try {
        const result = await generateContentWithRetry({
            model,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema,
                tools: [{ googleSearch: {} }],
            }
        });
        return parseJsonResponse<CropSuggestion[]>(result.text, []);
    } catch (error) {
        console.error("Error getting crop suggestions:", error);
        throw new Error("Failed to generate crop suggestions.");
    }
};

export const getMultiCropProfitAnalysis = async (crops: string[], landArea: number, location: string, language: Language): Promise<MultiCropAnalysis> => {
    const prompt = `
        Provide a profit comparison for a farmer in "${location}" with ${landArea} acres of land considering these crops: ${crops.join(', ')}.
        Use Google Search for current market prices and average yields in that region.
        The response should be a JSON object with two keys:
        1. "comparison": An array of objects, one for each crop. Each object must have:
           - "cropName": string
           - "marketPrice": string (e.g., "₹2,000 per quintal")
           - "expectedYield": string (e.g., "25 quintals per acre")
           - "netProfit": string (the calculated total net profit for ${landArea} acres, e.g., "₹1,25,000")
        2. "recommendation": A string providing a final recommendation on which crop seems most profitable and why.
        Respond ONLY with the raw JSON object in the ${language} language. Do not wrap it in markdown.
    `;
    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            comparison: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        cropName: { type: Type.STRING },
                        marketPrice: { type: Type.STRING },
                        expectedYield: { type: Type.STRING },
                        netProfit: { type: Type.STRING },
                    },
                    required: ['cropName', 'marketPrice', 'expectedYield', 'netProfit'],
                }
            },
            recommendation: { type: Type.STRING },
        },
        required: ['comparison', 'recommendation'],
    };
    try {
        const result = await generateContentWithRetry({
            model,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema,
                tools: [{ googleSearch: {} }],
            }
        });
        const fallback: MultiCropAnalysis = { comparison: [], recommendation: "Could not perform analysis." };
        return parseJsonResponse<MultiCropAnalysis>(result.text, fallback);
    } catch (error) {
        console.error("Error getting multi-crop analysis:", error);
        throw new Error("Failed to generate multi-crop analysis.");
    }
};
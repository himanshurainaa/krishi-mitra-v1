import React, { useState, useEffect } from 'react';
import { useLanguage, useCrop } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { CropPlan, PredictedRisk, UserProfile } from '@/types';
import { Card, LoadingPlaceholder } from '@/components/UI';
import { useAppContext } from '@/AppContext';

const MyCropsScreen = () => {
    const { t, language } = useLanguage();
    const { activeCrops, selectedCrop, setSelectedCrop } = useCrop();
    const { myCropsPlan, setMyCropsPlan, myCropsRisks, setMyCropsRisks, latestSoilReport } = useAppContext();
    
    const [completedTasks, setCompletedTasks] = useState<string[]>([]);
    const [isLoadingPlan, setIsLoadingPlan] = useState(false);
    const [isLoadingRisks, setIsLoadingRisks] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);

    const currentPlan = myCropsPlan[selectedCrop];
    const currentRisks = myCropsRisks[selectedCrop];

    useEffect(() => {
        const savedProfile = localStorage.getItem('krishi_mitra_user_profile');
        if (savedProfile) setProfile(JSON.parse(savedProfile));
    }, []);

    useEffect(() => {
        // Load completed tasks from localStorage when the selected crop changes
        const saved = localStorage.getItem(`completed_tasks_${selectedCrop}`);
        setCompletedTasks(saved ? JSON.parse(saved) : []);

        // Fetch plan if not cached
        if (!currentPlan) {
            setIsLoadingPlan(true);
            setError(null);
            GeminiService.getPersonalizedCropPlan(selectedCrop, language, latestSoilReport)
                .then(plan => setMyCropsPlan(selectedCrop, plan))
                .catch(() => setError(t('couldNotLoadPlan')))
                .finally(() => setIsLoadingPlan(false));
        } else {
             setIsLoadingPlan(false);
        }

        // Fetch risks if not cached
        if (profile && !currentRisks) {
            setIsLoadingRisks(true);
            GeminiService.getRiskPrediction(selectedCrop, `${profile.city}, ${profile.state}`, language)
                .then(data => setMyCropsRisks(selectedCrop, data))
                .catch(() => console.error("Could not load risks"))
                .finally(() => setIsLoadingRisks(false));
        } else if(currentRisks) {
             setIsLoadingRisks(false);
        }
    }, [selectedCrop, language, profile, t, currentPlan, currentRisks, setMyCropsPlan, setMyCropsRisks, latestSoilReport]);
    
    useEffect(() => {
        // Save completed tasks to localStorage whenever they change
        localStorage.setItem(`completed_tasks_${selectedCrop}`, JSON.stringify(completedTasks));
    }, [completedTasks, selectedCrop]);

    const toggleTask = (taskName: string) => {
        setCompletedTasks(prev => 
            prev.includes(taskName) ? prev.filter(t => t !== taskName) : [...prev, taskName]
        );
    };
    
    const getLikelihoodClass = (likelihood: 'Low' | 'Medium' | 'High') => {
        switch(likelihood) {
            case 'Low': return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300';
            case 'Medium': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300';
            case 'High': return 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300';
            default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };

    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('myCropsTitle')}</h2>
            
            <div className="flex justify-center space-x-3 bg-brand-surface dark:bg-dark-surface p-1.5 rounded-full overflow-x-auto">
                {activeCrops.map(crop => (
                    <button 
                        key={crop}
                        onClick={() => setSelectedCrop(crop)}
                        className={`px-5 py-2.5 text-sm font-semibold rounded-full transition-all duration-300 flex-shrink-0 ${
                            selectedCrop === crop 
                            ? 'bg-brand-primary text-white shadow-lg' 
                            : 'text-brand-text-light dark:text-dark-text-body hover:bg-brand-primary/10 dark:hover:bg-white/5'
                        }`}
                    >
                        {crop}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-3">
                    <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('upcomingTasks')}</h3>
                    {isLoadingPlan ? <LoadingPlaceholder lines={4} /> : error ? <p className="text-red-600">{error}</p> : (
                        <ul className="space-y-3">
                            {currentPlan?.tasks.map((task, i) => {
                                const isCompleted = completedTasks.includes(task.task);
                                return (
                                    <li key={task.task + i} style={{ animationDelay: `${i * 75}ms` }} className="flex items-center space-x-4 p-4 rounded-lg bg-brand-primary/5 dark:bg-white/5 animate-fade-in-up">
                                        <input 
                                            type="checkbox"
                                            checked={isCompleted}
                                            onChange={() => toggleTask(task.task)}
                                            className="h-5 w-5 rounded border-gray-300 dark:bg-dark-surface dark:border-gray-500 text-brand-primary focus:ring-brand-primary"
                                            aria-label={`Mark task ${task.task} as complete`}
                                        />
                                        <div className="flex-1">
                                            <p className={`font-semibold text-brand-text-dark dark:text-dark-text-heading ${isCompleted ? 'line-through text-gray-500 dark:text-gray-400' : ''}`}>{task.task}</p>
                                            <p className={`text-xs text-brand-text-light dark:text-dark-text-body ${isCompleted ? 'line-through' : ''}`}>{t('dueDate')} {task.date}</p>
                                        </div>
                                        {isCompleted && <span className="text-xs font-bold text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/50 px-2 py-1 rounded-full">{t('taskCompleted')}</span>}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Card>
                <div className="lg:col-span-2 space-y-6">
                    <Card>
                        <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('growthInsights')}</h3>
                        {isLoadingPlan ? <LoadingPlaceholder lines={2} /> : error ? null : (
                             <ul className="space-y-3">
                                {currentPlan?.insights.map((insight, i) => (
                                    <li key={i} style={{ animationDelay: `${i * 100}ms` }} className="flex items-start text-sm text-brand-text-dark dark:text-dark-text-body animate-fade-in-up">
                                        <span className="mr-2 mt-0.5" aria-hidden="true">💡</span>
                                        <span>{insight}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                     <Card>
                        <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('riskPredictionTitle')}</h3>
                        {isLoadingRisks ? <LoadingPlaceholder lines={4} /> : (currentRisks || []).length === 0 ? <p className="text-sm text-brand-text-light dark:text-dark-text-body">{t('noRisksPredicted')}</p> : (
                            <div className="space-y-4">
                                {(currentRisks || []).map((risk) => (
                                    <div key={risk.name} className="p-3 bg-brand-surface dark:bg-dark-surface rounded-lg">
                                        <div className="flex justify-between items-center">
                                            <h4 className="font-semibold text-brand-text-dark dark:text-dark-text-heading text-sm">{risk.name}</h4>
                                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${getLikelihoodClass(risk.likelihood)}`}>{risk.likelihood}</span>
                                        </div>
                                        <details className="mt-2">
                                            <summary className="text-xs font-semibold text-brand-primary cursor-pointer">{t('preventiveMeasures')}</summary>
                                            <ul className="list-disc list-inside text-xs text-brand-text-light dark:text-dark-text-body mt-1 pl-2 space-y-1">
                                                {risk.preventiveMeasures.map((measure, j) => <li key={j}>{measure}</li>)}
                                            </ul>
                                        </details>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default MyCropsScreen;
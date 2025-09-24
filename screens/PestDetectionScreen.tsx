import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { PestDiagnosis } from '@/types';
import { Card, LoadingPlaceholder } from '@/components/UI';
import { ShieldCheckIcon } from '@/components/Icons';
import { useAppContext } from '@/AppContext';

const CameraCapture = ({ onCapture, onCancel }: { onCapture: (dataUrl: string) => void, onCancel: () => void }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const { t } = useLanguage();

    useEffect(() => {
        const startCamera = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    streamRef.current = stream;
                }
            } catch (err) {
                console.error("Error accessing camera:", err);
                alert(t('cameraError'));
                onCancel();
            }
        };
        startCamera();
        return () => { streamRef.current?.getTracks().forEach(track => track.stop()); };
    }, [onCancel, t]);

    const handleCapture = () => {
        if (videoRef.current) {
            const canvas = document.createElement('canvas');
            canvas.width = videoRef.current.videoWidth;
            canvas.height = videoRef.current.videoHeight;
            canvas.getContext('2d')?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
            onCapture(canvas.toDataURL('image/jpeg'));
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center z-50 p-4 animate-fade-in">
            <video ref={videoRef} autoPlay playsInline className="w-full max-w-lg h-auto rounded-lg shadow-2xl border-4 border-white/20"></video>
            <div className="mt-6 flex space-x-6">
                <button onClick={handleCapture} className="bg-brand-primary text-white font-bold py-3 px-6 rounded-full text-lg shadow-lg transition-transform hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/60%)]">{t('capture')}</button>
                <button onClick={onCancel} className="bg-gray-600 text-white font-bold py-3 px-6 rounded-full text-lg shadow-lg transition-transform hover:scale-105">{t('cancel')}</button>
            </div>
        </div>
    );
};

const PestDetectionScreen = ({ setPermissionDenied }: { setPermissionDenied: (permission: 'camera') => void }) => {
    const { t, language } = useLanguage();
    const { latestPestDiagnosis, setLatestPestDiagnosis } = useAppContext();
    const [image, setImage] = useState<string | null>(null);
    const [analyzing, setAnalyzing] = useState(false);
    const [showCamera, setShowCamera] = useState(false);
    const [preventativeAdvice, setPreventativeAdvice] = useState<string[] | null>(null);
    const [isLoadingAdvice, setIsLoadingAdvice] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const processImage = (dataUrl: string, mimeType: string) => {
        const base64Image = dataUrl.split(',')[1];
        setImage(dataUrl);
        setAnalyzing(true);
        setLatestPestDiagnosis(null);
        setPreventativeAdvice(null);
        GeminiService.analyzePestOrDisease(base64Image, mimeType, language).then(result => {
            setLatestPestDiagnosis(result);
            setAnalyzing(false);
            
            setIsLoadingAdvice(true);
            GeminiService.getPreventativeAdvice(result.diagnosis, language)
                .then(advice => setPreventativeAdvice(advice))
                .catch(err => { console.error("Failed to get preventative advice:", err); setPreventativeAdvice(null); })
                .finally(() => setIsLoadingAdvice(false));
        });
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => processImage(e.target?.result as string, file.type);
            reader.readAsDataURL(file);
        }
    };
    
    const handleCapture = (dataUrl: string) => {
        setShowCamera(false);
        processImage(dataUrl, 'image/jpeg');
    };
    
    const handleTakePhotoClick = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            stream.getTracks().forEach(track => track.stop());
            setShowCamera(true);
        } catch (err: any) {
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                setPermissionDenied('camera');
            } else {
                console.error("Camera access error:", err);
                alert(t('cameraError'));
            }
        }
    };

    return (
        <div className="space-y-8">
            {showCamera && <CameraCapture onCapture={handleCapture} onCancel={() => setShowCamera(false)} />}
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('pestTitle')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 md:gap-6 md:items-start">
                <Card>
                    <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mb-4 text-lg">{t('uploadCropImage')}</h3>
                    <div className="h-60 bg-gray-200/50 dark:bg-gray-700/50 rounded-lg flex items-center justify-center overflow-hidden border-2 border-dashed border-gray-300/50 dark:border-gray-500/50">
                        {image ? <img src={image} alt="Uploaded crop" className="object-cover h-full w-full" /> : <span className="text-gray-500 dark:text-gray-400 p-4 text-center font-medium">{t('imagePreview')}</span>}
                    </div>
                    <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                    <div className="flex justify-around mt-6">
                         <button onClick={handleTakePhotoClick} className="flex flex-col items-center text-brand-text-dark dark:text-dark-text-heading group">
                            <div className="w-20 h-20 rounded-full border-2 border-brand-primary flex items-center justify-center transition-all group-hover:bg-brand-primary/10 group-hover:scale-105"><svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg></div>
                            <span className="font-semibold mt-2 group-hover:text-brand-primary">{t('takePhoto')}</span>
                        </button>
                        <button onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center text-brand-text-dark dark:text-dark-text-heading group">
                            <div className="w-20 h-20 rounded-full border-2 border-brand-primary flex items-center justify-center transition-all group-hover:bg-brand-primary/10 group-hover:scale-105"><svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg></div>
                            <span className="font-semibold mt-2 group-hover:text-brand-primary">{t('uploadPhoto')}</span>
                        </button>
                    </div>
                    {analyzing && <div className="mt-4"><p className="text-center text-brand-text-light dark:text-dark-text-body font-medium">{t('analyzingImage')}</p><div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mt-2 overflow-hidden"><div className="bg-brand-primary h-2 w-full rounded-full animate-indeterminate-progress"></div></div></div>}
                </Card>
                {latestPestDiagnosis && (
                    <Card className="animate-fade-in mt-6 md:mt-0">
                        <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading text-lg">{t('diagnosis')}</h3>
                        <div className="flex items-baseline space-x-2 mt-1"><h4 className="text-2xl font-bold text-brand-primary">{latestPestDiagnosis.diagnosis}</h4><span className="text-sm bg-green-200 text-green-800 dark:bg-green-800 dark:text-green-200 font-semibold px-2 py-0.5 rounded-full">{Math.round(latestPestDiagnosis.confidence * 100)}% {t('confidence')}</span></div>
                        <p className="text-sm text-brand-text-light dark:text-dark-text-body mt-2">{latestPestDiagnosis.description}</p>
                        
                        <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading mt-5 text-lg">{t('treatment')}</h3>
                        <div className="mt-2 space-y-3">
                            {latestPestDiagnosis.treatment.map((tr) => (<div key={tr.name} className="flex items-start space-x-4 bg-brand-primary/5 dark:bg-white/5 p-4 rounded-lg"><div className="text-brand-primary text-2xl mt-1">{tr.name.toLowerCase().includes("neem") || tr.name.includes("नीम") ? '🌿' : '💧'}</div><div><p className="font-semibold text-brand-text-dark dark:text-dark-text-heading">{tr.name}</p><p className="text-xs text-brand-text-light dark:text-dark-text-body"><span className="font-medium">{t('application')}:</span> {tr.application}</p></div></div>))}
                        </div>

                        {(isLoadingAdvice || preventativeAdvice) && (
                             <div className="mt-5 pt-5 border-t border-black/10 dark:border-white/10">
                                <h3 className="font-bold text-brand-text-dark dark:text-dark-text-heading text-lg">{t('preventativeMeasures')}</h3>
                                {isLoadingAdvice ? <div className="mt-2"><LoadingPlaceholder lines={3} /></div> : preventativeAdvice && (
                                     <ul className="mt-2 space-y-2">
                                        {preventativeAdvice.map((advice, i) => (
                                            <li key={i} style={{ animationDelay: `${i * 100}ms` }} className="flex items-start space-x-3 animate-fade-in-up">
                                                <ShieldCheckIcon className="h-5 w-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                                                <span className="text-sm text-brand-text-dark dark:text-dark-text-body">{advice}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                        
                        <button className="mt-6 w-full bg-brand-primary text-white font-semibold py-2.5 rounded-lg shadow-lg transition-all duration-300 hover:bg-brand-primary-dark hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/40%)]">{t('getExpertConsultation')}</button>
                    </Card>
                )}
            </div>
        </div>
    );
};

export default PestDetectionScreen;

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { DiagnosisResult, GroundingSource } from '@/types';
import { useSpeechToText } from '@/hooks/useSpeechToText';
import { Card, SourceList } from '@/components/UI';
import { AlertIcon, LoadingSpinnerIcon, StopIcon, VideoIcon } from '@/components/Icons';
import { useAppContext } from '@/AppContext';

const loadingMessages = [
    "Analyzing video for visual symptoms...", "Processing your description...", "Cross-referencing with local pest data...", "Generating your personalized action plan...", "Creating a custom video tutorial for you..."
];

const AIFieldDiagnosisScreen = ({ setPermissionDenied }: { setPermissionDenied: (permission: 'microphone' | 'camera') => void }) => {
    const { t, language } = useLanguage();
    const { latestFieldDiagnosis, setLatestFieldDiagnosis } = useAppContext();
    const [status, setStatus] = useState<'idle' | 'recording' | 'uploading' | 'results' | 'error'>(latestFieldDiagnosis ? 'results' : 'idle');
    const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [transcript, setTranscript] = useState('');
    
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const recordedChunksRef = useRef<Blob[]>([]);
    
    const [timer, setTimer] = useState(0);
    const timerIntervalRef = useRef<number | null>(null);

    const resetState = useCallback(() => {
        setStatus('idle');
        setLatestFieldDiagnosis(null);
        setGeneratedVideoUrl(null);
        setLoadingMessage('');
        setTranscript('');
        recordedChunksRef.current = [];
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if (mediaRecorderRef.current) {
            mediaRecorderRef.current = null;
        }
    }, [setLatestFieldDiagnosis]);

    const { isListening, startListening, stopListening, error: micError } = useSpeechToText(
        (finalTranscript) => {
            setTranscript(prev => (prev + ' ' + finalTranscript).trim());
        }, language, { continuous: true }, () => {}
    );

    useEffect(() => {
        if (micError === 'microphone-denied' || micError === 'not-allowed') {
            setPermissionDenied('microphone');
        }
    }, [micError, setPermissionDenied]);
    
    useEffect(() => {
        if (status === 'uploading') {
            let messageIndex = 0;
            setLoadingMessage(loadingMessages[0]);
            const loadingInterval = setInterval(() => {
                messageIndex = (messageIndex + 1) % loadingMessages.length;
                setLoadingMessage(loadingMessages[messageIndex]);
            }, 3000);
            return () => clearInterval(loadingInterval);
        }
    }, [status]);
    
    const startRecording = async () => {
        resetState();
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: true });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
            
            const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
            mediaRecorderRef.current = recorder;
            recorder.ondataavailable = (event) => { if (event.data.size > 0) recordedChunksRef.current.push(event.data); };
            recorder.onstop = handleUpload;
            
            recorder.start();
            startListening();
            setStatus('recording');

            setTimer(0);
            timerIntervalRef.current = window.setInterval(() => setTimer(prev => prev + 1), 1000);

        } catch (err) {
            console.error("Error starting recording:", err);
            setPermissionDenied('camera');
            setStatus('error');
        }
    };

    const stopRecordingAndAnalyze = () => {
        if (mediaRecorderRef.current && status === 'recording') {
            mediaRecorderRef.current.stop();
            stopListening();
            if(timerIntervalRef.current) window.clearInterval(timerIntervalRef.current);
            setStatus('uploading');
        }
    };
    
    const handleUpload = async () => {
        const videoBlob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(videoBlob);
        reader.onloadend = async () => {
            const base64data = (reader.result as string).split(',')[1];
            try {
                const result = await GeminiService.getAIFieldDiagnosis(base64data, 'video/webm', transcript, language);
                setLatestFieldDiagnosis(result);
                setStatus('results');
                
                GeminiService.generateTutorialVideo(result.result.primaryTreatment, language)
                    .then(url => setGeneratedVideoUrl(url))
                    .catch(e => console.error("Video generation failed:", e));
            } catch (error) {
                console.error("Analysis failed:", error);
                setStatus('error');
            }
        };
    };
    
    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2">{t('aiFieldDiagnosisTitle')}</h2>

            {status === 'idle' && (
                <Card className="text-center">
                    <button onClick={startRecording} className="inline-flex flex-col items-center justify-center space-y-4 group">
                        <div className="w-32 h-32 rounded-full border-4 border-dashed border-brand-primary/50 flex items-center justify-center transition-all group-hover:border-brand-primary group-hover:scale-105">
                            <VideoIcon className="w-16 h-16 text-brand-primary/80 group-hover:text-brand-primary" />
                        </div>
                        <span className="text-xl font-bold text-brand-text-dark dark:text-dark-text-heading">{t('startDiagnosis')}</span>
                        <p className="text-sm max-w-xs text-brand-text-light dark:text-dark-text-body">{t('diagnosisInstruction')}</p>
                    </button>
                </Card>
            )}

            {status === 'recording' && (
                <Card>
                    <div className="relative">
                        <video ref={videoRef} autoPlay muted playsInline className="w-full rounded-lg aspect-video bg-black"></video>
                        <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none">
                            <p className="text-white font-semibold bg-black/50 px-3 py-1 rounded-lg animate-pulse">{t('liveAnalysisInProgress')}</p>
                        </div>
                        <div className="absolute top-2 right-2 bg-black/50 text-white text-sm font-mono px-2 py-1 rounded">
                            {new Date(timer * 1000).toISOString().substr(14, 5)}
                        </div>
                        <div className="absolute bottom-2 left-2 right-2 bg-black/50 text-white p-2 rounded text-sm italic">
                            {isListening ? t('listening') : "Mic off"}...
                        </div>
                    </div>
                    <button onClick={stopRecordingAndAnalyze} className="mt-4 w-full flex items-center justify-center gap-2 bg-red-600 text-white font-bold py-3 px-6 rounded-lg text-lg shadow-lg transition-transform hover:scale-105">
                        <StopIcon className="w-6 h-6" /> {t('stopRecording')}
                    </button>
                </Card>
            )}

            {(status === 'uploading' || status === 'results' || status === 'error') && (
                <Card>
                    {status === 'uploading' && (
                        <div className="text-center p-8">
                            <LoadingSpinnerIcon />
                            <p className="mt-4 font-semibold text-brand-text-dark dark:text-dark-text-heading">{loadingMessage}</p>
                        </div>
                    )}
                    {status === 'error' && (
                        <div className="text-center p-8">
                            <h3 className="text-xl font-bold text-red-500">{t('analysisFailed')}</h3>
                            <p className="mt-2 text-brand-text-light dark:text-dark-text-body">{t('analysisFailedDescription')}</p>
                            <button onClick={resetState} className="mt-6 bg-brand-primary text-white font-semibold py-2 px-6 rounded-lg">{t('startNewDiagnosis')}</button>
                        </div>
                    )}
                    {status === 'results' && latestFieldDiagnosis && (
                         <div className="space-y-6">
                             <div>
                                <h3 className="text-lg font-bold text-brand-text-dark dark:text-dark-text-heading">{t('diagnosticReport')}</h3>
                                <div className="flex items-baseline space-x-2 mt-1">
                                    <h4 className="text-2xl font-bold text-brand-primary">{latestFieldDiagnosis.result.diagnosis}</h4>
                                    <span className="text-sm bg-green-200 text-green-800 dark:bg-green-800 dark:text-green-200 font-semibold px-2 py-0.5 rounded-full">{latestFieldDiagnosis.result.certainty} {t('certainty')}</span>
                                </div>
                             </div>
                             <div>
                                <h4 className="font-semibold text-brand-primary mb-1">{t('summary')}</h4>
                                <p className="text-sm text-brand-text-light dark:text-dark-text-body">{latestFieldDiagnosis.result.summary}</p>
                             </div>
                            {latestFieldDiagnosis.result.regionalAlert && (
                                <div className="p-4 rounded-lg bg-orange-500/10 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300">
                                    <h4 className="font-bold flex items-center"><AlertIcon className="mr-2 h-5 w-5"/>{t('regionalAlert')}: {latestFieldDiagnosis.result.regionalAlert.title}</h4>
                                    <p className="text-sm mt-1">{latestFieldDiagnosis.result.regionalAlert.details}</p>
                                </div>
                            )}
                             <div>
                                <h4 className="font-semibold text-brand-primary mb-2">{t('actionPlan')}</h4>
                                <ol className="space-y-3">
                                    {latestFieldDiagnosis.result.actionPlan.map(step => (
                                        <li key={step.step} className="flex items-start space-x-3">
                                            <div className="w-6 h-6 rounded-full bg-brand-primary text-white text-sm font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{step.step}</div>
                                            <p className="text-sm text-brand-text-dark dark:text-dark-text-body">{step.instruction}</p>
                                        </li>
                                    ))}
                                </ol>
                             </div>
                            <div>
                                <h4 className="font-semibold text-brand-primary mb-2">{t('videoTutorial')}</h4>
                                {generatedVideoUrl ? (
                                    <video src={`${generatedVideoUrl}&key=${process.env.API_KEY}`} controls className="w-full rounded-lg aspect-video bg-black"></video>
                                ) : (
                                    <div className="p-4 bg-gray-200/50 dark:bg-gray-700/50 rounded-lg text-center text-sm text-brand-text-light dark:text-dark-text-body">
                                        <LoadingSpinnerIcon/>
                                        <p className="mt-2">{t('generatingVideo')}</p>
                                    </div>
                                )}
                            </div>
                            <SourceList sources={latestFieldDiagnosis.sources} />
                            <button onClick={resetState} className="mt-6 w-full bg-brand-primary text-white font-semibold py-2 px-6 rounded-lg">{t('startNewDiagnosis')}</button>
                         </div>
                    )}
                 </Card>
            )}
        </div>
    );
};

export default AIFieldDiagnosisScreen;
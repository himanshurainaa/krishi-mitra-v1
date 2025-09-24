import React, { useState, useLayoutEffect, useMemo, useRef, useCallback, useEffect } from 'react';
import { useLanguage } from '@/App';

const tutorialSteps = [
    { id: null, titleKey: 'tutorialStep1Title', contentKey: 'tutorialStep1Content' },
    { id: 'language-switcher', titleKey: 'tutorialStep2Title', contentKey: 'tutorialStep2Content' },
    { id: 'main-menu', titleKey: 'tutorialStep3Title', contentKey: 'tutorialStep3Content' },
    { id: 'updates-card', titleKey: 'tutorialStep4Title', contentKey: 'tutorialStep4Content' },
];

const Tutorial = ({ onComplete }: { onComplete: () => void }) => {
    const { t } = useLanguage();
    const [step, setStep] = useState(0);
    const popoverRef = useRef<HTMLDivElement>(null);
    const [styles, setStyles] = useState<{[key: string]: React.CSSProperties}>({
        overlay: { clipPath: `path("evenodd", "M0 0 H ${window.innerWidth} V ${window.innerHeight} H 0 Z")` },
        highlight: { opacity: 0, pointerEvents: 'none' },
        popover: { opacity: 0, pointerEvents: 'none' },
    });

    const currentStep = useMemo(() => tutorialSteps[step], [step]);

    const handleNext = useCallback(() => {
        if (step < tutorialSteps.length - 1) {
            setStep(s => s + 1);
        } else {
            onComplete();
        }
    }, [step, onComplete]);

    const handlePrevious = useCallback(() => {
        if (step > 0) {
            setStep(s => s - 1);
        }
    }, [step]);
    
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight') handleNext();
            if (e.key === 'ArrowLeft') handlePrevious();
            if (e.key === 'Escape') onComplete();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleNext, handlePrevious, onComplete]);


    useLayoutEffect(() => {
        const calculatePosition = () => {
            if (!currentStep) return;

            if (!currentStep.id) {
                setStyles({
                    overlay: { clipPath: `path("evenodd", "M0 0 H ${window.innerWidth} V ${window.innerHeight} H 0 Z")`, transition: 'clip-path 0.4s ease' },
                    highlight: { opacity: 0, transition: 'all 0.4s ease' },
                    popover: { position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', opacity: 1, transition: 'opacity 0.3s ease, top 0.4s ease, left 0.4s ease', pointerEvents: 'auto', maxWidth: 'calc(100vw - 32px)', },
                });
                return;
            }

            const element = document.querySelector(`[data-tutorial-id="${currentStep.id}"]`) as HTMLElement;
            if (element) {
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                
                const scrollTimeout = setTimeout(() => {
                    const rect = element.getBoundingClientRect();
                    const popoverEl = popoverRef.current;
                    if (!popoverEl) return;
                    
                    const PADDING = 4;
                    const highlightStyle = {
                        left: `${rect.left - PADDING}px`, top: `${rect.top - PADDING}px`, width: `${rect.width + PADDING * 2}px`, height: `${rect.height + PADDING * 2}px`, opacity: 1, transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)', pointerEvents: 'none' as const,
                    };
                    
                    const overlayStyle = {
                        clipPath: `path("evenodd", "M0 0 H ${window.innerWidth} V ${window.innerHeight} H 0 Z M ${rect.left - PADDING} ${rect.top - PADDING} H ${rect.right + PADDING} V ${rect.bottom + PADDING} H ${rect.left - PADDING} Z")`,
                        transition: 'clip-path 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                    };
                    
                    const popoverRect = popoverEl.getBoundingClientRect();
                    let popoverTop = 0;
                    const spaceBelow = window.innerHeight - rect.bottom;
                    const spaceAbove = rect.top;
                    
                    if (spaceBelow > popoverRect.height + 20) {
                        popoverTop = rect.bottom + 12;
                    } else if (spaceAbove > popoverRect.height + 20) {
                        popoverTop = rect.top - popoverRect.height - 12;
                    } else { 
                        popoverTop = rect.bottom + 12;
                    }

                    let popoverLeft = rect.left + (rect.width / 2) - (popoverRect.width / 2);
                    popoverLeft = Math.max(16, Math.min(popoverLeft, window.innerWidth - popoverRect.width - 16));

                    const popoverStyle = {
                        position: 'fixed' as const, top: `${popoverTop}px`, left: `${popoverLeft}px`, opacity: 1, transform: 'none', transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)', pointerEvents: 'auto' as const, maxWidth: 'calc(100vw - 32px)',
                    };

                    setStyles({ overlay: overlayStyle, highlight: highlightStyle, popover: popoverStyle });

                }, 300);

                return () => clearTimeout(scrollTimeout);
            }
        };

        setStyles(prev => ({
            ...prev,
            highlight: { ...prev.highlight, opacity: 0 },
            popover: { ...prev.popover, opacity: 0 },
        }));
        
        const transitionTimeout = setTimeout(calculatePosition, 300);
        window.addEventListener('resize', calculatePosition);
        
        return () => {
            clearTimeout(transitionTimeout);
            window.removeEventListener('resize', calculatePosition);
        };
    }, [currentStep]);
    
    if (!currentStep) return null;

    return (
        <div className="fixed inset-0 z-[100]">
            <div className="fixed inset-0 bg-black/70" style={styles.overlay} onClick={onComplete}></div>
            <div className="fixed rounded-lg border-2 border-dashed border-white/80 animate-pulse-border" style={styles.highlight}></div>
            <div
                ref={popoverRef}
                className="z-[101] w-full max-w-sm p-6 bg-brand-surface dark:bg-dark-surface rounded-lg shadow-2xl"
                style={styles.popover}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-2">
                    <h3 className="text-xl font-bold text-brand-primary">{t(currentStep.titleKey)}</h3>
                    {currentStep.id && (
                        <span className="text-sm font-semibold text-brand-text-light dark:text-dark-text-body">
                            {t('step')} {step}/{tutorialSteps.length - 1}
                        </span>
                    )}
                </div>
                <p className="text-brand-text-dark dark:text-dark-text-body mb-6">{t(currentStep.contentKey)}</p>
                
                {step === 0 ? (
                     <div className="flex justify-end space-x-2">
                         <button onClick={onComplete} className="px-4 py-2 text-sm font-semibold text-brand-text-light dark:text-dark-text-body hover:text-brand-primary">{t('tutorialSkip')}</button>
                         <button onClick={handleNext} className="px-4 py-2 text-sm font-semibold bg-brand-primary text-white rounded-lg shadow-md hover:bg-brand-primary-dark transition-colors">{t('tutorialNext')}</button>
                     </div>
                ) : (
                    <div className="flex justify-between items-center">
                        <button onClick={onComplete} className="text-sm font-semibold text-brand-text-light dark:text-dark-text-body hover:text-brand-primary">{t('tutorialSkip')}</button>
                        <div className="space-x-2">
                            <button onClick={handlePrevious} className="px-4 py-2 text-sm font-semibold bg-gray-200 dark:bg-gray-600 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors">{t('tutorialPrevious')}</button>
                            <button onClick={handleNext} className="px-4 py-2 text-sm font-semibold bg-brand-primary text-white rounded-lg shadow-md hover:bg-brand-primary-dark transition-colors">
                                {step === tutorialSteps.length - 1 ? t('tutorialFinish') : t('tutorialNext')}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Tutorial;

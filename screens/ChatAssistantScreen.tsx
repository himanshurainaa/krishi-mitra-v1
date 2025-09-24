import React, { useState, useEffect, useRef } from 'react';
import { useLanguage, useCrop } from '@/App';
import * as GeminiService from '@/services/geminiService';
import { ChatMessage, TextPart } from '@/types';
import { useSpeechToText } from '@/hooks/useSpeechToText';
import { Card } from '@/components/UI';
import { ChatIcon, MicIcon, SendIcon } from '@/components/Icons';
import { Chat } from '@google/genai';
import { useAppContext } from '@/AppContext';

const ChatMessageContent = React.memo(({ content }: { content: string }) => {
    const lines = content.split('\n');
    let html = '';
    let inUnorderedList = false;
    let inOrderedList = false;
    let paragraphBuffer: string[] = [];

    const flushParagraph = () => {
        if (paragraphBuffer.length > 0) {
            html += `<p class="my-2">${paragraphBuffer.join('<br />')}</p>`;
            paragraphBuffer = [];
        }
    };

    const closeLists = () => {
        if (inUnorderedList) { html += '</ul>'; inUnorderedList = false; }
        if (inOrderedList) { html += '</ol>'; inOrderedList = false; }
    };
    
    for (const line of lines) {
        let processedLine = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        const trimmedLine = processedLine.trim();

        if (trimmedLine.startsWith('### ')) {
            flushParagraph(); closeLists();
            html += `<h3 class="text-lg font-bold text-brand-primary mt-4 mb-2">${trimmedLine.substring(4)}</h3>`;
        } else if (trimmedLine.startsWith('#### ')) {
            flushParagraph(); closeLists();
            html += `<h4 class="text-md font-bold mt-3 mb-1">${trimmedLine.substring(5)}</h4>`;
        } else if (trimmedLine.startsWith('* ')) {
            flushParagraph(); if(inOrderedList) closeLists();
            if (!inUnorderedList) { html += '<ul class="list-disc list-inside space-y-1 pl-4 mt-2">'; inUnorderedList = true; }
            html += `<li>${trimmedLine.substring(2)}</li>`;
        } else if (/^\d+\.\s/.test(trimmedLine)) {
            flushParagraph(); if(inUnorderedList) closeLists();
            if (!inOrderedList) { html += '<ol class="list-decimal list-inside space-y-1 pl-4 mt-2">'; inOrderedList = true; }
            html += `<li>${trimmedLine.replace(/^\d+\.\s/, '')}</li>`;
        } else if (trimmedLine === '---') {
            flushParagraph(); closeLists();
            html += '<hr class="my-4 border-brand-primary/20 dark:border-white/20" />';
        } else if (trimmedLine.length === 0) {
            flushParagraph(); closeLists();
        } else {
            closeLists(); paragraphBuffer.push(processedLine);
        }
    }
    
    flushParagraph(); closeLists();

    return <div className="text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
});


const ChatAssistantScreen = ({ setPermissionDenied }: { setPermissionDenied: (permission: 'microphone') => void }) => {
    const { t, language } = useLanguage();
    const { selectedCrop } = useCrop();
    const { latestSoilReport, latestPestDiagnosis } = useAppContext();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [isThinking, setIsThinking] = useState(false);
    const [interimTranscript, setInterimTranscript] = useState('');
    const lastMessageRef = useRef<HTMLDivElement>(null);
    const chatRef = useRef<Chat | null>(null);

    useEffect(() => {
        let systemInstruction = `You are 'Krishi Mitra', an AI assistant for Indian farmers. Provide concise, practical advice in ${language}. The user is currently focused on growing ${selectedCrop}, so tailor your answers accordingly unless asked about another topic.`;
        if (latestSoilReport?.summary) {
            systemInstruction += `\n\nCONTEXT: The user's latest soil report summary is: "${latestSoilReport.summary}". Keep this in mind when providing advice on fertilizers or soil health.`;
        }
        if (latestPestDiagnosis?.diagnosis) {
            systemInstruction += `\n\nCONTEXT: The user recently identified an issue: "${latestPestDiagnosis.diagnosis}". Be ready to answer follow-up questions about this.`;
        }
    
        chatRef.current = GeminiService.startChatSession(language, selectedCrop, systemInstruction);
        setMessages([]);
    }, [language, selectedCrop, latestSoilReport, latestPestDiagnosis]);

    useEffect(() => {
        lastMessageRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSendMessage = async (text: string) => {
        const content = text.trim();
        if (!content || isThinking) return;

        const newUserMessage: ChatMessage = { role: 'user', parts: [{ text: content }] };
        setMessages(prev => [...prev, newUserMessage]);
        setInputValue('');
        setIsThinking(true);

        const modelMessagePlaceholder: ChatMessage = { role: 'model', parts: [{ text: '' }] };
        setMessages(prev => [...prev, modelMessagePlaceholder]);

        try {
            const stream = await GeminiService.continueChatStream(chatRef.current, content);
            
            let accumulatedText = "";
            for await (const chunk of stream) {
                const chunkText = chunk.text;
                accumulatedText += chunkText;
                setMessages(prev => {
                    const lastMessage = prev[prev.length - 1];
                    if (lastMessage.role === 'model') {
                        const updatedParts: TextPart[] = [{ text: accumulatedText }];
                        return [...prev.slice(0, -1), { ...lastMessage, parts: updatedParts }];
                    }
                    return prev;
                });
            }
        } catch (err) {
            console.error(err);
            setMessages(prev => {
                const lastMessage = prev[prev.length - 1];
                if (lastMessage.role === 'model' && (lastMessage.parts[0] as TextPart).text === '') {
                    const errorPart: TextPart = { text: t('voiceError') };
                    return [...prev.slice(0, -1), { role: 'model', parts: [errorPart] }];
                }
                const errorMessage: ChatMessage = { role: 'model', parts: [{ text: t('voiceError') }] };
                return [...prev, errorMessage];
            });
        } finally {
            setIsThinking(false);
        }
    };
    
    const { isListening, startListening, error: micError } = useSpeechToText(
        (finalTranscript) => { setInterimTranscript(''); handleSendMessage(finalTranscript); }, language, { interimResults: true }, (interim) => { setInterimTranscript(interim); }
    );
    
    useEffect(() => {
        if (micError === 'microphone-denied' || micError === 'not-allowed') {
            setPermissionDenied('microphone');
        }
    }, [micError, setPermissionDenied]);
    
    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleSendMessage(inputValue);
    };

    return (
        <div className="space-y-8 h-full flex flex-col">
            <h2 className="text-3xl font-bold text-brand-text-dark dark:text-dark-text-heading text-center mb-2 flex-shrink-0">{t('chatTitle')}</h2>
            
            <Card className="!p-0 flex-grow flex flex-col">
                <div className="overflow-y-auto p-4 space-y-4 flex-grow hide-scrollbar">
                    {messages.length === 0 && !isThinking && (
                        <div className="flex flex-col items-center justify-center h-full text-center text-brand-text-light dark:text-dark-text-body">
                            <ChatIcon className="w-12 h-12" />
                            <p className="font-medium mt-4">{t('chatWelcome')}</p>
                        </div>
                    )}
                    {messages.map((msg, i) => {
                        const textContent = msg.parts.find((p): p is TextPart => 'text' in p)?.text || '';
                        if (msg.role === 'model' && textContent === '' && isThinking && i === messages.length - 1) {
                            return (
                                <div key={i} className="flex items-end gap-2 justify-start">
                                    <div className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center text-white font-bold flex-shrink-0 text-sm">AI</div>
                                    <div className="max-w-xs lg:max-w-md px-4 py-3 rounded-2xl shadow-sm bg-white dark:bg-dark-surface text-brand-text-dark dark:text-dark-text-heading rounded-bl-lg">
                                       <div className="flex items-center space-x-2">
                                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse"></div>
                                       </div>
                                    </div>
                                </div>
                            );
                        }
                        return (
                            <div key={i} className={`flex items-end gap-2 animate-fade-in-up ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.role === 'model' && <div className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center text-white font-bold flex-shrink-0 text-sm">AI</div>}
                                <div className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl shadow-sm ${msg.role === 'user' ? 'bg-brand-primary text-white rounded-br-lg' : 'bg-white dark:bg-dark-surface text-brand-text-dark dark:text-dark-text-heading rounded-bl-lg'}`}>
                                    <ChatMessageContent content={textContent} />
                                </div>
                            </div>
                        );
                    })}
                    <div ref={lastMessageRef} />
                </div>
                
                <div className="flex-shrink-0 p-4 border-t border-black/10 dark:border-white/10 bg-brand-surface/50 dark:bg-dark-surface/50 rounded-b-2xl">
                    {isListening && (
                        <div className="mb-2 p-3 bg-brand-surface dark:bg-dark-surface rounded-lg text-sm italic text-brand-text-light dark:text-dark-text-body animate-fade-in">
                            {interimTranscript || t('listening') + '...'}
                        </div>
                    )}
                    <form onSubmit={handleFormSubmit} className="flex items-center space-x-2">
                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            disabled={isThinking || isListening}
                            placeholder={t('chatPlaceholder')}
                            className="w-full bg-white/50 dark:bg-black/20 text-brand-text-dark dark:text-dark-text-heading px-4 py-2.5 rounded-lg border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all dark:placeholder-gray-400"
                        />
                        <button
                            type="button"
                            onClick={startListening}
                            disabled={isThinking || isListening}
                            className={`flex-shrink-0 w-11 h-11 rounded-full transition-all duration-300 shadow-lg flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed
                                ${isListening ? 'bg-red-500 animate-pulse-subtle' : 'bg-brand-secondary hover:opacity-90'}`}
                            aria-label={t('voicePrompt')}
                        >
                            <MicIcon className="w-6 h-6 text-white" />
                        </button>
                        <button
                            type="submit"
                            disabled={!inputValue.trim() || isThinking || isListening}
                            className="flex-shrink-0 w-11 h-11 rounded-full bg-brand-primary text-white flex items-center justify-center shadow-lg transition-all duration-300 hover:bg-brand-primary-dark disabled:bg-gray-400 disabled:cursor-not-allowed"
                            aria-label="Send message"
                        >
                            <SendIcon className="w-5 h-5" />
                        </button>
                    </form>
                </div>
            </Card>
        </div>
    );
};

export default ChatAssistantScreen;
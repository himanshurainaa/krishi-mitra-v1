import React, { useState } from 'react';
import { useLanguage } from '@/App';
import { UserIcon, IdIcon } from '@/components/Icons';

const LoginScreen = ({ onLoginSuccess }: { onLoginSuccess: () => void }) => {
    const { t } = useLanguage();
    const [username, setUsername] = useState('');
    const [id, setId] = useState('');
    const [error, setError] = useState('');
    const [isShaking, setIsShaking] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsShaking(false);

        if (username === 'Suresh' && id === 'MS1234') {
            localStorage.setItem('krishi_mitra_authenticated', 'true');
            onLoginSuccess();
        } else {
            setError(t('loginError'));
            setIsShaking(true);
            setTimeout(() => setIsShaking(false), 500);
        }
    };

    return (
        <div 
            className="min-h-screen w-full flex items-center justify-center p-4 bg-cover bg-center"
            style={{ backgroundImage: "url('https://picsum.photos/seed/farm/1200/800')" }}
        >
            <div className="absolute inset-0 bg-black/50" aria-hidden="true"></div>
            
            <div className={`relative w-full max-w-sm text-center bg-white/10 dark:bg-black/20 backdrop-blur-lg rounded-2xl p-8 shadow-2xl border border-white/20 animate-fade-in ${isShaking ? 'animate-shake' : ''}`}>
                <div className="inline-block p-4 bg-white/20 dark:bg-black/20 rounded-full shadow-lg mb-4 border border-white/10">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" className="w-16 h-16">
                        <path fill="#6B7D3F" d="M50,15 C25,20 20,45 40,65 C30,70 30,85 50,85 C70,85 70,70 60,65 C80,45 75,20 50,15z" />
                    </svg>
                </div>
                <h1 className="text-3xl font-bold text-white drop-shadow-md">{t('loginTitle')}</h1>
                <p className="text-white/80 mb-8 drop-shadow-md">{t('loginSubtitle')}</p>

                <form onSubmit={handleSubmit} className="space-y-4 text-left">
                    <div>
                        <label htmlFor="username" className="text-sm font-semibold text-white/90 mb-1 block drop-shadow-sm">{t('usernameLabel')}</label>
                        <div className="relative">
                            <UserIcon className="w-5 h-5 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                id="username"
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full bg-white/20 dark:bg-black/30 text-white pl-10 pr-3 py-2.5 rounded-lg border border-white/20 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all placeholder:text-white/60"
                                placeholder="e.g., Suresh"
                            />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="id" className="text-sm font-semibold text-white/90 mb-1 block drop-shadow-sm">{t('farmerIdLabel')}</label>
                        <div className="relative">
                            <IdIcon className="w-5 h-5 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                id="id"
                                type="text"
                                value={id}
                                onChange={(e) => setId(e.target.value)}
                                className="w-full bg-white/20 dark:bg-black/30 text-white pl-10 pr-3 py-2.5 rounded-lg border border-white/20 focus:ring-2 focus:ring-brand-primary focus:outline-none transition-all placeholder:text-white/60"
                                placeholder="e.g., MS1234"
                            />
                        </div>
                    </div>
                    {error && <p className="text-red-300 text-sm font-medium text-center animate-fade-in">{error}</p>}
                    <button type="submit" className="w-full bg-brand-primary text-white font-semibold py-3 rounded-lg shadow-lg transition-all duration-300 hover:bg-brand-primary-dark hover:scale-105 hover:shadow-[0_0_20px_theme(colors.brand-primary/40%)]">
                        {t('loginButton')}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default LoginScreen;


import React, { useState, useEffect, Suspense, lazy, useRef } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { User } from './types';
import { supabase, isBrowserOnline, isLikelyNetworkError, isStaleRefreshTokenError } from './lib/supabase';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';
import { Toast } from './components/Toast';
import { AlertTriangleIcon } from './components/icons/AlertTriangleIcon';
import { ThemeProvider } from './context/ThemeContext';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { AppShell, useCommandPalette } from './components/layouts';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30000,
            gcTime: 300000,
            refetchOnWindowFocus: false,
            retry: 1,
        },
    },
});

// Code-split heavy screens for faster initial load
const LandingPage = lazy(() => import('./components/LandingPage'));
const AuthScreen = lazy(() => import('./components/AuthScreen'));
const BillingScreen = lazy(() => import('./components/BillingScreen'));
const Dashboard = lazy(() => import('./components/dashboard/Dashboard'));
const AdminDashboard = lazy(() => import('./components/dashboard/AdminDashboard'));
const UpdatePasswordScreen = lazy(() => import('./components/UpdatePasswordScreen'));
const PublicAgentChat = lazy(() => import('./components/PublicAgentChat'));

// ──────────────────────────────────────────────────────────────────────────────
// Inner app — must be inside <BrowserRouter> so hooks work
// ──────────────────────────────────────────────────────────────────────────────
const AppInner: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { open: openCommandPalette } = useCommandPalette();

    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [appState, setAppStateRaw] = useState<'landing' | 'auth' | 'billing' | 'dashboard'>('landing');
    const [isRecoveryMode, setIsRecoveryMode] = useState(false);
    const [isToastVisible, setIsToastVisible] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadingMessage, setLoadingMessage] = useState('Initializing CoReply Studio...');
    const [connectionError, setConnectionError] = useState<string | null>(null);
    const authInitInFlightRef = useRef(false);
    const authRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const authRetryAttemptRef = useRef(0);
    const currentUserRef = useRef<User | null>(null);

    // DEV HELPERS: auto-login a demo user when running in local dev for QA flows
    useEffect(() => {
        // Vite sets import.meta.env.DEV during local dev
        // Only enable when no user is already set to avoid clobbering real sessions
        try {
            if ((import.meta as any).env?.DEV && !currentUser) {
                const demo: User = {
                    id: 'user-dev-demo',
                    name: 'Demo User',
                    email: 'demo@local',
                    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=dev-demo`,
                    role: 'user',
                    planId: 'pro',
                    joinDate: new Date().toISOString(),
                };
                setCurrentUser(demo);
                setAppStateRaw('dashboard');
            }
        } catch (e) {
            // swallow - shouldn't block app
        }
    }, []);

    useEffect(() => {
        currentUserRef.current = currentUser;
    }, [currentUser]);

    // Sync appState → URL
    const setAppState = (next: 'landing' | 'auth' | 'billing' | 'dashboard') => {
        setAppStateRaw(next);
        const pathMap: Record<string, string> = {
            landing:   '/',
            auth:      '/auth',
            billing:   '/billing',
            dashboard: '/dashboard',
        };
        const target = pathMap[next];
        if (target && !location.pathname.startsWith(target)) {
            navigate(target, { replace: true });
        }
    };

    // Seed appState from URL on first render
    useEffect(() => {
        const p = location.pathname;
        if (p.startsWith('/dashboard')) setAppStateRaw('dashboard');
        else if (p.startsWith('/auth'))      setAppStateRaw('auth');
        else if (p.startsWith('/billing'))   setAppStateRaw('billing');
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Public Chat State
    const [publicAgentId, setPublicAgentId] = useState<string | null>(null);

    const isEmailConfirmed = (user: any) => {
        return !!(user?.email_confirmed_at || user?.confirmed_at);
    };

    useEffect(() => {
        // Always reset base app surface first (prevents stale transparent state)
        document.body.style.backgroundColor = '';
        document.documentElement.style.backgroundColor = '';
        document.body.className = "font-sans text-gray-900 dark:text-gray-200";

        // Check for public chat route query param (?chat=agent_id)
        const params = new URLSearchParams(window.location.search);
        const chatId = (params.get('chat') || '').trim();
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(chatId);
        
        // Fix: Ensure we don't try to load "null" or "undefined" as an agent ID
        if (chatId && chatId !== 'null' && chatId !== 'undefined' && isUuid) {
            setPublicAgentId(chatId);
            // TRANSPARENCY FIX: Force body to be transparent for widget iframe
            document.body.style.backgroundColor = 'transparent';
            document.documentElement.style.backgroundColor = 'transparent';
            // Important: Clear hardcoded classes from body that might interfere with transparency
            document.body.className = "bg-transparent font-sans text-gray-900 dark:text-gray-200";
            setIsLoading(false);
            return;
        }

        // Invalid chat query should not hijack app mode
        if (chatId && !isUuid) {
            params.delete('chat');
            const next = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
            window.history.replaceState({}, '', next);
        }

        const hash = window.location.hash;
        if (hash && hash.includes('access_token')) {
            setLoadingMessage('Verifying secure link...');
        }

        const clearRetryTimer = () => {
            if (authRetryTimerRef.current) {
                clearTimeout(authRetryTimerRef.current);
                authRetryTimerRef.current = null;
            }
        };

        const scheduleRetry = (reason: string) => {
            clearRetryTimer();
            const maxRetries = 2;
            if (authRetryAttemptRef.current >= maxRetries) {
                setConnectionError(
                    `Supabase is unreachable. This usually happens if the project is paused, DNS is unstable, or your internet is offline. (Error: ${reason})`
                );
                setIsLoading(false);
                return;
            }

            const delay = 1000 * Math.pow(2, authRetryAttemptRef.current);
            authRetryAttemptRef.current += 1;
            setLoadingMessage('Reconnecting to workspace...');
            authRetryTimerRef.current = setTimeout(() => {
                void initAuth();
            }, delay);
        };

        const initAuth = async () => {
            if (authInitInFlightRef.current) return;

            if (!isBrowserOnline()) {
                setConnectionError('No internet connection. Reconnect to continue.');
                setIsLoading(false);
                return;
            }

            authInitInFlightRef.current = true;
            try {
                const { data: { session }, error } = await Promise.race([
                    supabase.auth.getSession(),
                    new Promise<any>((_, reject) => setTimeout(() => reject(new Error("Connection timeout")), 8000))
                ]).catch(e => {
                    console.error("Session fetch failed:", e);
                    throw new Error(e.message || "SERVER_UNREACHABLE");
                });
                
                if (error) {
                    if (isStaleRefreshTokenError(error)) {
                        await supabase.auth.signOut();
                        localStorage.removeItem('supabase.auth.token');
                        setIsLoading(false);
                        return;
                    }
                    throw error;
                }

                if (session?.user) {
                    if (!isEmailConfirmed(session.user)) {
                        await supabase.auth.signOut();
                        setCurrentUser(null);
                        setAppState('auth');
                        setConnectionError(null);
                        setIsLoading(false);
                        return;
                    }
                    authRetryAttemptRef.current = 0;
                    setConnectionError(null);
                    await fetchUserProfile(session.user.id, session.user.email || '');
                } else {
                    authRetryAttemptRef.current = 0;
                    setConnectionError(null);
                    setIsLoading(false);
                }
            } catch (err: any) {
                console.error("Auth Initialization Error:", err);
                const msg = err.message || String(err);
                if (isLikelyNetworkError(err) || msg === "SERVER_UNREACHABLE") {
                    scheduleRetry(msg);
                } else {
                    setConnectionError(`Authentication initialization failed. (Error: ${msg})`);
                    setIsLoading(false);
                }
            } finally {
                authInitInFlightRef.current = false;
            }
        };

        void initAuth();

        const handleOnline = () => {
            setConnectionError(null);
            setIsLoading(true);
            authRetryAttemptRef.current = 0;
            void initAuth();
        };

        const handleOffline = () => {
            clearRetryTimer();
            if (!currentUserRef.current) {
                setConnectionError('No internet connection. Reconnect to continue.');
                setIsLoading(false);
            }
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY') {
                setIsRecoveryMode(true);
                setIsLoading(false);
            } else if (event === 'SIGNED_IN' && session) {
                if (!isEmailConfirmed(session.user)) {
                    void supabase.auth.signOut();
                    setCurrentUser(null);
                    setAppState('auth');
                    setIsLoading(false);
                    return;
                }
                setLoadingMessage('Accessing Workspace...');
                fetchUserProfile(session.user.id, session.user.email || '');
            } else if (event === 'SIGNED_OUT') {
                setCurrentUser(null);
                setAppState('landing');
                setIsRecoveryMode(false);
                setIsLoading(false);
            }
        });

        return () => {
            clearRetryTimer();
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            subscription.unsubscribe();
        };
    }, []);

    const fetchUserProfile = async (userId: string, email: string) => {
        if (userId.startsWith('user-')) {
             setIsLoading(false);
             return;
        }

        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .single();

            if (error) {
                console.warn("Profile fetch warning:", error.message);
                if (error.message.includes("infinite recursion") || error.code === "42P17") {
                     setConnectionError("Database Critical Error: Infinite Recursion Detected. Please run 'supabase/fix_recursion_rls.sql' in your Supabase SQL Editor to fix Row Level Security policies.");
                     setIsLoading(false);
                     return;
                }
            }

            const user: User = {
                id: userId,
                name: data?.full_name || email.split('@')[0],
                email: email,
                avatar: data?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userId}`,
                role: data?.role || 'user', 
                planId: data?.plan_id || 'pro',
                joinDate: data?.created_at || new Date().toISOString(),
            };

            setCurrentUser(user);
            setAppState('dashboard');
        } catch (error: any) {
            console.error('Profile sync failed:', error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const showToast = (message: any) => {
        const msgString = typeof message === 'object' ? (message.message || JSON.stringify(message)) : String(message);
        setToastMessage(msgString);
        setIsToastVisible(true);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
            setIsToastVisible(false);
        }, 3000);
    };

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    const handleLoginAs = (user: User) => {
        setCurrentUser(user);
        setAppState('dashboard');
    };

    const handleLogout = async () => {
        try {
            await supabase.auth.signOut();
        } catch (e) {}
        setCurrentUser(null);
        setAppState('landing');
    };

    // If viewing public chat, bypass normal app rendering and ensure transparent background
    if (publicAgentId) {
        return (
            <Suspense fallback={<LoadingSpinner message="Loading chat..." />}>
                <div className="w-full min-h-screen bg-transparent font-sans text-gray-900 dark:text-gray-200" style={{ minHeight: '100dvh' }}>
                    <PublicAgentChat agentId={publicAgentId} />
                </div>
            </Suspense>
        );
    }

    if (isLoading) {
        return (
            <div className="w-full min-h-screen bg-[#020617] flex flex-col items-center justify-center text-white gap-6" style={{ minHeight: '100dvh' }}>
                <div className="relative">
                    <div className="w-16 h-16 border-4 border-primary-500/20 rounded-full"></div>
                    <div className="absolute top-0 left-0 w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
                <p className="text-white font-bold tracking-widest uppercase text-xs animate-pulse">{loadingMessage}</p>
            </div>
        );
    }

    if (connectionError) {
        return (
            <div className="w-full min-h-screen bg-[#020617] flex flex-col items-center justify-center p-6 text-center" style={{ minHeight: '100dvh' }}>
                <div className="glass-panel p-10 rounded-[40px] max-w-lg border-red-500/20 shadow-glow shadow-red-500/10 scale-in bg-gray-900">
                    <div className="w-20 h-20 bg-red-500/10 rounded-3xl flex items-center justify-center text-red-500 mx-auto mb-8">
                        <AlertTriangleIcon className="w-10 h-10" />
                    </div>
                    <h2 className="text-3xl font-bold text-white mb-4">Sync Error</h2>
                    <p className="text-gray-400 text-sm mb-10 leading-relaxed">{connectionError}</p>
                    <div className="flex flex-col gap-4">
                        <button onClick={() => window.location.reload()} className="w-full bg-white text-black font-bold py-4 rounded-2xl hover:bg-gray-100 transition-all active:scale-95 shadow-xl">Retry Connection</button>
                    </div>
                </div>
            </div>
        )
    }

    if (isRecoveryMode) {
        return <UpdatePasswordScreen onUpdateSuccess={() => setIsRecoveryMode(false)} />;
    }

    const renderContent = () => {
        if (appState === 'dashboard' && currentUser) {
            if (currentUser.role === 'admin') {
                return <AdminDashboard user={currentUser} onLogout={handleLogout} onLoginAs={handleLoginAs} showToast={showToast} />;
            }
            return <Dashboard user={currentUser} onLogout={handleLogout} />;
        }
        if (appState === 'billing' && currentUser) {
            return <BillingScreen user={currentUser} onPlanSelected={(id) => { setCurrentUser({...currentUser, planId: id}); setAppState('dashboard'); }} />;
        }
        if (appState === 'auth') {
            return <AuthScreen onLoginSuccess={(user) => { setCurrentUser(user); setAppState('dashboard'); }} onSwitchToLanding={() => setAppState('landing')} />;
        }
        
        return <LandingPage onNavigateToAuth={() => setAppState('auth')} onLoginAs={handleLoginAs} />;
    };

    return (
        <AppShell
            className="font-sans transition-colors duration-300"
            contentClassName="h-full"
            onCommandPaletteToggle={openCommandPalette}
            toastHost={<Toast message={toastMessage} isVisible={isToastVisible} onClose={() => setIsToastVisible(false)} />}
        >
            <a href="#main-content" className="skip-to-content">Skip to content</a>
            <Suspense fallback={<LoadingSpinner message="Loading module..." />}>
                <div id="main-content" className="h-full min-h-0 w-full overflow-hidden">
                    {renderContent()}
                </div>
            </Suspense>
        </AppShell>
    );
};

// ──────────────────────────────────────────────────────────────────────────────
// Public chat widget — standalone route at /chat/:agentId
// ──────────────────────────────────────────────────────────────────────────────
const PublicChatRoute: React.FC = () => {
    const { pathname } = useLocation();
    // Extract agentId from /chat/UUID or /?chat=UUID
    const params = new URLSearchParams(window.location.search);
    const fromSearch = params.get('chat') || '';
    const fromPath   = pathname.startsWith('/chat/') ? pathname.split('/chat/')[1] : '';
    const agentId    = fromPath || fromSearch;

    if (!agentId) return <div className="h-screen flex items-center justify-center text-gray-400">No agent specified.</div>;
    return (
        <Suspense fallback={<LoadingSpinner message="Loading chat..." />}>
            <div className="w-full min-h-screen bg-transparent font-sans text-gray-900 dark:text-gray-200" style={{ minHeight: '100dvh' }}>
                <PublicAgentChat agentId={agentId} />
            </div>
        </Suspense>
    );
};

// ──────────────────────────────────────────────────────────────────────────────
// Root — BrowserRouter wraps everything for URL-based navigation
// ──────────────────────────────────────────────────────────────────────────────
const App: React.FC = () => (
    <ThemeProvider>
        <BrowserRouter>
            <ErrorBoundary>
                <PWAInstallBanner />
                <QueryClientProvider client={queryClient}>
                    <Routes>
                        {/* Standalone public widget — transparent background */}
                        <Route path="/chat/:agentId" element={<PublicChatRoute />} />
                        {/* All other paths handled by AppInner (auth-aware) */}
                        <Route path="*" element={<AppInner />} />
                    </Routes>
                </QueryClientProvider>
            </ErrorBoundary>
        </BrowserRouter>
    </ThemeProvider>
);

export default App;

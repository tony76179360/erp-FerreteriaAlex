import React, { useState } from 'react';
import { Lock, User, AlertCircle, Loader2, Eye, EyeOff } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../services/apiConfig';
import { DEMO_CREDENTIALS, DEMO_AUTOFILL_ENABLED } from '../../config/demo';

const API_URL = `${API_BASE_URL}/api/usuarios`;

const LoginScreen = ({ onLogin, onOpenConsulta }) => {
    const [username, setUsername] = useState(DEMO_AUTOFILL_ENABLED ? DEMO_CREDENTIALS.username : '');
    const [password, setPassword] = useState(DEMO_AUTOFILL_ENABLED ? DEMO_CREDENTIALS.password : '');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        
        if (!username || !password) {
            setError('Por favor, ingrese usuario y contraseña.');
            return;
        }

        setLoading(true);
        try {
            const response = await axios.post(`${API_URL}/login`, {
                username: username.trim(),
                password: password
            });
            onLogin(response.data);
        } catch (error) {
            console.error("Login error", error);
            setError(error.response?.data?.message || 'Error al conectar con el servidor.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0d0d11] p-4 relative overflow-hidden">
            {/* Background Decorative Elements */}
            <div className="absolute top-[-10%] left-[-10%] w-[30rem] h-[30rem] bg-brand-500/20 dark:bg-brand-600/20 rounded-full blur-3xl pointer-events-none animate-float-spotlight-bg" style={{ animationDuration: '6s' }} />
            <div className="absolute bottom-[-10%] right-[-10%] w-[30rem] h-[30rem] bg-brand-400/20 dark:bg-brand-500/20 rounded-full blur-3xl pointer-events-none animate-float-spotlight-bg" style={{ animationDuration: '5s', animationDelay: '-2s' }} />

            <div className="w-full max-w-md bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-[2rem] shadow-2xl border border-white/50 dark:border-slate-800/50 overflow-hidden relative z-10 transition-all duration-300 hover:shadow-brand-500/10">
                {/* Destello de luz en movimiento (Top-Left) */}
                <div className="absolute -top-24 -left-24 w-56 h-56 bg-brand-400/30 dark:bg-brand-300/20 blur-[50px] rounded-full animate-float-spotlight pointer-events-none" />
                <div className="absolute -top-10 -left-10 w-32 h-32 bg-brand-300/40 dark:bg-brand-200/20 blur-[40px] rounded-full animate-float-spotlight pointer-events-none" style={{ animationDelay: '-4s' }} />

                {/* Destello de luz en movimiento (Bottom-Right) */}
                <div className="absolute -bottom-24 -right-24 w-56 h-56 bg-brand-500/30 dark:bg-brand-400/20 blur-[50px] rounded-full animate-float-spotlight pointer-events-none" style={{ animationDelay: '-2s' }} />
                <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-brand-300/40 dark:bg-brand-200/20 blur-[40px] rounded-full animate-float-spotlight pointer-events-none" style={{ animationDelay: '-6s' }} />
                
                <div className="p-8 sm:p-10 relative z-20">
                    <div className="text-center mb-10">
                        <div className="w-20 h-20 bg-gradient-to-br from-brand-400 to-brand-500 rounded-[1.5rem] mx-auto flex items-center justify-center mb-6 shadow-xl shadow-brand-400/30 transform transition-transform hover:scale-105 duration-300">
                            <Lock className="w-10 h-10 text-[#141418]" />
                        </div>
                        <h2 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Bienvenido</h2>
                        <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm font-medium">Ferretería Demo - Gestión Empresarial</p>
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl flex items-center gap-3 text-red-600 dark:text-red-400 animate-in fade-in slide-in-from-top-2">
                            <AlertCircle className="w-5 h-5 shrink-0" />
                            <p className="text-sm font-medium">{error}</p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="rounded-xl border border-brand-200/70 dark:border-brand-500/20 bg-brand-50/60 dark:bg-brand-500/10 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                            <p className="font-bold text-slate-700 dark:text-slate-200 mb-1">Acceso de demostración</p>
                            <p>Usuario: <span className="font-mono font-bold">{DEMO_CREDENTIALS.username}</span></p>
                            <p>Contraseña: <span className="font-mono font-bold">{DEMO_CREDENTIALS.password}</span></p>
                        </div>
                        <div className="group">
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 transition-colors group-focus-within:text-brand-600 dark:group-focus-within:text-brand-400">Usuario</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User className="h-5 w-5 text-slate-400 group-focus-within:text-brand-500 transition-colors" />
                                </div>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    spellCheck="false"
                                    autoComplete="username"
                                    className="w-full pl-12 pr-4 py-3 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-brand-400/40 focus:border-brand-500 dark:text-white outline-none transition-all placeholder:text-slate-400"
                                    placeholder="admin o correo"
                                />
                            </div>
                        </div>

                        <div className="group">
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 transition-colors group-focus-within:text-brand-600 dark:group-focus-within:text-brand-400">Contraseña</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-brand-500 transition-colors" />
                                </div>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    spellCheck="false"
                                    autoComplete="current-password"
                                    className="w-full pl-12 pr-12 py-3 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-brand-400/40 focus:border-brand-500 dark:text-white outline-none transition-all placeholder:text-slate-400"
                                    placeholder="••••••••"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(prev => !prev)}
                                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                                    tabIndex={-1}
                                    title={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                                >
                                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 px-4 bg-gradient-to-r from-brand-300 to-brand-400 hover:from-brand-200 hover:to-brand-300 text-[#141418] font-bold rounded-xl shadow-lg shadow-brand-400/30 hover:shadow-brand-400/50 transition-all duration-300 active:scale-[0.98] flex justify-center items-center gap-2 mt-8 disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span>Iniciando sesión...</span>
                                </>
                            ) : (
                                <span>Iniciar Sesión</span>
                            )}
                        </button>

                        <div className="mt-6 text-center border-t border-slate-200/60 dark:border-slate-800/60 pt-4">
                            <button
                                type="button"
                                onClick={onOpenConsulta}
                                className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                📄 ¿Es cliente? Consulte su Boleta / Factura aquí
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default LoginScreen;

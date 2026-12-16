import React, { useState, useEffect } from 'react';
import { Toaster } from 'sonner';
import Dashboard from './components/Dashboard';
import LoginScreen from './components/administracion/LoginScreen';
import ConsultaCPE from './components/ConsultaCPE';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-900 text-white">
          <div className="max-w-lg w-full bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl text-center">
            <div className="w-12 h-12 bg-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
              ⚠️
            </div>
            <h2 className="text-xl font-bold mb-2">Se detectó una excepción en la vista</h2>
            <p className="text-xs text-slate-400 mb-4">El sistema evitó la pantalla en blanco y registró los detalles del error:</p>
            <pre className="text-xs text-rose-300 bg-slate-950 p-3 rounded-lg text-left overflow-auto max-h-40 mb-4 font-mono">
              {this.state.error?.toString()}
            </pre>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                if ('serviceWorker' in navigator) { navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())); } if ('caches' in window) { caches.keys().then(ns => ns.forEach(n => caches.delete(n))); } window.location.href = window.location.pathname + '?v=' + Date.now();
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md"
            >
              Recargar Sistema
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  
  // Detectar si la URL o el estado apunta al portal de consultas
  const [showConsulta, setShowConsulta] = useState(() => {
    return window.location.pathname.toLowerCase().includes('consulta') || 
           window.location.search.includes('cpe') || 
           window.location.hash.includes('consulta');
  });

  useEffect(() => {
    // Escuchar cambios de URL o navegación hash/history
    const handlePopState = () => {
      setShowConsulta(
        window.location.pathname.toLowerCase().includes('consulta') || 
        window.location.search.includes('cpe') || 
        window.location.hash.includes('consulta')
      );
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    // Check if user is logged in
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
      setIsAuthenticated(true);
    }
  }, []);

  const handleLogin = (userData) => {
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    setUser(null);
    setIsAuthenticated(false);
  };

  // Si está en el portal público de consulta de comprobantes
  if (showConsulta) {
    return (
      <ErrorBoundary>
        <Toaster position="top-right" richColors closeButton expand={false} theme="dark" />
        <ConsultaCPE onVolver={() => setShowConsulta(false)} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <Toaster position="top-right" richColors closeButton expand={false} theme="system" />
      {!isAuthenticated ? (
        <LoginScreen onLogin={handleLogin} onOpenConsulta={() => setShowConsulta(true)} />
      ) : (
        <Dashboard onLogout={handleLogout} user={user} />
      )}
    </ErrorBoundary>
  );
}

export default App;
import React, { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { EMPRESA_DEMO } from '../config/demo';
import ProductosView from './ProductosView';
import CategoriaList from './CategoriaList';
import MarcaList from './MarcaList';
import UnidadList from './UnidadList';
import AtributoList from './AtributoList';
import VentasView from './VentasView';
import ProveedorList from './ProveedorList';
import HistorialCompras from './HistorialCompras';
import NuevaCompra from './NuevaCompra';
import ClienteList from './ClienteList';
import CuentasPorCobrar from './CuentasPorCobrar';
import CotizacionesModule from './CotizacionesModule';
import OrdenesCompraModule from './OrdenesCompraModule';
import POSScreen from './POSScreen';
import ConfiguracionSunatScreen from './ConfiguracionSunatScreen';
import ReporteInventario from './reportes/ReporteInventario';
import ReporteCompras from './reportes/ReporteCompras';
import ReporteVentas from './reportes/ReporteVentas';
import ReporteKardex from './reportes/ReporteKardex';
import ReporteMasVendidos from './reportes/ReporteMasVendidos';
import ReporteStockBajo from './reportes/ReporteStockBajo';

import NotasCreditoScreen from './NotasCreditoScreen';
import AjusteInventarioScreen from './AjusteInventarioScreen';
import ConteoRapidoScreen from './ConteoRapidoScreen';
import TablasCosteoScreen from './TablasCosteoScreen';
import CajaDiaria from './CajaDiaria';
import DashboardContent from './DashboardContent';
import UsuariosScreen from './administracion/UsuariosScreen';
import EmpresaScreen from './administracion/EmpresaScreen';
import ReporteService from '../services/ReporteService';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Search,
  Bell,
  Mail,
  TrendingUp,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CheckCheck,
  Truck,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  BarChart2,
  Shield,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  ExternalLink,
  Info,
  Clock,
  Send,
  FileText,
  Wallet,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingBag,
  Trash2,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { useReposicion } from '../services/ReposicionService';

const SidebarItem = ({ icon: Icon, label, active, onClick, isCollapsed }) => {
  if (isCollapsed) {
    return (
      <div className="relative group flex items-center justify-center w-full py-1">
        {/* Efecto Liquid / Gooey Notch en el borde derecho cuando está activo */}
        {active && (
          <div className="hidden lg:block absolute inset-y-0 left-2.5 -right-[1px] bg-[#f7f7f9] dark:bg-[#0d0d11] rounded-l-full z-10 transition-all duration-300">
            <span className="v18-notch-top absolute -top-[18px] right-0 w-[18px] h-[18px] pointer-events-none" />
            <span className="v18-notch-bottom absolute -bottom-[18px] right-0 w-[18px] h-[18px] pointer-events-none" />
          </div>
        )}

        <button
          onClick={onClick}
          className={`relative z-20 w-11 h-11 flex items-center justify-center rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] cursor-pointer ${active
              ? 'bg-[#141418] dark:bg-white text-white dark:text-[#141418] shadow-[0_8px_20px_rgba(0,0,0,0.28)] scale-105'
              : 'text-zinc-400 hover:text-white hover:bg-white/10 hover:scale-110'
            }`}
        >
          <Icon className="w-5 h-5 stroke-[2.1]" />
        </button>

        {/* Píldora Flotante V18 con flecha y animación Spring */}
        <div className="absolute left-full pl-3.5 top-1/2 -translate-y-1/2 z-50 pointer-events-none opacity-0 -translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]">
          <div className="relative px-3.5 py-1.5 bg-[#141418] text-white text-xs font-bold rounded-full shadow-[0_10px_25px_rgba(0,0,0,0.35)] border border-white/10 whitespace-nowrap flex items-center">
            <span className="-left-1 absolute w-2.5 h-2.5 bg-[#141418] border-l border-b border-white/10 rotate-45" />
            <span className="relative z-10">{label}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-semibold transition-all duration-300 cursor-pointer ${active
          ? 'bg-white text-[#141418] shadow-[0_8px_20px_rgba(0,0,0,0.2)] scale-[1.01]'
          : 'text-zinc-400 hover:bg-white/8 hover:text-white'
        }`}
    >
      <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#141418]' : 'text-zinc-400'}`} />
      <span className="text-sm truncate">{label}</span>
    </button>
  );
};

const SidebarAccordion = ({ icon: Icon, label, isOpen, onToggle, children, isCollapsed, hasActiveChild, onQuickNav }) => {
  if (isCollapsed) {
    return (
      <div className="relative group flex items-center justify-center w-full py-1">
        {/* Efecto Liquid / Gooey Notch cuando una sub-sección está activa */}
        {hasActiveChild && (
          <div className="hidden lg:block absolute inset-y-0 left-2.5 -right-[1px] bg-[#f7f7f9] dark:bg-[#0d0d11] rounded-l-full z-10 transition-all duration-300">
            <span className="v18-notch-top absolute -top-[18px] right-0 w-[18px] h-[18px] pointer-events-none" />
            <span className="v18-notch-bottom absolute -bottom-[18px] right-0 w-[18px] h-[18px] pointer-events-none" />
          </div>
        )}

        <button
          onClick={() => {
            if (onQuickNav) onQuickNav();
          }}
          className={`relative z-20 w-11 h-11 flex items-center justify-center rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] cursor-pointer ${hasActiveChild
              ? 'bg-[#141418] dark:bg-white text-white dark:text-[#141418] shadow-[0_8px_20px_rgba(0,0,0,0.28)] scale-105'
              : 'text-zinc-400 hover:text-white hover:bg-white/10 hover:scale-110'
            }`}
        >
          <Icon className="w-5 h-5 stroke-[2.1]" />
        </button>

        {/* Submenú Flotante V18 con animación Spring */}
        <div className="absolute left-full top-1/2 -translate-y-1/2 pl-3.5 z-50 pointer-events-none opacity-0 -translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 group-hover:pointer-events-auto transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]">
          <div className="relative w-60 bg-[#141418]/95 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.45)] p-2.5">
            <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 bg-[#141418] border-l border-b border-white/10 rotate-45" />
            <div className="px-3 py-2 mb-1 border-b border-white/10 flex items-center justify-between text-xs font-extrabold text-white">
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-zinc-300" />
                <span className="tracking-wide">{label}</span>
              </div>
            </div>
            <div className="space-y-0.5 relative z-10">
              {children}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-1">
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-semibold transition-all duration-300 cursor-pointer ${hasActiveChild
            ? 'bg-white/12 text-white'
            : isOpen
              ? 'bg-white/6 text-zinc-200'
              : 'text-zinc-400 hover:bg-white/8 hover:text-white'
          }`}
      >
        <div className="flex items-center gap-3 truncate min-w-0">
          <Icon className={`w-5 h-5 shrink-0 ${isOpen || hasActiveChild ? 'text-white' : 'text-zinc-400'}`} />
          <span className="text-sm truncate">{label}</span>
        </div>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180 text-white' : 'text-zinc-500'}`}
        />
      </button>
      <div className={`grid transition-all duration-300 ease-in-out ${isOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <div className="ml-6 pl-3 border-l border-white/10 py-1 space-y-1">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

const SidebarSubItem = ({ label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full text-left rounded-xl text-xs font-semibold transition-all duration-200 py-2 px-3 flex items-center justify-between cursor-pointer ${active
        ? 'bg-white text-[#141418] shadow-sm font-bold'
        : 'text-zinc-400 hover:text-white hover:bg-white/10'
      }`}
  >
    <span className="truncate">{label}</span>
    {active && <span className="w-1.5 h-1.5 rounded-full bg-[#141418] shrink-0" />}
  </button>
);

const Dashboard = ({ onLogout, user }) => {
  const [activeModule, setActiveModule] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebar_v18_collapsed');
    return saved !== null ? saved === 'true' : true;
  });

  // Detección reactiva de vista móvil (< 1024px)
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1024;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    localStorage.setItem('sidebar_v18_collapsed', isCollapsed);
  }, [isCollapsed]);

  // En móvil (< 1024px), el drawer siempre es expandido, legible y táctil.
  // El modo cápsula (isCollapsed) es exclusivo para pantallas grandes (Desktop).
  const effectiveCollapsed = isMobile ? false : isCollapsed;
  const [openSections, setOpenSections] = useState({
    inventario: false,
    compras: false,
    ventas: false,
    reportes: false,
    administracion: false
  });
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  const [showNotifications, setShowNotifications] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [showReposicion, setShowReposicion] = useState(false);
  const [ordenCompraModoInicial, setOrdenCompraModoInicial] = useState('lista');
  const [stockAlerts, setStockAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(1);
  const [cotizacionParaVenta, setCotizacionParaVenta] = useState(null);

  const notifRef = useRef(null);
  const msgRef = useRef(null);
  const reposicionRef = useRef(null);
  const reposicion = useReposicion();

  // Cargar alertas de stock reales
  useEffect(() => {
    const cargarAlertas = async () => {
      try {
        const data = await ReporteService.getStockBajo();
        if (Array.isArray(data)) {
          setStockAlerts(data);
          setUnreadCount(data.length);
        }
      } catch (err) {
        console.error("Error al cargar alertas de inventario:", err);
      }
    };
    cargarAlertas();
    const interval = setInterval(cargarAlertas, 60000);
    return () => clearInterval(interval);
  }, []);

  // Cerrar menús al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (msgRef.current && !msgRef.current.contains(e.target)) {
        setShowMessages(false);
      }
      if (reposicionRef.current && !reposicionRef.current.contains(e.target)) {
        setShowReposicion(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const themeTransitionCountRef = useRef(0);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const handleToggleTheme = (e) => {
    const nextDark = !isDarkMode;
    const root = document.documentElement;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!document.startViewTransition || prefersReducedMotion) {
      setIsDarkMode(nextDark);
      root.classList.toggle('dark', nextDark);
      localStorage.setItem('theme', nextDark ? 'dark' : 'light');
      return;
    }

    const btn = e?.currentTarget;
    const r = btn ? btn.getBoundingClientRect() : null;
    const x = r ? r.left + r.width / 2 : window.innerWidth - 40;
    const y = r ? r.top + r.height / 2 : 40;
    const end = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    themeTransitionCountRef.current += 1;
    root.classList.add('theme-transitioning');

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        setIsDarkMode(nextDark);
      });
      root.classList.toggle('dark', nextDark);
      localStorage.setItem('theme', nextDark ? 'dark' : 'light');
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${end}px at ${x}px ${y}px)`
            ]
          },
          {
            duration: 450,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'forwards',
            pseudoElement: '::view-transition-new(root)'
          }
        );
      })
      .catch(() => {
        // Ignorar si una transición previa fue reemplazada por clics rápidos
      });

    transition.finished.finally(() => {
      themeTransitionCountRef.current = Math.max(0, themeTransitionCountRef.current - 1);
      if (themeTransitionCountRef.current === 0) {
        root.classList.remove('theme-transitioning');
      }
    });
  };

  const toggleSection = (section) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const handleNavClick = (module) => {
    setActiveModule(module);
    setIsSidebarOpen(false);
  };

  return (
    <div className="flex h-screen bg-[#f7f7f9] dark:bg-[#0d0d11] font-sans overflow-hidden transition-colors duration-300">

      {/* Overlay para Sidebar Móvil */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* 1. SIDEBAR HÍBRIDO V18 (CÁPSULA FLOTANTE EN ESCRITORIO + DRAWER TÁCTIL EN MÓVIL) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 ${effectiveCollapsed
            ? 'lg:w-[78px] lg:my-3 lg:ml-3.5 lg:h-[calc(100vh-24px)] lg:rounded-[38px]'
            : 'lg:w-72 lg:my-3 lg:ml-3.5 lg:h-[calc(100vh-24px)] lg:rounded-[30px]'
          } w-[84vw] max-w-[310px] lg:max-w-none bg-[#141418] dark:bg-[#11131A] flex flex-col justify-between v18-spring-transition transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } shadow-[0_20px_50px_rgba(0,0,0,0.4)] border-r border-white/10 lg:border lg:border-white/8 ${effectiveCollapsed ? 'lg:overflow-visible' : 'overflow-hidden'
          } rounded-r-3xl lg:rounded-[30px]`}
      >
        <div className={`flex flex-col h-full ${effectiveCollapsed ? 'lg:overflow-visible' : 'overflow-hidden'}`}>
          {/* Cabecera / Logo */}
          {effectiveCollapsed ? (
            <div className="pt-5 pb-3 flex items-center justify-center shrink-0">
              <button
                onClick={() => setIsCollapsed(false)}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white text-white hover:text-[#141418] flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 group relative cursor-pointer shadow-inner"
                title="Expandir menú lateral"
              >
                <Settings className="w-5 h-5 stroke-[2.2]" />
                <div className="absolute left-full pl-3.5 top-1/2 -translate-y-1/2 z-50 pointer-events-none opacity-0 -translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]">
                  <div className="relative px-3.5 py-1.5 bg-[#141418] text-white text-xs font-bold rounded-full shadow-2xl border border-white/10 whitespace-nowrap">
                    <span className="-left-1 absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-[#141418] border-l border-b border-white/10 rotate-45" />
                    <span className="relative z-10">{EMPRESA_DEMO.nombreComercial} (Expandir)</span>
                  </div>
                </div>
              </button>
            </div>
          ) : (
            <div className="h-20 flex items-center justify-between px-5 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3 overflow-hidden min-w-0">
                <div className="w-10 h-10 rounded-full bg-white text-[#141418] flex items-center justify-center shrink-0 shadow-md">
                  <Settings className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-extrabold text-base leading-tight text-white tracking-tight truncate">
                    {EMPRESA_DEMO.nombreComercial}
                  </h2>
                  <p className="text-zinc-400 text-[11px] font-medium truncate">Gestión Empresarial</p>
                </div>
              </div>

              {/* Botón para pasar a Modo Cápsula Compacta */}
              <button
                onClick={() => setIsCollapsed(true)}
                className="hidden lg:flex items-center justify-center w-9 h-9 text-zinc-400 hover:text-white bg-white/8 hover:bg-white/15 rounded-full transition-all shrink-0 cursor-pointer"
                title="Modo cápsula compacta"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>

              {/* Botón Móvil para cerrar drawer (Grande y táctil) */}
              <button
                onClick={() => setIsSidebarOpen(false)}
                className="lg:hidden p-2 text-zinc-300 hover:text-white bg-white/10 hover:bg-white/20 rounded-full transition-all shrink-0 active:scale-95 cursor-pointer"
                title="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Menú Principal */}
          <div
            className={`flex-1 flex flex-col ${effectiveCollapsed
                ? 'lg:overflow-visible overflow-y-auto justify-center py-2 space-y-1'
                : 'overflow-y-auto px-3.5 py-4 space-y-1'
              } custom-scrollbar`}
          >
            <SidebarItem
              icon={LayoutDashboard}
              label="Dashboard"
              active={activeModule === 'dashboard'}
              onClick={() => handleNavClick('dashboard')}
              isCollapsed={effectiveCollapsed}
            />

            <SidebarAccordion
              icon={Package}
              label="Inventario"
              isOpen={openSections.inventario}
              onToggle={() => toggleSection('inventario')}
              isCollapsed={effectiveCollapsed}
              hasActiveChild={['productos', 'tablas_costeo', 'conteo_rapido', 'categorias', 'marcas', 'presentaciones', 'atributos', 'ajustes_inventario'].includes(activeModule)}
              onQuickNav={() => handleNavClick('productos')}
            >
              <SidebarSubItem label="Productos" active={activeModule === 'productos'} onClick={() => handleNavClick('productos')} />
              <SidebarSubItem label="Tablas de Precios" active={activeModule === 'tablas_costeo'} onClick={() => handleNavClick('tablas_costeo')} />
              <SidebarSubItem label="Conteo Rápido / Stock" active={activeModule === 'conteo_rapido'} onClick={() => handleNavClick('conteo_rapido')} />
              <SidebarSubItem label="Categorías" active={activeModule === 'categorias'} onClick={() => handleNavClick('categorias')} />
              <SidebarSubItem label="Marcas" active={activeModule === 'marcas'} onClick={() => handleNavClick('marcas')} />
              <SidebarSubItem label="Presentaciones" active={activeModule === 'presentaciones'} onClick={() => handleNavClick('presentaciones')} />
              <SidebarSubItem label="Atributos" active={activeModule === 'atributos'} onClick={() => handleNavClick('atributos')} />
              <SidebarSubItem label="Ajustes de Inventario" active={activeModule === 'ajustes_inventario'} onClick={() => handleNavClick('ajustes_inventario')} />
            </SidebarAccordion>

            <SidebarAccordion
              icon={Truck}
              label="Compras"
              isOpen={openSections.compras}
              onToggle={() => toggleSection('compras')}
              isCollapsed={effectiveCollapsed}
              hasActiveChild={['nueva_compra', 'historial_compras', 'proveedores', 'ordenes_compra'].includes(activeModule)}
              onQuickNav={() => handleNavClick('historial_compras')}
            >
              <SidebarSubItem label="Nueva Compra" active={activeModule === 'nueva_compra'} onClick={() => handleNavClick('nueva_compra')} />
              <SidebarSubItem label="Historial de Compras" active={activeModule === 'historial_compras'} onClick={() => handleNavClick('historial_compras')} />
              <SidebarSubItem label="Proveedores" active={activeModule === 'proveedores'} onClick={() => handleNavClick('proveedores')} />
              <SidebarSubItem label="Pedidos de Compra" active={activeModule === 'ordenes_compra'} onClick={() => handleNavClick('ordenes_compra')} />
            </SidebarAccordion>

            <SidebarAccordion
              icon={ShoppingCart}
              label="Ventas"
              isOpen={openSections.ventas}
              onToggle={() => toggleSection('ventas')}
              isCollapsed={effectiveCollapsed}
              hasActiveChild={['ventas', 'historial_ventas', 'notas_credito', 'cuentas_cobrar', 'clientes', 'cotizaciones'].includes(activeModule)}
              onQuickNav={() => handleNavClick('ventas')}
            >
              <SidebarSubItem label="Nueva Venta" active={activeModule === 'ventas'} onClick={() => handleNavClick('ventas')} />
              <SidebarSubItem label="Historial de Ventas" active={activeModule === 'historial_ventas'} onClick={() => handleNavClick('historial_ventas')} />
              <SidebarSubItem label="Notas de Crédito" active={activeModule === 'notas_credito'} onClick={() => handleNavClick('notas_credito')} />
              <SidebarSubItem label="Cuentas por Cobrar" active={activeModule === 'cuentas_cobrar'} onClick={() => handleNavClick('cuentas_cobrar')} />
              <SidebarSubItem label="Clientes" active={activeModule === 'clientes'} onClick={() => handleNavClick('clientes')} />
              <SidebarSubItem label="Cotizaciones" active={activeModule === 'cotizaciones'} onClick={() => handleNavClick('cotizaciones')} />
            </SidebarAccordion>

            <SidebarAccordion
              icon={BarChart2}
              label="Reportes"
              isOpen={openSections.reportes}
              onToggle={() => toggleSection('reportes')}
              isCollapsed={effectiveCollapsed}
              hasActiveChild={['rep_inventario', 'rep_compras', 'rep_ventas', 'rep_kardex', 'rep_mas_vendidos', 'rep_stock_bajo'].includes(activeModule)}
              onQuickNav={() => handleNavClick('rep_ventas')}
            >
              <SidebarSubItem label="Inventario" active={activeModule === 'rep_inventario'} onClick={() => handleNavClick('rep_inventario')} />
              <SidebarSubItem label="Compras" active={activeModule === 'rep_compras'} onClick={() => handleNavClick('rep_compras')} />
              <SidebarSubItem label="Ventas" active={activeModule === 'rep_ventas'} onClick={() => handleNavClick('rep_ventas')} />
              <SidebarSubItem label="Kardex" active={activeModule === 'rep_kardex'} onClick={() => handleNavClick('rep_kardex')} />
              <SidebarSubItem label="Productos más vendidos" active={activeModule === 'rep_mas_vendidos'} onClick={() => handleNavClick('rep_mas_vendidos')} />
              <SidebarSubItem label="Stock Bajo" active={activeModule === 'rep_stock_bajo'} onClick={() => handleNavClick('rep_stock_bajo')} />
            </SidebarAccordion>

            <SidebarItem
              icon={Wallet}
              label="Caja Diaria"
              active={activeModule === 'caja'}
              onClick={() => handleNavClick('caja')}
              isCollapsed={effectiveCollapsed}
            />

            <SidebarAccordion
              icon={Shield}
              label="Administración"
              isOpen={openSections.administracion}
              onToggle={() => toggleSection('administracion')}
              isCollapsed={effectiveCollapsed}
              hasActiveChild={['usuarios', 'empresa', 'configuracion'].includes(activeModule)}
              onQuickNav={() => handleNavClick('empresa')}
            >
              <SidebarSubItem label="Usuarios" active={activeModule === 'usuarios'} onClick={() => handleNavClick('usuarios')} />
              <SidebarSubItem label="Empresa" active={activeModule === 'empresa'} onClick={() => handleNavClick('empresa')} />
              <SidebarSubItem label="Configuración" active={activeModule === 'configuracion'} onClick={() => handleNavClick('configuracion')} />
            </SidebarAccordion>
          </div>

          {/* Menú Inferior (Avatar y Cerrar Sesión) */}
          {effectiveCollapsed ? (
            <div className="pb-5 pt-2 shrink-0 flex flex-col items-center gap-2.5">
              <div className="relative group">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-900 text-white flex items-center justify-center font-bold text-xs border border-white/15 cursor-pointer hover:scale-105 transition-transform shadow-md">
                  {user?.username ? user.username.substring(0, 2).toUpperCase() : 'AD'}
                </div>
                <div className="absolute left-full pl-3.5 bottom-0 z-50 pointer-events-none opacity-0 -translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]">
                  <div className="px-3.5 py-2 bg-[#141418] border border-white/10 text-white rounded-2xl shadow-2xl whitespace-nowrap">
                    <p className="font-bold text-xs text-white">
                      {user?.nombres ? `${user.nombres} ${user.apellidos || ''}` : 'Administrador'}
                    </p>
                    <p className="text-zinc-400 text-[10px]">{user?.rol || 'Admin'}</p>
                  </div>
                </div>
              </div>
              <button
                onClick={onLogout}
                title="Cerrar sesión"
                className="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-white/10 rounded-full transition-all group relative cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <div className="absolute left-full pl-3.5 top-1/2 -translate-y-1/2 z-50 pointer-events-none opacity-0 -translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]">
                  <div className="px-3 py-1 bg-[#141418] border border-rose-500/30 text-rose-300 text-xs font-bold rounded-full shadow-xl whitespace-nowrap">
                    Cerrar sesión
                  </div>
                </div>
              </button>
            </div>
          ) : (
            <div className="p-3.5 border-t border-white/10 shrink-0">
              <div className="flex items-center gap-3 bg-white/6 hover:bg-white/10 p-2.5 rounded-2xl transition-colors border border-white/8">
                <div className="w-9 h-9 rounded-full bg-white text-[#141418] flex items-center justify-center font-extrabold text-xs shrink-0">
                  {user?.username ? user.username.substring(0, 2).toUpperCase() : 'AD'}
                </div>
                <div className="flex-1 overflow-hidden min-w-0">
                  <p className="font-bold text-xs text-white truncate">
                    {user?.nombres ? `${user.nombres} ${user.apellidos || ''}` : 'Administrador'}
                  </p>
                  <p className="text-zinc-400 text-[11px] truncate">{user?.rol || 'Admin'}</p>
                </div>
                <button
                  onClick={onLogout}
                  title="Cerrar sesión"
                  className="p-1.5 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-zinc-400 hover:text-rose-400 shrink-0 transition-colors" />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative w-full">

        {/* 2. TOP NAVBAR (Cabecera) */}
        <header className="h-16 lg:h-20 bg-[#f7f7f9]/85 dark:bg-[#0d0d11]/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between px-4 lg:px-8 shrink-0 z-30 transition-colors duration-300">
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Botón Móvil */}
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
              title="Abrir menú"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="lg:hidden flex items-center gap-2">
              <span className="font-black text-sm text-slate-800 dark:text-white tracking-tight">{EMPRESA_DEMO.nombreComercial}</span>
            </div>

            {/* Botón Desktop para Alternar Modo Cápsula / Expandido */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden lg:flex items-center gap-2 px-4 py-2 text-[#141418] dark:text-slate-200 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-full transition-all border border-slate-200/90 dark:border-slate-700 text-xs font-bold shadow-2xs cursor-pointer"
              title={isCollapsed ? "Expandir menú lateral" : "Modo cápsula compacta"}
            >
              {isCollapsed ? (
                <>
                  <PanelLeftOpen className="w-4 h-4 text-[#141418] dark:text-slate-200" />
                  <span className="hidden xl:inline font-bold">Expandir menú</span>
                </>
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span className="hidden xl:inline font-semibold">Modo cápsula</span>
                </>
              )}
            </button>

            {/* Botón Rápido Nueva Venta (En todas las vistas excepto Dashboard) */}
            {activeModule !== 'dashboard' && activeModule !== 'ventas' && (
              <button
                onClick={() => handleNavClick('ventas')}
                className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 bg-[#141418] hover:bg-zinc-800 dark:bg-[#9ae600] dark:hover:bg-[#b3f000] text-white dark:text-[#141418] font-bold rounded-full text-xs transition-all shadow-[0_4px_12px_rgba(20,20,24,0.18)] active:scale-95 cursor-pointer ml-1 animate-in fade-in duration-200"
                title="Acceso rápido: Nueva Venta / POS"
              >
                <span>Nueva Venta</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 ml-4">
            {/* Toggle Modo Oscuro / Claro */}
            <button
              onClick={handleToggleTheme}
              className="w-10 h-10 flex items-center justify-center text-slate-500 dark:text-amber-300 bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 hover:text-[#141418] border border-slate-200/70 dark:border-slate-700 rounded-full transition-all shadow-2xs cursor-pointer"
              title={isDarkMode ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
            >
              {isDarkMode ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>

            {/* Centro de Mensajes */}
            <div className="relative" ref={msgRef}>
              <button
                onClick={() => {
                  setShowMessages(prev => !prev);
                  setShowNotifications(false);
                }}
                className={`w-10 h-10 flex items-center justify-center rounded-full border transition-all relative shadow-2xs cursor-pointer ${showMessages
                  ? 'bg-[#141418] text-white border-[#141418] dark:bg-white dark:text-[#141418]'
                  : 'bg-white/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 border-slate-200/70 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 hover:text-[#141418]'
                  }`}
                title="Mensajes y Comunicaciones"
              >
                <Mail className="w-4.5 h-4.5" />
                {unreadMsgCount > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 bg-blue-600 rounded-full ring-2 ring-white dark:ring-slate-900"></span>
                )}
              </button>

              {showMessages && (
                <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-white text-sm">Centro de Mensajes</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Comunicaciones y SUNAT</p>
                      </div>
                    </div>
                    {unreadMsgCount > 0 && (
                      <button
                        onClick={() => setUnreadMsgCount(0)}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium flex items-center gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Leídos
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-80 overflow-y-auto custom-scrollbar">
                    {/* Item 1: Facturación SUNAT */}
                    <div
                      onClick={() => {
                        handleNavClick('configuracion');
                        setShowMessages(false);
                      }}
                      className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex gap-3 group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Send className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Facturación & Correo SUNAT</p>
                          <span className="text-[10px] text-slate-400">Activo</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          Servicio de envío por WebService y credenciales de correo electrónico configuradas.
                        </p>
                      </div>
                    </div>

                    {/* Item 2: Cuentas por Cobrar */}
                    <div
                      onClick={() => {
                        handleNavClick('cuentas_cobrar');
                        setShowMessages(false);
                      }}
                      className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex gap-3 group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Avisos de Cobranza</p>
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Revisar</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          Gestiona los saldos pendientes y límites de crédito de clientes.
                        </p>
                      </div>
                    </div>

                    {/* Item 3: Cotizaciones */}
                    <div
                      onClick={() => {
                        handleNavClick('cotizaciones');
                        setShowMessages(false);
                      }}
                      className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex gap-3 group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Cotizaciones Pendientes</p>
                          <span className="text-[10px] text-slate-400">Módulo</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          Revisa y convierte cotizaciones en ventas o facturas.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 text-center">
                    <button
                      onClick={() => {
                        handleNavClick('configuracion');
                        setShowMessages(false);
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center justify-center gap-1.5 w-full"
                    >
                      <span>Configuración de Mensajería & SUNAT</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Centro de Notificaciones */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setShowNotifications(prev => !prev);
                  setShowMessages(false);
                }}
                className={`w-10 h-10 flex items-center justify-center rounded-full border transition-all relative shadow-2xs cursor-pointer ${showNotifications
                  ? 'bg-[#141418] text-white border-[#141418] dark:bg-white dark:text-[#141418]'
                  : 'bg-white/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 border-slate-200/70 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 hover:text-[#141418]'
                  }`}
                title="Centro de Alertas y Notificaciones"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 ring-2 ring-white dark:ring-slate-900"></span>
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-white text-sm">Notificaciones</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {stockAlerts.length} {stockAlerts.length === 1 ? 'alerta activa' : 'alertas activas'}
                        </p>
                      </div>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => setUnreadCount(0)}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium flex items-center gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Marcar leídas
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-80 overflow-y-auto custom-scrollbar">
                    {stockAlerts.length > 0 ? (
                      stockAlerts.slice(0, 6).map((item, idx) => {
                        const isCritico = item.stockActual === 0;
                        return (
                          <div
                            key={item.id || idx}
                            onClick={() => {
                              handleNavClick('rep_stock_bajo');
                              setShowNotifications(false);
                            }}
                            className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex gap-3 group"
                          >
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${isCritico
                              ? 'bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400'
                              : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'
                              }`}>
                              {isCritico ? <AlertTriangle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-0.5">
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                  {item.nombre || item.productoNombre || 'Producto'}
                                </p>
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isCritico
                                  ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300'
                                  : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                  }`}>
                                  {isCritico ? 'Agotado' : 'Bajo Stock'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Stock actual: <strong className="text-slate-700 dark:text-slate-300">{item.stockActual}</strong> {item.unidadMedida || 'und'} (Mín: {item.stockMinimo || 5})
                              </p>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-6 text-center text-slate-400">
                        <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto mb-2">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">¡Todo en orden!</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">No hay productos en nivel crítico de inventario.</p>
                      </div>
                    )}

                    <div className="p-3.5 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Info className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Kardex y Base de Datos</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Sincronizado correctamente</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 text-center">
                    <button
                      onClick={() => {
                        handleNavClick('rep_stock_bajo');
                        setShowNotifications(false);
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center justify-center gap-1.5 w-full"
                    >
                      <span>Ver Reporte Completo de Stock</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Widget Bolsa de Reposición para Compras */}
            <div className="relative" ref={reposicionRef}>
              <button
                onClick={() => {
                  setShowReposicion(prev => !prev);
                  setShowNotifications(false);
                  setShowMessages(false);
                }}
                className={`w-10 h-10 flex items-center justify-center rounded-full border transition-all relative shadow-2xs cursor-pointer ${showReposicion
                  ? 'bg-[#141418] text-white border-[#141418] dark:bg-white dark:text-[#141418]'
                  : 'bg-white/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 border-slate-200/70 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 hover:text-[#141418]'
                  }`}
                title="Bolsa de Reposición (Borrador para Pedidos de Compra)"
              >
                <ShoppingBag className="w-4.5 h-4.5" />
                {reposicion.totalProductos > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-blue-600 text-white text-[11px] font-black shadow-md shadow-blue-500/30 ring-2 ring-white dark:ring-slate-900 animate-in zoom-in-75 duration-200">
                    {reposicion.totalProductos}
                  </span>
                )}
              </button>

              {showReposicion && (
                <div className="absolute right-0 mt-3 w-84 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-white text-sm">Bolsa de Reposición</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {reposicion.totalProductos} {reposicion.totalProductos === 1 ? 'producto' : 'productos'} ({reposicion.totalUnidades} unds a pedir)
                        </p>
                      </div>
                    </div>
                    {reposicion.totalProductos > 0 && (
                      <button
                        onClick={() => reposicion.limpiar()}
                        className="text-xs text-rose-500 hover:text-rose-600 hover:underline font-medium flex items-center gap-1"
                        title="Vaciar lista de reposición"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Vaciar
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-80 overflow-y-auto custom-scrollbar">
                    {reposicion.items.length > 0 ? (
                      reposicion.items.map((item) => {
                        const cant = Number(item.cantidad) || 1;
                        const costo = Number(item.costoUnitario) || 0;
                        const sub = cant * costo;
                        const id = item.productoId || item.id;

                        return (
                          <div key={id} className="p-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors flex items-center gap-3">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                {item.nombre}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                                {item.codigo && <span className="font-mono text-[10px]">{item.codigo}</span>}
                                <span>Stock: <strong className="text-amber-500 font-mono">{item.stockActual}</strong></span>
                                {item.deficit > 0 && <span className="text-rose-500 font-bold">Faltan: {item.deficit}</span>}
                              </div>
                              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-1">
                                S/ {costo.toFixed(2)} c/u &bull; Subtotal: <strong className="text-slate-900 dark:text-white">S/ {sub.toFixed(2)}</strong>
                              </p>
                            </div>

                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
                              <button
                                onClick={() => reposicion.actualizarCantidad(id, cant - 1)}
                                className="w-5 h-5 flex items-center justify-center rounded bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-200 text-xs font-bold transition-colors"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="1"
                                value={cant}
                                onChange={(e) => reposicion.actualizarCantidad(id, parseInt(e.target.value) || 1)}
                                className="w-10 text-center bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none"
                              />
                              <button
                                onClick={() => reposicion.actualizarCantidad(id, cant + 1)}
                                className="w-5 h-5 flex items-center justify-center rounded bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-200 text-xs font-bold transition-colors"
                              >
                                +
                              </button>
                            </div>

                            <button
                              onClick={() => reposicion.removerItem(id)}
                              className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              title="Quitar de la lista"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-8 text-center text-slate-400">
                        <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-500 flex items-center justify-center mx-auto mb-2.5">
                          <ShoppingBag className="w-6 h-6" />
                        </div>
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Bolsa vacía</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                          Añade productos desde el reporte de stock bajo para consolidar tu solicitud en un pedido de compra.
                        </p>
                        <button
                          onClick={() => {
                            handleNavClick('rep_stock_bajo');
                            setShowReposicion(false);
                          }}
                          className="mt-3.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                        >
                          Ir a Stock Bajo
                        </button>
                      </div>
                    )}
                  </div>

                  {reposicion.items.length > 0 && (
                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Inversión Estimada:</span>
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white font-mono">
                          S/ {reposicion.totalInversion.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setOrdenCompraModoInicial('nueva');
                          handleNavClick('ordenes_compra');
                          setShowReposicion(false);
                        }}
                        className="w-full py-2.5 px-4 bg-[#141418] hover:bg-zinc-800 dark:bg-[#9ae600] dark:hover:bg-[#b3f000] text-white dark:text-[#141418] rounded-full text-xs font-bold shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                      >
                        <span>Generar Pedido de Compra</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pl-4 border-l border-slate-200 dark:border-slate-700 ml-1">
              <div className="hidden md:block text-right">
                <p className="font-bold text-[#141418] dark:text-slate-100 text-sm leading-tight">{user?.nombres ? `${user.nombres} ${user.apellidos || ''}` : 'Administrador Demo'}</p>
                <p className="text-slate-500 dark:text-slate-400 text-[11px] font-medium uppercase tracking-wider">{user?.rol || 'Administrador'}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#141418] dark:bg-[#9ae600] flex items-center justify-center text-white dark:text-[#141418] text-xs font-extrabold shadow-md ring-2 ring-blue-200/80 dark:ring-blue-500/30 cursor-pointer hover:scale-105 transition-all">
                {user?.nombres ? user.nombres.substring(0, 1).toUpperCase() + (user.apellidos ? user.apellidos.substring(0, 1).toUpperCase() : '') : 'AD'}
              </div>
            </div>
          </div>
        </header>

        {/* 3. CONTENIDO PRINCIPAL CON TRANSICIÓN V18 */}
        <div key={activeModule} className={`flex-1 overflow-auto bg-transparent relative v18-page-transition ${activeModule !== 'ventas' ? 'pb-20 lg:pb-0' : ''}`}>
          {activeModule === 'productos' && <ProductosView onOpenTablasCosteo={() => handleNavClick('tablas_costeo')} />}
          {activeModule === 'tablas_costeo' && <TablasCosteoScreen />}
          {activeModule === 'categorias' && (
            <div className="flex-1 overflow-auto p-4 md:p-8">
              <div className="mb-6">
                <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Categorías</h1>
              </div>
              <div className="-mx-4 md:-mx-8 -mt-2"><CategoriaList /></div>
            </div>
          )}
          {activeModule === 'marcas' && (
            <div className="flex-1 overflow-auto p-4 md:p-8">
              <div className="mb-6">
                <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Marcas</h1>
              </div>
              <div className="-mx-4 md:-mx-8 -mt-2"><MarcaList /></div>
            </div>
          )}
          {activeModule === 'presentaciones' && (
            <div className="flex-1 overflow-auto h-full">
              <UnidadList />
            </div>
          )}
          {activeModule === 'atributos' && (
            <div className="flex-1 overflow-auto p-4 md:p-8">
              <div className="mb-6">
                <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Atributos</h1>
              </div>
              <div className="-mx-4 md:-mx-8 -mt-2"><AtributoList /></div>
            </div>
          )}
          {activeModule === 'ajustes_inventario' && <AjusteInventarioScreen />}
          {activeModule === 'conteo_rapido' && <ConteoRapidoScreen />}
          {activeModule === 'ventas' && (
            <POSScreen
              onBack={() => {
                setCotizacionParaVenta(null);
                setActiveModule('historial_ventas');
              }}
              cotizacionInicial={cotizacionParaVenta}
              onClearCotizacionInicial={() => setCotizacionParaVenta(null)}
            />
          )}
          {activeModule === 'historial_ventas' && <VentasView onNuevaVenta={() => setActiveModule('ventas')} />}

          {activeModule === 'notas_credito' && (
            <NotasCreditoScreen />
          )}
          {activeModule === 'cuentas_cobrar' && <CuentasPorCobrar />}
          {activeModule === 'clientes' && <ClienteList />}
          {activeModule === 'cotizaciones' && (
            <CotizacionesModule
              onFacturarCotizacion={(cot) => {
                setCotizacionParaVenta(cot);
                setActiveModule('ventas');
              }}
            />
          )}
          {activeModule === 'ordenes_compra' && (
            <OrdenesCompraModule
              vistaInicial={ordenCompraModoInicial}
              onResetVistaInicial={() => setOrdenCompraModoInicial('lista')}
            />
          )}
          {activeModule === 'proveedores' && <ProveedorList />}
          {activeModule === 'historial_compras' && <HistorialCompras />}
          {activeModule === 'nueva_compra' && <NuevaCompra />}
          {activeModule === 'configuracion' && <ConfiguracionSunatScreen />}
          {activeModule === 'caja' && <CajaDiaria />}

          {/* Reportes */}
          {activeModule === 'rep_inventario' && <ReporteInventario />}
          {activeModule === 'rep_compras' && <ReporteCompras />}
          {activeModule === 'rep_ventas' && <ReporteVentas />}
          {activeModule === 'rep_kardex' && <ReporteKardex />}
          {activeModule === 'rep_mas_vendidos' && <ReporteMasVendidos />}
          {activeModule === 'rep_stock_bajo' && (
            <ReporteStockBajo
              onIrAOrdenCompra={() => {
                setOrdenCompraModoInicial('nueva');
                handleNavClick('ordenes_compra');
              }}
            />
          )}

          {activeModule === 'usuarios' && <UsuariosScreen />}
          {activeModule === 'empresa' && <EmpresaScreen />}

          {activeModule === 'dashboard' && <DashboardContent setActiveModule={handleNavClick} />}
        </div>

        {/* Barra de Navegación Rápida Inferior Móvil (Mobile Bottom Bar) */}
        {activeModule !== 'ventas' && (
          <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#11131A]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 px-2 py-1.5 flex items-center justify-around shadow-[0_-8px_25px_rgba(0,0,0,0.12)] dark:shadow-[0_-8px_25px_rgba(0,0,0,0.5)]">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all cursor-pointer ${activeModule === 'dashboard'
                  ? 'text-blue-600 dark:text-white font-bold bg-blue-50 dark:bg-white/15'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="text-[10px]">Inicio</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('ventas')}
              className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all cursor-pointer ${activeModule === 'ventas'
                  ? 'text-blue-600 dark:text-white font-bold bg-blue-50 dark:bg-white/15'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
            >
              <ShoppingCart className="w-5 h-5" />
              <span className="text-[10px]">Ventas</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('productos')}
              className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all cursor-pointer ${activeModule === 'productos'
                  ? 'text-blue-600 dark:text-white font-bold bg-blue-50 dark:bg-white/15'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
            >
              <Package className="w-5 h-5" />
              <span className="text-[10px]">Stock</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('caja')}
              className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all cursor-pointer ${activeModule === 'caja'
                  ? 'text-blue-600 dark:text-white font-bold bg-blue-50 dark:bg-white/15'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
            >
              <Wallet className="w-5 h-5" />
              <span className="text-[10px]">Caja</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px]">Menú</span>
            </button>
          </nav>
        )}


      </main>
    </div>
  );
};

export default Dashboard;

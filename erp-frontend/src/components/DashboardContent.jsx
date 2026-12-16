import React, { useState, useEffect } from 'react';
import { TrendingUp, AlertCircle, Truck, Users, ClipboardList, ArrowUpRight, Wallet, ArrowRight, Loader2 } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import ReporteService from '../services/ReporteService';
import { getPagedVentas } from '../services/VentaService';
import { getProductosActivos } from '../services/ProductoService';

const NEON = '#9AE600';

const CountUp = ({ end, duration = 1500, prefix = '', suffix = '', decimals = 0 }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTimestamp = null;
    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 4);
      setCount(easeProgress * end);

      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        setCount(end);
      }
    };
    window.requestAnimationFrame(step);
  }, [end, duration]);

  return <>{prefix}{count.toFixed(decimals)}{suffix}</>;
};

const DashboardContent = ({ setActiveModule }) => {
  const [data, setData] = useState({
    ventasDia: 0,
    ventasPendientes: 0,
    ventasTotalEmitidas: 0,
    productosBajoStock: 0,
    totalProductos: 0,
    comprasPendientes: 0,
    clientesAtendidos: 0,
    ventasRecientes: [],
    chartData: [],
    chartDataMes: [],
    inventoryData: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const hoy = new Date().toISOString().split('T')[0];

        const [resVentas, stockBajo, pagedVentas, productos, rendimiento] = await Promise.all([
          ReporteService.getResumenVentas(hoy, hoy),
          ReporteService.getStockBajo(),
          getPagedVentas(0, 5),
          getProductosActivos().catch(() => []),
          ReporteService.getRendimientoVentas().catch(() => null)
        ]);

        const ventasRecientes = pagedVentas.data?.content || pagedVentas.content || [];
        const chartDataSemana = rendimiento?.semana || [];
        const ventasMes = rendimiento?.mes || [];
        const chartDataMes = Array.from({ length: Math.max(4, ventasMes.length) }, (_, index) => {
          const name = `Sem ${index + 1}`;
          return ventasMes.find(semana => semana.name === name) || { name, ventas: 0 };
        });
        const critico = stockBajo.filter(p => p.stockActual === 0).length;
        const precaucion = stockBajo.filter(p => p.stockActual > 0).length;
        const optimo = Math.max(0, productos.length - critico - precaucion);

        const inventoryData = [
          { name: 'Crítico (0 stock)', value: critico, color: '#f43f5e' },
          { name: 'Bajo Stock', value: precaucion, color: '#f59e0b' },
          { name: 'Óptimo', value: optimo, color: NEON }
        ];

        setData({
          ventasDia: resVentas?.montoPagado || 0,
          ventasPendientes: resVentas?.montoPendiente || 0,
          ventasTotalEmitidas: resVentas?.montoTotal || 0,
          productosBajoStock: stockBajo?.length || 0,
          totalProductos: productos.length || 0,
          comprasPendientes: 0,
          clientesAtendidos: resVentas?.cantidadTransacciones || 0,
          ventasRecientes,
          chartData: chartDataSemana,
          chartDataMes: chartDataMes,
          inventoryData
        });
      } catch (error) {
        console.error("Error loading dashboard data", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center h-full min-h-[500px]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-[#141418] dark:text-blue-400" />
          <p className="text-slate-500 dark:text-slate-400 font-medium">Cargando métricas...</p>
        </div>
      </div>
    );
  }

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#141418] text-white text-xs rounded-2xl py-2.5 px-3.5 shadow-2xl border border-white/10">
          <p className="font-semibold text-zinc-400 mb-0.5">{label}</p>
          <p className="text-white font-extrabold text-sm">
            S/ {payload[0].value.toFixed(2)}
          </p>
        </div>
      );
    }
    return null;
  };

  const InventoryTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const itemData = payload[0].payload;
      return (
        <div className="bg-[#141418] text-white text-xs rounded-2xl py-2 px-3.5 shadow-2xl border border-white/10 flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: itemData.color }}></div>
          <span className="font-medium text-zinc-300">{itemData.name}:</span>
          <span className="font-bold text-white">{itemData.value} productos</span>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 w-full mx-auto h-full flex flex-col overflow-hidden">
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-6 shrink-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#141418] dark:text-slate-100 tracking-tight">
            Panel Principal
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveModule('rep_ventas')}
            className="px-5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 text-[#141418] dark:text-slate-200 font-bold rounded-full text-sm hover:bg-slate-100 dark:hover:bg-slate-700 transition-all shadow-2xs hover:shadow-sm cursor-pointer"
          >
            Reportes
          </button>
          <button
            onClick={() => setActiveModule('ventas')}
            className="px-6 py-2.5 bg-[#141418] hover:bg-zinc-800 dark:bg-[#9ae600] dark:hover:bg-[#b3f000] text-white dark:text-[#141418] font-bold rounded-full text-sm transition-all shadow-[0_8px_20px_rgba(20,20,24,0.22)] active:scale-95 flex items-center gap-2 cursor-pointer"
          >
            <span>Nueva Venta</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tarjetas de Resumen Bento V18 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6 shrink-0">
        {/* Tarjeta Hero: Obsidian Carbon + Editorial Lavender Glow */}
        <div className="bg-[#141418] dark:bg-[#16161d] rounded-[28px] p-5.5 text-white shadow-[0_18px_40px_rgba(20,20,24,0.18)] border border-white/8 relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="absolute -right-10 -top-10 w-44 h-44 bg-blue-500/25 rounded-full blur-2xl group-hover:scale-125 transition-transform duration-700"></div>
          <div className="absolute -left-10 -bottom-10 w-32 h-32 bg-blue-400/15 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>

          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="flex justify-between items-start mb-3">
              <div>
                <h3 className="text-zinc-200 font-semibold text-sm">Ingresos de Hoy</h3>
              </div>
              <div className="w-10 h-10 bg-white/10 border border-white/10 rounded-full flex items-center justify-center backdrop-blur-md">
                <Wallet className="w-4.5 h-4.5 text-blue-300" />
              </div>
            </div>
            <div>
              <div className="text-4xl font-extrabold tracking-tight mb-3 text-white">
                <CountUp end={data.ventasDia} prefix="S/ " decimals={2} duration={2000} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold bg-blue-500/20 text-blue-200 border border-blue-400/25 w-fit px-3 py-1 rounded-full backdrop-blur-md">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-300" /> +12% vs ayer
                </div>
                {data.ventasPendientes > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveModule('cuentas_cobrar');
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold bg-amber-400 text-amber-950 px-2.5 py-1 rounded-full shadow-xs hover:bg-amber-300 transition-all cursor-pointer"
                    title="Ver cartera por cobrar en Cuentas por Cobrar"
                  >
                    <span>+ S/ {data.ventasPendientes.toFixed(2)} por cobrar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div
          onClick={() => setActiveModule('rep_stock_bajo')}
          className="cursor-pointer bg-white dark:bg-slate-900 rounded-[28px] p-5.5 border border-slate-200/70 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col justify-between hover:border-amber-300 dark:hover:border-amber-700 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group"
        >
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-slate-500 dark:text-slate-400 font-semibold text-sm">Bajo Stock</h3>
            <div className="w-10 h-10 bg-amber-50 dark:bg-amber-500/20 rounded-full flex items-center justify-center text-amber-600 group-hover:bg-amber-100 dark:group-hover:bg-amber-500/30 group-hover:rotate-12 transition-all">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-[#141418] dark:text-slate-100 mb-2">
              <CountUp end={data.productosBajoStock} duration={1500} />
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 bg-amber-50 dark:bg-amber-500/10 w-fit px-2.5 py-1 rounded-full">
              Revisar catálogo
            </div>
          </div>
        </div>

        <div
          onClick={() => setActiveModule('compras')}
          className="cursor-pointer bg-white dark:bg-slate-900 rounded-[28px] p-5.5 border border-slate-200/70 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col justify-between hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group"
        >
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-slate-500 dark:text-slate-400 font-semibold text-sm">Compras en Ruta</h3>
            <div className="w-10 h-10 bg-blue-50 dark:bg-blue-500/20 rounded-full flex items-center justify-center text-blue-600 group-hover:bg-blue-100 dark:group-hover:bg-blue-500/30 group-hover:-translate-x-1 transition-all">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-[#141418] dark:text-slate-100 mb-2">
              <CountUp end={data.comprasPendientes} duration={1500} />
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 w-fit px-2.5 py-1 rounded-full">
              Pendientes
            </div>
          </div>
        </div>

        <div
          onClick={() => setActiveModule('clientes')}
          className="cursor-pointer bg-white dark:bg-slate-900 rounded-[28px] p-5.5 border border-slate-200/70 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group"
        >
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-slate-500 dark:text-slate-400 font-semibold text-sm">Clientes Atendidos</h3>
            <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-600 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-500/30 group-hover:scale-110 transition-all">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-[#141418] dark:text-slate-100 mb-2">
              <CountUp end={data.clientesAtendidos} duration={1500} />
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 w-fit px-2.5 py-1 rounded-full">
              <TrendingUp className="w-3.5 h-3.5" /> Hoy
            </div>
          </div>
        </div>
      </div>

      {/* Grid Principal Inferior Bento V18 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 flex-1 min-h-0 pb-4">
        {/* Gráfico de Ventas (Izquierda, ocupa 2 columnas en xl) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-[28px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)] xl:col-span-2 flex flex-col hover:shadow-md transition-all group relative overflow-hidden h-full">
          <div className="flex justify-between items-center mb-6 shrink-0">
            <div>
              <h3 className="font-extrabold text-[#141418] dark:text-white text-lg tracking-tight">
                Rendimiento de Ventas
              </h3>
            </div>
            <div className="hidden sm:flex items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300">
                <span className="w-2 h-2 rounded-full bg-[#9ae600]"></span> Semana
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[#141418] dark:text-slate-200">
                <span className="w-2 h-2 rounded-full bg-[#141418] dark:bg-white"></span> Mes
              </span>
            </div>
          </div>

          <div className="flex-1 w-full min-h-0 flex flex-col md:flex-row gap-6">
            {/* Chart Semana */}
            <div className="flex-1 min-w-0 flex flex-col">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 text-center border-b border-slate-100 dark:border-slate-800 pb-2">
                Semana Actual
              </h4>
              <div className="flex-1 min-h-[150px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorVentasSemana" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={NEON} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={NEON} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-slate-200/80 dark:stroke-slate-800" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 11, fontWeight: 600 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 11, fontWeight: 600 }} tickFormatter={(val) => `S/${val}`} width={45} />
                    <Tooltip cursor={{ stroke: '#a1a1aa', strokeWidth: 1, strokeDasharray: '4 4' }} content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="ventas"
                      stroke={NEON}
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorVentasSemana)"
                      activeDot={{ r: 6, strokeWidth: 0, fill: NEON }}
                      dot={{ r: 4, fill: '#ffffff', stroke: NEON, strokeWidth: 2.2 }}
                      isAnimationActive={true}
                      animationDuration={1500}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Separador */}
            <div className="hidden md:block w-px bg-slate-100 dark:bg-slate-800"></div>

            {/* Chart Mes (Obsidian Carbon V18) */}
            <div className="flex-1 min-w-0 flex flex-col">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 text-center border-b border-slate-100 dark:border-slate-800 pb-2">
                Mes Actual
              </h4>
              <div className="flex-1 min-h-[150px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.chartDataMes} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} barCategoryGap="30%">
                    <defs>
                      <linearGradient id="colorVentasMes" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={NEON} stopOpacity={1} />
                        <stop offset="100%" stopColor={NEON} stopOpacity={0.15} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-slate-200/80 dark:stroke-slate-800" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 11, fontWeight: 600 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 11, fontWeight: 600 }} tickFormatter={(val) => `S/${val}`} width={45} />
                    <Tooltip cursor={{ fill: '#a1a1aa', fillOpacity: 0.08 }} content={<CustomTooltip />} />
                    <Bar
                      dataKey="ventas"
                      stroke={NEON}
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorVentasMes)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={56}
                      isAnimationActive={true}
                      animationDuration={1500}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Columna Derecha: Inventario y Ventas Recientes */}
        <div className="xl:col-span-1 flex flex-col gap-6 min-h-0 h-full">
          {/* Gráfico de Estado de Inventario (Gauge) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-[28px] p-5.5 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col hover:shadow-md transition-all shrink-0">
            <div className="mb-2">
              <h3 className="font-extrabold text-[#141418] dark:text-white tracking-tight">Estado del Inventario</h3>
            </div>

            <div className="w-full relative h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.inventoryData}
                    cx="50%"
                    cy="100%"
                    startAngle={180}
                    endAngle={0}
                    innerRadius="70%"
                    outerRadius="90%"
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {data.inventoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<InventoryTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              {/* Texto Central del Gauge */}
              <div className="absolute bottom-0 left-0 w-full text-center pb-2 pointer-events-none">
                <div className="text-4xl font-extrabold text-[#141418] dark:text-white">
                  <CountUp end={data.totalProductos} duration={1500} />
                </div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  Total Ítems
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {data.inventoryData.map((item, index) => (
                <div
                  key={index}
                  className="flex flex-col items-center justify-center text-center p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700"
                >
                  <div className="w-2.5 h-2.5 rounded-full mb-1" style={{ backgroundColor: item.color }}></div>
                  <span className="font-semibold text-slate-500 dark:text-slate-400 text-[10px] leading-tight mb-0.5">
                    {item.name.split(' ')[0]}
                  </span>
                  <span className="font-extrabold text-[#141418] dark:text-white text-sm">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Últimas Transacciones */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-[28px] p-5.5 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col hover:shadow-md transition-all flex-1 min-h-0">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <h3 className="font-extrabold text-[#141418] dark:text-white tracking-tight">Ventas Recientes</h3>
              <button
                onClick={() => setActiveModule('historial_ventas')}
                className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[#141418] dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                Ver todas <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 flex flex-col gap-2.5 overflow-y-auto custom-scrollbar pr-2">
              {data.ventasRecientes.length > 0 ? (
                data.ventasRecientes.map(venta => (
                  <div
                    key={venta.id}
                    className="flex items-center justify-between p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all border border-transparent hover:border-slate-200/70 dark:hover:border-slate-700 group cursor-pointer shrink-0"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold shadow-2xs group-hover:scale-110 transition-all shrink-0">
                        <ClipboardList className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#141418] dark:text-white text-sm leading-tight truncate">
                          {venta.clienteNombre || 'Cliente General'}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 text-[10px] mt-0.5 truncate">
                          {new Date(venta.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {venta.tipoComprobante || 'Venta'} #{venta.numeroComprobante}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="font-extrabold text-[#141418] dark:text-white text-sm mb-1">
                        S/ {venta.total?.toFixed(2)}
                      </p>
                      <span
                        className={`text-[9px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                          venta.estadoPago === 'PAGADO'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400'
                        }`}
                      >
                        {venta.estadoPago}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 dark:text-slate-400 gap-3">
                  <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <ClipboardList className="w-8 h-8 text-slate-400 dark:text-slate-600" />
                  </div>
                  <p className="text-sm font-medium">No hay transacciones hoy</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardContent;

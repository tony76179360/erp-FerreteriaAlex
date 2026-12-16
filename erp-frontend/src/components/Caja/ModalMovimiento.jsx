import React, { useState } from 'react';
import { X, ArrowUpRight, ArrowDownRight, DollarSign, Tag, FileText } from 'lucide-react';
import CajaService from '../../services/CajaService';
import { toast } from 'sonner';

const ModalMovimiento = ({ isOpen, onClose, onMovimientoRegistrado }) => {
    const [formData, setFormData] = useState({
        tipoMovimiento: 'EGRESO',
        categoria: 'GASTO_OPERATIVO',
        descripcion: '',
        monto: ''
    });
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const montoNum = parseFloat(formData.monto);
        if (isNaN(montoNum) || montoNum <= 0) {
            toast.error('El monto debe ser mayor a 0');
            return;
        }
        if (!formData.descripcion.trim()) {
            toast.error('La descripción es obligatoria');
            return;
        }

        setLoading(true);
        try {
            await CajaService.registrarMovimiento({
                ...formData,
                monto: montoNum
            });
            toast.success('Movimiento registrado con éxito');
            onMovimientoRegistrado();
            onClose();
        } catch (error) {
            console.error('Error al registrar movimiento:', error);
            toast.error(error.response?.data?.message || 'Error al registrar el movimiento');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200/60 dark:border-slate-800">
                {/* Header */}
                <div className="flex justify-between items-center px-6 py-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
                    <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Registrar Movimiento de Caja</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Ingreso o egreso directo en el turno activo</p>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    {/* Conmutador Tipo de Movimiento */}
                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                            Tipo de Movimiento
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setFormData({...formData, tipoMovimiento: 'INGRESO'})}
                                className={`py-3 px-4 rounded-2xl flex items-center justify-center gap-2 font-bold text-xs transition-all ${
                                    formData.tipoMovimiento === 'INGRESO' 
                                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/25 ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-900' 
                                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                <ArrowUpRight size={16} /> Ingreso (+)
                            </button>
                            <button
                                type="button"
                                onClick={() => setFormData({...formData, tipoMovimiento: 'EGRESO'})}
                                className={`py-3 px-4 rounded-2xl flex items-center justify-center gap-2 font-bold text-xs transition-all ${
                                    formData.tipoMovimiento === 'EGRESO' 
                                    ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/25 ring-2 ring-rose-500 ring-offset-2 dark:ring-offset-slate-900' 
                                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                <ArrowDownRight size={16} /> Egreso (-)
                            </button>
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                            Categoría del Gasto / Ingreso
                        </label>
                        <div className="relative">
                            <select 
                                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none text-sm font-medium text-slate-800 dark:text-slate-100 transition-all"
                                value={formData.categoria}
                                onChange={(e) => setFormData({...formData, categoria: e.target.value})}
                            >
                                <option value="GASTO_OPERATIVO">Gasto Operativo (Pasajes, Servicios, Útiles)</option>
                                <option value="GASTO_PERSONAL">Gasto Personal (Almuerzo / Viáticos)</option>
                                <option value="COMPRA">Pago de Compras / Fletes</option>
                                <option value="VENTA">Ingreso por Venta Manual</option>
                                <option value="OTROS">Otros Conceptos</option>
                            </select>
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                            Descripción / Detalle
                        </label>
                        <input 
                            type="text"
                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none text-sm text-slate-800 dark:text-slate-100 transition-all placeholder-slate-400 font-medium"
                            placeholder="Ej: Pago de almuerzo equipo almacén, taxi SUNAT..."
                            value={formData.descripcion}
                            onChange={(e) => setFormData({...formData, descripcion: e.target.value})}
                            required
                        />
                    </div>
                    
                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                            Monto (S/)
                        </label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 font-bold font-mono">
                                S/
                            </div>
                            <input 
                                type="number"
                                step="0.10"
                                min="0.01"
                                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none text-lg font-bold font-mono text-slate-800 dark:text-slate-100 transition-all placeholder-slate-400"
                                placeholder="0.00"
                                value={formData.monto}
                                onChange={(e) => setFormData({...formData, monto: e.target.value})}
                                required
                            />
                        </div>
                    </div>
                    
                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
                        <button 
                            type="button" 
                            onClick={onClose}
                            className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button 
                            type="submit" 
                            disabled={loading}
                            className="px-6 py-2.5 bg-[#141418] hover:bg-zinc-800 dark:bg-white dark:text-[#141418] dark:hover:bg-slate-100 text-white text-xs font-bold rounded-xl transition-all shadow-md disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                        >
                            {loading ? (
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                'Guardar Movimiento'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ModalMovimiento;

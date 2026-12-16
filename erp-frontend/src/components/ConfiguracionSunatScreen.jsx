import React, { useState, useEffect } from 'react';
import { Save, Upload, Server, Shield, FileText, CheckCircle, Mail } from 'lucide-react';
import { getConfiguracionSunat, saveConfiguracionSunat, uploadCertificado } from '../services/SunatConfigService';

const ConfiguracionSunatScreen = () => {
    const [config, setConfig] = useState({
        ruc: '',
        razonSocial: '',
        direccion: '',
        usuarioSol: '',
        claveSol: '',
        entorno: 'BETA',
        certificadoPassword: '',
        habilitarEnvio: false,
        apiClientId: '',
        apiClientSecret: '',
        smtpHost: '',
        smtpPort: '',
        smtpUsername: '',
        smtpPassword: ''
    });
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        const loadConfig = async () => {
            try {
                const data = await getConfiguracionSunat();
                if (data.id) {
                    setConfig(data);
                }
            } catch (error) {
                console.error("Error loading config:", error);
            }
        };
        loadConfig();
    }, []);

    const handleSave = async () => {
        setLoading(true);
        try {
            await saveConfiguracionSunat(config);
            if (file) {
                await uploadCertificado(file);
            }
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
        } catch (error) {
            alert("Error al guardar la configuración");
        }
        setLoading(false);
    };

    return (
        <div className="p-8 max-w-4xl mx-auto">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-3">
                    <Server className="w-8 h-8 text-blue-600" />
                    Configuración SUNAT
                </h1>
                <p className="text-gray-500 dark:text-gray-400 dark:text-gray-500 mt-2">Gestiona las credenciales y el certificado digital para la facturación electrónica.</p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden">
                {/* Header Switch */}
                <div className="p-6 border-b bg-gray-50 dark:bg-slate-800 flex justify-between items-center">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Envío Automático a SUNAT</h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400 dark:text-gray-500">Activa esta opción para enviar los comprobantes al WebService en segundo plano.</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input style={{ colorScheme: "light dark" }} type="checkbox" className="sr-only peer" checked={config.habilitarEnvio} onChange={(e) => setConfig({ ...config, habilitarEnvio: e.target.checked })} />
                        <div className="w-14 h-7 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:bg-slate-900 after:border-gray-300 dark:border-slate-600 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                </div>

                <div className="p-6 space-y-8">
                    {/* Sección Empresa */}
                    <div>
                        <h3 className="text-sm font-bold text-blue-600 uppercase tracking-wider flex items-center gap-2 mb-4">
                            <FileText className="w-4 h-4" /> Datos de la Empresa
                        </h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">RUC</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.ruc} onChange={e => setConfig({ ...config, ruc: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Razón Social</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.razonSocial} onChange={e => setConfig({ ...config, razonSocial: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                            </div>
                            <div className="col-span-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Dirección Fiscal</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.direccion} onChange={e => setConfig({ ...config, direccion: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                            </div>
                        </div>
                    </div>

                    {/* Sección Credenciales */}
                    <div>
                        <h3 className="text-sm font-bold text-blue-600 uppercase tracking-wider flex items-center gap-2 mb-4">
                            <Shield className="w-4 h-4" /> Credenciales y Certificado
                        </h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Entorno de Envío</label>
                                <select style={{ colorScheme: "light dark" }} value={config.entorno} onChange={e => setConfig({ ...config, entorno: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
                                    <option value="BETA">Entorno BETA (Pruebas)</option>
                                    <option value="PRODUCCION">Entorno PRODUCCIÓN</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Usuario SOL Secundario</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.usuarioSol} onChange={e => setConfig({ ...config, usuarioSol: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Clave SOL</label>
                                <input style={{ colorScheme: "light dark" }} type="password" value={config.claveSol} onChange={e => setConfig({ ...config, claveSol: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Clave del Certificado Digital</label>
                                <input style={{ colorScheme: "light dark" }} type="password" value={config.certificadoPassword} onChange={e => setConfig({ ...config, certificadoPassword: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">API Client ID (Guías de Remisión)</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.apiClientId || ''} onChange={e => setConfig({ ...config, apiClientId: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ej. 9691a89f-..." />
                            </div>
                            <div className="col-span-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">API Client Secret (Guías de Remisión)</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.apiClientSecret || ''} onChange={e => setConfig({ ...config, apiClientSecret: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ej. mAdCuYmh/..." />
                            </div>
                            <div className="col-span-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Archivo Certificado (.p12 / .pfx)</label>
                                <div className="relative border-2 border-dashed border-gray-300 dark:border-slate-600 rounded-lg p-6 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 dark:text-gray-500 hover:bg-gray-50 dark:bg-slate-800 transition-colors overflow-hidden">
                                    <Upload className="w-8 h-8 mb-2 text-blue-500" />
                                    <span className="text-sm font-medium text-center">{file ? file.name : (config.certificadoPath ? "Certificado ya cargado en servidor. Sube uno nuevo para reemplazar." : "Haz clic para subir tu certificado digital")}</span>
                                    <input style={{ colorScheme: "light dark" }} type="file" accept=".p12,.pfx" onChange={(e) => setFile(e.target.files[0])} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Sección SMTP */}
                    <div>
                        <h3 className="text-sm font-bold text-blue-600 uppercase tracking-wider flex items-center gap-2 mb-4">
                            <Mail className="w-4 h-4" /> Configuración de Correo (SMTP)
                        </h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Servidor SMTP</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.smtpHost || ''} onChange={e => setConfig({ ...config, smtpHost: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ej. smtp.gmail.com" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Puerto SMTP</label>
                                <input style={{ colorScheme: "light dark" }} type="number" value={config.smtpPort || ''} onChange={e => setConfig({ ...config, smtpPort: parseInt(e.target.value) || '' })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ej. 587" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Usuario Correo</label>
                                <input style={{ colorScheme: "light dark" }} type="text" value={config.smtpUsername || ''} onChange={e => setConfig({ ...config, smtpUsername: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" placeholder="tucorreo@gmail.com" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Contraseña Correo</label>
                                <input style={{ colorScheme: "light dark" }} type="password" value={config.smtpPassword || ''} onChange={e => setConfig({ ...config, smtpPassword: e.target.value })} className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" placeholder="Contraseña de aplicación" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-6 bg-gray-50 dark:bg-slate-800 border-t flex justify-end items-center gap-4">
                    {saved && <span className="text-green-600 font-medium flex items-center gap-1"><CheckCircle className="w-5 h-5"/> Guardado correctamente</span>}
                    <button onClick={handleSave} disabled={loading} className="px-6 py-3 bg-blue-900 text-white rounded-xl hover:bg-blue-800 font-bold shadow-lg transition-all flex items-center gap-2">
                        <Save className="w-5 h-5" />
                        {loading ? 'Guardando...' : 'Guardar Configuración'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfiguracionSunatScreen;

import React, { useState } from 'react';
import CotizacionesList from './CotizacionesList';
import NuevaCotizacionScreen from './NuevaCotizacionScreen';
import CotizacionPrintTemplate from './CotizacionPrintTemplate';

const CotizacionesModule = ({ onFacturarCotizacion }) => {
    const [vistaActual, setVistaActual] = useState('lista'); // 'lista', 'nueva', 'editar'
    const [cotizacionParaImprimir, setCotizacionParaImprimir] = useState(null);
    const [cotizacionAEditar, setCotizacionAEditar] = useState(null);
    const [autoDownload, setAutoDownload] = useState(false);

    const handleNuevaCotizacion = () => {
        setCotizacionAEditar(null);
        setVistaActual('nueva');
    };

    const handleEditarCotizacion = (cotizacion) => {
        setCotizacionParaImprimir(null);
        setCotizacionAEditar(cotizacion);
        setVistaActual('editar');
    };

    const handleVolver = () => {
        setCotizacionAEditar(null);
        setVistaActual('lista');
    };

    const handleImprimir = (cotizacion) => {
        setAutoDownload(false);
        setCotizacionParaImprimir(cotizacion);
    };

    const handleDescargar = (cotizacion) => {
        setAutoDownload(true);
        setCotizacionParaImprimir(cotizacion);
    };

    const handleCerrarImpresion = () => {
        setCotizacionParaImprimir(null);
        setAutoDownload(false);
    };

    const handleCotizacionGuardada = (cotizacion) => {
        setCotizacionAEditar(null);
        setVistaActual('lista');
        if (cotizacion) {
            handleImprimir(cotizacion);
        }
    };

    return (
        <div className="h-full w-full">
            {vistaActual === 'lista' && (
                <CotizacionesList 
                    onNewCotizacion={handleNuevaCotizacion} 
                    onPrint={handleImprimir}
                    onDownload={handleDescargar}
                    onEditCotizacion={handleEditarCotizacion}
                    onFacturarCotizacion={onFacturarCotizacion}
                />
            )}
            
            {(vistaActual === 'nueva' || vistaActual === 'editar') && (
                <NuevaCotizacionScreen 
                    onBack={handleVolver} 
                    onCotizacionCreated={handleCotizacionGuardada}
                    cotizacionAEditar={cotizacionAEditar}
                />
            )}

            {cotizacionParaImprimir && (
                <CotizacionPrintTemplate 
                    cotizacion={cotizacionParaImprimir} 
                    onCerrar={handleCerrarImpresion}
                    onEditar={handleEditarCotizacion}
                    autoDownload={autoDownload}
                />
            )}
        </div>
    );
};

export default CotizacionesModule;

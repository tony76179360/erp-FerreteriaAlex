import React, { useState } from 'react';
import OrdenesCompraList from './OrdenesCompraList';
import NuevaOrdenCompra from './NuevaOrdenCompra';
import OrdenCompraPrintTemplate from './OrdenCompraPrintTemplate';

const OrdenesCompraModule = ({ vistaInicial = 'lista', onResetVistaInicial }) => {
    const [vistaActual, setVistaActual] = useState(vistaInicial);
    const [ordenSeleccionada, setOrdenSeleccionada] = useState(null);
    const [productosIniciales, setProductosIniciales] = useState(null);
    const [ordenParaImprimir, setOrdenParaImprimir] = useState(null);

    React.useEffect(() => {
        if (vistaInicial) {
            setVistaActual(vistaInicial);
        }
    }, [vistaInicial]);

    const handleNuevaOrden = () => {
        setOrdenSeleccionada(null);
        setProductosIniciales(null);
        setVistaActual('nueva');
    };

    const handleNuevaOrdenConProductos = (productos) => {
        setOrdenSeleccionada(null);
        setProductosIniciales(productos);
        setVistaActual('nueva');
    };

    const handleEditarOrden = (orden) => {
        setOrdenSeleccionada(orden);
        setProductosIniciales(null);
        setVistaActual('editar');
    };

    const handleVolver = () => {
        setOrdenSeleccionada(null);
        setProductosIniciales(null);
        setVistaActual('lista');
        if (onResetVistaInicial) onResetVistaInicial();
    };

    const handleOrdenGuardada = (orden) => {
        handleVolver();
        setOrdenParaImprimir(orden);
    };

    return (
        <div className="h-full w-full">
            {vistaActual === 'lista' && (
                <OrdenesCompraList 
                    onNuevaOrden={handleNuevaOrden} 
                    onNuevaOrdenConProductos={handleNuevaOrdenConProductos}
                    onEditarOrden={handleEditarOrden}
                />
            )}
            
            {vistaActual === 'nueva' && (
                <NuevaOrdenCompra 
                    onBack={handleVolver} 
                    onGuardada={handleOrdenGuardada}
                    itemsIniciales={productosIniciales}
                />
            )}

            {vistaActual === 'editar' && (
                <NuevaOrdenCompra 
                    onBack={handleVolver} 
                    onGuardada={handleOrdenGuardada}
                    ordenToEdit={ordenSeleccionada} 
                />
            )}
            {ordenParaImprimir && (
                <OrdenCompraPrintTemplate
                    orden={ordenParaImprimir}
                    descargarAutomaticamente
                    onCerrar={() => setOrdenParaImprimir(null)}
                />
            )}
        </div>
    );
};

export default OrdenesCompraModule;

/**
 * Utilidad robusta para impresión directa de documentos (A4 y Tickets) mediante iframe aislado.
 * Evita la vista previa en blanco generada por el backdrop-filter, overflow y position:fixed
 * de modales en Google Chrome / Chromium.
 */
export const imprimirElementoHtml = (element, options = {}) => {
    if (!element) {
        window.print();
        return;
    }

    const {
        title = 'Documento',
        formato = 'A4',
        padding = '14mm 16mm',
        fallbackToWindow = true
    } = options;

    try {
        // Limpiar cualquier iframe residual previo
        const existingIframe = document.getElementById('erp-print-isolated-iframe');
        if (existingIframe) {
            existingIframe.remove();
        }

        const iframe = document.createElement('iframe');
        iframe.id = 'erp-print-isolated-iframe';
        iframe.style.position = 'fixed';
        iframe.style.top = '-9999px';
        iframe.style.left = '-9999px';
        iframe.style.width = formato === 'A4' ? '210mm' : '80mm';
        iframe.style.height = formato === 'A4' ? '297mm' : '200mm';
        iframe.style.border = '0';
        iframe.style.opacity = '0';
        iframe.style.pointerEvents = 'none';
        iframe.title = title;
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow.document;

        // Extraer todos los estilos aplicados (Tailwind CSS, Google Fonts, etc.)
        const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
            .map(node => node.outerHTML)
            .join('\n');

        const contentHtml = element.innerHTML;

        iframeDoc.open();
        iframeDoc.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="utf-8" />
                <title>${title}</title>
                <base href="${window.location.origin}/" />
                ${styles}
                <style>
                    @page {
                        size: ${formato === 'A4' ? 'A4 portrait' : 'auto'};
                        margin: 0;
                    }
                    *, *::before, *::after {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                        box-sizing: border-box !important;
                    }
                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                        color: #0f172a !important;
                        width: 100% !important;
                        height: auto !important;
                        overflow: visible !important;
                        font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    }
                    .print-isolated-wrapper {
                        width: ${formato === 'A4' ? '210mm' : '80mm'} !important;
                        max-width: ${formato === 'A4' ? '210mm' : '80mm'} !important;
                        min-height: ${formato === 'A4' ? '297mm' : 'auto'} !important;
                        margin: 0 auto !important;
                        padding: ${formato === 'A4' ? padding : '4px 6px'} !important;
                        box-sizing: border-box !important;
                        background: #ffffff !important;
                    }
                </style>
            </head>
            <body>
                <div class="print-isolated-wrapper font-sans text-slate-900 bg-white">
                    ${contentHtml}
                </div>
            </body>
            </html>
        `);
        iframeDoc.close();

        let printed = false;
        const triggerPrint = () => {
            if (printed) return;
            printed = true;

            setTimeout(() => {
                try {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                } catch (err) {
                    console.error("Error al ejecutar impresión dentro de iframe:", err);
                    if (fallbackToWindow) {
                        window.print();
                    }
                } finally {
                    setTimeout(() => {
                        if (iframe && iframe.parentNode) {
                            iframe.remove();
                        }
                    }, 2500);
                }
            }, 180);
        };

        // Asegurar que las imágenes (logos, firmas, qr) estén cargadas en el iframe antes de imprimir
        const images = Array.from(iframeDoc.images);
        if (images.length === 0) {
            triggerPrint();
        } else {
            let loadedCount = 0;
            const onImageStatus = () => {
                loadedCount++;
                if (loadedCount >= images.length) {
                    triggerPrint();
                }
            };

            images.forEach(img => {
                if (img.complete) {
                    onImageStatus();
                } else {
                    img.onload = onImageStatus;
                    img.onerror = onImageStatus;
                }
            });

            // Límite de espera de respaldo por si alguna imagen tarda
            setTimeout(triggerPrint, 900);
        }
    } catch (error) {
        console.error("Excepción en iframe de impresión, recurriendo a window.print:", error);
        if (fallbackToWindow) {
            window.print();
        }
    }
};

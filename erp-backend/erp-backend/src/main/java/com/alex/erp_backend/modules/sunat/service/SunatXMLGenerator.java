package com.alex.erp_backend.modules.sunat.service;

import com.alex.erp_backend.modules.sunat.model.ConfiguracionEmpresa;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.ventas.model.Venta;
import com.alex.erp_backend.modules.ventas.model.VentaDetalle;
import com.alex.erp_backend.modules.ventas.model.NotaCredito;
import com.alex.erp_backend.modules.ventas.model.NotaCreditoDetalle;
import org.springframework.stereotype.Service;
import org.w3c.dom.Document;
import org.w3c.dom.Element;

import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Service
public class SunatXMLGenerator {

    public byte[] generarXML(Venta venta, ConfiguracionEmpresa config) throws Exception {
        DocumentBuilderFactory docFactory = DocumentBuilderFactory.newInstance();
        docFactory.setNamespaceAware(true);
        DocumentBuilder docBuilder = docFactory.newDocumentBuilder();
        Document doc = docBuilder.newDocument();

        // Root Element (Invoice)
        Element invoice = doc.createElementNS("urn:oasis:names:specification:ubl:schema:xsd:Invoice-2", "Invoice");
        invoice.setAttribute("xmlns", "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2");
        invoice.setAttribute("xmlns:cac", "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2");
        invoice.setAttribute("xmlns:cbc", "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2");
        invoice.setAttribute("xmlns:ccts", "urn:un:unece:uncefact:documentation:2");
        invoice.setAttribute("xmlns:ds", "http://www.w3.org/2000/09/xmldsig#");
        invoice.setAttribute("xmlns:ext", "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2");
        invoice.setAttribute("xmlns:qdt", "urn:oasis:names:specification:ubl:schema:xsd:QualifiedDatatypes-2");
        invoice.setAttribute("xmlns:sac", "urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1");
        invoice.setAttribute("xmlns:udt", "urn:un:unece:uncefact:data:specification:UnqualifiedDataTypesSchemaModule:2");
        doc.appendChild(invoice);

        // UBL Extensions (Placeholder for Signature)
        Element extExtensions = doc.createElement("ext:UBLExtensions");
        invoice.appendChild(extExtensions);
        Element extExtension = doc.createElement("ext:UBLExtension");
        extExtensions.appendChild(extExtension);
        Element extContent = doc.createElement("ext:ExtensionContent");
        extExtension.appendChild(extContent); // The signature will be injected here by SunatSigner

        // UBL Version & Customization
        appendChildWithText(doc, invoice, "cbc:UBLVersionID", "2.1");
        appendChildWithText(doc, invoice, "cbc:CustomizationID", "2.0");
        Element profileId = appendChildWithText(doc, invoice, "cbc:ProfileID", "0101");
        profileId.setAttribute("schemeName", "Tipo de Operacion");
        profileId.setAttribute("schemeAgencyName", "PE:SUNAT");
        profileId.setAttribute("schemeURI", "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo51");

        // Document ID (e.g., F001-1)
        String tipoDoc = venta.getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "01" : "03";
        String numeroDoc = venta.getNumeroComprobante();
        // Fallback safety if the frontend sent TMP-xxx
        if (numeroDoc.startsWith("TMP-")) {
            numeroDoc = (tipoDoc.equals("01") ? "F001-" : "B001-") + venta.getId();
        }
        appendChildWithText(doc, invoice, "cbc:ID", numeroDoc);
        
        // Dates
        DateTimeFormatter dateFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        DateTimeFormatter timeFormatter = DateTimeFormatter.ofPattern("HH:mm:ss");
        appendChildWithText(doc, invoice, "cbc:IssueDate", venta.getFecha().format(dateFormatter));
        appendChildWithText(doc, invoice, "cbc:IssueTime", venta.getFecha().format(timeFormatter));
        
        // Invoice Type Code
        Element invoiceTypeCode = appendChildWithText(doc, invoice, "cbc:InvoiceTypeCode", tipoDoc);
        invoiceTypeCode.setAttribute("listID", "0101");
        invoiceTypeCode.setAttribute("listAgencyName", "PE:SUNAT");
        invoiceTypeCode.setAttribute("listName", "Tipo de Documento");
        invoiceTypeCode.setAttribute("listURI", "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01");
        invoiceTypeCode.setAttribute("name", "Tipo de Operacion");
        invoiceTypeCode.setAttribute("listSchemeURI", "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo51");
        
        // Observaciones Factura (SUNAT UBL 2.1 Note)
        String obs = venta.getObservaciones();
        if ((obs == null || obs.trim().isEmpty()) && venta.getNumeroGuia() != null && !venta.getNumeroGuia().trim().isEmpty()) {
            obs = "GUIA DE REMISION ELECTRONICA " + venta.getNumeroGuia().trim().toUpperCase();
        }
        if (obs != null && !obs.trim().isEmpty()) {
            appendChildWithText(doc, invoice, "cbc:Note", obs.trim());
        }

        appendChildWithText(doc, invoice, "cbc:DocumentCurrencyCode", "PEN").setAttribute("listID", "ISO 4217 Alpha");
        appendChildWithText(doc, invoice, "cbc:LineCountNumeric", String.valueOf(venta.getDetalles().size()));

        // Orden de Compra (SUNAT UBL 2.1 OrderReference)
        if (venta.getOrdenCompra() != null && !venta.getOrdenCompra().trim().isEmpty()) {
            Element orderRef = doc.createElement("cac:OrderReference");
            invoice.appendChild(orderRef);
            appendChildWithText(doc, orderRef, "cbc:ID", venta.getOrdenCompra().trim().toUpperCase());
        }

        // Guía de Remisión (SUNAT UBL 2.1 DespatchDocumentReference - Tipo 09: Guía Remitente)
        if (venta.getNumeroGuia() != null && !venta.getNumeroGuia().trim().isEmpty()) {
            Element despatchDocRef = doc.createElement("cac:DespatchDocumentReference");
            invoice.appendChild(despatchDocRef);
            appendChildWithText(doc, despatchDocRef, "cbc:ID", venta.getNumeroGuia().trim().toUpperCase());
            Element docTypeCode = appendChildWithText(doc, despatchDocRef, "cbc:DocumentTypeCode", "09");
            docTypeCode.setAttribute("listAgencyName", "PE:SUNAT");
            docTypeCode.setAttribute("listName", "Tipo de Documento");
            docTypeCode.setAttribute("listURI", "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01");
        }

        // AccountingSupplierParty (Emisor)
        Element supplierParty = doc.createElement("cac:AccountingSupplierParty");
        invoice.appendChild(supplierParty);
        Element supplierPartyTax = doc.createElement("cac:Party");
        supplierParty.appendChild(supplierPartyTax);
        
        Element partyIdentification = doc.createElement("cac:PartyIdentification");
        supplierPartyTax.appendChild(partyIdentification);
        appendChildWithText(doc, partyIdentification, "cbc:ID", config.getRuc()).setAttribute("schemeID", "6"); // 6 = RUC
        
        Element partyName = doc.createElement("cac:PartyName");
        supplierPartyTax.appendChild(partyName);
        appendChildWithText(doc, partyName, "cbc:Name", config.getRazonSocial());
        
        Element partyLegalEntity = doc.createElement("cac:PartyLegalEntity");
        supplierPartyTax.appendChild(partyLegalEntity);
        appendChildWithText(doc, partyLegalEntity, "cbc:RegistrationName", config.getRazonSocial());
        Element registrationAddress = doc.createElement("cac:RegistrationAddress");
        partyLegalEntity.appendChild(registrationAddress);
        appendChildWithText(doc, registrationAddress, "cbc:AddressTypeCode", "0000"); // Domicilio Fiscal
        Element addressLine = doc.createElement("cac:AddressLine");
        registrationAddress.appendChild(addressLine);
        appendChildWithText(doc, addressLine, "cbc:Line", config.getDireccion() != null ? config.getDireccion() : "DIRECCION");

        // AccountingCustomerParty (Receptor)
        Element customerParty = doc.createElement("cac:AccountingCustomerParty");
        invoice.appendChild(customerParty);
        Element customerPartyTax = doc.createElement("cac:Party");
        customerParty.appendChild(customerPartyTax);
        
        Element customerPartyIdentification = doc.createElement("cac:PartyIdentification");
        customerPartyTax.appendChild(customerPartyIdentification);
        
        String clienteDocType = "0"; // Catálogo 06 SUNAT: 0 = Sin documento / Clientes Varios
        String clienteDocNum = "00000000";
        String clienteNombre = "CLIENTES VARIOS";
        
        if (venta.getCliente() != null) {
            clienteNombre = venta.getCliente().getRazonSocial() != null ? venta.getCliente().getRazonSocial() : venta.getCliente().getNombres() + " " + venta.getCliente().getApellidos();
            clienteDocNum = venta.getCliente().getNumeroDocumento() != null ? venta.getCliente().getNumeroDocumento().trim() : "00000000";
            if (clienteDocNum != null && clienteDocNum.length() == 11) {
                clienteDocType = "6"; // RUC
            } else if (clienteDocNum != null && clienteDocNum.length() == 8) {
                clienteDocType = "1"; // DNI
            } else if (venta.getCliente().getTipoDocumento() != null) {
                switch (venta.getCliente().getTipoDocumento()) {
                    case RUC -> clienteDocType = "6";
                    case DNI -> clienteDocType = "1";
                    case CE -> clienteDocType = "4";
                    case PAS -> clienteDocType = "7";
                    default -> clienteDocType = "0";
                }
            }
        }
        
        appendChildWithText(doc, customerPartyIdentification, "cbc:ID", clienteDocNum).setAttribute("schemeID", clienteDocType);
        
        Element customerPartyLegalEntity = doc.createElement("cac:PartyLegalEntity");
        customerPartyTax.appendChild(customerPartyLegalEntity);
        appendChildWithText(doc, customerPartyLegalEntity, "cbc:RegistrationName", clienteNombre);

        // Pre-calcular las líneas para que la cabecera (TaxTotal y LegalMonetaryTotal)
        // coincida EXACTAMENTE con la suma de las líneas. Evita el rechazo SUNAT 3277
        // cuando los importes almacenados en la venta no cuadran con el detalle.
        List<LineaFactura> lineas = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal totalIgv = BigDecimal.ZERO;
        BigDecimal total = BigDecimal.ZERO;
        for (VentaDetalle det : venta.getDetalles()) {
            if (det.getEsAccesorio() != null && det.getEsAccesorio()) continue; // Skip accessories as separate lines

            BigDecimal qty = det.getCantidad() != null ? det.getCantidad().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            BigDecimal precioConIgv = det.getPrecioUnitario() != null ? det.getPrecioUnitario().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            // El subtotal del detalle es el importe CON IGV; si no existe se calcula.
            BigDecimal importeConIgv = det.getSubtotal() != null
                    ? det.getSubtotal().setScale(2, RoundingMode.HALF_UP)
                    : qty.multiply(precioConIgv).setScale(2, RoundingMode.HALF_UP);

            BigDecimal valorVenta = importeConIgv.divide(new BigDecimal("1.18"), 2, RoundingMode.HALF_UP);
            BigDecimal lineIgv = importeConIgv.subtract(valorVenta).setScale(2, RoundingMode.HALF_UP);
            BigDecimal valorUnitario = precioConIgv.divide(new BigDecimal("1.18"), 5, RoundingMode.HALF_UP);

            lineas.add(new LineaFactura(det, qty, precioConIgv, valorUnitario, valorVenta, lineIgv, importeConIgv));
            subtotal = subtotal.add(valorVenta);
            totalIgv = totalIgv.add(lineIgv);
            total = total.add(importeConIgv);
        }
        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        totalIgv = totalIgv.setScale(2, RoundingMode.HALF_UP);
        total = total.setScale(2, RoundingMode.HALF_UP);

        // PaymentTerms (Forma de Pago) - Required by SUNAT Error 3244
        boolean isCredito = "PENDIENTE".equals(venta.getEstadoPago()) || "PARCIAL".equals(venta.getEstadoPago());

        BigDecimal retencion = venta.getMontoRetencion() != null ? venta.getMontoRetencion().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        BigDecimal montoNetoPendiente = total.subtract(retencion).setScale(2, RoundingMode.HALF_UP);

        Element paymentTerms = doc.createElement("cac:PaymentTerms");
        invoice.appendChild(paymentTerms);
        appendChildWithText(doc, paymentTerms, "cbc:ID", "FormaPago");
        appendChildWithText(doc, paymentTerms, "cbc:PaymentMeansID", isCredito ? "Credito" : "Contado");
        
        if (isCredito) {
            appendChildWithText(doc, paymentTerms, "cbc:Amount", montoNetoPendiente.toString()).setAttribute("currencyID", "PEN");
            
            Element paymentTermsCuota = doc.createElement("cac:PaymentTerms");
            invoice.appendChild(paymentTermsCuota);
            appendChildWithText(doc, paymentTermsCuota, "cbc:ID", "FormaPago");
            appendChildWithText(doc, paymentTermsCuota, "cbc:PaymentMeansID", "Cuota001");
            appendChildWithText(doc, paymentTermsCuota, "cbc:Amount", montoNetoPendiente.toString()).setAttribute("currencyID", "PEN");
            if (venta.getFechaVencimiento() != null) {
                appendChildWithText(doc, paymentTermsCuota, "cbc:PaymentDueDate", venta.getFechaVencimiento().toLocalDate().toString());
            } else {
                appendChildWithText(doc, paymentTermsCuota, "cbc:PaymentDueDate", venta.getFecha().toLocalDate().toString());
            }
        }

        // Retencion IGV (Si aplica) en PaymentTerms (UBL 2.1 SUNAT)
        if (retencion.compareTo(BigDecimal.ZERO) > 0) {
            Element paymentTermsRet = doc.createElement("cac:PaymentTerms");
            invoice.appendChild(paymentTermsRet);
            appendChildWithText(doc, paymentTermsRet, "cbc:ID", "Retencion");
            appendChildWithText(doc, paymentTermsRet, "cbc:PaymentMeansID", "062"); // 062 = Retención del IGV
            appendChildWithText(doc, paymentTermsRet, "cbc:PaymentPercent", "3.00");
            appendChildWithText(doc, paymentTermsRet, "cbc:Amount", retencion.toString()).setAttribute("currencyID", "PEN");
        }

        // TaxTotal (IGV General)
        Element taxTotal = doc.createElement("cac:TaxTotal");
        invoice.appendChild(taxTotal);
        appendChildWithText(doc, taxTotal, "cbc:TaxAmount", totalIgv.toString()).setAttribute("currencyID", "PEN");
        
        Element taxSubtotal = doc.createElement("cac:TaxSubtotal");
        taxTotal.appendChild(taxSubtotal);
        appendChildWithText(doc, taxSubtotal, "cbc:TaxableAmount", subtotal.toString()).setAttribute("currencyID", "PEN");
        appendChildWithText(doc, taxSubtotal, "cbc:TaxAmount", totalIgv.toString()).setAttribute("currencyID", "PEN");
        
        Element taxCategory = doc.createElement("cac:TaxCategory");
        taxSubtotal.appendChild(taxCategory);
        Element taxScheme = doc.createElement("cac:TaxScheme");
        taxCategory.appendChild(taxScheme);
        appendChildWithText(doc, taxScheme, "cbc:ID", "1000");
        appendChildWithText(doc, taxScheme, "cbc:Name", "IGV");
        appendChildWithText(doc, taxScheme, "cbc:TaxTypeCode", "VAT");

        // LegalMonetaryTotal
        Element legalTotal = doc.createElement("cac:LegalMonetaryTotal");
        invoice.appendChild(legalTotal);
        appendChildWithText(doc, legalTotal, "cbc:LineExtensionAmount", subtotal.toString()).setAttribute("currencyID", "PEN");
        appendChildWithText(doc, legalTotal, "cbc:TaxInclusiveAmount", total.toString()).setAttribute("currencyID", "PEN");
        
        // PayableAmount es igual a TaxInclusiveAmount para Retenciones (NO se resta la retención)
        appendChildWithText(doc, legalTotal, "cbc:PayableAmount", total.toString()).setAttribute("currencyID", "PEN");

        // InvoiceLines
        int lineId = 1;
        for (LineaFactura lf : lineas) {
            VentaDetalle det = lf.detalle;

            Element line = doc.createElement("cac:InvoiceLine");
            invoice.appendChild(line);
            
            appendChildWithText(doc, line, "cbc:ID", String.valueOf(lineId++));
            String sunatUnit = resolveSunatUnitCode(det.getProducto());
            appendChildWithText(doc, line, "cbc:InvoicedQuantity", lf.cantidad.toString()).setAttribute("unitCode", sunatUnit);
            appendChildWithText(doc, line, "cbc:LineExtensionAmount", lf.valorVenta.toString()).setAttribute("currencyID", "PEN");

            Element pricingReference = doc.createElement("cac:PricingReference");
            line.appendChild(pricingReference);
            Element alternativeConditionPrice = doc.createElement("cac:AlternativeConditionPrice");
            pricingReference.appendChild(alternativeConditionPrice);
            appendChildWithText(doc, alternativeConditionPrice, "cbc:PriceAmount", lf.precioConIgv.toString()).setAttribute("currencyID", "PEN");
            appendChildWithText(doc, alternativeConditionPrice, "cbc:PriceTypeCode", "01"); // Precio con IGV

            Element lineTaxTotal = doc.createElement("cac:TaxTotal");
            line.appendChild(lineTaxTotal);
            appendChildWithText(doc, lineTaxTotal, "cbc:TaxAmount", lf.igv.toString()).setAttribute("currencyID", "PEN");
            Element lineTaxSubtotal = doc.createElement("cac:TaxSubtotal");
            lineTaxTotal.appendChild(lineTaxSubtotal);
            appendChildWithText(doc, lineTaxSubtotal, "cbc:TaxableAmount", lf.valorVenta.toString()).setAttribute("currencyID", "PEN");
            appendChildWithText(doc, lineTaxSubtotal, "cbc:TaxAmount", lf.igv.toString()).setAttribute("currencyID", "PEN");
            
            Element lineTaxCategory = doc.createElement("cac:TaxCategory");
            lineTaxSubtotal.appendChild(lineTaxCategory);
            appendChildWithText(doc, lineTaxCategory, "cbc:Percent", "18.00");
            appendChildWithText(doc, lineTaxCategory, "cbc:TaxExemptionReasonCode", "10"); // Gravado - Operacion Onerosa
            
            Element lineTaxScheme = doc.createElement("cac:TaxScheme");
            lineTaxCategory.appendChild(lineTaxScheme);
            appendChildWithText(doc, lineTaxScheme, "cbc:ID", "1000");
            appendChildWithText(doc, lineTaxScheme, "cbc:Name", "IGV");
            appendChildWithText(doc, lineTaxScheme, "cbc:TaxTypeCode", "VAT");

            Element item = doc.createElement("cac:Item");
            line.appendChild(item);

            String desc = det.getProducto() != null ? det.getProducto().getNombreCorto() : "PRODUCTO";
            if (venta.getDetalles() != null && desc.toLowerCase().contains("perno")) {
                boolean tieneTuerca = false;
                boolean tienePlano = false;
                boolean tienePresion = false;
                for (VentaDetalle vd : venta.getDetalles()) {
                    if (Boolean.TRUE.equals(vd.getEsAccesorio()) && vd.getProducto() != null) {
                        String n = vd.getProducto().getNombreCorto().toLowerCase();
                        if (n.contains("tuerca")) tieneTuerca = true;
                        if (n.contains("plano") || n.contains("plana")) tienePlano = true;
                        if (n.contains("presion") || n.contains("presión") || n.contains("grower")) tienePresion = true;
                    }
                }
                if (tieneTuerca && tienePlano && tienePresion && !desc.toUpperCase().endsWith("COMPLETO")) {
                    desc += " COMPLETO";
                }
            }
            appendChildWithText(doc, item, "cbc:Description", desc);
            
            Element price = doc.createElement("cac:Price");
            line.appendChild(price);
            appendChildWithText(doc, price, "cbc:PriceAmount", lf.valorUnitario.toString()).setAttribute("currencyID", "PEN");
        }

        // Output to byte array
        TransformerFactory transformerFactory = TransformerFactory.newInstance();
        Transformer transformer = transformerFactory.newTransformer();
        transformer.setOutputProperty(OutputKeys.ENCODING, "ISO-8859-1"); // SUNAT usually prefers ISO-8859-1 or UTF-8
        DOMSource source = new DOMSource(doc);
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        StreamResult result = new StreamResult(outputStream);
        transformer.transform(source, result);
        
        return outputStream.toByteArray();
    }

    private Element appendChildWithText(Document doc, Element parent, String tagName, String text) {
        Element el = doc.createElement(tagName);
        el.setTextContent(text);
        parent.appendChild(el);
        return el;
    }

    public static String mapToSunatUnitCode(String abreviatura, String nombre) {
        String cleanAbrev = abreviatura != null ? abreviatura.trim().toUpperCase() : "";
        String cleanNombre = nombre != null ? nombre.trim().toUpperCase() : "";

        // Catálogo 03 SUNAT: Códigos de tipo de unidad de medida comercial
        if (cleanAbrev.equals("CJA") || cleanAbrev.equals("CAJ") || cleanAbrev.equals("BX") || cleanNombre.contains("CAJA")) {
            return "BX";
        }
        if (cleanAbrev.equals("CTO") || cleanAbrev.equals("CEN") || cleanNombre.contains("CIENTO")) {
            return "CEN";
        }
        if (cleanAbrev.equals("M") || cleanAbrev.equals("MTR") || cleanNombre.contains("METRO")) {
            return "MTR";
        }
        if (cleanAbrev.equals("KG") || cleanAbrev.equals("KGM") || cleanNombre.contains("KILO")) {
            return "KGM";
        }
        if (cleanAbrev.equals("BLS") || cleanAbrev.equals("BG") || cleanNombre.contains("BOLSA")) {
            return "BG";
        }
        if (cleanAbrev.equals("LT") || cleanAbrev.equals("LTR") || cleanNombre.contains("LITRO")) {
            return "LTR";
        }
        if (cleanAbrev.equals("GLN") || cleanAbrev.equals("GLL") || cleanNombre.contains("GALON") || cleanNombre.contains("GALÓN")) {
            return "GLL";
        }
        if (cleanAbrev.equals("JGO") || cleanAbrev.equals("SET") || cleanNombre.contains("JUEGO")) {
            return "SET";
        }
        if (cleanAbrev.equals("PQT") || cleanAbrev.equals("PK") || cleanNombre.contains("PAQUETE")) {
            return "PK";
        }
        if (cleanAbrev.equals("PAR") || cleanAbrev.equals("PR") || cleanNombre.contains("PAR")) {
            return "PR";
        }
        if (cleanAbrev.equals("DOC") || cleanAbrev.equals("DZN") || cleanNombre.contains("DOCENA")) {
            return "DZN";
        }
        if (cleanAbrev.equals("BLD") || cleanAbrev.equals("BJ") || cleanNombre.contains("BALDE")) {
            return "BJ";
        }
        return "NIU";
    }

    private String resolveSunatUnitCode(Producto producto) {
        if (producto == null || producto.getUnidad() == null) {
            return "NIU";
        }
        return mapToSunatUnitCode(producto.getUnidad().getAbreviatura(), producto.getUnidad().getNombre());
    }

    public byte[] generarXMLNotaCredito(NotaCredito nc, ConfiguracionEmpresa config) throws Exception {
        DocumentBuilderFactory docFactory = DocumentBuilderFactory.newInstance();
        docFactory.setNamespaceAware(true);
        DocumentBuilder docBuilder = docFactory.newDocumentBuilder();
        Document doc = docBuilder.newDocument();

        // Root Element (CreditNote)
        Element creditNote = doc.createElementNS("urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2", "CreditNote");
        creditNote.setAttribute("xmlns", "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2");
        creditNote.setAttribute("xmlns:cac", "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2");
        creditNote.setAttribute("xmlns:cbc", "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2");
        creditNote.setAttribute("xmlns:ccts", "urn:un:unece:uncefact:documentation:2");
        creditNote.setAttribute("xmlns:ds", "http://www.w3.org/2000/09/xmldsig#");
        creditNote.setAttribute("xmlns:ext", "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2");
        creditNote.setAttribute("xmlns:qdt", "urn:oasis:names:specification:ubl:schema:xsd:QualifiedDatatypes-2");
        creditNote.setAttribute("xmlns:sac", "urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1");
        creditNote.setAttribute("xmlns:udt", "urn:un:unece:uncefact:data:specification:UnqualifiedDataTypesSchemaModule:2");
        doc.appendChild(creditNote);

        // UBL Extensions
        Element extExtensions = doc.createElement("ext:UBLExtensions");
        creditNote.appendChild(extExtensions);
        Element extExtension = doc.createElement("ext:UBLExtension");
        extExtensions.appendChild(extExtension);
        Element extContent = doc.createElement("ext:ExtensionContent");
        extExtension.appendChild(extContent);

        appendChildWithText(doc, creditNote, "cbc:UBLVersionID", "2.1");
        appendChildWithText(doc, creditNote, "cbc:CustomizationID", "2.0");
        
        appendChildWithText(doc, creditNote, "cbc:ID", nc.getNumeroDocumento());
        
        DateTimeFormatter dateFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        DateTimeFormatter timeFormatter = DateTimeFormatter.ofPattern("HH:mm:ss");
        appendChildWithText(doc, creditNote, "cbc:IssueDate", nc.getFechaEmision().format(dateFormatter));
        appendChildWithText(doc, creditNote, "cbc:IssueTime", nc.getFechaEmision().format(timeFormatter));

        appendChildWithText(doc, creditNote, "cbc:DocumentCurrencyCode", "PEN").setAttribute("listID", "ISO 4217 Alpha");

        // DiscrepancyResponse
        Element discrepancyResponse = doc.createElement("cac:DiscrepancyResponse");
        creditNote.appendChild(discrepancyResponse);
        appendChildWithText(doc, discrepancyResponse, "cbc:ReferenceID", nc.getVenta().getNumeroComprobante());
        appendChildWithText(doc, discrepancyResponse, "cbc:ResponseCode", nc.getCodigoMotivo());
        appendChildWithText(doc, discrepancyResponse, "cbc:Description", nc.getMotivoDescripcion());

        // BillingReference
        Element billingReference = doc.createElement("cac:BillingReference");
        creditNote.appendChild(billingReference);
        Element invoiceDocumentReference = doc.createElement("cac:InvoiceDocumentReference");
        billingReference.appendChild(invoiceDocumentReference);
        appendChildWithText(doc, invoiceDocumentReference, "cbc:ID", nc.getVenta().getNumeroComprobante());
        appendChildWithText(doc, invoiceDocumentReference, "cbc:DocumentTypeCode", nc.getVenta().getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "01" : "03");

        // AccountingSupplierParty
        Element supplierParty = doc.createElement("cac:AccountingSupplierParty");
        creditNote.appendChild(supplierParty);
        Element supplierPartyTax = doc.createElement("cac:Party");
        supplierParty.appendChild(supplierPartyTax);
        Element partyIdentification = doc.createElement("cac:PartyIdentification");
        supplierPartyTax.appendChild(partyIdentification);
        appendChildWithText(doc, partyIdentification, "cbc:ID", config.getRuc()).setAttribute("schemeID", "6");
        Element partyName = doc.createElement("cac:PartyName");
        supplierPartyTax.appendChild(partyName);
        appendChildWithText(doc, partyName, "cbc:Name", config.getRazonSocial());
        Element partyLegalEntity = doc.createElement("cac:PartyLegalEntity");
        supplierPartyTax.appendChild(partyLegalEntity);
        appendChildWithText(doc, partyLegalEntity, "cbc:RegistrationName", config.getRazonSocial());
        Element registrationAddress = doc.createElement("cac:RegistrationAddress");
        partyLegalEntity.appendChild(registrationAddress);
        appendChildWithText(doc, registrationAddress, "cbc:AddressTypeCode", "0000"); // Domicilio Fiscal
        Element addressLine = doc.createElement("cac:AddressLine");
        registrationAddress.appendChild(addressLine);
        appendChildWithText(doc, addressLine, "cbc:Line", config.getDireccion() != null ? config.getDireccion() : "DIRECCION");

        // AccountingCustomerParty
        Element customerParty = doc.createElement("cac:AccountingCustomerParty");
        creditNote.appendChild(customerParty);
        Element customerPartyTax = doc.createElement("cac:Party");
        customerParty.appendChild(customerPartyTax);
        Element customerPartyIdent = doc.createElement("cac:PartyIdentification");
        customerPartyTax.appendChild(customerPartyIdent);
        String clienteDocType = "0"; // Catálogo 06 SUNAT: 0 = Sin documento / Clientes Varios
        String clienteDocNum = "00000000";
        String clienteNombre = "CLIENTES VARIOS";

        if (nc.getCliente() != null) {
            clienteNombre = nc.getCliente().getRazonSocial() != null ? nc.getCliente().getRazonSocial() : 
                (nc.getCliente().getNombres() + (nc.getCliente().getApellidos() != null ? " " + nc.getCliente().getApellidos() : ""));
            clienteDocNum = nc.getCliente().getNumeroDocumento() != null ? nc.getCliente().getNumeroDocumento().trim() : "00000000";
            if (clienteDocNum != null && clienteDocNum.length() == 11) {
                clienteDocType = "6"; // RUC
            } else if (clienteDocNum != null && clienteDocNum.length() == 8) {
                clienteDocType = "1"; // DNI
            }
        }

        appendChildWithText(doc, customerPartyIdent, "cbc:ID", clienteDocNum).setAttribute("schemeID", clienteDocType);
        Element customerPartyLegalEntity = doc.createElement("cac:PartyLegalEntity");
        customerPartyTax.appendChild(customerPartyLegalEntity);
        appendChildWithText(doc, customerPartyLegalEntity, "cbc:RegistrationName", clienteNombre);

        // TaxTotal
        Element taxTotal = doc.createElement("cac:TaxTotal");
        creditNote.appendChild(taxTotal);
        appendChildWithText(doc, taxTotal, "cbc:TaxAmount", nc.getIgv().setScale(2, RoundingMode.HALF_UP).toString()).setAttribute("currencyID", "PEN");
        
        Element taxSubtotal = doc.createElement("cac:TaxSubtotal");
        taxTotal.appendChild(taxSubtotal);
        appendChildWithText(doc, taxSubtotal, "cbc:TaxableAmount", nc.getSubtotal().setScale(2, RoundingMode.HALF_UP).toString()).setAttribute("currencyID", "PEN");
        appendChildWithText(doc, taxSubtotal, "cbc:TaxAmount", nc.getIgv().setScale(2, RoundingMode.HALF_UP).toString()).setAttribute("currencyID", "PEN");
        Element taxCategory = doc.createElement("cac:TaxCategory");
        taxSubtotal.appendChild(taxCategory);
        Element taxScheme = doc.createElement("cac:TaxScheme");
        taxCategory.appendChild(taxScheme);
        appendChildWithText(doc, taxScheme, "cbc:ID", "1000");
        appendChildWithText(doc, taxScheme, "cbc:Name", "IGV");
        appendChildWithText(doc, taxScheme, "cbc:TaxTypeCode", "VAT");

        // LegalMonetaryTotal
        Element legalMonetaryTotal = doc.createElement("cac:LegalMonetaryTotal");
        creditNote.appendChild(legalMonetaryTotal);
        appendChildWithText(doc, legalMonetaryTotal, "cbc:PayableAmount", nc.getTotal().setScale(2, RoundingMode.HALF_UP).toString()).setAttribute("currencyID", "PEN");

        // CreditNoteLines
        int lineId = 1;
        for (NotaCreditoDetalle det : nc.getDetalles()) {
            Element line = doc.createElement("cac:CreditNoteLine");
            creditNote.appendChild(line);
            
            appendChildWithText(doc, line, "cbc:ID", String.valueOf(lineId++));
            String sunatUnit = resolveSunatUnitCode(det.getProducto());
            appendChildWithText(doc, line, "cbc:CreditedQuantity", det.getCantidad().setScale(2, RoundingMode.HALF_UP).toString()).setAttribute("unitCode", sunatUnit);
            
            BigDecimal lineTotalWithoutIgv = det.getSubtotal().divide(new BigDecimal("1.18"), 2, RoundingMode.HALF_UP);
            appendChildWithText(doc, line, "cbc:LineExtensionAmount", lineTotalWithoutIgv.toString()).setAttribute("currencyID", "PEN");
            
            Element pricingReference = doc.createElement("cac:PricingReference");
            line.appendChild(pricingReference);
            Element altConditionPrice = doc.createElement("cac:AlternativeConditionPrice");
            pricingReference.appendChild(altConditionPrice);
            appendChildWithText(doc, altConditionPrice, "cbc:PriceAmount", det.getPrecioUnitario().setScale(2, RoundingMode.HALF_UP).toString()).setAttribute("currencyID", "PEN");
            appendChildWithText(doc, altConditionPrice, "cbc:PriceTypeCode", "01");

            Element lineTaxTotal = doc.createElement("cac:TaxTotal");
            line.appendChild(lineTaxTotal);
            BigDecimal lineIgv = det.getSubtotal().subtract(lineTotalWithoutIgv).setScale(2, RoundingMode.HALF_UP);
            appendChildWithText(doc, lineTaxTotal, "cbc:TaxAmount", lineIgv.toString()).setAttribute("currencyID", "PEN");
            Element lineTaxSubtotal = doc.createElement("cac:TaxSubtotal");
            lineTaxTotal.appendChild(lineTaxSubtotal);
            appendChildWithText(doc, lineTaxSubtotal, "cbc:TaxableAmount", lineTotalWithoutIgv.toString()).setAttribute("currencyID", "PEN");
            appendChildWithText(doc, lineTaxSubtotal, "cbc:TaxAmount", lineIgv.toString()).setAttribute("currencyID", "PEN");
            Element lineTaxCategory = doc.createElement("cac:TaxCategory");
            lineTaxSubtotal.appendChild(lineTaxCategory);
            appendChildWithText(doc, lineTaxCategory, "cbc:Percent", "18.00");
            appendChildWithText(doc, lineTaxCategory, "cbc:TaxExemptionReasonCode", "10");
            Element lineTaxScheme = doc.createElement("cac:TaxScheme");
            lineTaxCategory.appendChild(lineTaxScheme);
            appendChildWithText(doc, lineTaxScheme, "cbc:ID", "1000");
            appendChildWithText(doc, lineTaxScheme, "cbc:Name", "IGV");
            appendChildWithText(doc, lineTaxScheme, "cbc:TaxTypeCode", "VAT");

            Element item = doc.createElement("cac:Item");
            line.appendChild(item);
            appendChildWithText(doc, item, "cbc:Description", det.getProducto() != null ? det.getProducto().getNombreCorto() : "PRODUCTO");
            
            Element price = doc.createElement("cac:Price");
            line.appendChild(price);
            BigDecimal priceWithoutIgv = det.getPrecioUnitario().divide(new BigDecimal("1.18"), 2, RoundingMode.HALF_UP);
            appendChildWithText(doc, price, "cbc:PriceAmount", priceWithoutIgv.toString()).setAttribute("currencyID", "PEN");
        }

        TransformerFactory transformerFactory = TransformerFactory.newInstance();
        Transformer transformer = transformerFactory.newTransformer();
        transformer.setOutputProperty(OutputKeys.ENCODING, "ISO-8859-1");
        DOMSource source = new DOMSource(doc);
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        StreamResult result = new StreamResult(outputStream);
        transformer.transform(source, result);
        
        return outputStream.toByteArray();
    }

    public byte[] generarXMLGuia(com.alex.erp_backend.modules.ventas.model.GuiaRemision guia, ConfiguracionEmpresa config) throws Exception {
        DocumentBuilderFactory docFactory = DocumentBuilderFactory.newInstance();
        docFactory.setNamespaceAware(true);
        DocumentBuilder docBuilder = docFactory.newDocumentBuilder();
        Document doc = docBuilder.newDocument();

        // Root Element (DespatchAdvice)
        Element despatchAdvice = doc.createElementNS("urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2", "DespatchAdvice");
        despatchAdvice.setAttribute("xmlns", "urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2");
        despatchAdvice.setAttribute("xmlns:cac", "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2");
        despatchAdvice.setAttribute("xmlns:cbc", "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2");
        despatchAdvice.setAttribute("xmlns:ds", "http://www.w3.org/2000/09/xmldsig#");
        despatchAdvice.setAttribute("xmlns:ext", "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2");
        doc.appendChild(despatchAdvice);

        // UBL Extensions
        Element extExtensions = doc.createElement("ext:UBLExtensions");
        despatchAdvice.appendChild(extExtensions);
        Element extExtension = doc.createElement("ext:UBLExtension");
        extExtensions.appendChild(extExtension);
        Element extContent = doc.createElement("ext:ExtensionContent");
        extExtension.appendChild(extContent); // The signature will be injected here by SunatSigner

        // UBL Version
        appendChildWithText(doc, despatchAdvice, "cbc:UBLVersionID", "2.1");
        appendChildWithText(doc, despatchAdvice, "cbc:CustomizationID", "2.0");

        // Document ID
        appendChildWithText(doc, despatchAdvice, "cbc:ID", guia.getNumeroDocumento());
        
        // Dates
        DateTimeFormatter dateFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        DateTimeFormatter timeFormatter = DateTimeFormatter.ofPattern("HH:mm:ss");
        appendChildWithText(doc, despatchAdvice, "cbc:IssueDate", guia.getFechaEmision().format(dateFormatter));
        appendChildWithText(doc, despatchAdvice, "cbc:IssueTime", guia.getFechaEmision().format(timeFormatter));
        
        // Type Code: 09 = Guia de Remision Remitente
        appendChildWithText(doc, despatchAdvice, "cbc:DespatchAdviceTypeCode", "09");

        // Order Reference (If from Sale)
        if (guia.getVenta() != null) {
            Element additionalDocRef = doc.createElement("cac:AdditionalDocumentReference");
            despatchAdvice.appendChild(additionalDocRef);
            appendChildWithText(doc, additionalDocRef, "cbc:ID", guia.getVenta().getNumeroComprobante());
            String refType = guia.getVenta().getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "01" : "03";
            appendChildWithText(doc, additionalDocRef, "cbc:DocumentTypeCode", refType);
            
            // RUC del emisor del documento relacionado (Obligatorio UBL 2.1 para guías)
            Element issuerParty = doc.createElement("cac:IssuerParty");
            additionalDocRef.appendChild(issuerParty);
            Element issuerPartyIdentification = doc.createElement("cac:PartyIdentification");
            issuerParty.appendChild(issuerPartyIdentification);
            appendChildWithText(doc, issuerPartyIdentification, "cbc:ID", config.getRuc()).setAttribute("schemeID", "6");
        }

        // DespatchSupplierParty (Emisor)
        Element supplierParty = doc.createElement("cac:DespatchSupplierParty");
        despatchAdvice.appendChild(supplierParty);
        Element supplierPartyTax = doc.createElement("cac:Party");
        supplierParty.appendChild(supplierPartyTax);
        Element partyIdentification = doc.createElement("cac:PartyIdentification");
        supplierPartyTax.appendChild(partyIdentification);
        appendChildWithText(doc, partyIdentification, "cbc:ID", config.getRuc()).setAttribute("schemeID", "6");
        Element partyLegalEntity = doc.createElement("cac:PartyLegalEntity");
        supplierPartyTax.appendChild(partyLegalEntity);
        appendChildWithText(doc, partyLegalEntity, "cbc:RegistrationName", config.getRazonSocial());

        // DeliveryCustomerParty (Receptor)
        Element customerParty = doc.createElement("cac:DeliveryCustomerParty");
        despatchAdvice.appendChild(customerParty);
        Element customerPartyTax = doc.createElement("cac:Party");
        customerParty.appendChild(customerPartyTax);
        Element customerPartyIdentification = doc.createElement("cac:PartyIdentification");
        customerPartyTax.appendChild(customerPartyIdentification);
        
        String clienteDocType = "1";
        String clienteDocNum = guia.getCliente().getNumeroDocumento();
        if (clienteDocNum != null && clienteDocNum.length() == 11) clienteDocType = "6";
        appendChildWithText(doc, customerPartyIdentification, "cbc:ID", clienteDocNum).setAttribute("schemeID", clienteDocType);
        
        Element customerPartyLegalEntity = doc.createElement("cac:PartyLegalEntity");
        customerPartyTax.appendChild(customerPartyLegalEntity);
        String clienteNombre = guia.getCliente().getRazonSocial() != null ? guia.getCliente().getRazonSocial() : guia.getCliente().getNombres() + " " + guia.getCliente().getApellidos();
        appendChildWithText(doc, customerPartyLegalEntity, "cbc:RegistrationName", clienteNombre);

        // Shipment
        Element shipment = doc.createElement("cac:Shipment");
        despatchAdvice.appendChild(shipment);
        appendChildWithText(doc, shipment, "cbc:ID", "1");
        
        // HandlingCode: 01 = Venta
        appendChildWithText(doc, shipment, "cbc:HandlingCode", guia.getMotivoTraslado() != null ? guia.getMotivoTraslado() : "01");
        appendChildWithText(doc, shipment, "cbc:HandlingInstructions", "VENTA");
        
        // GrossWeight
        appendChildWithText(doc, shipment, "cbc:GrossWeightMeasure", guia.getPesoTotal() != null ? guia.getPesoTotal().toString() : "1.00").setAttribute("unitCode", "KGM");
        
        // ShipmentStage
        Element shipmentStage = doc.createElement("cac:ShipmentStage");
        shipment.appendChild(shipmentStage);
        
        // TransportModeCode: 01 = Publico, 02 = Privado
        String modalidad = guia.getModalidadTraslado() != null ? guia.getModalidadTraslado() : "02";
        appendChildWithText(doc, shipmentStage, "cbc:TransportModeCode", modalidad);
        
        Element transitPeriod = doc.createElement("cac:TransitPeriod");
        shipmentStage.appendChild(transitPeriod);
        appendChildWithText(doc, transitPeriod, "cbc:StartDate", guia.getFechaTraslado().format(dateFormatter));
        
        if ("01".equals(modalidad)) {
            Element carrierParty = doc.createElement("cac:CarrierParty");
            shipmentStage.appendChild(carrierParty);
            Element carrierPartyIdentification = doc.createElement("cac:PartyIdentification");
            carrierParty.appendChild(carrierPartyIdentification);
            String transRuc = (guia.getTransportistaRuc() != null && !guia.getTransportistaRuc().trim().isEmpty()) ? guia.getTransportistaRuc() : config.getRuc(); // RUC propio como fallback válido
            appendChildWithText(doc, carrierPartyIdentification, "cbc:ID", transRuc).setAttribute("schemeID", "6");
            Element partyName = doc.createElement("cac:PartyLegalEntity");
            carrierParty.appendChild(partyName);
            String transNom = (guia.getTransportistaNombre() != null && !guia.getTransportistaNombre().trim().isEmpty()) ? guia.getTransportistaNombre() : config.getRazonSocial();
            appendChildWithText(doc, partyName, "cbc:RegistrationName", transNom);
        } else {
            Element driverPerson = doc.createElement("cac:DriverPerson");
            shipmentStage.appendChild(driverPerson);
            String dni = (guia.getConductorDni() != null && !guia.getConductorDni().trim().isEmpty()) ? guia.getConductorDni() : "00000000"; // Fallback para pruebas
            appendChildWithText(doc, driverPerson, "cbc:ID", dni).setAttribute("schemeID", "1");
            
            // TransportMeans (Vehicle)
            if (guia.getVehiculoPlaca() != null && !guia.getVehiculoPlaca().trim().isEmpty()) {
                Element transportMeans = doc.createElement("cac:TransportMeans");
                shipmentStage.appendChild(transportMeans);
                Element roadTransport = doc.createElement("cac:RoadTransport");
                transportMeans.appendChild(roadTransport);
                appendChildWithText(doc, roadTransport, "cbc:LicensePlateID", guia.getVehiculoPlaca());
            }
        }
        
        // Fecha de entrega de bienes al transportista (Obligatorio en Modalidad 01 según nueva regla)
        if ("01".equals(modalidad)) {
            Element loadingTransportEvent = doc.createElement("cac:LoadingTransportEvent");
            shipmentStage.appendChild(loadingTransportEvent);
            // Normalmente la fecha de entrega es la misma fecha de traslado
            appendChildWithText(doc, loadingTransportEvent, "cbc:OccurrenceDate", guia.getFechaTraslado().format(dateFormatter));
        }
        
        // Delivery
        Element delivery = doc.createElement("cac:Delivery");
        shipment.appendChild(delivery);
        Element deliveryAddress = doc.createElement("cac:DeliveryAddress");
        delivery.appendChild(deliveryAddress);
        appendChildWithText(doc, deliveryAddress, "cbc:ID", "150101"); // Ubigeo generico (Lima) si no hay
        Element deliveryAddressLine = doc.createElement("cac:AddressLine");
        deliveryAddress.appendChild(deliveryAddressLine);
        appendChildWithText(doc, deliveryAddressLine, "cbc:Line", guia.getDireccionLlegada() != null ? guia.getDireccionLlegada() : "DIRECCION LLEGADA");
        
        Element despatch = doc.createElement("cac:Despatch");
        delivery.appendChild(despatch);
        Element despatchAddress = doc.createElement("cac:DespatchAddress");
        despatch.appendChild(despatchAddress);
        appendChildWithText(doc, despatchAddress, "cbc:ID", "150101");
        Element despatchAddressLine = doc.createElement("cac:AddressLine");
        despatchAddress.appendChild(despatchAddressLine);
        appendChildWithText(doc, despatchAddressLine, "cbc:Line", guia.getDireccionPartida() != null ? guia.getDireccionPartida() : config.getDireccion());

        // DespatchLines
        int lineId = 1;
        for (com.alex.erp_backend.modules.ventas.model.GuiaRemisionDetalle det : guia.getDetalles()) {
            Element line = doc.createElement("cac:DespatchLine");
            despatchAdvice.appendChild(line);
            
            appendChildWithText(doc, line, "cbc:ID", String.valueOf(lineId++));
            String sunatUnit = resolveSunatUnitCode(det.getProducto());
            appendChildWithText(doc, line, "cbc:DeliveredQuantity", det.getCantidad().setScale(2, RoundingMode.HALF_UP).toString()).setAttribute("unitCode", sunatUnit);
            
            Element orderLineRef = doc.createElement("cac:OrderLineReference");
            line.appendChild(orderLineRef);
            appendChildWithText(doc, orderLineRef, "cbc:LineID", String.valueOf(lineId - 1));

            Element item = doc.createElement("cac:Item");
            line.appendChild(item);
            appendChildWithText(doc, item, "cbc:Description", det.getDescripcionPersonalizada() != null ? det.getDescripcionPersonalizada() : (det.getProducto() != null ? det.getProducto().getNombreCorto() : "PRODUCTO"));
            
            Element sellersItemIdent = doc.createElement("cac:SellersItemIdentification");
            item.appendChild(sellersItemIdent);
            appendChildWithText(doc, sellersItemIdent, "cbc:ID", det.getProducto() != null ? det.getProducto().getCodigo() : "001");
        }

        // Output
        TransformerFactory transformerFactory = TransformerFactory.newInstance();
        Transformer transformer = transformerFactory.newTransformer();
        transformer.setOutputProperty(OutputKeys.ENCODING, "ISO-8859-1");
        DOMSource source = new DOMSource(doc);
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        StreamResult result = new StreamResult(outputStream);
        transformer.transform(source, result);
        
        return outputStream.toByteArray();
    }

    /** Importes pre-calculados de una línea de factura (importes con y sin IGV). */
    private static final class LineaFactura {
        final VentaDetalle detalle;
        final BigDecimal cantidad;
        final BigDecimal precioConIgv;
        final BigDecimal valorUnitario;
        final BigDecimal valorVenta;
        final BigDecimal igv;
        final BigDecimal importeConIgv;

        LineaFactura(VentaDetalle detalle, BigDecimal cantidad, BigDecimal precioConIgv,
                     BigDecimal valorUnitario, BigDecimal valorVenta, BigDecimal igv,
                     BigDecimal importeConIgv) {
            this.detalle = detalle;
            this.cantidad = cantidad;
            this.precioConIgv = precioConIgv;
            this.valorUnitario = valorUnitario;
            this.valorVenta = valorVenta;
            this.igv = igv;
            this.importeConIgv = importeConIgv;
        }
    }
}

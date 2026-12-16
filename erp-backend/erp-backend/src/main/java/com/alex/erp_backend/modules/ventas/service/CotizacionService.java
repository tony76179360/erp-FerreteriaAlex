package com.alex.erp_backend.modules.ventas.service;

import com.alex.erp_backend.modules.clientes.model.Cliente;
import com.alex.erp_backend.modules.clientes.repository.ClienteRepository;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import com.alex.erp_backend.modules.ventas.dto.CotizacionDTO;
import com.alex.erp_backend.modules.ventas.dto.CotizacionDetalleDTO;
import com.alex.erp_backend.modules.ventas.mapper.CotizacionMapper;
import com.alex.erp_backend.modules.ventas.model.Cotizacion;
import com.alex.erp_backend.modules.ventas.model.CotizacionDetalle;
import com.alex.erp_backend.modules.ventas.repository.CotizacionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class CotizacionService {

    @Autowired
    private CotizacionRepository cotizacionRepository;

    @Autowired
    private CotizacionMapper cotizacionMapper;

    @Autowired
    private ClienteRepository clienteRepository;

    @Autowired
    private ProductoRepository productoRepository;

    @Transactional(readOnly = true)
    public List<CotizacionDTO> findAll() {
        return cotizacionRepository.findAll().stream()
                .map(cotizacion -> {
                    CotizacionDTO dto = cotizacionMapper.toDTO(cotizacion);
                    buildAccesorios(cotizacion, dto);
                    return dto;
                })
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public CotizacionDTO findById(Long id) {
        return cotizacionRepository.findById(id)
                .map(cotizacion -> {
                    CotizacionDTO dto = cotizacionMapper.toDTO(cotizacion);
                    buildAccesorios(cotizacion, dto);
                    return dto;
                })
                .orElseThrow(() -> new RuntimeException("Cotización no encontrada con ID: " + id));
    }

    private void buildAccesorios(Cotizacion cotizacion, CotizacionDTO dto) {
        List<CotizacionDetalleDTO> padres = new java.util.ArrayList<>();
        List<CotizacionDetalleDTO> allDetalles = dto.getDetalles();
        if (allDetalles == null) return;
        
        for (CotizacionDetalleDTO det : allDetalles) {
            if (det.getEsAccesorio() != null && det.getEsAccesorio()) {
                continue; // Processed as child
            }
            List<CotizacionDetalleDTO> accesorios = allDetalles.stream()
                .filter(a -> a.getEsAccesorio() != null && a.getEsAccesorio() && a.getParentId() != null && a.getParentId().equals(det.getId()))
                .collect(Collectors.toList());
            if (!accesorios.isEmpty()) {
                det.setAccesorios(accesorios);
                det.setProductoNombre(buildComboName(det.getProductoNombre(), accesorios));
            }
            padres.add(det);
        }
        dto.setDetalles(padres);
    }

    private String buildComboName(String baseNombre, List<CotizacionDetalleDTO> accesorios) {
        if (accesorios == null || accesorios.isEmpty()) return baseNombre;
        
        String base = (baseNombre != null ? baseNombre : "").trim();
        boolean esPerno = base.toLowerCase().contains("perno");
        
        if (esPerno) {
            boolean tieneTuerca = false;
            boolean tienePlano = false;
            boolean tienePresion = false;
            
            for (CotizacionDetalleDTO ar : accesorios) {
                String n = (ar.getProductoNombre() != null ? ar.getProductoNombre() : "").toLowerCase();
                BigDecimal cant = ar.getCantidad() != null ? ar.getCantidad() : BigDecimal.ZERO;
                if (cant.compareTo(BigDecimal.ZERO) > 0) {
                    if (n.contains("tuerca")) tieneTuerca = true;
                    if (n.contains("plano") || n.contains("plana")) tienePlano = true;
                    if (n.contains("presion") || n.contains("presión") || n.contains("grower")) tienePresion = true;
                }
            }
            
            if (tieneTuerca && tienePlano && tienePresion) {
                if (base.toUpperCase().endsWith("COMPLETO")) return base;
                return base + " COMPLETO";
            }
        }
        
        String accStr = accesorios.stream()
                .map(CotizacionDetalleDTO::getProductoNombre)
                .filter(s -> s != null && !s.isEmpty())
                .reduce((a, b) -> a + ", " + b)
                .orElse("");
        if (accStr.isEmpty()) return base;
        return base + " + " + accStr;
    }

    @Transactional
    public CotizacionDTO create(CotizacionDTO dto) {
        Cotizacion cotizacion = cotizacionMapper.toEntity(dto);
        cotizacion.setFecha(LocalDateTime.now());
        cotizacion.setEstado(Cotizacion.EstadoCotizacion.PENDIENTE);

        // Generar número de documento temporal si no viene
        if (cotizacion.getNumeroDocumento() == null || cotizacion.getNumeroDocumento().isEmpty()) {
            cotizacion.setNumeroDocumento("COT-" + System.currentTimeMillis());
        }

        if (dto.getClienteId() != null) {
            Cliente cliente = clienteRepository.findById(dto.getClienteId())
                    .orElseThrow(() -> new RuntimeException("Cliente no encontrado con ID: " + dto.getClienteId()));
            cotizacion.setCliente(cliente);
        }

        if (dto.getUsuarioId() != null) {
            cotizacion.setUsuarioId(dto.getUsuarioId());
        }
        cotizacion.setVendedor(dto.getAtencion()); // O el campo que queramos usar como vendedor

        BigDecimal subtotalCotizacion = BigDecimal.ZERO;
        BigDecimal igvCotizacion = BigDecimal.ZERO;
        BigDecimal totalCotizacion = BigDecimal.ZERO;
        BigDecimal aumentoCotizacion = BigDecimal.ZERO;
        BigDecimal descuentoCotizacion = BigDecimal.ZERO;

        for (CotizacionDetalleDTO detDto : dto.getDetalles()) {
            CotizacionDetalle detalle = cotizacionMapper.toDetalleEntity(detDto);
            
            Producto producto = productoRepository.findById(detDto.getProductoId())
                    .orElseThrow(() -> new RuntimeException("Producto no encontrado con ID: " + detDto.getProductoId()));
            detalle.setProducto(producto);
            detalle.setCotizacion(cotizacion);

            // Cálculos
            BigDecimal cantidad = detalle.getCantidad() != null ? detalle.getCantidad() : BigDecimal.ZERO;
            BigDecimal precioUnitario = detalle.getPrecioUnitario() != null ? detalle.getPrecioUnitario() : BigDecimal.ZERO;
            BigDecimal descuento = detalle.getDescuento() != null ? detalle.getDescuento() : BigDecimal.ZERO;
            BigDecimal aumento = detalle.getAumento() != null ? detalle.getAumento() : BigDecimal.ZERO;
            
            BigDecimal valorVentaUnitario = precioUnitario; 
            BigDecimal totalDetalleDesc = detDto.getSubtotal() != null 
                    ? detDto.getSubtotal() 
                    : cantidad.multiply(valorVentaUnitario).subtract(descuento);

            // Asumiendo que el precio incluye IGV si la DB está configurada así.
            // Para igualar el PDF, el "Valor Venta" incluye IGV.
            BigDecimal factorIgv = BigDecimal.ONE.add(cotizacion.getPorcentajeIgv().divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP));
            BigDecimal subtotalSinIgv = totalDetalleDesc.divide(factorIgv, 2, RoundingMode.HALF_UP);
            BigDecimal igvDetalle = totalDetalleDesc.subtract(subtotalSinIgv);

            detalle.setSubtotal(totalDetalleDesc); // Subtotal total incluyendo igv según PDF "Valor Venta"
            detalle.setIgv(igvDetalle);
            detalle.setTotal(totalDetalleDesc);
            detalle.setEsAccesorio(false);
            
            subtotalCotizacion = subtotalCotizacion.add(subtotalSinIgv);
            igvCotizacion = igvCotizacion.add(igvDetalle);
            totalCotizacion = totalCotizacion.add(totalDetalleDesc);
            aumentoCotizacion = aumentoCotizacion.add(cantidad.multiply(aumento));
            descuentoCotizacion = descuentoCotizacion.add(descuento);

            cotizacion.getDetalles().add(detalle);
        }

        cotizacion.setSubtotal(dto.getSubtotal() != null ? dto.getSubtotal() : subtotalCotizacion);
        cotizacion.setIgv(dto.getIgv() != null ? dto.getIgv() : igvCotizacion);
        cotizacion.setTotal(dto.getTotal() != null ? dto.getTotal() : totalCotizacion);
        cotizacion.setAumento(dto.getAumento() != null ? dto.getAumento() : aumentoCotizacion);
        cotizacion.setDescuento(dto.getDescuento() != null ? dto.getDescuento() : descuentoCotizacion);

        Cotizacion saved = cotizacionRepository.save(cotizacion);
        
        // Ahora guardamos los accesorios
        boolean hasAccesorios = false;
        for (int i = 0; i < dto.getDetalles().size(); i++) {
            CotizacionDetalleDTO detDto = dto.getDetalles().get(i);
            CotizacionDetalle savedDetalle = saved.getDetalles().get(i); // Asume el mismo orden

            if (detDto.getAccesorios() != null && !detDto.getAccesorios().isEmpty()) {
                for (CotizacionDetalleDTO accDto : detDto.getAccesorios()) {
                    CotizacionDetalle acc = cotizacionMapper.toDetalleEntity(accDto);
                    acc.setCotizacion(saved);
                    Producto accProd = productoRepository.findById(accDto.getProductoId()).orElseThrow();
                    acc.setProducto(accProd);
                    acc.setEsAccesorio(true);
                    acc.setParentId(savedDetalle.getId());
                    acc.setCantidad(accDto.getCantidad() != null ? accDto.getCantidad() : BigDecimal.ONE);
                    BigDecimal pUnit = accDto.getPrecioUnitario() != null ? accDto.getPrecioUnitario() : BigDecimal.ZERO;
                    BigDecimal sub = accDto.getSubtotal() != null ? accDto.getSubtotal() : pUnit.multiply(acc.getCantidad());
                    acc.setPrecioUnitario(pUnit); 
                    acc.setSubtotal(sub);
                    acc.setTotal(sub);
                    acc.setDescuento(BigDecimal.ZERO);
                    acc.setIgv(BigDecimal.ZERO);
                    saved.getDetalles().add(acc);
                    hasAccesorios = true;
                }
            }
        }
        
        if (hasAccesorios) {
            saved = cotizacionRepository.save(saved);
        }

        // Actualizar número de documento correctamente si queremos uno autogenerado
        saved.setNumeroDocumento(String.format("N°-%06d", saved.getId()));
        cotizacionRepository.save(saved);

        CotizacionDTO dtoResponse = cotizacionMapper.toDTO(saved);
        buildAccesorios(saved, dtoResponse);
        return dtoResponse;
    }

    @Transactional
    public CotizacionDTO update(Long id, CotizacionDTO dto) {
        Cotizacion cotizacion = cotizacionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Cotización no encontrada con ID: " + id));

        if (dto.getClienteId() != null) {
            Cliente cliente = clienteRepository.findById(dto.getClienteId())
                    .orElseThrow(() -> new RuntimeException("Cliente no encontrado con ID: " + dto.getClienteId()));
            cotizacion.setCliente(cliente);
        } else {
            cotizacion.setCliente(null);
        }

        if (dto.getAtencion() != null) {
            cotizacion.setAtencion(dto.getAtencion());
            cotizacion.setVendedor(dto.getAtencion());
        }
        if (dto.getPlazoEntrega() != null) {
            cotizacion.setPlazoEntrega(dto.getPlazoEntrega());
        }
        if (dto.getFormaPago() != null) {
            cotizacion.setFormaPago(dto.getFormaPago());
        }
        if (dto.getValidezOferta() != null) {
            cotizacion.setValidezOferta(dto.getValidezOferta());
        }
        if (dto.getObservaciones() != null) {
            cotizacion.setObservaciones(dto.getObservaciones());
        }
        if (dto.getEstado() != null) {
            try {
                cotizacion.setEstado(Cotizacion.EstadoCotizacion.valueOf(dto.getEstado()));
            } catch (Exception ignored) {}
        }
        if (dto.getMoneda() != null) {
            try {
                cotizacion.setMoneda(Cotizacion.Moneda.valueOf(dto.getMoneda()));
            } catch (Exception ignored) {}
        }
        if (dto.getPorcentajeIgv() != null) {
            cotizacion.setPorcentajeIgv(dto.getPorcentajeIgv());
        }

        // Limpiar detalles previos
        cotizacion.getDetalles().clear();
        cotizacionRepository.saveAndFlush(cotizacion);

        BigDecimal subtotalCotizacion = BigDecimal.ZERO;
        BigDecimal igvCotizacion = BigDecimal.ZERO;
        BigDecimal totalCotizacion = BigDecimal.ZERO;
        BigDecimal aumentoCotizacion = BigDecimal.ZERO;
        BigDecimal descuentoCotizacion = BigDecimal.ZERO;

        for (CotizacionDetalleDTO detDto : dto.getDetalles()) {
            CotizacionDetalle detalle = cotizacionMapper.toDetalleEntity(detDto);
            detalle.setId(null);
            
            Producto producto = productoRepository.findById(detDto.getProductoId())
                    .orElseThrow(() -> new RuntimeException("Producto no encontrado con ID: " + detDto.getProductoId()));
            detalle.setProducto(producto);
            detalle.setCotizacion(cotizacion);

            BigDecimal cantidad = detalle.getCantidad() != null ? detalle.getCantidad() : BigDecimal.ZERO;
            BigDecimal precioUnitario = detalle.getPrecioUnitario() != null ? detalle.getPrecioUnitario() : BigDecimal.ZERO;
            BigDecimal descuento = detalle.getDescuento() != null ? detalle.getDescuento() : BigDecimal.ZERO;
            BigDecimal aumento = detalle.getAumento() != null ? detalle.getAumento() : BigDecimal.ZERO;
            
            BigDecimal valorVentaUnitario = precioUnitario; 
            BigDecimal totalDetalleDesc = detDto.getSubtotal() != null 
                    ? detDto.getSubtotal() 
                    : cantidad.multiply(valorVentaUnitario).subtract(descuento);

            BigDecimal factorIgv = BigDecimal.ONE.add(cotizacion.getPorcentajeIgv().divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP));
            BigDecimal subtotalSinIgv = totalDetalleDesc.divide(factorIgv, 2, RoundingMode.HALF_UP);
            BigDecimal igvDetalle = totalDetalleDesc.subtract(subtotalSinIgv);

            detalle.setSubtotal(totalDetalleDesc);
            detalle.setIgv(igvDetalle);
            detalle.setTotal(totalDetalleDesc);
            detalle.setEsAccesorio(false);
            
            subtotalCotizacion = subtotalCotizacion.add(subtotalSinIgv);
            igvCotizacion = igvCotizacion.add(igvDetalle);
            totalCotizacion = totalCotizacion.add(totalDetalleDesc);
            aumentoCotizacion = aumentoCotizacion.add(cantidad.multiply(aumento));
            descuentoCotizacion = descuentoCotizacion.add(descuento);

            cotizacion.getDetalles().add(detalle);
        }

        cotizacion.setSubtotal(dto.getSubtotal() != null ? dto.getSubtotal() : subtotalCotizacion);
        cotizacion.setIgv(dto.getIgv() != null ? dto.getIgv() : igvCotizacion);
        cotizacion.setTotal(dto.getTotal() != null ? dto.getTotal() : totalCotizacion);
        cotizacion.setAumento(dto.getAumento() != null ? dto.getAumento() : aumentoCotizacion);
        cotizacion.setDescuento(dto.getDescuento() != null ? dto.getDescuento() : descuentoCotizacion);

        Cotizacion saved = cotizacionRepository.save(cotizacion);
        
        // Guardar accesorios
        boolean hasAccesorios = false;
        for (int i = 0; i < dto.getDetalles().size(); i++) {
            CotizacionDetalleDTO detDto = dto.getDetalles().get(i);
            CotizacionDetalle savedDetalle = saved.getDetalles().get(i);

            if (detDto.getAccesorios() != null && !detDto.getAccesorios().isEmpty()) {
                for (CotizacionDetalleDTO accDto : detDto.getAccesorios()) {
                    CotizacionDetalle acc = cotizacionMapper.toDetalleEntity(accDto);
                    acc.setId(null);
                    acc.setCotizacion(saved);
                    Producto accProd = productoRepository.findById(accDto.getProductoId()).orElseThrow();
                    acc.setProducto(accProd);
                    acc.setEsAccesorio(true);
                    acc.setParentId(savedDetalle.getId());
                    acc.setCantidad(accDto.getCantidad() != null ? accDto.getCantidad() : BigDecimal.ONE);
                    BigDecimal pUnit = accDto.getPrecioUnitario() != null ? accDto.getPrecioUnitario() : BigDecimal.ZERO;
                    BigDecimal sub = accDto.getSubtotal() != null ? accDto.getSubtotal() : pUnit.multiply(acc.getCantidad());
                    acc.setPrecioUnitario(pUnit); 
                    acc.setSubtotal(sub);
                    acc.setTotal(sub);
                    acc.setDescuento(BigDecimal.ZERO);
                    acc.setIgv(BigDecimal.ZERO);
                    saved.getDetalles().add(acc);
                    hasAccesorios = true;
                }
            }
        }
        
        if (hasAccesorios) {
            saved = cotizacionRepository.save(saved);
        }

        CotizacionDTO dtoResponse = cotizacionMapper.toDTO(saved);
        buildAccesorios(saved, dtoResponse);
        return dtoResponse;
    }

    @Transactional
    public CotizacionDTO cambiarEstado(Long id, String nuevoEstado) {
        Cotizacion cotizacion = cotizacionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Cotización no encontrada con ID: " + id));
        if (nuevoEstado != null && !nuevoEstado.trim().isEmpty()) {
            try {
                cotizacion.setEstado(Cotizacion.EstadoCotizacion.valueOf(nuevoEstado.trim().toUpperCase()));
                cotizacionRepository.save(cotizacion);
            } catch (IllegalArgumentException e) {
                throw new RuntimeException("Estado inválido: " + nuevoEstado + ". Debe ser PENDIENTE, ACEPTADA, RECHAZADA o FACTURADA.");
            }
        }
        return findById(id);
    }
}

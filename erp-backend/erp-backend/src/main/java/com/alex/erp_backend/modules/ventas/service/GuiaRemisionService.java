package com.alex.erp_backend.modules.ventas.service;

import com.alex.erp_backend.modules.ventas.dto.DatosTransporteDTO;
import com.alex.erp_backend.modules.ventas.dto.GuiaRemisionDTO;
import com.alex.erp_backend.modules.ventas.dto.GuiaRemisionDetalleDTO;
import com.alex.erp_backend.modules.ventas.model.GuiaRemision;
import com.alex.erp_backend.modules.ventas.model.GuiaRemisionDetalle;
import com.alex.erp_backend.modules.ventas.model.Venta;
import com.alex.erp_backend.modules.ventas.model.VentaDetalle;
import com.alex.erp_backend.modules.ventas.repository.GuiaRemisionRepository;
import com.alex.erp_backend.modules.ventas.repository.VentaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class GuiaRemisionService {

    @Autowired
    private GuiaRemisionRepository guiaRemisionRepository;

    @Autowired
    private VentaRepository ventaRepository;

    @Autowired
    private VentaService ventaService;

    @Autowired
    private com.alex.erp_backend.modules.productos.repository.ProductoRepository productoRepository;

    @Autowired
    private com.alex.erp_backend.modules.sunat.service.SunatService sunatService;

    @Transactional
    public GuiaRemisionDTO generarDesdeVenta(Long ventaId, DatosTransporteDTO transporte) {
        Venta venta = ventaRepository.findById(ventaId)
                .orElseThrow(() -> new RuntimeException("Venta no encontrada"));

        GuiaRemision guia = new GuiaRemision();
        guia.setVenta(venta);
        guia.setCliente(venta.getCliente());
        
        // Generate number T001-00000xxx
        long count = guiaRemisionRepository.count() + 1;
        guia.setNumeroDocumento(String.format("T001-%08d", count));
        
        guia.setFechaEmision(LocalDateTime.now());
        guia.setFechaTraslado(transporte.getFechaTraslado() != null ? transporte.getFechaTraslado() : LocalDateTime.now());
        guia.setMotivoTraslado(transporte.getMotivoTraslado() != null ? transporte.getMotivoTraslado() : "01"); // 01 = Venta
        
        guia.setDireccionPartida(transporte.getDireccionPartida());
        guia.setDireccionLlegada(transporte.getDireccionLlegada());
        guia.setVehiculoPlaca(transporte.getVehiculoPlaca());
        guia.setConductorDni(transporte.getConductorDni());
        
        guia.setModalidadTraslado(transporte.getModalidadTraslado() != null ? transporte.getModalidadTraslado() : "02");
        guia.setTransportistaRuc(transporte.getTransportistaRuc());
        guia.setTransportistaNombre(transporte.getTransportistaNombre());
        
        double pesoTotal = transporte.getPesoTotal() != null ? transporte.getPesoTotal() : 0.0;
        guia.setPesoTotal(BigDecimal.valueOf(pesoTotal));
        guia.setEstado(GuiaRemision.EstadoDocumento.EMITIDO);
        guia.setEstadoSunat(GuiaRemision.EstadoSunat.PENDIENTE);

        // Map details using VentaDTO to get grouped accessories
        if (guia.getDetalles() == null) {
            guia.setDetalles(new java.util.ArrayList<>());
        }
        com.alex.erp_backend.modules.ventas.dto.VentaDTO ventaDto = ventaService.findById(ventaId);
        if (ventaDto != null && ventaDto.getDetalles() != null) {
            for (com.alex.erp_backend.modules.ventas.dto.VentaDetalleDTO vDet : ventaDto.getDetalles()) {
                GuiaRemisionDetalle gDet = new GuiaRemisionDetalle();
                gDet.setGuiaRemision(guia);
                gDet.setProducto(productoRepository.findById(vDet.getProductoId()).orElse(null));
                gDet.setCantidad(vDet.getCantidad());
                gDet.setPeso(BigDecimal.ZERO); // Default or pull from product
                gDet.setDescripcionPersonalizada(vDet.getProductoNombre());
                guia.getDetalles().add(gDet);
            }
        }

        GuiaRemision saved = guiaRemisionRepository.save(guia);
        
        try {
            sunatService.procesarGuia(saved.getId());
        } catch (Exception e) {}
        
        return mapToDTO(saved);
    }

    public List<GuiaRemisionDTO> listar() {
        return guiaRemisionRepository.findAll().stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<GuiaRemisionDTO> findPaged(int page, int size, String search) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size, org.springframework.data.domain.Sort.by("id").descending());
        String searchParam = (search != null && !search.trim().isEmpty()) ? search.trim() : null;
        org.springframework.data.domain.Page<GuiaRemision> pageResult = guiaRemisionRepository.findPagedWithFilters(searchParam, pageable);
        return pageResult.map(this::mapToDTO);
    }

    private GuiaRemisionDTO mapToDTO(GuiaRemision guia) {
        GuiaRemisionDTO dto = new GuiaRemisionDTO();
        dto.setId(guia.getId());
        dto.setVentaId(guia.getVenta() != null ? guia.getVenta().getId() : null);
        dto.setClienteId(guia.getCliente() != null ? guia.getCliente().getId() : null);
        if (guia.getCliente() != null) {
            dto.setClienteNombre(guia.getCliente().getRazonSocial() != null ? guia.getCliente().getRazonSocial() : guia.getCliente().getNombres());
            dto.setClienteDocumento(guia.getCliente().getNumeroDocumento());
            dto.setClienteTelefono(guia.getCliente().getTelefono());
            dto.setClienteCorreo(guia.getCliente().getCorreo());
        }
        dto.setNumeroDocumento(guia.getNumeroDocumento());
        dto.setFechaEmision(guia.getFechaEmision());
        dto.setFechaTraslado(guia.getFechaTraslado());
        dto.setMotivoTraslado(guia.getMotivoTraslado());
        dto.setDireccionPartida(guia.getDireccionPartida());
        dto.setDireccionLlegada(guia.getDireccionLlegada());
        dto.setVehiculoPlaca(guia.getVehiculoPlaca());
        dto.setConductorDni(guia.getConductorDni());
        dto.setModalidadTraslado(guia.getModalidadTraslado());
        dto.setTransportistaRuc(guia.getTransportistaRuc());
        dto.setTransportistaNombre(guia.getTransportistaNombre());
        dto.setPesoTotal(guia.getPesoTotal());
        dto.setEstado(guia.getEstado() != null ? guia.getEstado().name() : null);
        dto.setEstadoSunat(guia.getEstadoSunat() != null ? guia.getEstadoSunat().name() : null);
        dto.setMensajeCdr(guia.getMensajeCdr());
        dto.setTicketSunat(guia.getTicketSunat());
        
        if (guia.getDetalles() != null) {
            dto.setDetalles(guia.getDetalles().stream().map(d -> {
                GuiaRemisionDetalleDTO dDto = new GuiaRemisionDetalleDTO();
                dDto.setId(d.getId());
                dDto.setProductoId(d.getProducto() != null ? d.getProducto().getId() : null);
                if (d.getProducto() != null) {
                    dDto.setProductoCodigo(d.getProducto().getCodigo());
                    dDto.setProductoNombre(d.getDescripcionPersonalizada() != null ? d.getDescripcionPersonalizada() : d.getProducto().getNombreCorto());
                }
                dDto.setCantidad(d.getCantidad());
                dDto.setPeso(d.getPeso());
                return dDto;
            }).collect(Collectors.toList()));
        }
        return dto;
    }
}

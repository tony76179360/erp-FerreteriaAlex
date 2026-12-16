package com.alex.erp_backend.modules.compras.repository;

import com.alex.erp_backend.modules.compras.model.Compra;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CompraRepository extends JpaRepository<Compra, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT c FROM Compra c WHERE c.id = :id")
    java.util.Optional<Compra> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") Long id);
    List<Compra> findByProveedorId(Long proveedorId);
    List<Compra> findAllByOrderByFechaEmisionDesc();
    java.util.Optional<Compra> findFirstByProveedorIdAndTipoComprobanteAndNumeroDocumentoIgnoreCase(
            Long proveedorId, Compra.TipoComprobante tipoComprobante, String numeroDocumento);
}

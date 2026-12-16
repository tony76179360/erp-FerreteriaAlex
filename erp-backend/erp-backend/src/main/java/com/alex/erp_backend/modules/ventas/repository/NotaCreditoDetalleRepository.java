package com.alex.erp_backend.modules.ventas.repository;

import com.alex.erp_backend.modules.ventas.model.NotaCreditoDetalle;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface NotaCreditoDetalleRepository extends JpaRepository<NotaCreditoDetalle, Long> {
}

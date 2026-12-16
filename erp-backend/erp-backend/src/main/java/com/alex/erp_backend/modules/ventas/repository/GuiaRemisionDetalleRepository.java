package com.alex.erp_backend.modules.ventas.repository;

import com.alex.erp_backend.modules.ventas.model.GuiaRemisionDetalle;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface GuiaRemisionDetalleRepository extends JpaRepository<GuiaRemisionDetalle, Long> {
}

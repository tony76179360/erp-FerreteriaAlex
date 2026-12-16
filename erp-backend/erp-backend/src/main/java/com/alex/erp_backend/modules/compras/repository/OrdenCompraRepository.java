package com.alex.erp_backend.modules.compras.repository;

import com.alex.erp_backend.modules.compras.model.OrdenCompra;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OrdenCompraRepository extends JpaRepository<OrdenCompra, Long> {
    List<OrdenCompra> findAllByOrderByFechaEmisionDesc();
    OrdenCompra findTopByOrderByIdDesc();
}

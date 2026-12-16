package com.alex.erp_backend.modules.productos.repository;

import com.alex.erp_backend.modules.productos.model.FacturaCosteo;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FacturaCosteoRepository extends JpaRepository<FacturaCosteo, Long> {
    boolean existsByProveedorRucAndNumero(String proveedorRuc, String numero);
}

package com.alex.erp_backend.modules.productos.repository;

import com.alex.erp_backend.modules.productos.model.TablaCosteo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TablaCosteoRepository extends JpaRepository<TablaCosteo, Long> {
    List<TablaCosteo> findByActivoTrueOrderByOrdenAscIdAsc();
    Optional<TablaCosteo> findFirstByNombreIgnoreCaseAndActivoTrue(String nombre);
}


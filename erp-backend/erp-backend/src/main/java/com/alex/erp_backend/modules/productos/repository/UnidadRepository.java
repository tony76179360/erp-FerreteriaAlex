package com.alex.erp_backend.modules.productos.repository;

import com.alex.erp_backend.modules.productos.model.Unidad;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UnidadRepository extends JpaRepository<Unidad, Long> {
    List<Unidad> findByActivoTrue();
    List<Unidad> findByActivoTrueOrderByNombreAsc();
    List<Unidad> findAllByOrderByNombreAsc();
}

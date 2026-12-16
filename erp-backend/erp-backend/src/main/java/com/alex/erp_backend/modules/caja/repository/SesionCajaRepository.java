package com.alex.erp_backend.modules.caja.repository;

import com.alex.erp_backend.modules.caja.model.SesionCaja;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface SesionCajaRepository extends JpaRepository<SesionCaja, Long> {

    Optional<SesionCaja> findByEstado(SesionCaja.EstadoCaja estado);
    
    java.util.List<SesionCaja> findAllByEstado(SesionCaja.EstadoCaja estado);
    
    java.util.List<SesionCaja> findAllByOrderByFechaAperturaDesc();

    default Optional<SesionCaja> findSesionAbierta() {
        return findByEstado(SesionCaja.EstadoCaja.ABIERTA);
    }
}

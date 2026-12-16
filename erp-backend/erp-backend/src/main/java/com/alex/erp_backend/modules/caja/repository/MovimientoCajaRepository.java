package com.alex.erp_backend.modules.caja.repository;

import com.alex.erp_backend.modules.caja.model.MovimientoCaja;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MovimientoCajaRepository extends JpaRepository<MovimientoCaja, Long> {

    List<MovimientoCaja> findBySesionCajaIdOrderByFechaMovimientoDesc(Long sesionCajaId);
}

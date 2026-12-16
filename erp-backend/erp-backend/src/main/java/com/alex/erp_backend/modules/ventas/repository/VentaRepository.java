package com.alex.erp_backend.modules.ventas.repository;

import com.alex.erp_backend.modules.ventas.model.Venta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface VentaRepository extends JpaRepository<Venta, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT v FROM Venta v WHERE v.id = :id")
    java.util.Optional<Venta> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") Long id);
    List<Venta> findByEstadoNot(String estado);
}

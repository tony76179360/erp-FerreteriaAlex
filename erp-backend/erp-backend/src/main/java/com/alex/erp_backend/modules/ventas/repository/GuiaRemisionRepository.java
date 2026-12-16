package com.alex.erp_backend.modules.ventas.repository;

import com.alex.erp_backend.modules.ventas.model.GuiaRemision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface GuiaRemisionRepository extends JpaRepository<GuiaRemision, Long> {
    
    @Query(value = "SELECT g.* FROM guias_remision g LEFT JOIN socios_negocio c ON g.cliente_id = c.id WHERE " +
           "(:search IS NULL OR (lower(CAST(g.numero_documento AS TEXT)) LIKE lower(concat('%', CAST(:search AS TEXT), '%')) OR " +
           "lower(COALESCE(c.razon_social, concat(c.nombres, ' ', c.apellidos))) LIKE lower(concat('%', CAST(:search AS TEXT), '%'))))",
           countQuery = "SELECT count(*) FROM guias_remision g LEFT JOIN socios_negocio c ON g.cliente_id = c.id WHERE " +
           "(:search IS NULL OR (lower(CAST(g.numero_documento AS TEXT)) LIKE lower(concat('%', CAST(:search AS TEXT), '%')) OR " +
           "lower(COALESCE(c.razon_social, concat(c.nombres, ' ', c.apellidos))) LIKE lower(concat('%', CAST(:search AS TEXT), '%'))))",
           nativeQuery = true)
    Page<GuiaRemision> findPagedWithFilters(@Param("search") String search, Pageable pageable);
}

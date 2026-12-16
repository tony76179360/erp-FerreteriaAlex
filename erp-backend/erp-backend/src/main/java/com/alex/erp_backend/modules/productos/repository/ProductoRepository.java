package com.alex.erp_backend.modules.productos.repository;

import com.alex.erp_backend.modules.productos.model.Producto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.List;

public interface ProductoRepository extends JpaRepository<Producto, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Producto p WHERE p.id = :id")
    java.util.Optional<Producto> findByIdForUpdate(@Param("id") Long id);
    List<Producto> findByActivoTrue();

    java.util.Optional<Producto> findByCodigo(String codigo);

    @Query(value = "SELECT p.* FROM productos p WHERE " +
           "(:search IS NULL OR (lower(p.nombre_corto) LIKE lower(concat('%', :search, '%')) OR lower(CAST(p.codigo AS TEXT)) LIKE lower(concat('%', :search, '%')))) " +
           "AND (:categoriaId IS NULL OR p.categoria_id = :categoriaId) " +
           "AND (:marcaId IS NULL OR p.marca_id = :marcaId) " +
           "AND (:activo IS NULL OR p.activo = :activo)",
           countQuery = "SELECT count(*) FROM productos p WHERE " +
           "(:search IS NULL OR (lower(p.nombre_corto) LIKE lower(concat('%', :search, '%')) OR lower(CAST(p.codigo AS TEXT)) LIKE lower(concat('%', :search, '%')))) " +
           "AND (:categoriaId IS NULL OR p.categoria_id = :categoriaId) " +
           "AND (:marcaId IS NULL OR p.marca_id = :marcaId) " +
           "AND (:activo IS NULL OR p.activo = :activo)",
           nativeQuery = true)
    Page<Producto> findPagedWithFilters(
            @Param("search") String search,
            @Param("categoriaId") Long categoriaId,
            @Param("marcaId") Long marcaId,
            @Param("activo") Boolean activo,
            Pageable pageable);

    @Query("SELECT p FROM Producto p " +
           "JOIN p.atributos pa1 JOIN pa1.atributo a1 " +
           "JOIN p.atributos pa2 JOIN pa2.atributo a2 " +
           "WHERE p.id != :productoId AND p.activo = true " +
           "AND (lower(p.categoria.nombre) NOT LIKE '%perno%' AND lower(p.nombreCorto) NOT LIKE '%perno%') " +
           "AND (lower(p.categoria.nombre) LIKE '%tuerca%' OR lower(p.categoria.nombre) LIKE '%arandela%' " +
           "     OR lower(p.nombreCorto) LIKE '%tuerca%' OR lower(p.nombreCorto) LIKE '%anillo%' OR lower(p.nombreCorto) LIKE '%arandela%') " +
           "AND (lower(a1.nombre) = 'diametro' OR lower(a1.nombre) = 'diámetro') AND lower(pa1.valor) = lower(:diametro) " +
           "AND lower(a2.nombre) = 'material' AND lower(pa2.valor) = lower(:material)")
    List<Producto> findCompatiblesByDiametroAndMaterial(
            @Param("productoId") Long productoId, 
            @Param("diametro") String diametro, 
            @Param("material") String material);

    @Query(value = "SELECT p.* FROM productos p WHERE p.activo = true AND " +
           "(lower(p.nombre_corto) LIKE lower(concat('%', :term, '%')) OR lower(CAST(p.codigo AS TEXT)) LIKE lower(concat('%', :term, '%'))) " +
           "ORDER BY p.stock_actual DESC LIMIT 10", nativeQuery = true)
    List<Producto> searchTop10ByTerm(@Param("term") String term);

    @Query("SELECT DISTINCT p FROM Producto p " +
           "JOIN p.atributos pa JOIN pa.atributo a " +
           "WHERE p.id != :productoId AND p.activo = true " +
           "AND (p.categoria IS NULL OR lower(p.categoria.nombre) NOT LIKE '%perno%') " +
           "AND lower(p.nombreCorto) NOT LIKE '%perno%' " +
           "AND ((p.categoria IS NOT NULL AND (lower(p.categoria.nombre) LIKE '%tuerca%' OR lower(p.categoria.nombre) LIKE '%arandela%')) " +
           "     OR lower(p.nombreCorto) LIKE '%tuerca%' OR lower(p.nombreCorto) LIKE '%anillo%' OR lower(p.nombreCorto) LIKE '%arandela%') " +
           "AND (a.id = 2 OR lower(a.nombre) LIKE '%diametro%' OR lower(a.nombre) LIKE '%diámetro%') " +
           "AND (lower(pa.valor) = lower(:diametro) OR lower(pa.valor) = lower(:diametroAlt))")
    List<Producto> findAccessoriesByDiametro(
            @Param("productoId") Long productoId, 
            @Param("diametro") String diametro,
            @Param("diametroAlt") String diametroAlt);
}

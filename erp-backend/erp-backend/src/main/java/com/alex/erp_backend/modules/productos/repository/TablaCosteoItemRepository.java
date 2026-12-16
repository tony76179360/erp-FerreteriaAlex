package com.alex.erp_backend.modules.productos.repository;

import com.alex.erp_backend.modules.productos.model.TablaCosteoItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface TablaCosteoItemRepository extends JpaRepository<TablaCosteoItem, Long> {
    List<TablaCosteoItem> findByTablaCosteoIdOrderByIdAsc(Long tablaCosteoId);
    List<TablaCosteoItem> findByProductoId(Long productoId);
    long countByTablaCosteoId(Long tablaCosteoId);

    @Query("SELECT i.tablaCosteo.id, COUNT(i) FROM TablaCosteoItem i WHERE i.tablaCosteo.activo = true GROUP BY i.tablaCosteo.id")
    List<Object[]> countItemsGroupByTablaId();
}



package com.alex.erp_backend.modules.productos.repository;

import com.alex.erp_backend.modules.productos.model.Categoria;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CategoriaRepository extends JpaRepository<Categoria, Long> {
    
    List<Categoria> findAllByActivoTrue();
    List<Categoria> findAllByActivoTrueOrderByNombreAsc();
}
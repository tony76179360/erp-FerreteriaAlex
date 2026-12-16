package com.alex.erp_backend.modules.productos.repository;

import com.alex.erp_backend.modules.productos.model.Atributo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AtributoRepository extends JpaRepository<Atributo, Long> {
    List<Atributo> findByActivoTrue();
}

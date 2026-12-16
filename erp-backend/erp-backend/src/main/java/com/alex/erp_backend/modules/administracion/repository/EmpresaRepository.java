package com.alex.erp_backend.modules.administracion.repository;

import com.alex.erp_backend.modules.administracion.model.Empresa;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface EmpresaRepository extends JpaRepository<Empresa, Long> {
}

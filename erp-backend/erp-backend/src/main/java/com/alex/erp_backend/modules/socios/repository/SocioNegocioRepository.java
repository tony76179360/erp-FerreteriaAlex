package com.alex.erp_backend.modules.socios.repository;

import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SocioNegocioRepository extends JpaRepository<SocioNegocio, Long> {

    List<SocioNegocio> findByEsProveedorTrueAndActivoTrue();

    List<SocioNegocio> findByEsClienteTrueAndActivoTrue();

    List<SocioNegocio> findByEsClienteTrue();

    List<SocioNegocio> findByEsProveedorTrue();

    java.util.Optional<SocioNegocio> findByCodigo(String codigo);
    
    java.util.Optional<SocioNegocio> findByNumeroDocumento(String numeroDocumento);

    List<SocioNegocio> findByActivoTrue();
}

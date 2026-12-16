package com.alex.erp_backend.modules.administracion.controller;

import com.alex.erp_backend.modules.administracion.dto.EmpresaDTO;
import com.alex.erp_backend.modules.administracion.service.EmpresaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/empresa")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class EmpresaController {

    private final EmpresaService empresaService;

    @GetMapping
    public ResponseEntity<EmpresaDTO> getEmpresa() {
        return ResponseEntity.ok(empresaService.getEmpresa());
    }

    @PutMapping
    public ResponseEntity<EmpresaDTO> updateEmpresa(@RequestBody EmpresaDTO dto) {
        return ResponseEntity.ok(empresaService.updateEmpresa(dto));
    }
}

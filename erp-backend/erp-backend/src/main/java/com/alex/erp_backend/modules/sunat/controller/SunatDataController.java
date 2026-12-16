package com.alex.erp_backend.modules.sunat.controller;

import com.alex.erp_backend.modules.sunat.service.SunatDataClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/sunat-data")
@CrossOrigin(origins = "*")
public class SunatDataController {

    @Autowired
    private SunatDataClient sunatDataClient;

    @GetMapping("/dni/{dni}")
    public ResponseEntity<Map<String, Object>> consultarDni(@PathVariable String dni) {
        if (dni == null || dni.length() != 8) {
            return ResponseEntity.badRequest().body(Map.of("error", true, "message", "DNI debe tener 8 dígitos"));
        }
        Map<String, Object> result = sunatDataClient.consultarDni(dni);
        if (result.containsKey("error")) {
            return ResponseEntity.badRequest().body(result);
        }
        return ResponseEntity.ok(result);
    }

    @GetMapping("/ruc/{ruc}")
    public ResponseEntity<Map<String, Object>> consultarRuc(@PathVariable String ruc) {
        if (ruc == null || ruc.length() != 11) {
            return ResponseEntity.badRequest().body(Map.of("error", true, "message", "RUC debe tener 11 dígitos"));
        }
        Map<String, Object> result = sunatDataClient.consultarRuc(ruc);
        if (result.containsKey("error")) {
            return ResponseEntity.badRequest().body(result);
        }
        return ResponseEntity.ok(result);
    }
}

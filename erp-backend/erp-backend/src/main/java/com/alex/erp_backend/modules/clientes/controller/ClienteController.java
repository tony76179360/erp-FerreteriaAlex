package com.alex.erp_backend.modules.clientes.controller;

import com.alex.erp_backend.modules.clientes.dto.ClienteDTO;
import com.alex.erp_backend.modules.clientes.service.ClienteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/clientes")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ClienteController {

    private final ClienteService clienteService;

    @GetMapping
    public ResponseEntity<List<ClienteDTO>> getAll() {
        return ResponseEntity.ok(clienteService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ClienteDTO> getById(@PathVariable Long id) {
        ClienteDTO dto = clienteService.findById(id);
        return dto != null ? ResponseEntity.ok(dto) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public ResponseEntity<ClienteDTO> create(@RequestBody ClienteDTO dto) {
        return new ResponseEntity<>(clienteService.save(dto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ClienteDTO> update(@PathVariable Long id, @RequestBody ClienteDTO dto) {
        ClienteDTO updated = clienteService.update(id, dto);
        return updated != null ? ResponseEntity.ok(updated) : ResponseEntity.notFound().build();
    }

    @GetMapping("/por-documento/{numeroDocumento}")
    public ResponseEntity<ClienteDTO> getByNumeroDocumento(@PathVariable String numeroDocumento) {
        ClienteDTO dto = clienteService.findByNumeroDocumento(numeroDocumento);
        return dto != null ? ResponseEntity.ok(dto) : ResponseEntity.notFound().build();
    }

    @PatchMapping("/{id}/contacto")
    public ResponseEntity<ClienteDTO> actualizarContacto(
            @PathVariable Long id,
            @RequestBody java.util.Map<String, Object> body) {
        String telefono = body.get("telefono") != null ? body.get("telefono").toString() : null;
        String correo = body.get("correo") != null ? body.get("correo").toString() : null;
        Boolean sobrescribir = body.get("sobrescribir") != null ? Boolean.valueOf(body.get("sobrescribir").toString()) : false;
        ClienteDTO updated = clienteService.actualizarContacto(id, telefono, correo, sobrescribir);
        return updated != null ? ResponseEntity.ok(updated) : ResponseEntity.notFound().build();
    }

    @PatchMapping("/por-documento/{numeroDocumento}/contacto")
    public ResponseEntity<ClienteDTO> actualizarContactoPorDocumento(
            @PathVariable String numeroDocumento,
            @RequestBody java.util.Map<String, Object> body) {
        String telefono = body.get("telefono") != null ? body.get("telefono").toString() : null;
        String correo = body.get("correo") != null ? body.get("correo").toString() : null;
        Boolean sobrescribir = body.get("sobrescribir") != null ? Boolean.valueOf(body.get("sobrescribir").toString()) : false;
        ClienteDTO updated = clienteService.actualizarContactoPorDocumento(numeroDocumento, telefono, correo, sobrescribir);
        return updated != null ? ResponseEntity.ok(updated) : ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        clienteService.delete(id);
        return ResponseEntity.noContent().build();
    }
}

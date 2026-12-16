package com.alex.erp_backend.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.mindrot.jbcrypt.BCrypt;

@Component
public class DataSeeder implements CommandLineRunner {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private com.alex.erp_backend.modules.administracion.repository.UsuarioRepository usuarioRepository;

    @Value("${app.seed.admin.username:}")
    private String adminUsername;

    @Value("${app.seed.admin.password:}")
    private String adminPassword;

    @Override
    public void run(String... args) throws Exception {
        try {
            System.out.println("⏳ DataSeeder: Configurando base de datos...");
            
            // Restaurar enums de PostgreSQL si Hibernate los destruyó
            safeExecute("CREATE TYPE tipo_comprobante_enum AS ENUM ('FACTURA', 'BOLETA', 'NOTA_VENTA', 'TICKET')");
            safeExecute("CREATE TYPE estado_documento_enum AS ENUM ('BORRADOR', 'EMITIDO', 'ANULADO')");
            safeExecute("CREATE TYPE tipo_movimiento_enum AS ENUM ('ENTRADA', 'SALIDA', 'AJUSTE', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO')");
            safeExecute("CREATE TYPE moneda_enum AS ENUM ('PEN', 'USD')");
            safeExecute("CREATE TYPE estado_pago_enum AS ENUM ('PENDIENTE', 'PAGADO', 'PARCIAL', 'ANULADO')");
            
            // FK constraints
            safeExecute("ALTER TABLE compras DROP CONSTRAINT IF EXISTS fk_compra_usuario");
            safeExecute("ALTER TABLE compras_detalle DROP CONSTRAINT IF EXISTS fk_detalle_presentacion");
            safeExecute("ALTER TABLE ventas DROP CONSTRAINT IF EXISTS fk_venta_usuario");
            safeExecute("ALTER TABLE ventas_detalle DROP CONSTRAINT IF EXISTS fk_detalle_presentacion");
            safeExecute("ALTER TABLE ventas_detalle DROP CONSTRAINT IF EXISTS fk_vd_presentacion");
            safeExecute("ALTER TABLE movimientos_inventario DROP CONSTRAINT IF EXISTS fk_mov_usuario");
            safeExecute("ALTER TABLE movimientos_inventario DROP CONSTRAINT IF EXISTS fk_mov_venta");
            
            // NOT NULL constraints
            safeExecute("ALTER TABLE ventas ALTER COLUMN cliente_id DROP NOT NULL");
            safeExecute("ALTER TABLE ventas ALTER COLUMN usuario_id DROP NOT NULL");
            safeExecute("ALTER TABLE movimientos_inventario ALTER COLUMN usuario_id DROP NOT NULL");
            safeExecute("ALTER TABLE ventas_detalle ALTER COLUMN presentacion_id DROP NOT NULL");
            safeExecute("ALTER TABLE ventas_detalle ALTER COLUMN factor_conversion DROP NOT NULL");
            safeExecute("ALTER TABLE ventas_detalle ALTER COLUMN cantidad_base DROP NOT NULL");
            safeExecute("ALTER TABLE ventas_detalle ALTER COLUMN costo_unitario DROP NOT NULL");
            safeExecute("ALTER TABLE ventas_detalle ALTER COLUMN igv DROP NOT NULL");
            safeExecute("ALTER TABLE ventas_detalle ALTER COLUMN total DROP NOT NULL");
            
            // Drop Rogue columns created by hibernate
            safeExecute("ALTER TABLE movimientos_inventario DROP COLUMN IF EXISTS stock_resultante");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS rol_id CASCADE");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS nombre CASCADE");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS apellido CASCADE");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS email CASCADE");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS estado CASCADE");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS usuario CASCADE");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS contrasena CASCADE");
            safeExecute("ALTER TABLE usuarios DROP COLUMN IF EXISTS password_hash CASCADE");
            
            // Ampliar columnas para soportar datos encriptados AES
            safeExecute("ALTER TABLE configuracion_empresa ALTER COLUMN clave_sol TYPE VARCHAR(500)");
            safeExecute("ALTER TABLE configuracion_empresa ALTER COLUMN api_client_secret TYPE VARCHAR(500)");
            safeExecute("ALTER TABLE configuracion_empresa ALTER COLUMN certificado_password TYPE VARCHAR(500)");
            safeExecute("ALTER TABLE configuracion_empresa ALTER COLUMN smtp_password TYPE VARCHAR(500)");
            
            // Add medio_pago to ventas
            safeExecute("ALTER TABLE ventas ADD COLUMN IF NOT EXISTS medio_pago VARCHAR(50)");
            
            // Add grouped items support
            safeExecute("ALTER TABLE ventas_detalle ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES ventas_detalle(id)");
            safeExecute("ALTER TABLE ventas_detalle ADD COLUMN IF NOT EXISTS es_accesorio BOOLEAN DEFAULT FALSE");

            // Add cotizaciones support
            safeExecute("ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS estado VARCHAR(255) DEFAULT 'PENDIENTE'");
            safeExecute("ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS moneda VARCHAR(255) DEFAULT 'PEN'");
            safeExecute("ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS aumento NUMERIC(14,2) DEFAULT 0");
            safeExecute("ALTER TABLE cotizaciones_detalle ADD COLUMN IF NOT EXISTS es_accesorio BOOLEAN DEFAULT FALSE");
            safeExecute("ALTER TABLE cotizaciones_detalle ADD COLUMN IF NOT EXISTS parent_id BIGINT");
            safeExecute("ALTER TABLE cotizaciones_detalle ADD COLUMN IF NOT EXISTS aumento NUMERIC(14,2) DEFAULT 0");
            safeExecute("ALTER TABLE cotizaciones_detalle ADD COLUMN IF NOT EXISTS precio_base NUMERIC(14,2) DEFAULT 0");
            
            // CHECK constraints
            safeExecute("ALTER TABLE ventas_detalle DROP CONSTRAINT IF EXISTS chk_vd_base");
            
            // Crear tabla venta_pagos si no existe
            safeExecute("CREATE TABLE IF NOT EXISTS venta_pagos (" +
                    "id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, " +
                    "venta_id bigint NOT NULL REFERENCES ventas(id), " +
                    "metodo_pago varchar(50) NOT NULL, " +
                    "monto numeric(14,2) NOT NULL)");
                    
            // Inicializar usuario administrador solo si se configuraron credenciales
            if (usuarioRepository.count() == 0) {
                if (adminUsername != null && !adminUsername.isBlank()
                        && adminPassword != null && !adminPassword.isBlank()) {
                    com.alex.erp_backend.modules.administracion.model.Usuario admin = com.alex.erp_backend.modules.administracion.model.Usuario.builder()
                            .username(adminUsername.trim())
                            .password(BCrypt.hashpw(adminPassword, BCrypt.gensalt()))
                            .nombres("Administrador")
                            .apellidos("Demo")
                            .rol("ADMIN")
                            .activo(true)
                            .build();
                    usuarioRepository.save(admin);
                    System.out.println("✅ DataSeeder: Usuario administrador inicial creado.");
                } else {
                    System.out.println("⚠️ DataSeeder: No hay usuarios y no se configuraron credenciales iniciales (APP_SEED_ADMIN_USERNAME / APP_SEED_ADMIN_PASSWORD).");
                }
            }
            
            System.out.println("✅ DataSeeder: Base de datos configurada correctamente.");
        } catch (Exception e) { 
            System.err.println("⚠️ DataSeeder error global: " + e.getMessage());
        }
    }
    
    private void safeExecute(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            // Ignorar errores como "type already exists"
        }
    }
}

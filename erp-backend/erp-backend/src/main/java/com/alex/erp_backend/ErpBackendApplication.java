package com.alex.erp_backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableAsync
@EnableScheduling
public class ErpBackendApplication {

	public static void main(String[] args) {
		normalizarUrlBaseDatos();
		SpringApplication.run(ErpBackendApplication.class, args);
	}

	/**
	 * Permite usar la cadena de conexión estándar de proveedores como Render o Neon
	 * (postgresql://...) en SPRING_DATASOURCE_URL, anteponiendo el prefijo JDBC.
	 */
	private static void normalizarUrlBaseDatos() {
		String url = System.getenv("SPRING_DATASOURCE_URL");
		if (url != null && (url.startsWith("postgres://") || url.startsWith("postgresql://"))) {
			System.setProperty("spring.datasource.url", "jdbc:" + url);
		}
	}

}

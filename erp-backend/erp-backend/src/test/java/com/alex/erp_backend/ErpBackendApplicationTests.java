package com.alex.erp_backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class ErpBackendApplicationTests {

	@org.springframework.beans.factory.annotation.Autowired
	com.alex.erp_backend.modules.productos.service.ProductoService productoService;

	@Test
	void contextLoads() {
	}
}

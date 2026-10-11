package com.adpulse;

import org.springframework.boot.SpringApplication;

public class TestAdpulseBackendApplication {

	public static void main(String[] args) {
		SpringApplication.from(AdpulseBackendApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}

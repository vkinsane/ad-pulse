package com.adpulse;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class AdpulseBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(AdpulseBackendApplication.class, args);
	}

}

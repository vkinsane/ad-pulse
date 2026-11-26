package com.adpulse;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * LEARN [Q7, Q6, Q33, Q32, Q3, Q1, Q10]: this class is the entry point of the app.
 *
 * <p>{@code @SpringBootApplication} is a shortcut for three annotations:
 * {@code @Configuration} (this class can declare beans), {@code @EnableAutoConfiguration}
 * (Spring Boot looks at the jars on the classpath -- the "starters" in pom.xml, e.g.
 * spring-boot-starter-data-jpa -- and the properties in application.yml, and configures
 * DataSource, Hibernate, Jackson, Security, ... for us; plain Spring needs all of that
 * wired by hand) and {@code @ComponentScan} (finds every Component/Service/Repository/
 * RestController class under {@code com.adpulse}, which is why this class must sit in the root package).
 *
 * <p>{@code SpringApplication.run} starts the embedded Tomcat and creates the Spring container
 * (the {@code ApplicationContext}, an IoC container that lives inside this JVM process). The
 * container instantiates every bean once (singleton scope, Q4/Q26) and injects dependencies
 * through constructors (Q8/Q14) -- we never write {@code new CampaignService(...)} ourselves.
 */
@SpringBootApplication
// LEARN [Q82]: switches on the scheduling infrastructure; without it every @Scheduled method is silently ignored.
@EnableScheduling
public class AdpulseBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(AdpulseBackendApplication.class, args);
	}

}

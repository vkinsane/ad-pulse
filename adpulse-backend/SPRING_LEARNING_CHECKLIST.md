# Spring Boot Learning Checklist (AdPulse backend)

Source of questions: `src/main/java/com/adpulse/SpringBootQuestions.md` (Q1–Q130).
Goal: learn each missing concept by implementing it in AdPulse, one task at a time.

## How to work through this

1. Pick the next unchecked task (they are ordered: earlier tasks make later ones easier).
2. Read the "Learn" line, implement the "Do" steps, then prove it with the "Done when" check.
3. Write a 2-3 line answer to the listed Q numbers **in your own words** (add to a `notes/` file or the PR description). If you can't, you haven't learned it yet.
4. Tick the box. Commit one task per commit.

Concepts that already exist in the code carry a `LEARN [Q#]` comment. Search for them with:
`grep -rn "LEARN \[" src/main src/test`

---

## Part A — Coverage map (what the project already uses vs. what is missing)

Legend: ✅ used in code (has `LEARN` comment) · 🟡 partly used · ❌ missing (has a task below) · 📖 theory only

| Topic | Q# | Status | Where / note |
|---|---|---|---|
| Why Spring, IoC, DI, container, bean | 1-3, 13, 14, 18, 19 | ✅ | Constructor injection in every `@Service`/`@Controller`; entry point `AdpulseBackendApplication` |
| Entry point, `@SpringBootApplication`, starters, auto-config | 6, 7, 32, 33 | ✅ | `AdpulseBackendApplication`, `pom.xml` starters, `@ConditionalOnProperty` on pacers |
| Singleton scope, "how many beans" | 4, 26 | 🟡 | All beans are singletons (`InMemoryBudgetPacer` holds shared state). Other scopes never used → **T3** |
| Injection types | 8, 15, 16, 17 | 🟡 | Constructor (everywhere), field (`@Value` in `SecurityConfig`, `@Autowired` in tests). **Setter injection never used** → **T4** |
| `@Component` / `@Service` / `@Repository` / `@Bean` / `@Configuration` | 20, 21, 22, 30 | ✅ | `SecurityConfig` (`@Bean`), pacers (`@Service`), `PacingRepository` (`@Repository`), `JwtService` (`@Component`) |
| `@Controller` vs `@RestController`, `@ResponseBody` | 23, 53 | 🟡 | Only `@RestController` used → **T7** |
| `@Autowired` vs `@Qualifier`, `@Primary` | 24, 25 | ❌ | Never needed yet → **T1** |
| Bean lifecycle, `@PostConstruct` | 27, 37 | ❌ | → **T2** |
| Circular dependencies | 28, 29 | ❌ | → **T4** |
| `application.yml`, `@Value` | 31, 34 | ✅ | `application.yml`, `JwtService`, `SecurityConfig` |
| `@ConfigurationProperties` | 34 | ❌ | → **T5** |
| Profiles / environments | 35, 36 | ❌ | Single `application.yml` → **T6** |
| Secrets & config security | 83 | 🟡 | Env-var placeholders exist but with insecure defaults → **T24** |
| Saga | 38 | ❌ | → **T36** |
| MVC, DTO / Entity / Repository | 39-42 | ✅ | `CampaignRequest/Response`, `Campaign`, `CampaignRepository`. ⚠ **Leak:** `CampaignController` injects `ReportingRepository` directly → **T12** |
| ModelMapper | 43 | ❌ | Manual `from()` mapping everywhere → **T11** |
| Architecture, design patterns, table explanation | 44-47 | ✅/📖 | See Part C (pattern map). Q45 and Q47 are manual exercises → **T37** |
| `@RequestMapping`, Get/Post/Put/Delete, `@PathVariable`, `@RequestParam`, `@RequestBody` | 48-52 | ✅ | `CampaignController`, `ReportingController`, `ServeController` |
| Global exception handling | 54-56 | ✅ | `ApiExceptionHandler`. Gaps (403, generic, constraint violations) → **T13** |
| `@Valid` | 57 | ✅ | `@Valid @RequestBody` on all write endpoints |
| `@Validated` | 57 | ❌ | → **T9** |
| `@Transactional` basics, rollback | 58, 59, 62 | ✅ | `CampaignService`, `AuthService`, `TrackingService` |
| Propagation, isolation, `readOnly`, self-invocation | 60, 61, 63 | ❌ | → **T14, T15** |
| `@Query`, JPQL vs native | 64, 65 | ❌ | Only derived queries + raw `JdbcTemplate` → **T16** |
| `CrudRepository` vs `JpaRepository`, `save` vs `saveAndFlush` | 66, 67 | 🟡 | `JpaRepository` used; `saveAndFlush` never → **T16** |
| Entity relationships, cascade, fetch type | 74-76 | ❌ | **No JPA relationships at all** — every FK is a plain `Long` → **T17** |
| Lazy/eager, N+1 | 68-70, 95, 96 | ❌ | Impossible to hit today because of the above → **T18** |
| persist/merge/save, entity states, 1st-level cache, `getReferenceById` | 71-73, 77, 93, 94, 98 | 🟡 | Dirty checking happens in `CampaignService.update` but is never made visible → **T19** |
| 2nd-level cache | 78 | ❌ | → **T20** |
| Query optimization | 79 | 🟡 | `@Version`, materialized view, JDBC hot path exist; no projections/batching → **T22** |
| Pagination & sorting | 80 | ✅ | `Pageable` in `CampaignController`, `AdvertiserController`. Deepen → **T21** |
| Swagger / OpenAPI | 81 | ❌ | → **T8** |
| `@Scheduled` | 82 | ✅ | `PacingFlushScheduler` (fixedRate). Cron variant missing → **T23** |
| Security vulnerabilities | 84 | 🟡 | Parameterized SQL, BCrypt, CORS present. Several real gaps → **T28** |
| Security filter chain, `SecurityFilterChain`, endpoint authz | 85, 125, 126 | ✅ | `SecurityConfig`, `@PreAuthorize`, `@EnableMethodSecurity` |
| Filter vs interceptor | 86 | 🟡 | Filter used (`JwtAuthenticationFilter`); no `HandlerInterceptor` → **T10** |
| Unit tests (Mockito), `@Mock` vs `@MockBean` | 87, 88 | ❌ | Zero Mockito tests → **T32** |
| MockMvc | 89 | ✅ | `CampaignFlowIntegrationTest` etc. (full-context). Slice test missing → **T33** |
| Unit vs integration | 90 | 🟡 | Only integration tests exist → **T32, T33** |
| H2, in-memory vs file, test setup | 91, 92, 99 | ❌ | Project uses Testcontainers/Postgres only → **T34** |
| `ddl-auto` | 100 | ✅ | `validate` + Flyway in `application.yml` |
| Authentication/authorization basics, Spring Security | 101-104 | ✅ | `AuthService`, `SecurityConfig` |
| JWT: parts, flow, validation, API security | 105-110, 113 | ✅ | `JwtService`, `JwtAuthenticationFilter` |
| JWT client storage | 109 | 🟡 | Frontend `tokenStore.ts` uses localStorage (XSS tradeoff noted there) → **T27** |
| Access vs refresh, expiry | 111, 112 | 🟡 | Both exist, but refresh is never rotated or revocable, no logout → **T27** |
| RBAC | 114, 115 | ✅ | `Role` (ADMIN/ADVERTISER) + `@PreAuthorize("hasRole(...)")` |
| Permissions model, user roles mgmt | 129 | ❌ | Only 2 coarse roles → **T26** |
| 401 vs 403 | 127 | 🟡 | 401 entry point custom; 403 uses Spring default body → **T25** |
| OAuth2, OIDC, grant types, auth-code, SSO | 116-122 | ❌ | → **T30, T31** |
| Multiple auth methods; session for UI + JWT for API | 123, 124 | ❌ | One stateless chain only → **T29** |
| Microservice-to-microservice security | 128 | ❌ | Monolith → **T31** (client credentials) |
| Plain theory (Spring vs Boot, advantages…) | 9-12 | 📖 | → **T37** |
| "Your banking project" | 130 | n/a | Not part of AdPulse; answer from your own project |

---

## Part B — Task checklist

Effort: S ≈ 1 h, M ≈ half day, L ≈ 1-2 days. Use `./mvnw test` (needs Docker for Testcontainers) to verify.

### Phase 1 — Container, beans, configuration

- [ ] **T1 · `@Primary` and `@Qualifier`** (S) — Q24, Q25, Q20
  - Learn: how Spring picks one bean when several implement the same interface.
  - Do: on a scratch branch remove `@ConditionalOnProperty` from both `BudgetPacer` implementations so both load → app fails with `NoUniqueBeanDefinitionException`. Fix it twice: (a) `@Primary` on `InMemoryBudgetPacer`; (b) remove `@Primary` and use `@Qualifier("rowLockBudgetPacer")` at an injection point in a new tiny `PacingComparisonService`.
  - Done when: you can explain why `@ConditionalOnProperty` (existing) is a third, different way to solve the same problem.

- [ ] **T2 · Bean lifecycle: `@PostConstruct`, `@PreDestroy`** (M) — Q27, Q37
  - Learn: the order constructor → dependency injection → `@PostConstruct` → ready → `@PreDestroy`.
  - Do: (1) add a `LifecycleDemoBean` that logs in each phase, plus an `InitializingBean`/`DisposableBean` and a `BeanPostProcessor` to see the full order. (2) Real use: `@PreDestroy` on `InMemoryBudgetPacer` that calls `flushPendingSpend()` — this closes the durability gap its Javadoc describes. (3) Optional `@PostConstruct` pre-warm of ACTIVE campaigns.
  - Done when: a test (or manual `SIGTERM`) shows pending spend reaches `campaign_spend_daily` on shutdown.

- [ ] **T3 · Bean scopes** (S) — Q4, Q26
  - Do: add demo beans with `@Scope("prototype")` and `@RequestScope`; inject the prototype into a singleton via `ObjectProvider` and show a new instance each call; log `System.identityHashCode`. Show why a prototype injected by constructor into a singleton is created only once.
  - Done when: a test asserts singleton == same instance, prototype != same instance.

- [ ] **T4 · Circular dependency + setter injection** (S) — Q8, Q15, Q16, Q17, Q28, Q29
  - Do: create `A` ↔ `B` services that inject each other by constructor → read the startup failure. Fix it three ways: redesign (extract a third bean — preferred), `@Lazy` on one parameter, setter injection. Note: `CreativeService` → `CampaignService` is one-directional today; that is why it works.
  - Done when: you can say why constructor injection surfaces cycles early and field injection hides them.

- [ ] **T5 · `@ConfigurationProperties`** (M) — Q34, Q31
  - Do: replace the `@Value` plumbing in `JwtService` and `TrackingTokenService` with `@ConfigurationProperties("adpulse.jwt")` / `("adpulse.tracking")` records, `@EnableConfigurationProperties` or `@ConfigurationPropertiesScan`, and `@Validated` + `@NotBlank`/`@Min` so a bad config fails at startup.
  - Done when: starting with an empty secret or `access-token-ttl-minutes: 0` fails fast with a clear message.

- [ ] **T6 · Profiles and environments** (M) — Q35, Q36, Q100
  - Do: split `application.yml` into `application.yml` (shared), `application-dev.yml`, `application-prod.yml`, `application-test.yml`. Add a `@Profile("dev")` `CommandLineRunner` that seeds a demo advertiser. In `prod`: no default secrets, `ddl-auto: validate`, less logging.
  - Done when: `SPRING_PROFILES_ACTIVE=dev` seeds data, `prod` does not; `@ActiveProfiles("test")` works in a test.

- [ ] **T7 · `@Controller` vs `@RestController`, `@ResponseBody`** (S) — Q23, Q53, Q39
  - Do: add a plain `@Controller` with `GET /` that returns `"redirect:/swagger-ui.html"` (pairs with T8), and one method returning JSON via `@ResponseBody`. Convert one `@RestController` method into `@Controller` + `@ResponseBody` to prove they are equivalent.
  - Done when: you can explain what `ViewResolver` does and why REST APIs skip it.

### Phase 2 — Web layer

- [ ] **T8 · OpenAPI / Swagger** (M) — Q81
  - Do: add springdoc-openapi (**verify the version that supports Spring Boot 4**), annotate with `@Operation`/`@Tag`, declare a Bearer JWT `SecurityScheme`, permit `/v3/api-docs/**` and `/swagger-ui/**` in `SecurityConfig` (dev profile only).
  - Done when: you can log in, paste the token in "Authorize", and call `POST /api/v1/campaigns` from Swagger UI.

- [ ] **T9 · `@Validated`** (M) — Q57
  - Do: (1) `@Validated` on `ReportingController` with `@Min/@Max` on request params; (2) a custom constraint `@ValidDateRange` for `from <= to`; (3) validation **groups** (`OnCreate`, `OnUpdate`) on `CampaignRequest` via `@Validated(OnCreate.class)`; (4) handle `ConstraintViolationException` / `HandlerMethodValidationException` in `ApiExceptionHandler`.
  - Done when: you can explain `@Valid` (Jakarta, cascades, no groups) vs `@Validated` (Spring, groups, method-level).

- [ ] **T10 · Filter vs `HandlerInterceptor`** (M) — Q86
  - Do: add `RequestTimingInterceptor` (`HandlerInterceptor` registered via `WebMvcConfigurer`) logging duration of `/serve`; add a `CorrelationIdFilter` (`OncePerRequestFilter`) putting an id in MDC. Log both to see ordering: filter → interceptor.preHandle → controller → postHandle → afterCompletion.
  - Done when: you can say which one sees the handler method and which one runs before Spring Security.

- [ ] **T11 · Mapping DTO ↔ Entity with MapStruct or ModelMapper** (M) — Q43, Q41
  - Do: replace `CampaignResponse.from(...)` and `AdvertiserResponse.from(...)` with a mapper. Compare: ModelMapper (runtime reflection) vs MapStruct (compile-time). Keep `spendMicros` as an extra argument/`@Context`.
  - Done when: existing integration tests still pass and you can state one reason to keep manual mapping.

- [ ] **T12 · Fix a layering violation: Controller → Repository** (S) — Q42, Q44, Q40
  - Do: `CampaignController` injects `ReportingRepository` and does spend lookups itself. Move that into a service (e.g. `CampaignQueryService` returning a view object) so controllers only talk to services.
  - Done when: no `*Controller` imports any `*Repository` (check with `grep -rn "repo\." src/main/java/**/web`).

- [ ] **T13 · Complete the global exception strategy** (S) — Q54, Q55, Q56, Q127
  - Do: add handlers for `AccessDeniedException` (403 JSON `ProblemDetail`), `ConstraintViolationException`, `HttpMessageNotReadableException`, and a last-resort `Exception` (500, no stack trace leaked). Add one controller-local `@ExceptionHandler` to see precedence over the advice. Compare `@ControllerAdvice` vs `@RestControllerAdvice`.
  - Done when: MockMvc tests assert the status + body shape for each.

### Phase 3 — Transactions

- [ ] **T14 · Propagation, isolation, `readOnly`** (L) — Q60, Q61, Q58
  - Do: in a `TxLabService` write an `AuditLog` row with `REQUIRES_NEW` and show it survives when the outer transaction rolls back (and disappears with `REQUIRED`). Add `@Transactional(readOnly = true)` to read services (`AdvertiserService.list`, `CampaignService.list/get`). Using two threads on `campaign_spend_daily`, demonstrate a non-repeatable read at `READ_COMMITTED` and its absence at `REPEATABLE_READ`.
  - Done when: tests prove each behavior; you can say what `readOnly` actually changes in Hibernate (flush mode) and the DB.

- [ ] **T15 · Rollback rules and the self-invocation trap** (M) — Q59, Q62, Q63
  - Do: throw a checked exception from a `@Transactional` method → no rollback; fix with `rollbackFor`. Then call a `@Transactional(REQUIRES_NEW)` method from another method **in the same class** → not applied; fix by moving it to another bean. Log `TransactionSynchronizationManager.isActualTransactionActive()` and `AopUtils.isCglibProxy(bean)`; enable `logging.level.org.springframework.transaction=TRACE`.
  - Done when: you can explain proxy-based AOP in two sentences (and why `private`/`final` methods are not advised).

### Phase 4 — Spring Data JPA and Hibernate

- [ ] **T16 · `@Query`, JPQL vs native, `saveAndFlush`** (M) — Q64, Q65, Q66, Q67
  - Do: on `CampaignRepository` add a JPQL `@Query` (campaigns by advertiser + status), a native `@Query(nativeQuery = true)` filtering the `targeting` jsonb, and a `@Modifying` bulk update (e.g. mark past-end campaigns `ENDED`). Show with `spring.jpa.show-sql` that `save` may defer the INSERT while `saveAndFlush` forces it. Write down CrudRepository vs PagingAndSortingRepository vs JpaRepository.
  - Done when: each query has a test; you can name one reason to pick native over JPQL.

- [ ] **T17 · Entity relationships, cascade, fetch type** (L) — Q74, Q75, Q76
  - Do: add a Flyway `V4` migration only if you add tables. Map `@ManyToOne` `Creative → Campaign` (and `AdSlot → Publisher`), `@OneToMany(mappedBy)` `Campaign → creatives` with `cascade` + `orphanRemoval`, a `@OneToOne` between `User` and `Advertiser`, and a `@ManyToMany` (new `labels` feature: `campaign_labels` join table). Keep the FK `Long` fields out of the entities once mapped.
  - Done when: deleting a DRAFT campaign cascades to creatives; you can explain `mappedBy`, owning side, `CascadeType.ALL` vs `REMOVE`, and why `FetchType` is independent of `CascadeType`.

- [ ] **T18 · Reproduce and fix the N+1 problem** (M) — Q68, Q69, Q70, Q95, Q96
  - Do (after T17): list campaigns and read each `getCreatives()` → count SQL statements (`hibernate.generate_statistics` or a datasource-proxy). Fix with `JOIN FETCH`, `@EntityGraph`, `@BatchSize`, and a DTO projection; compare statement counts. Trigger a `LazyInitializationException` on purpose — `open-in-view: false` (already set) is why it appears in the controller.
  - Done when: a test asserts the query count is constant regardless of the number of campaigns.

- [ ] **T19 · Entity states and the persistence context** (M) — Q71, Q72, Q73, Q77, Q93, Q94, Q98
  - Do: with `EntityManager` in a `@DataJpaTest`/`@SpringBootTest`, show transient → managed → detached → removed; `persist` vs `merge` vs Spring's `save`; calling `findById` twice issues one SQL (1st-level cache); `getReferenceById` returns a proxy without SQL until accessed; dirty checking updates `Campaign` without calling `save` (what `CampaignService.update` relies on); `@Version` bumps.
  - Done when: you can answer "what is the difference between JPA and Hibernate" and "what happens to an entity after the transaction ends".

- [ ] **T20 · Second-level cache (+ Spring `@Cacheable`)** (L) — Q78, Q79, Q97
  - Do: `ServingService.serve` calls `adSlotRepository.findById` on the hot path for read-mostly data. Cache `AdSlot` two ways: Hibernate L2 (`@Cache` + Ehcache/JCache provider, `hibernate.cache.use_second_level_cache`) and Spring Cache (`@EnableCaching`, `@Cacheable("adSlots")` with Caffeine, `@CacheEvict` on slot create). Compare hit counts.
  - Done when: repeated `/serve` calls stop hitting Postgres for slots (verify with SQL log or statistics).

- [ ] **T21 · Pagination and sorting, deeper** (S) — Q80
  - Do: add `@PageableDefault`, cap `spring.data.web.pageable.max-page-size`, whitelist sortable fields (reject `sort=passwordHash`), return `Slice` for an infinite-scroll endpoint, and explain why `Page` does an extra `COUNT(*)`.
  - Done when: `?size=100000` is clamped and `?sort=bogus` returns a clean 400.

- [ ] **T22 · Query-optimization toolkit** (M) — Q79
  - Do: interface/record projections instead of full entities for list screens, `hibernate.jdbc.batch_size` + `order_inserts` for bulk creative inserts, `EXPLAIN ANALYZE` on a campaigns query before/after adding an index (new Flyway migration), `readOnly` queries.
  - Done when: you have a before/after number for one query.

### Phase 5 — Scheduling and secrets

- [ ] **T23 · Cron scheduling and scheduler internals** (S) — Q82
  - Do: add `@Scheduled(cron = "0 */5 * * * *", zone = "UTC")` job that sets `ENDED` on ACTIVE/PAUSED campaigns whose `endAt` passed (uses T16's bulk update). Compare `fixedRate` vs `fixedDelay` vs `initialDelay` vs `cron`. Note there are three schedulers (`PacingFlushScheduler`, `RollupRefreshScheduler`, `LiveMetricsBroadcastScheduler`) sharing Spring's default **single-thread** scheduler → set `spring.task.scheduling.pool.size`. Read about ShedLock for multi-instance deployments.
  - Done when: a test (or short cron like `*/5 * * * * *` in test profile) proves the job fires and expires a campaign.

- [ ] **T24 · Secrets and configuration security** (S) — Q83, Q84
  - Do: remove the insecure `dev-only-secret...` defaults from prod (fail fast if `ADPULSE_JWT_SECRET` is missing under `prod`), move DB password to env, add `.env`/`spring.config.import=optional:file:.env[.properties]` for local use (git-ignored), write down options (env vars, Docker/K8s secrets, Vault, Spring Cloud Config + encryption).
  - Done when: `prod` profile refuses to start without secrets.

### Phase 6 — Security

- [ ] **T25 · Authorization deep-dive and 401/403** (M) — Q125, Q126, Q127
  - Do: add a JSON `AccessDeniedHandler` (403) next to the existing 401 entry point; add URL-level rules (`requestMatchers("/api/v1/publishers/**").hasRole("ADMIN")`) and compare with `@PreAuthorize`; write an ownership rule as SpEL: `@PreAuthorize("@campaignSecurity.isOwner(#id, principal)")`; try `@PostAuthorize`. Draw the filter chain order (`logger.debug` the chain via `debug=true` / `SecurityFilterChain` logging).
  - Done when: tests assert 401 (no token), 403 (wrong role), 404 (other tenant) distinctly.

- [ ] **T26 · Roles → granular permissions** (M) — Q114, Q115, Q129
  - Do: add a `PUBLISHER` role (the comment in `PublisherController` says none exists yet) and map each role to authorities (`CAMPAIGN_WRITE`, `REPORT_READ`, …). Use `hasAuthority` in `@PreAuthorize`. Optionally store roles/permissions in tables (Flyway) and an admin endpoint to change a user's role.
  - Done when: you can explain role vs authority vs permission and the `ROLE_` prefix rule (see `JwtAuthenticationFilter`).

- [ ] **T27 · Refresh-token rotation, revocation, logout** (L) — Q109, Q110, Q111, Q112
  - Do: persist refresh tokens (hash + `jti` + expiry + `revoked`) in a new table; rotate on every `/auth/refresh` (issue a new refresh token, revoke the old one); detect reuse of a revoked token and revoke the whole family; add `POST /auth/logout`. Move the refresh token to an `HttpOnly; Secure; SameSite` cookie and discuss the CSRF implications for that endpoint (frontend currently uses `localStorage`, see `advertiser-dashboard/src/api/tokenStore.ts`).
  - Done when: replaying an old refresh token returns 401 and kills the session.

- [ ] **T28 · Vulnerability hardening pass (OWASP)** (L) — Q84
  - Concrete issues to fix in this codebase:
    1. `/t/click` redirects to `creative.clickUrl`, and `CreativeRequest.clickUrl` is only `@NotBlank` → **open redirect / `javascript:` URLs**. Validate `http(s)` scheme (`@URL` / custom constraint) and maybe an allow-list.
    2. `/auth/register` returns "An account with this email already exists" → **user enumeration**; and no **login rate limiting / lockout** (add Bucket4j or a simple in-memory limiter).
    3. Security response headers (`HSTS`, `X-Content-Type-Options`, CSP) — configure via `http.headers(...)`.
    4. Re-check CORS (`allowedHeaders`, exact origins) and why `csrf.disable()` is acceptable here (stateless Bearer) but not after T27's cookie / T29's session chain.
    5. Mass assignment (DTOs already prevent it — write down why), SQL injection (all `JdbcTemplate` calls are parameterized — write down why), password policy (`max 72` is a BCrypt limit).
  - Done when: each item has a test or a written justification.

- [ ] **T29 · Multiple `SecurityFilterChain`s: session for UI, JWT for API** (L) — Q85, Q123, Q124, Q125
  - Do: split `SecurityConfig` into two chains with `@Order`: (1) `securityMatcher("/api/**", "/serve", "/t/**")` stateless JWT (current); (2) `securityMatcher("/console/**")` session-based `formLogin` with CSRF **enabled**, serving a tiny server-rendered admin page (a `@Controller`, see T7). Same `UserRepository`/`PasswordEncoder` behind both via a `UserDetailsService`.
  - Done when: `/console` logs in with a cookie session and `/api` still needs a Bearer token; you can explain why chain order matters.

- [ ] **T30 · OAuth2 login / OIDC / SSO ("Sign in with Google")** (L) — Q116, Q117, Q118, Q120, Q122, Q123
  - Do: add `spring-boot-starter-oauth2-client`, register a Google (or Keycloak from `docker-compose.yml`) client, enable `oauth2Login()` on the console chain from T29. Map the OIDC `sub`/`email` to a local `User` + `Advertiser` (just-in-time provisioning), then issue AdPulse's own JWT.
  - Done when: you can draw the authorization-code flow (redirect → code → token exchange → ID token) and say what OIDC adds on top of OAuth2 (identity: ID token, `userinfo`).

- [ ] **T31 · OAuth2 resource server + client-credentials (service-to-service)** (L) — Q108, Q113, Q119, Q121, Q128
  - Do: run Keycloak (or Spring Authorization Server) as the issuer. Add `spring-boot-starter-oauth2-resource-server` on a new `/api/v1/partner/**` chain accepting `jwt()` tokens with scope-based `hasAuthority("SCOPE_reports.read")`. Fetch a token with the **client-credentials** grant using `curl` and with `RestClient` + `OAuth2AuthorizedClientManager`. Compare with the hand-written `JwtAuthenticationFilter` / `JwtService`.
  - Done when: a machine client reads a report without any user; you can list all grant types and say which are deprecated (implicit, password).

### Phase 7 — Testing

- [ ] **T32 · Pure unit tests with Mockito** (M) — Q87, Q88, Q90
  - Do: `CampaignServiceTest` (`@ExtendWith(MockitoExtension.class)`, `@Mock CampaignRepository`, `@InjectMocks`) covering state transitions, cross-tenant → `NotFoundException`, `endAt <= startAt`. Also `AuthServiceTest` (mock `PasswordEncoder`, `JwtService`) and a no-Spring `TargetingEvaluatorTest`. Verify interactions with `verify(...)` and `ArgumentCaptor`.
  - Done when: tests run in milliseconds with no Docker; you can state `@Mock` (Mockito, no Spring) vs `@MockitoBean` (Spring context, replaces a bean; the old `@MockBean` is deprecated/removed in recent Boot).

- [ ] **T33 · Web-slice test with `@WebMvcTest` + MockMvc** (M) — Q89, Q90
  - Do: `CampaignControllerTest` using `@WebMvcTest(CampaignController.class)` with `@MockitoBean CampaignService` (and the other collaborators), security principal via `SecurityMockMvcRequestPostProcessors`/`@WithMockUser`-style custom principal; assert JSON with `jsonPath`, validation 400s, and 403 for ADMIN creating a campaign. (Boot 4 moved the annotation: `org.springframework.boot.webmvc.test.autoconfigure`.)
  - Done when: you can say what is *not* loaded in a slice test (services, repos, DB) and why it is faster than the existing `@SpringBootTest` tests.

- [ ] **T34 · H2 and `@DataJpaTest`** (M) — Q91, Q92, Q99, Q100
  - Do: add H2 as a `test` dependency. Write a `@DataJpaTest` for `Publisher`/`AdSlot`/`User` (no `jsonb`) with `ddl-auto=create-drop`, Flyway off, `jdbc:h2:mem:testdb`. Then try `jdbc:h2:file:./target/h2db` and observe data surviving a restart. Try the same test against `Campaign` and note what breaks (`jsonb`, `FOR UPDATE`/`ON CONFLICT` SQL, Flyway Postgres-only syntax) — this is the real answer to "H2 vs Testcontainers".
  - Done when: you can say when H2 is fine and why AdPulse uses Testcontainers instead.

### Phase 8 — Architecture and theory

- [ ] **T35 · Name your unit/integration split** (S) — Q90
  - Do: rename slow tests to `*IT` and configure Surefire (unit) + Failsafe (integration) or JUnit `@Tag("integration")`; add `./mvnw test -Dgroups=...` commands to the README.
  - Done when: `./mvnw test` is fast and a second command runs integration tests.

- [ ] **T36 · Saga pattern (stretch)** (L) — Q38
  - Do: model "launch campaign" as a saga in the monolith: step 1 reserve budget (`BudgetPacer`), step 2 activate campaign, step 3 notify (stub). Implement **orchestration** (a `CampaignLaunchSaga` with a `saga_instance` table and compensating actions) and, separately, **choreography** with `ApplicationEventPublisher` + `@TransactionalEventListener(AFTER_COMMIT)`. Inject a failure at step 3 and watch compensation.
  - Done when: you can explain why sagas replace distributed transactions in microservices and what "compensating transaction" means.

- [ ] **T37 · Written exercises (no code)** — Q9-Q12, Q44-Q47, Q130
  - Do: (1) answer Q9-Q12 (Spring vs Boot, advantages) in your own words; (2) draw AdPulse's architecture on paper from Part C and explain package layout and a request lifecycle (`/serve` → `/t/imp` → `/t/click`); (3) explain `campaign_spend_daily` column by column (V2 migration); (4) prepare your Q130 answer from your own banking project.
  - Done when: you can talk through each for two minutes without notes.

---

## Part C — Design patterns already in AdPulse (answer for Q46)

| Pattern | Class(es) |
|---|---|
| Layered architecture / MVC (controller → service → repository, DTOs at the edge) | every module: `web/`, `service/`, `repo/`, `domain/` packages |
| Strategy | `BudgetPacer` ↔ `InMemoryBudgetPacer` / `RowLockBudgetPacer`; `TargetingRule` implementations |
| Repository / DAO | `*Repository` (Spring Data) and `PacingRepository`, `ServingRepository`, `TrackingWriteRepository` (JDBC) |
| DTO + Static factory | `CampaignRequest`/`CampaignResponse.from(...)`, `AdvertiserResponse.from(...)` |
| Builder | `Jwts.builder()` in `JwtService`, `TrackingTokenService`; `SseEmitter.event()` |
| Template method | `JwtAuthenticationFilter extends OncePerRequestFilter` |
| Chain of responsibility | Spring Security filter chain, `JwtAuthenticationFilter` inside it |
| Observer / pub-sub | `LiveMetricsRegistry` + SSE emitters + `LiveMetricsBroadcastScheduler` |
| State machine | `CampaignService.transition` (DRAFT → ACTIVE → PAUSED/EXHAUSTED/ENDED) |
| Optimistic locking | `Campaign.version` (`@Version`) |
| Immutable value object / record | `AuthenticatedUser`, `BudgetSnapshot`, `SpendDelta`, `TrackingToken` |
| Compare-and-swap loop (lock-free concurrency) | `InMemoryBudgetPacer.chargeIfBudgetAllows` |
| Idempotency / dedupe | `TrackingWriteRepository.tryInsert*Dedupe` |

---

## Suggested order if you want the fastest wins

T12 → T1 → T2 → T5 → T6 → T32 → T33 → T16 → T17 → T18 → T19 → T14 → T15 → T8 → T9 → T13 → T25 → T26 → T27 → T28 → T29 → T30 → T31 → T34 → T20 → T21–T24 → T3, T4, T7, T10, T11, T35–T37.

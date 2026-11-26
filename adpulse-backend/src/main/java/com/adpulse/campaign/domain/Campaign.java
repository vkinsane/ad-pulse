package com.adpulse.campaign.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Pricing is CPC-only: bidMicros is the price paid per click.
 * Money is always stored as BIGINT micros (1 INR = 1,000,000 micros) -- never floats.
 */
/**
 * LEARN [Q40, Q41, Q77, Q79, Q94]: the Entity is the persistence model; clients never see it directly
 * -- they get {@code CampaignResponse} (DTO), so DB columns and the API can evolve independently and
 * internal fields can't leak (Q41).
 * Inside a transaction a loaded entity is MANAGED by Hibernate's first-level cache (persistence
 * context): changing a setter is enough, Hibernate notices ("dirty checking") and issues the UPDATE at
 * commit -- {@code CampaignService.update} never calls save().
 */
@Entity
@Table(name = "campaigns")
public class Campaign {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "advertiser_id", nullable = false)
    private Long advertiserId;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CampaignStatus status;

    @Column(name = "bid_micros", nullable = false)
    private long bidMicros;

    @Column(name = "daily_budget_micros", nullable = false)
    private long dailyBudgetMicros;

    @Column(name = "total_budget_micros", nullable = false)
    private long totalBudgetMicros;

    @Column(name = "start_at", nullable = false)
    private Instant startAt;

    @Column(name = "end_at", nullable = false)
    private Instant endAt;

    // LEARN [Q65]: Hibernate maps this Map to a Postgres jsonb column -- a Postgres-specific type, which is
    // why tests run on real Postgres (Testcontainers) rather than H2 (Q91/Q99).
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> targeting = new HashMap<>();

    // LEARN [Q79, Q58]: OPTIMISTIC locking. Hibernate adds "WHERE id=? AND version=?" to every UPDATE and
    // bumps the number; if two users edit the same campaign concurrently the second UPDATE matches 0 rows
    // and Spring throws ObjectOptimisticLockingFailureException (mapped to 409 in ApiExceptionHandler).
    // No DB lock is held while the user thinks -- the opposite of RowLockBudgetPacer's pessimistic FOR UPDATE.
    @Version
    @Column(nullable = false)
    private long version;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Campaign() {
    }

    public Campaign(
            Long advertiserId,
            String name,
            long bidMicros,
            long dailyBudgetMicros,
            long totalBudgetMicros,
            Instant startAt,
            Instant endAt,
            Map<String, Object> targeting
    ) {
        this.advertiserId = advertiserId;
        this.name = name;
        this.status = CampaignStatus.DRAFT;
        this.bidMicros = bidMicros;
        this.dailyBudgetMicros = dailyBudgetMicros;
        this.totalBudgetMicros = totalBudgetMicros;
        this.startAt = startAt;
        this.endAt = endAt;
        this.targeting = targeting != null ? targeting : new HashMap<>();
    }

    public Long getId() {
        return id;
    }

    public Long getAdvertiserId() {
        return advertiserId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public CampaignStatus getStatus() {
        return status;
    }

    public void setStatus(CampaignStatus status) {
        this.status = status;
    }

    public long getBidMicros() {
        return bidMicros;
    }

    public void setBidMicros(long bidMicros) {
        this.bidMicros = bidMicros;
    }

    public long getDailyBudgetMicros() {
        return dailyBudgetMicros;
    }

    public void setDailyBudgetMicros(long dailyBudgetMicros) {
        this.dailyBudgetMicros = dailyBudgetMicros;
    }

    public long getTotalBudgetMicros() {
        return totalBudgetMicros;
    }

    public void setTotalBudgetMicros(long totalBudgetMicros) {
        this.totalBudgetMicros = totalBudgetMicros;
    }

    public Instant getStartAt() {
        return startAt;
    }

    public void setStartAt(Instant startAt) {
        this.startAt = startAt;
    }

    public Instant getEndAt() {
        return endAt;
    }

    public void setEndAt(Instant endAt) {
        this.endAt = endAt;
    }

    public Map<String, Object> getTargeting() {
        return targeting;
    }

    public void setTargeting(Map<String, Object> targeting) {
        this.targeting = targeting != null ? targeting : new HashMap<>();
    }

    public long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}

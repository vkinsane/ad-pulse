package com.adpulse.pacing.repo;

import com.adpulse.pacing.domain.DailySpend;
import com.adpulse.pacing.domain.SpendDelta;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/**
 * Owns every write to campaign_spend_daily -- the budget ledger. Serves
 * both pacing strategies: {@link #lockDailySpend}/{@link #chargeClick} are
 * v1's per-click row-lock path; {@link #currentDailySpend}/{@link #flushSpend}
 * are v2's unlocked warm-up read and batched multi-campaign flush.
 */
/**
 * LEARN [Q21, Q22, Q65, Q79]: {@code @Repository} is a {@code @Component} for the persistence layer with one
 * extra behaviour: Spring translates vendor exceptions (SQLException) into its DataAccessException hierarchy.
 * Stereotypes are interchangeable technically (Q22) but communicate intent and get layer-specific features.
 * Here we use plain {@code JdbcTemplate} with native SQL (Postgres {@code ON CONFLICT}, {@code FOR UPDATE})
 * because this is a hot path where JPA's entity/dirty-checking overhead isn't wanted. Always use {@code ?}
 * placeholders -- never concatenate user input into SQL (SQL injection, Q84).
 */
@Repository
public class PacingRepository {

    private final JdbcTemplate jdbcTemplate;

    public PacingRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void ensureRowExists(Long campaignId, LocalDate day) {
        jdbcTemplate.update(
                "INSERT INTO campaign_spend_daily (campaign_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING",
                campaignId, day
        );
    }

    /** Must be called inside the same transaction that later writes the row -- the lock is held until commit. */
    public DailySpend lockDailySpend(Long campaignId, LocalDate day) {
        return jdbcTemplate.queryForObject(
                "SELECT spend_micros, impressions, clicks FROM campaign_spend_daily WHERE campaign_id = ? AND day = ? FOR UPDATE",
                (rs, rowNum) -> new DailySpend(
                        rs.getLong("spend_micros"), rs.getLong("impressions"), rs.getLong("clicks")
                ),
                campaignId, day
        );
    }

    public long totalSpend(Long campaignId) {
        Long total = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(spend_micros), 0) FROM campaign_spend_daily WHERE campaign_id = ?",
                Long.class, campaignId
        );
        return total == null ? 0L : total;
    }

    public void chargeClick(Long campaignId, LocalDate day, long costMicros) {
        jdbcTemplate.update(
                "UPDATE campaign_spend_daily SET spend_micros = spend_micros + ?, clicks = clicks + 1 WHERE campaign_id = ? AND day = ?",
                costMicros, campaignId, day
        );
    }

    public void addImpression(Long campaignId, LocalDate day) {
        jdbcTemplate.update(
                "UPDATE campaign_spend_daily SET impressions = impressions + 1 WHERE campaign_id = ? AND day = ?",
                campaignId, day
        );
    }

    /**
     * Unlocked read for v2's lazy warm-up -- unlike {@link #lockDailySpend},
     * must not be called inside a transaction that depends on the result
     * staying consistent (nothing is held past this one query).
     */
    public long currentDailySpend(Long campaignId, LocalDate day) {
        Long spend = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(spend_micros), 0) FROM campaign_spend_daily WHERE campaign_id = ? AND day = ?",
                Long.class, campaignId, day
        );
        return spend == null ? 0L : spend;
    }

    /** v2's batched flush: one round trip for every campaign's accumulated pending delta. */
    public void flushSpend(List<SpendDelta> deltas) {
        jdbcTemplate.batchUpdate(
                "UPDATE campaign_spend_daily SET spend_micros = spend_micros + ?, clicks = clicks + ? WHERE campaign_id = ? AND day = ?",
                deltas,
                deltas.size(),
                (ps, delta) -> {
                    ps.setLong(1, delta.spendMicros());
                    ps.setLong(2, delta.clicks());
                    ps.setLong(3, delta.campaignId());
                    ps.setObject(4, delta.day());
                }
        );
    }

    /**
     * v2's synchronous exhaustion write -- bypasses JPA, so bumps version
     * manually to keep Hibernate's optimistic-lock column consistent for
     * later JPA reads/writes. The status='ACTIVE' guard makes repeat calls
     * for an already-exhausted campaign a safe no-op.
     */
    public void markExhausted(Long campaignId) {
        jdbcTemplate.update(
                "UPDATE campaigns SET status = 'EXHAUSTED', version = version + 1 WHERE id = ? AND status = 'ACTIVE'",
                campaignId
        );
    }
}

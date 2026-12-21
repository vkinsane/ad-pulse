package com.adpulse.tracking.repo;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

/**
 * Plain JDBC writes for the high-volume tracking tables. Each insert here is
 * on the hot path (a tracking pixel firing), so there's no JPA entity
 * mapping overhead -- and the dedupe tables below are what make the two
 * "try..." methods safe to call on a retried beacon.
 */
@Repository
public class TrackingWriteRepository {

    private final JdbcTemplate jdbcTemplate;

    public TrackingWriteRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** @return true if this is the first time we've seen this requestId for an impression */
    public boolean tryInsertImpressionDedupe(UUID requestId) {
        int rows = jdbcTemplate.update(
                "INSERT INTO impression_dedupe (request_id) VALUES (?) ON CONFLICT DO NOTHING",
                requestId
        );
        return rows > 0;
    }

    /** @return true if this is the first time we've seen this requestId for a click */
    public boolean tryInsertClickDedupe(UUID requestId) {
        int rows = jdbcTemplate.update(
                "INSERT INTO click_dedupe (request_id) VALUES (?) ON CONFLICT DO NOTHING",
                requestId
        );
        return rows > 0;
    }

    public void insertImpression(
            UUID requestId, Long campaignId, Long creativeId, Long slotId,
            Instant servedAt, String city, String device
    ) {
        jdbcTemplate.update(
                """
                INSERT INTO impressions (request_id, campaign_id, creative_id, slot_id, served_at, city, device, cost_micros)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0)
                """,
                requestId, campaignId, creativeId, slotId, Timestamp.from(servedAt), city, device
        );
    }

    public void insertClick(UUID requestId, Long campaignId, Long creativeId, Long slotId, Instant clickedAt, long costMicros) {
        jdbcTemplate.update(
                """
                INSERT INTO clicks (request_id, campaign_id, creative_id, slot_id, clicked_at, cost_micros)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                requestId, campaignId, creativeId, slotId, Timestamp.from(clickedAt), costMicros
        );
    }
}

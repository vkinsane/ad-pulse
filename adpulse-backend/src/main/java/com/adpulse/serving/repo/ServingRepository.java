package com.adpulse.serving.repo;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Reads the serving hot path with plain JDBC rather than JPA entities --
 * this query spans two aggregates (campaign + creative) and runs on every
 * ad request, so it's treated like the reporting/tracking queries: raw SQL,
 * no ORM overhead.
 */
@Repository
public class ServingRepository {

    private static final String FIND_CANDIDATES_SQL = """
            SELECT camp.id AS campaign_id, camp.bid_micros, camp.targeting,
                   cre.id AS creative_id, cre.headline, cre.image_url, cre.click_url
            FROM campaigns camp
            JOIN creatives cre ON cre.campaign_id = camp.id
            JOIN advertisers adv ON adv.id = camp.advertiser_id
            WHERE camp.status = 'ACTIVE'
              -- suspending an advertiser stops every one of its campaigns at once, without touching them
              AND adv.status = 'ACTIVE'
              -- a marketplace's own advertisers only run on that marketplace; self-serve ones run anywhere
              AND (adv.marketplace_id IS NULL OR adv.marketplace_id = ?)
              AND (?::bigint IS NULL OR camp.advertiser_id = ?)
              -- the slot's floor price: a bid below it can't buy this placement (0 = no floor)
              AND camp.bid_micros >= ?
              AND camp.start_at <= ?
              AND camp.end_at >= ?
              AND cre.status = 'ACTIVE'
              AND cre.width = ?
              AND cre.height = ?
            """;

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public ServingRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Candidate> findCandidates(int width, int height, Long publisherId, Long onlyAdvertiserId, long floorMicros, Instant now) {
        Timestamp nowTimestamp = Timestamp.from(now);
        return jdbcTemplate.query(
                FIND_CANDIDATES_SQL,
                (rs, rowNum) -> new Candidate(
                        rs.getLong("campaign_id"),
                        rs.getLong("bid_micros"),
                        readTargeting(rs.getString("targeting")),
                        rs.getLong("creative_id"),
                        rs.getString("headline"),
                        rs.getString("image_url"),
                        rs.getString("click_url")
                ),
                publisherId, onlyAdvertiserId, onlyAdvertiserId, floorMicros, nowTimestamp, nowTimestamp, width, height
        );
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> readTargeting(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, Map.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Malformed targeting JSON in campaigns table: " + json, e);
        }
    }
}

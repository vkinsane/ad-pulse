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
            WHERE camp.status = 'ACTIVE'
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

    public List<Candidate> findCandidates(int width, int height, Instant now) {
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
                nowTimestamp, nowTimestamp, width, height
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

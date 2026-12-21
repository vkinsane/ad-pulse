package com.adpulse.tracking.service;

import com.adpulse.campaign.domain.Campaign;
import com.adpulse.campaign.repo.CampaignRepository;
import com.adpulse.common.NotFoundException;
import com.adpulse.creative.domain.Creative;
import com.adpulse.creative.repo.CreativeRepository;
import com.adpulse.pacing.service.BudgetPacer;
import com.adpulse.serving.security.TrackingToken;
import com.adpulse.serving.security.TrackingTokenService;
import com.adpulse.serving.security.TrackingTokenType;
import com.adpulse.tracking.repo.TrackingWriteRepository;
import io.jsonwebtoken.JwtException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

@Service
public class TrackingService {

    private final TrackingTokenService trackingTokenService;
    private final TrackingWriteRepository writeRepository;
    private final CampaignRepository campaignRepository;
    private final CreativeRepository creativeRepository;
    private final BudgetPacer budgetPacer;

    public TrackingService(
            TrackingTokenService trackingTokenService,
            TrackingWriteRepository writeRepository,
            CampaignRepository campaignRepository,
            CreativeRepository creativeRepository,
            BudgetPacer budgetPacer
    ) {
        this.trackingTokenService = trackingTokenService;
        this.writeRepository = writeRepository;
        this.campaignRepository = campaignRepository;
        this.creativeRepository = creativeRepository;
        this.budgetPacer = budgetPacer;
    }

    /**
     * CPC pricing: impressions are recorded for analytics only, at zero cost.
     *
     * <p>LEARN [Q58, Q62]: the dedupe insert, the impression insert and the counter update are one unit of work.
     * If any step throws a RuntimeException the whole transaction rolls back -- including the dedupe row, so a
     * retried beacon is processed again rather than silently dropped. (A checked exception would NOT roll back
     * unless {@code rollbackFor} is set, checklist T15.)
     */
    @Transactional
    public void recordImpression(String token, String city, String device) {
        TrackingToken claims = parse(token, TrackingTokenType.IMPRESSION);

        if (!writeRepository.tryInsertImpressionDedupe(claims.requestId())) {
            return; // seen this requestId before -- idempotent no-op
        }

        Instant now = Instant.now();
        writeRepository.insertImpression(
                claims.requestId(), claims.campaignId(), claims.creativeId(), claims.slotId(), now, city, device
        );
        budgetPacer.recordFreeImpression(claims.campaignId(), LocalDate.ofInstant(now, ZoneOffset.UTC));
    }

    /**
     * Charges the campaign's CPC bid and returns the creative's landing page
     * URL to redirect to -- the redirect happens whether or not this click
     * was a dedupe no-op, since the user should land on the page regardless.
     */
    @Transactional
    public String recordClickAndGetRedirectUrl(String token) {
        TrackingToken claims = parse(token, TrackingTokenType.CLICK);

        Creative creative = creativeRepository.findById(claims.creativeId())
                .orElseThrow(() -> new NotFoundException("Creative " + claims.creativeId() + " not found"));

        if (writeRepository.tryInsertClickDedupe(claims.requestId())) {
            Campaign campaign = campaignRepository.findById(claims.campaignId())
                    .orElseThrow(() -> new NotFoundException("Campaign " + claims.campaignId() + " not found"));

            Instant now = Instant.now();
            LocalDate day = LocalDate.ofInstant(now, ZoneOffset.UTC);
            boolean charged = budgetPacer.chargeIfBudgetAllows(claims.campaignId(), day, campaign.getBidMicros());
            long costMicros = charged ? campaign.getBidMicros() : 0;

            // The click itself always gets recorded for analytics -- cost_micros
            // reflects whether pacing actually allowed the charge, so SUM(cost_micros)
            // here stays reconciled with campaign_spend_daily even when a click lands
            // right as the budget runs out.
            writeRepository.insertClick(claims.requestId(), claims.campaignId(), claims.creativeId(), claims.slotId(), now, costMicros);
        }

        return creative.getClickUrl();
    }

    private TrackingToken parse(String token, TrackingTokenType expectedType) {
        try {
            return trackingTokenService.parse(token, expectedType);
        } catch (JwtException | IllegalArgumentException ex) {
            // Same reasoning as cross-tenant campaign access: don't distinguish
            // "malformed," "expired" and "wrong type" from "never existed."
            throw new NotFoundException("Invalid or expired tracking token");
        }
    }
}

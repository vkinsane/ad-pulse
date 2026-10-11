package com.adpulse.serving.service;

import com.adpulse.common.NotFoundException;
import com.adpulse.publisher.domain.AdSlot;
import com.adpulse.publisher.repo.AdSlotRepository;
import com.adpulse.serving.domain.ServeContext;
import com.adpulse.serving.domain.TargetingEvaluator;
import com.adpulse.serving.repo.Candidate;
import com.adpulse.serving.repo.ServingRepository;
import com.adpulse.serving.security.TrackingTokenService;
import com.adpulse.serving.security.TrackingTokenType;
import com.adpulse.serving.web.ServeResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.Optional;
import java.util.UUID;

@Service
public class ServingService {

    private final AdSlotRepository adSlotRepository;
    private final ServingRepository servingRepository;
    private final TrackingTokenService trackingTokenService;

    public ServingService(
            AdSlotRepository adSlotRepository,
            ServingRepository servingRepository,
            TrackingTokenService trackingTokenService
    ) {
        this.adSlotRepository = adSlotRepository;
        this.servingRepository = servingRepository;
        this.trackingTokenService = trackingTokenService;
    }

    /** Empty means no eligible, matching campaign was found -- a normal "no fill," not an error. */
    public Optional<ServeResponse> serve(Long slotId, String city, String device) {
        AdSlot slot = adSlotRepository.findById(slotId)
                .orElseThrow(() -> new NotFoundException("Ad slot " + slotId + " not found"));

        ServeContext context = new ServeContext(city, device, LocalTime.now().getHour());

        return servingRepository.findCandidates(slot.getWidth(), slot.getHeight(), Instant.now())
                .stream()
                .filter(candidate -> TargetingEvaluator.matchesAll(candidate.targeting(), context))
                // Highest bid wins. A real eCPM rank (bid x predicted CTR) is a later refinement --
                // there's no CTR model yet to predict with.
                .max(Comparator.comparingLong(Candidate::bidMicros))
                .map(winner -> toResponse(winner, slot.getId()));
    }

    private ServeResponse toResponse(Candidate candidate, Long slotId) {
        UUID requestId = UUID.randomUUID();
        String impressionToken = trackingTokenService.mint(
                requestId, candidate.campaignId(), candidate.creativeId(), slotId, TrackingTokenType.IMPRESSION
        );
        String clickToken = trackingTokenService.mint(
                requestId, candidate.campaignId(), candidate.creativeId(), slotId, TrackingTokenType.CLICK
        );

        return new ServeResponse(
                candidate.creativeId(),
                candidate.headline(),
                candidate.imageUrl(),
                "/t/imp?token=" + impressionToken,
                "/t/click?token=" + clickToken
        );
    }
}

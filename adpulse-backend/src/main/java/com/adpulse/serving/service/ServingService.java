package com.adpulse.serving.service;

import com.adpulse.advertiser.domain.Advertiser;
import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.common.ForbiddenException;
import com.adpulse.common.NotFoundException;
import com.adpulse.publisher.domain.AdSlot;
import com.adpulse.publisher.domain.Publisher;
import com.adpulse.publisher.repo.AdSlotRepository;
import com.adpulse.publisher.repo.PublisherRepository;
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
import java.util.Set;
import java.util.UUID;

@Service
public class ServingService {

    private final AdSlotRepository adSlotRepository;
    private final PublisherRepository publisherRepository;
    private final AdvertiserRepository advertiserRepository;
    private final ServingRepository servingRepository;
    private final TrackingTokenService trackingTokenService;
    private final ServeRequestCounter requestCounter;

    public ServingService(
            AdSlotRepository adSlotRepository,
            PublisherRepository publisherRepository,
            AdvertiserRepository advertiserRepository,
            ServingRepository servingRepository,
            TrackingTokenService trackingTokenService,
            ServeRequestCounter requestCounter
    ) {
        this.requestCounter = requestCounter;
        this.adSlotRepository = adSlotRepository;
        this.publisherRepository = publisherRepository;
        this.advertiserRepository = advertiserRepository;
        this.servingRepository = servingRepository;
        this.trackingTokenService = trackingTokenService;
    }

    /** Empty means no eligible, matching campaign was found -- a normal "no fill," not an error. */
    /**
     * publishableKey must belong to the slot's publisher, so one site can't pull (and get billed
     * impressions against) another site's slots. advertiserKey, when given, pins the slot to that
     * advertiser's campaigns, e.g. a brand page on a marketplace, and must belong to the same marketplace.
     */
    public Optional<ServeResponse> serve(Long slotId, String publishableKey, String advertiserKey, String city, String device) {
        return serve(slotId, publishableKey, advertiserKey, city, device, Set.of());
    }

    /**
     * LEARN: page-level de-duplication. Each slot is its own auction, so two slots of the same
     * size on one page would both pick the same highest bidder. The page passes the creatives it
     * already shows; they drop out and the next-best bid wins instead.
     */
    public Optional<ServeResponse> serve(
            Long slotId, String publishableKey, String advertiserKey, String city, String device, Set<Long> excludeCreativeIds
    ) {
        AdSlot slot = adSlotRepository.findById(slotId)
                .orElseThrow(() -> new NotFoundException("Ad slot " + slotId + " not found"));
        Publisher publisher = publisherRepository.findById(slot.getPublisherId())
                .orElseThrow(() -> new NotFoundException("Ad slot " + slotId + " not found"));
        if (!publisher.getPublishableKey().equals(publishableKey)) {
            throw new ForbiddenException("Publishable key does not match this slot's site");
        }
        Long onlyAdvertiserId = null;
        if (advertiserKey != null && !advertiserKey.isBlank()) {
            Advertiser advertiser = advertiserRepository.findBySdkKey(advertiserKey)
                    .filter(a -> publisher.getId().equals(a.getMarketplaceId()))
                    .orElseThrow(() -> new ForbiddenException("Advertiser key is not valid for this site"));
            onlyAdvertiserId = advertiser.getId();
        }

        ServeContext context = new ServeContext(city, device, LocalTime.now().getHour());

        Optional<ServeResponse> result = servingRepository.findCandidates(slot.getWidth(), slot.getHeight(), publisher.getId(), onlyAdvertiserId, slot.getFloorCpcMicros(), Instant.now())
                .stream()
                .filter(candidate -> !excludeCreativeIds.contains(candidate.creativeId()))
                .filter(candidate -> TargetingEvaluator.matchesAll(candidate.targeting(), context))
                // Highest bid wins. A real eCPM rank (bid x predicted CTR) is a later refinement --
                // there's no CTR model yet to predict with.
                .max(Comparator.comparingLong(Candidate::bidMicros))
                .map(winner -> toResponse(winner, slot.getId()));
        // Counted only after the key checks above: a request with a bad key isn't real demand.
        requestCounter.record(slot.getId(), result.isPresent());
        return result;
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

package com.adpulse.marketplace.service;

import com.adpulse.advertiser.domain.Advertiser;
import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.advertiser.web.AdvertiserResponse;
import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.common.NotFoundException;
import com.adpulse.marketplace.web.InstallResponse;
import com.adpulse.marketplace.web.SessionResponse;
import com.adpulse.publisher.domain.Publisher;
import com.adpulse.publisher.repo.AdSlotRepository;
import com.adpulse.publisher.repo.PublisherRepository;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;

@Service
public class MarketplaceService {

    private final AdvertiserRepository advertiserRepository;
    private final PublisherRepository publisherRepository;
    private final AdSlotRepository adSlotRepository;

    public MarketplaceService(
            AdvertiserRepository advertiserRepository,
            PublisherRepository publisherRepository,
            AdSlotRepository adSlotRepository
    ) {
        this.advertiserRepository = advertiserRepository;
        this.publisherRepository = publisherRepository;
        this.adSlotRepository = adSlotRepository;
    }

    public SessionResponse session(AuthenticatedUser principal) {
        Advertiser advertiser = principal.advertiserId() == null ? null : getAdvertiser(principal.advertiserId());
        Long marketplaceId = principal.isMarketplaceAdmin()
                ? principal.publisherId()
                : advertiser == null ? null : advertiser.getMarketplaceId();
        SessionResponse.MarketplaceSummary marketplace = marketplaceId == null ? null : publisherRepository.findById(marketplaceId)
                .map(p -> new SessionResponse.MarketplaceSummary(p.getId(), p.getName(), p.getDomain()))
                .orElse(null);
        return new SessionResponse(
                principal.email(),
                principal.role().name(),
                principal.actingAsAdvertiser(),
                advertiser == null ? null : AdvertiserResponse.from(advertiser),
                marketplace
        );
    }

    public List<Advertiser> advertisers(AuthenticatedUser principal) {
        return advertiserRepository.findAllByMarketplaceIdOrderByNameAsc(principal.publisherId());
    }

    /**
     * Marketplace admins get their marketplace, its slots and every advertiser's key. An advertiser
     * (signed in as themselves) gets only their own key, plus their marketplace's install details if
     * they belong to one.
     */
    public InstallResponse install(AuthenticatedUser principal) {
        List<Advertiser> advertisers;
        Long marketplaceId;
        if (principal.isMarketplaceAdmin()) {
            marketplaceId = principal.publisherId();
            advertisers = advertiserRepository.findAllByMarketplaceIdOrderByNameAsc(marketplaceId);
        } else {
            Advertiser self = getAdvertiser(principal.advertiserScope());
            marketplaceId = self.getMarketplaceId();
            advertisers = List.of(self);
        }
        Publisher publisher = marketplaceId == null ? null : publisherRepository.findById(marketplaceId).orElse(null);
        List<InstallResponse.Slot> slots = publisher == null ? List.of() : adSlotRepository.findAllByPublisherId(publisher.getId()).stream()
                .sorted(Comparator.comparing(slot -> slot.getId()))
                .map(slot -> new InstallResponse.Slot(slot.getId(), slot.getName(), slot.getWidth(), slot.getHeight()))
                .toList();
        return new InstallResponse(
                publisher == null ? null : new InstallResponse.Marketplace(
                        publisher.getId(), publisher.getName(), publisher.getDomain(), publisher.getPublishableKey()),
                slots,
                advertisers.stream()
                        .map(a -> new InstallResponse.AdvertiserKey(a.getId(), a.getName(), a.getStatus().name(), a.getSdkKey()))
                        .toList()
        );
    }

    private Advertiser getAdvertiser(Long id) {
        return advertiserRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Advertiser " + id + " not found"));
    }
}

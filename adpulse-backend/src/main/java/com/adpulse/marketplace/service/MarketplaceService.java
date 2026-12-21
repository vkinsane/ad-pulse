package com.adpulse.marketplace.service;

import com.adpulse.advertiser.domain.Advertiser;
import com.adpulse.advertiser.domain.AdvertiserStatus;
import com.adpulse.auth.domain.Role;
import com.adpulse.auth.domain.User;
import com.adpulse.auth.repo.UserRepository;
import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.advertiser.web.AdvertiserResponse;
import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.common.ConflictException;
import com.adpulse.common.NotFoundException;
import com.adpulse.marketplace.web.AdvertiserLoginRequest;
import com.adpulse.marketplace.web.AdvertiserLoginResponse;
import com.adpulse.marketplace.web.OnboardAdvertiserRequest;
import com.adpulse.marketplace.web.InstallResponse;
import com.adpulse.marketplace.web.SessionResponse;
import com.adpulse.publisher.domain.Publisher;
import com.adpulse.publisher.domain.AdSlot;
import com.adpulse.publisher.repo.AdSlotRepository;
import com.adpulse.publisher.repo.PublisherRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class MarketplaceService {

    private final AdvertiserRepository advertiserRepository;
    private final PublisherRepository publisherRepository;
    private final AdSlotRepository adSlotRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public MarketplaceService(
            AdvertiserRepository advertiserRepository,
            PublisherRepository publisherRepository,
            AdSlotRepository adSlotRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.advertiserRepository = advertiserRepository;
        this.publisherRepository = publisherRepository;
        this.adSlotRepository = adSlotRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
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
     * Adds an advertiser to the admin's own marketplace: the marketplace id always comes from the
     * token, never the request body, so an admin can't plant advertisers in someone else's marketplace.
     * LEARN: @Transactional so a failed login insert (say, an email race) also rolls back the
     * advertiser row instead of leaving an orphan that nobody asked for.
     */
    @Transactional
    public Advertiser onboard(AuthenticatedUser principal, OnboardAdvertiserRequest request) {
        Long marketplaceId = principal.publisherId();
        String name = request.name().trim();
        if (advertiserRepository.existsByMarketplaceIdAndNameIgnoreCase(marketplaceId, name)) {
            throw new ConflictException("This marketplace already has an advertiser called " + name);
        }
        boolean wantsLogin = request.wantsLogin();
        if (wantsLogin && request.loginPassword() == null) {
            throw new IllegalArgumentException("Give the login a password, or leave the email empty");
        }
        if (wantsLogin && userRepository.existsByEmail(request.loginEmail())) {
            throw new ConflictException("An account with this email already exists");
        }

        Advertiser advertiser = advertiserRepository.save(new Advertiser(name, AdvertiserStatus.ACTIVE, marketplaceId));
        if (wantsLogin) {
            userRepository.save(new User(
                    request.loginEmail().trim(),
                    passwordEncoder.encode(request.loginPassword()),
                    Role.ADVERTISER,
                    advertiser.getId()
            ));
        }
        return advertiser;
    }

    /** Suspend stops serving at once (the serving query skips suspended advertisers); reactivate resumes it. */
    @Transactional
    public Advertiser setStatus(AuthenticatedUser principal, Long advertiserId, AdvertiserStatus status) {
        Advertiser advertiser = ownAdvertiser(principal, advertiserId);
        advertiser.setStatus(status);
        return advertiser;
    }

    /** Creates the advertiser's login, or changes the email and password of the one they have. */
    @Transactional
    public AdvertiserLoginResponse setLogin(AuthenticatedUser principal, Long advertiserId, AdvertiserLoginRequest request) {
        Advertiser advertiser = ownAdvertiser(principal, advertiserId);
        String email = request.email().trim();
        User existing = userRepository.findByAdvertiserId(advertiser.getId()).orElse(null);
        userRepository.findByEmail(email)
                .filter(other -> existing == null || !other.getId().equals(existing.getId()))
                .ifPresent(other -> {
                    throw new ConflictException("An account with this email already exists");
                });

        String hash = passwordEncoder.encode(request.password());
        if (existing == null) {
            userRepository.save(new User(email, hash, Role.ADVERTISER, advertiser.getId()));
        } else {
            existing.changeCredentials(email, hash);
        }
        return new AdvertiserLoginResponse(advertiser.getId(), email);
    }

    /**
     * Sets the minimum CPC bid for one of the marketplace's own slots. Takes effect on the next /serve:
     * candidates are filtered in SQL, so nothing is cached to invalidate.
     */
    @Transactional
    public InstallResponse.Slot setFloor(AuthenticatedUser principal, Long slotId, long floorCpcMicros) {
        AdSlot slot = adSlotRepository.findById(slotId)
                .filter(s -> s.getPublisherId().equals(principal.publisherId()))
                // 404 for another site's slot too: don't confirm that the id exists.
                .orElseThrow(() -> new NotFoundException("Slot " + slotId + " not found"));
        slot.setFloorCpcMicros(floorCpcMicros);
        return new InstallResponse.Slot(slot.getId(), slot.getName(), slot.getWidth(), slot.getHeight(), slot.getFloorCpcMicros());
    }

    /** 404, not 403, for another marketplace's advertiser: don't confirm that the id exists. */
    private Advertiser ownAdvertiser(AuthenticatedUser principal, Long advertiserId) {
        if (!advertiserRepository.existsByIdAndMarketplaceId(advertiserId, principal.publisherId())) {
            throw new NotFoundException("Advertiser " + advertiserId + " not found");
        }
        return getAdvertiser(advertiserId);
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
                .map(slot -> new InstallResponse.Slot(slot.getId(), slot.getName(), slot.getWidth(), slot.getHeight(), slot.getFloorCpcMicros()))
                .toList();
        Map<Long, String> logins = userRepository.findAllByAdvertiserIdIn(advertisers.stream().map(Advertiser::getId).toList())
                .stream()
                .collect(Collectors.toMap(User::getAdvertiserId, User::getEmail));
        return new InstallResponse(
                publisher == null ? null : new InstallResponse.Marketplace(
                        publisher.getId(), publisher.getName(), publisher.getDomain(), publisher.getPublishableKey()),
                slots,
                advertisers.stream()
                        .map(a -> new InstallResponse.AdvertiserKey(
                                a.getId(), a.getName(), a.getStatus().name(), a.getSdkKey(), logins.get(a.getId())))
                        .toList()
        );
    }

    private Advertiser getAdvertiser(Long id) {
        return advertiserRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Advertiser " + id + " not found"));
    }
}

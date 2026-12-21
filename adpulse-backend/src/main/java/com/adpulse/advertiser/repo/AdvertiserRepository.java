package com.adpulse.advertiser.repo;

import com.adpulse.advertiser.domain.Advertiser;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AdvertiserRepository extends JpaRepository<Advertiser, Long> {

    boolean existsByIdAndMarketplaceId(Long id, Long marketplaceId);

    List<Advertiser> findAllByMarketplaceIdOrderByNameAsc(Long marketplaceId);

    boolean existsByMarketplaceIdAndNameIgnoreCase(Long marketplaceId, String name);

    Optional<Advertiser> findBySdkKey(String sdkKey);
}

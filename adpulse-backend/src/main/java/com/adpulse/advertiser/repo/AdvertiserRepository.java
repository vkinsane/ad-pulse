package com.adpulse.advertiser.repo;

import com.adpulse.advertiser.domain.Advertiser;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdvertiserRepository extends JpaRepository<Advertiser, Long> {
}

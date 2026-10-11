package com.adpulse.campaign.repo;

import com.adpulse.campaign.domain.Campaign;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CampaignRepository extends JpaRepository<Campaign, Long> {

    Page<Campaign> findAllByAdvertiserId(Long advertiserId, Pageable pageable);

    Optional<Campaign> findByIdAndAdvertiserId(Long id, Long advertiserId);
}

package com.adpulse.creative.repo;

import com.adpulse.creative.domain.Creative;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CreativeRepository extends JpaRepository<Creative, Long> {

    List<Creative> findAllByCampaignId(Long campaignId);

    Optional<Creative> findByIdAndCampaignId(Long id, Long campaignId);
}

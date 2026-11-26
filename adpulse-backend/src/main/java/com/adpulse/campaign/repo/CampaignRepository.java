package com.adpulse.campaign.repo;

import com.adpulse.campaign.domain.Campaign;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * LEARN [Q66, Q40, Q80, Q21]: we only declare an interface -- Spring Data generates the implementation
 * at startup and registers it as a bean (no @Repository needed). {@code JpaRepository} = CrudRepository
 * (save/findById/delete) + PagingAndSortingRepository + JPA extras (flush, saveAndFlush, deleteInBatch).
 * The methods below are DERIVED QUERIES: Spring parses the name ({@code findAllByAdvertiserId} ->
 * "where advertiser_id = ?"). When a name gets unwieldy use {@code @Query} (JPQL/native, checklist T16).
 * A {@code Pageable} argument adds page/size/sort and a {@code Page} result carries total counts.
 */
public interface CampaignRepository extends JpaRepository<Campaign, Long> {

    Page<Campaign> findAllByAdvertiserId(Long advertiserId, Pageable pageable);

    Optional<Campaign> findByIdAndAdvertiserId(Long id, Long advertiserId);
}

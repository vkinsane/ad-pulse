package com.adpulse.publisher.repo;

import com.adpulse.publisher.domain.AdSlot;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AdSlotRepository extends JpaRepository<AdSlot, Long> {

    List<AdSlot> findAllByPublisherId(Long publisherId);
}

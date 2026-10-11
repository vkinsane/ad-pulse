package com.adpulse.advertiser.service;

import com.adpulse.advertiser.domain.Advertiser;
import com.adpulse.advertiser.domain.AdvertiserStatus;
import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.common.NotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdvertiserService {

    private final AdvertiserRepository advertiserRepository;

    public AdvertiserService(AdvertiserRepository advertiserRepository) {
        this.advertiserRepository = advertiserRepository;
    }

    public Page<Advertiser> list(Pageable pageable) {
        return advertiserRepository.findAll(pageable);
    }

    public Advertiser get(Long id) {
        return advertiserRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Advertiser " + id + " not found"));
    }

    @Transactional
    public Advertiser updateStatus(Long id, AdvertiserStatus status) {
        Advertiser advertiser = get(id);
        advertiser.setStatus(status);
        return advertiser;
    }
}

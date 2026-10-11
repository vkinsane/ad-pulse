package com.adpulse.campaign.service;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.campaign.domain.Campaign;
import com.adpulse.campaign.domain.CampaignStatus;
import com.adpulse.campaign.repo.CampaignRepository;
import com.adpulse.campaign.web.CampaignRequest;
import com.adpulse.common.ConflictException;
import com.adpulse.common.NotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CampaignService {

    private final CampaignRepository campaignRepository;

    public CampaignService(CampaignRepository campaignRepository) {
        this.campaignRepository = campaignRepository;
    }

    public Page<Campaign> list(AuthenticatedUser principal, Pageable pageable) {
        if (principal.isAdmin()) {
            return campaignRepository.findAll(pageable);
        }
        return campaignRepository.findAllByAdvertiserId(principal.advertiserId(), pageable);
    }

    public Campaign get(AuthenticatedUser principal, Long id) {
        return findOwned(principal, id);
    }

    @Transactional
    public Campaign create(AuthenticatedUser principal, CampaignRequest request) {
        if (!request.endAt().isAfter(request.startAt())) {
            throw new IllegalArgumentException("endAt must be after startAt");
        }

        Campaign campaign = new Campaign(
                principal.advertiserId(),
                request.name(),
                request.bidMicros(),
                request.dailyBudgetMicros(),
                request.totalBudgetMicros(),
                request.startAt(),
                request.endAt(),
                request.targeting()
        );
        return campaignRepository.save(campaign);
    }

    @Transactional
    public Campaign update(AuthenticatedUser principal, Long id, CampaignRequest request) {
        if (!request.endAt().isAfter(request.startAt())) {
            throw new IllegalArgumentException("endAt must be after startAt");
        }

        Campaign campaign = findOwned(principal, id);
        campaign.setName(request.name());
        campaign.setBidMicros(request.bidMicros());
        campaign.setDailyBudgetMicros(request.dailyBudgetMicros());
        campaign.setTotalBudgetMicros(request.totalBudgetMicros());
        campaign.setStartAt(request.startAt());
        campaign.setEndAt(request.endAt());
        campaign.setTargeting(request.targeting());
        return campaign;
    }

    @Transactional
    public void delete(AuthenticatedUser principal, Long id) {
        Campaign campaign = findOwned(principal, id);
        if (campaign.getStatus() != CampaignStatus.DRAFT) {
            throw new ConflictException("Only DRAFT campaigns can be deleted; pause or end this campaign instead");
        }
        campaignRepository.delete(campaign);
    }

    @Transactional
    public Campaign activate(AuthenticatedUser principal, Long id) {
        return transition(principal, id, CampaignStatus.DRAFT, CampaignStatus.ACTIVE);
    }

    @Transactional
    public Campaign pause(AuthenticatedUser principal, Long id) {
        return transition(principal, id, CampaignStatus.ACTIVE, CampaignStatus.PAUSED);
    }

    @Transactional
    public Campaign resume(AuthenticatedUser principal, Long id) {
        return transition(principal, id, CampaignStatus.PAUSED, CampaignStatus.ACTIVE);
    }

    private Campaign transition(AuthenticatedUser principal, Long id, CampaignStatus expected, CampaignStatus next) {
        Campaign campaign = findOwned(principal, id);
        if (campaign.getStatus() != expected) {
            throw new ConflictException(
                    "Cannot move campaign from " + campaign.getStatus() + " to " + next
                            + " (expected current status " + expected + ")"
            );
        }
        campaign.setStatus(next);
        return campaign;
    }

    private Campaign findOwned(AuthenticatedUser principal, Long id) {
        Campaign campaign = campaignRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Campaign " + id + " not found"));

        if (!principal.isAdmin() && !campaign.getAdvertiserId().equals(principal.advertiserId())) {
            // 404, not 403: don't reveal that a campaign owned by another advertiser exists.
            throw new NotFoundException("Campaign " + id + " not found");
        }
        return campaign;
    }
}

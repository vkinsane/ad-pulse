package com.adpulse.creative.service;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.campaign.service.CampaignService;
import com.adpulse.common.NotFoundException;
import com.adpulse.creative.domain.Creative;
import com.adpulse.creative.repo.CreativeRepository;
import com.adpulse.creative.web.CreativeRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CreativeService {

    private final CreativeRepository creativeRepository;
    private final CampaignService campaignService;

    public CreativeService(CreativeRepository creativeRepository, CampaignService campaignService) {
        this.creativeRepository = creativeRepository;
        this.campaignService = campaignService;
    }

    public List<Creative> listForCampaign(AuthenticatedUser principal, Long campaignId) {
        // Throws NotFoundException if the campaign doesn't exist or isn't owned by this principal.
        campaignService.get(principal, campaignId);
        return creativeRepository.findAllByCampaignId(campaignId);
    }

    @Transactional
    public Creative create(AuthenticatedUser principal, Long campaignId, CreativeRequest request) {
        campaignService.get(principal, campaignId);
        Creative creative = new Creative(
                campaignId,
                request.headline(),
                request.imageUrl(),
                request.clickUrl(),
                request.width(),
                request.height()
        );
        return creativeRepository.save(creative);
    }

    @Transactional
    public Creative update(AuthenticatedUser principal, Long id, CreativeRequest request) {
        Creative creative = findOwned(principal, id);
        creative.setHeadline(request.headline());
        creative.setImageUrl(request.imageUrl());
        creative.setClickUrl(request.clickUrl());
        creative.setWidth(request.width());
        creative.setHeight(request.height());
        return creative;
    }

    @Transactional
    public void delete(AuthenticatedUser principal, Long id) {
        Creative creative = findOwned(principal, id);
        creativeRepository.delete(creative);
    }

    private Creative findOwned(AuthenticatedUser principal, Long id) {
        Creative creative = creativeRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Creative " + id + " not found"));
        // Throws NotFoundException if the owning campaign isn't owned by this principal.
        campaignService.get(principal, creative.getCampaignId());
        return creative;
    }
}

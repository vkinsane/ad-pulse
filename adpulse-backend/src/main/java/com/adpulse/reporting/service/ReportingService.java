package com.adpulse.reporting.service;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.campaign.service.CampaignService;
import com.adpulse.reporting.domain.CreativeMetric;
import com.adpulse.reporting.domain.DailyMetric;
import com.adpulse.reporting.domain.OverviewMetric;
import com.adpulse.reporting.domain.MarketplaceReport;
import com.adpulse.reporting.domain.PlacementMetric;
import com.adpulse.reporting.repo.ReportingRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class ReportingService {

    private final ReportingRepository reportingRepository;
    private final CampaignService campaignService;

    public ReportingService(ReportingRepository reportingRepository, CampaignService campaignService) {
        this.reportingRepository = reportingRepository;
        this.campaignService = campaignService;
    }

    public List<DailyMetric> dailySeries(AuthenticatedUser principal, Long campaignId, LocalDate from, LocalDate to) {
        // Throws NotFoundException if campaignId doesn't exist or isn't owned by this principal.
        campaignService.get(principal, campaignId);
        return reportingRepository.dailySeries(campaignId, from, to);
    }

    public List<CreativeMetric> byCreative(AuthenticatedUser principal, Long campaignId) {
        campaignService.get(principal, campaignId);
        return reportingRepository.byCreative(campaignId);
    }

    public List<DailyMetric> overviewDailySeries(AuthenticatedUser principal, LocalDate from, LocalDate to) {
        Long advertiserScope = principal.advertiserScope();
        return reportingRepository.overviewDailySeries(advertiserScope, from, to);
    }

    /** One campaign (ownership checked) or, with campaignId null, everything the principal may see. */
    public List<PlacementMetric> byPlacement(AuthenticatedUser principal, Long campaignId, LocalDate from, LocalDate to) {
        if (campaignId != null) {
            campaignService.get(principal, campaignId);
            return reportingRepository.byPlacement(null, campaignId, null, from, to);
        }
        return reportingRepository.byPlacement(principal.advertiserScope(), null, null, from, to);
    }

    /**
     * Marketplace admins only (enforced by the controller). Scoped by the token's publisherId, never
     * by act-as: this is the marketplace's own view, whichever advertiser is currently selected.
     */
    public MarketplaceReport marketplace(AuthenticatedUser principal, LocalDate from, LocalDate to) {
        Long publisherId = principal.publisherId();
        return new MarketplaceReport(
                reportingRepository.byPlacement(null, null, publisherId, from, to),
                reportingRepository.byAdvertiserOnPublisher(publisherId, from, to),
                reportingRepository.fillBySlot(publisherId, from, to),
                reportingRepository.fillDaily(publisherId, from, to)
        );
    }

    public OverviewMetric overview(AuthenticatedUser principal) {
        Long advertiserScope = principal.advertiserScope();
        return reportingRepository.overview(advertiserScope);
    }
}

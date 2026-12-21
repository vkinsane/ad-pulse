package com.adpulse.reporting.web;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.reporting.domain.CreativeMetric;
import com.adpulse.reporting.domain.DailyMetric;
import com.adpulse.reporting.domain.OverviewMetric;
import com.adpulse.reporting.domain.MarketplaceReport;
import com.adpulse.reporting.domain.PlacementMetric;
import org.springframework.security.access.prepost.PreAuthorize;
import com.adpulse.reporting.service.ReportingService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportingController {

    private final ReportingService reportingService;

    public ReportingController(ReportingService reportingService) {
        this.reportingService = reportingService;
    }

    @GetMapping("/campaigns/{id}")
    public List<DailyMetric> dailySeries(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return reportingService.dailySeries(principal, id, from, to);
    }

    @GetMapping("/campaigns/{id}/creatives")
    public List<CreativeMetric> byCreative(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        return reportingService.byCreative(principal, id);
    }

    @GetMapping("/overview/daily")
    public List<DailyMetric> overviewDaily(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return reportingService.overviewDailySeries(principal, from, to);
    }

    /** Per ad slot: which placements deliver and convert. campaignId optional (omit for the whole account). */
    @GetMapping("/placements")
    public List<PlacementMetric> byPlacement(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) Long campaignId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return reportingService.byPlacement(principal, campaignId, from, to);
    }

    @GetMapping("/marketplace")
    @PreAuthorize("hasRole('MARKETPLACE_ADMIN')")
    public MarketplaceReport marketplace(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return reportingService.marketplace(principal, from, to);
    }

    @GetMapping("/overview")
    public OverviewMetric overview(@AuthenticationPrincipal AuthenticatedUser principal) {
        return reportingService.overview(principal);
    }
}

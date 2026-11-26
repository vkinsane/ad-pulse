package com.adpulse.pacing.service;

import com.adpulse.campaign.domain.Campaign;
import com.adpulse.campaign.domain.CampaignStatus;
import com.adpulse.campaign.repo.CampaignRepository;
import com.adpulse.pacing.domain.DailySpend;
import com.adpulse.pacing.repo.PacingRepository;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * Pacing v1: correct, but slow, because {@link PacingRepository#lockDailySpend}
 * takes a row lock (SELECT ... FOR UPDATE) that serializes every click
 * against the same campaign+day. Kept selectable via
 * {@code adpulse.pacing.strategy=row-lock} purely to reproduce the
 * before/after load-test comparison against {@link InMemoryBudgetPacer} --
 * {@code in-memory} is the default for everyday use.
 */
@Service
@ConditionalOnProperty(name = "adpulse.pacing.strategy", havingValue = "row-lock")
public class RowLockBudgetPacer implements BudgetPacer {

    private final PacingRepository pacingRepository;
    private final CampaignRepository campaignRepository;

    public RowLockBudgetPacer(PacingRepository pacingRepository, CampaignRepository campaignRepository) {
        this.pacingRepository = pacingRepository;
        this.campaignRepository = campaignRepository;
    }

    // LEARN [Q60, Q61, Q59]: propagation defaults to REQUIRED -- TrackingService.recordClickAndGetRedirectUrl is
    // already @Transactional, so this method JOINS that transaction (same connection, same commit/rollback), and
    // FOR UPDATE keeps its row lock until the OUTER transaction ends. Called with no outer transaction, it would
    // start its own. Isolation level is the DB default (READ_COMMITTED on Postgres); the explicit row lock is what
    // gives correctness here (pessimistic locking, vs. the optimistic @Version on Campaign).
    @Override
    @Transactional
    public boolean chargeIfBudgetAllows(Long campaignId, LocalDate day, long costMicros) {
        pacingRepository.ensureRowExists(campaignId, day);
        DailySpend daily = pacingRepository.lockDailySpend(campaignId, day);

        Campaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new IllegalStateException("Campaign " + campaignId + " not found during pacing"));

        long projectedDaily = daily.spendMicros() + costMicros;
        long projectedTotal = pacingRepository.totalSpend(campaignId) + costMicros;

        if (projectedDaily > campaign.getDailyBudgetMicros() || projectedTotal > campaign.getTotalBudgetMicros()) {
            if (campaign.getStatus() == CampaignStatus.ACTIVE) {
                campaign.setStatus(CampaignStatus.EXHAUSTED);
            }
            return false;
        }

        pacingRepository.chargeClick(campaignId, day, costMicros);
        return true;
    }

    @Override
    @Transactional
    public void recordFreeImpression(Long campaignId, LocalDate day) {
        pacingRepository.ensureRowExists(campaignId, day);
        pacingRepository.addImpression(campaignId, day);
    }
}

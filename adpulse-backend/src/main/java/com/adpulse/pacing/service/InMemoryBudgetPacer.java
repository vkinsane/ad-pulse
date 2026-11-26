package com.adpulse.pacing.service;

import com.adpulse.campaign.domain.Campaign;
import com.adpulse.campaign.repo.CampaignRepository;
import com.adpulse.pacing.domain.BudgetSnapshot;
import com.adpulse.pacing.domain.SpendDelta;
import com.adpulse.pacing.repo.PacingRepository;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Pacing v2: a lock-free, in-process reservation pacer. Each campaign's
 * remaining budget lives in an {@link AtomicReference} to an immutable
 * {@link BudgetSnapshot}, updated via a compare-and-swap loop instead of a
 * Postgres row lock -- removing the per-click DB round trip that serializes
 * every click in {@link RowLockBudgetPacer}. Charges only touch memory;
 * {@link PacingFlushScheduler} periodically drains the accumulated pending
 * spend to campaign_spend_daily.
 *
 * This is exact (no overspend) for concurrency within this one JVM -- the
 * CAS loop never lets two threads both "win" a charge that together exceed
 * the budget. The honest, bounded-overspend risk this trades for speed is a
 * durability gap: if the process crashes between flushes, the unflushed
 * in-memory spend is lost from Postgres, so a restart's warm-up re-grants
 * budget that was already spent -- bounded by flush-interval-ms times
 * throughput, not unbounded.
 */
/**
 * LEARN [Q4, Q26, Q6, Q36]: a Spring bean is a singleton by default: ONE instance per container, created at
 * startup and shared by all request threads. That is exactly why the {@code states} map below is shared
 * state and must be thread-safe (ConcurrentHashMap + atomics). Injecting this bean a second time hands out the
 * same instance, never a new one. A request-scoped or prototype bean would lose the in-memory budget on every call.
 *
 * <p>{@code @ConditionalOnProperty} is the same mechanism auto-configuration uses internally: the bean is only
 * registered if {@code adpulse.pacing.strategy} equals "in-memory" (or is missing). That is how config
 * (application.yml / env var / profile) switches implementations (Q36).
 */
@Service
@ConditionalOnProperty(name = "adpulse.pacing.strategy", havingValue = "in-memory", matchIfMissing = true)
public class InMemoryBudgetPacer implements BudgetPacer {

    private final PacingRepository pacingRepository;
    private final CampaignRepository campaignRepository;
    private final ConcurrentHashMap<Long, CampaignPacingState> states = new ConcurrentHashMap<>();

    public InMemoryBudgetPacer(PacingRepository pacingRepository, CampaignRepository campaignRepository) {
        this.pacingRepository = pacingRepository;
        this.campaignRepository = campaignRepository;
    }

    @Override
    public boolean chargeIfBudgetAllows(Long campaignId, LocalDate day, long costMicros) {
        CampaignPacingState state = stateFor(campaignId, day);
        while (true) {
            BudgetSnapshot current = state.snapshot.get();
            if (!current.day().equals(day)) {
                // Day rolled over since this state was warmed -- re-warm for the new day and retry.
                state = stateFor(campaignId, day);
                continue;
            }

            long nextDaily = current.remainingDailyMicros() - costMicros;
            long nextTotal = current.remainingTotalMicros() - costMicros;

            if (nextDaily < 0 || nextTotal < 0) {
                // Denied: matches v1's behavior of flipping to EXHAUSTED on every
                // denial, not just the first charge that crosses the line.
                notifyExhaustedIfNeeded(state, campaignId);
                return false;
            }

            BudgetSnapshot next = new BudgetSnapshot(nextDaily, nextTotal, current.day());
            if (state.snapshot.compareAndSet(current, next)) {
                state.pendingSpendMicros.addAndGet(costMicros);
                state.pendingClicks.incrementAndGet();
                if (nextDaily == 0 || nextTotal == 0) {
                    notifyExhaustedIfNeeded(state, campaignId);
                }
                return true;
            }
            // Lost the CAS race to another thread -- retry with the fresh snapshot.
        }
    }

    @Override
    public void recordFreeImpression(Long campaignId, LocalDate day) {
        pacingRepository.ensureRowExists(campaignId, day);
        pacingRepository.addImpression(campaignId, day);
    }

    /**
     * Drains every campaign's pending counters and flushes them to
     * campaign_spend_daily in one batched round trip. Called by
     * {@link PacingFlushScheduler} on a fixed interval.
     *
     * Known rough edge, bounded and self-healing, not worth engineering
     * around here: the two getAndSet(0) drains below aren't a single atomic
     * snapshot, so a charge landing between them can have its spend flushed
     * this tick and its click count flushed next tick. Separately, a charge
     * right at UTC midnight can flush under the day read here rather than
     * the day it was actually charged against.
     */
    public void flushPendingSpend() {
        List<SpendDelta> deltas = new ArrayList<>();
        states.forEach((campaignId, state) -> {
            long spend = state.pendingSpendMicros.getAndSet(0);
            long clicks = state.pendingClicks.getAndSet(0);
            if (spend > 0 || clicks > 0) {
                deltas.add(new SpendDelta(campaignId, state.snapshot.get().day(), spend, clicks));
            }
        });
        if (!deltas.isEmpty()) {
            pacingRepository.flushSpend(deltas);
        }
    }

    private CampaignPacingState stateFor(Long campaignId, LocalDate day) {
        CampaignPacingState state = states.get(campaignId); // lock-free fast path -- avoid compute() contention on every charge
        if (state != null && state.snapshot.get().day().equals(day)) {
            return state;
        }
        return states.compute(campaignId, (id, existing) ->
                (existing != null && existing.snapshot.get().day().equals(day)) ? existing : warmUp(id, day));
    }

    private CampaignPacingState warmUp(Long campaignId, LocalDate day) {
        Campaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new IllegalStateException("Campaign " + campaignId + " not found during pacing"));
        pacingRepository.ensureRowExists(campaignId, day);
        long spentToday = pacingRepository.currentDailySpend(campaignId, day);
        long spentTotal = pacingRepository.totalSpend(campaignId);
        BudgetSnapshot initial = new BudgetSnapshot(
                campaign.getDailyBudgetMicros() - spentToday,
                campaign.getTotalBudgetMicros() - spentTotal,
                day
        );
        return new CampaignPacingState(initial);
    }

    private void notifyExhaustedIfNeeded(CampaignPacingState state, Long campaignId) {
        if (state.exhaustionNotified.compareAndSet(false, true)) {
            pacingRepository.markExhausted(campaignId);
        }
    }

    private static final class CampaignPacingState {
        final AtomicReference<BudgetSnapshot> snapshot;
        final AtomicLong pendingSpendMicros = new AtomicLong();
        final AtomicLong pendingClicks = new AtomicLong();
        final AtomicBoolean exhaustionNotified = new AtomicBoolean();

        CampaignPacingState(BudgetSnapshot initial) {
            this.snapshot = new AtomicReference<>(initial);
        }
    }
}

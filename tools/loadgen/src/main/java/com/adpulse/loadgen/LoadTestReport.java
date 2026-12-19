package com.adpulse.loadgen;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.List;

/**
 * Turns raw ClickResults plus a direct Postgres read into the one thing
 * this whole harness exists to produce: a before/after comparison row.
 * Overspend is audited against campaign_spend_daily directly, not the
 * materialized-view reporting endpoints -- those lag on their own refresh
 * interval and are a derived signal, not the budget-correctness invariant
 * itself.
 */
final class LoadTestReport {

    private LoadTestReport() {
    }

    record AuditResult(long finalSpendMicros, long totalBudgetMicros, long overspendMicros) {
    }

    /**
     * /serve picks the single highest bidder for a slot; two ACTIVE
     * campaigns left over from earlier runs with the same bid tie, and the
     * tiebreak silently favors whichever one the query happens to return
     * first -- so a new run's traffic can land on a *previous* run's
     * campaign instead of its own. Pausing every leftover ACTIVE campaign
     * before creating a new one keeps each run isolated to its own budget.
     */
    static void pauseLeftoverActiveCampaigns(String dbUrl, String dbUser, String dbPassword) throws Exception {
        try (Connection conn = DriverManager.getConnection(dbUrl, dbUser, dbPassword);
             Statement st = conn.createStatement()) {
            st.executeUpdate("UPDATE campaigns SET status = 'PAUSED' WHERE status = 'ACTIVE'");
        }
    }

    /** /serve requires the slot's site key; read it straight from the DB rather than adding a CLI flag. */
    static String publishableKeyForSlot(String dbUrl, String dbUser, String dbPassword, long slotId) throws Exception {
        try (Connection conn = DriverManager.getConnection(dbUrl, dbUser, dbPassword);
             var ps = conn.prepareStatement(
                     "SELECT p.publishable_key FROM ad_slots s JOIN publishers p ON p.id = s.publisher_id WHERE s.id = ?")) {
            ps.setLong(1, slotId);
            try (var rs = ps.executeQuery()) {
                if (!rs.next()) {
                    throw new IllegalArgumentException("Ad slot " + slotId + " not found");
                }
                return rs.getString(1);
            }
        }
    }

    /**
     * Under the in-memory pacer, charges only reach campaign_spend_daily on
     * the next scheduled flush -- so this can't just read once right after
     * traffic stops. It can't poll for "two equal reads" either: the ledger
     * sits motionless *between* flush ticks too (every flush-interval-ms),
     * so two reads taken close together can agree while a flush is still
     * owed, understating the true total. Simplest correct fix: wait
     * comfortably longer than one flush cycle, then read once.
     */
    static AuditResult auditOverspend(String dbUrl, String dbUser, String dbPassword, long campaignId) throws Exception {
        Thread.sleep(3000);
        try (Connection conn = DriverManager.getConnection(dbUrl, dbUser, dbPassword)) {
            long finalSpend = sumSpend(conn, campaignId);
            long totalBudgetMicros = readTotalBudget(conn, campaignId);
            return new AuditResult(finalSpend, totalBudgetMicros, Math.max(0, finalSpend - totalBudgetMicros));
        }
    }

    private static long sumSpend(Connection conn, long campaignId) throws Exception {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery(
                     "SELECT COALESCE(SUM(spend_micros), 0) FROM campaign_spend_daily WHERE campaign_id = " + campaignId)) {
            rs.next();
            return rs.getLong(1);
        }
    }

    private static long readTotalBudget(Connection conn, long campaignId) throws Exception {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery(
                     "SELECT total_budget_micros FROM campaigns WHERE id = " + campaignId)) {
            rs.next();
            return rs.getLong(1);
        }
    }

    static long percentile(List<Long> sortedNanos, double p) {
        if (sortedNanos.isEmpty()) {
            return 0;
        }
        int index = (int) Math.ceil(p * sortedNanos.size()) - 1;
        return sortedNanos.get(Math.max(0, Math.min(index, sortedNanos.size() - 1)));
    }

    static void print(
            String strategyLabel, int threads, int attempted, long clickedCount, long exhaustedEarlyCount,
            double wallClockSeconds, List<Long> clickedLatenciesNanos, AuditResult audit
    ) {
        List<Long> sorted = clickedLatenciesNanos.stream().sorted().toList();
        double throughput = attempted / wallClockSeconds;
        double p50Ms = percentile(sorted, 0.50) / 1_000_000.0;
        double p95Ms = percentile(sorted, 0.95) / 1_000_000.0;
        double p99Ms = percentile(sorted, 0.99) / 1_000_000.0;
        double overspendPct = audit.totalBudgetMicros() == 0 ? 0
                : (audit.overspendMicros() * 100.0) / audit.totalBudgetMicros();

        System.out.println();
        System.out.println("| strategy | threads | attempted | clicked | exhausted-early | throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) | final spend | budget | overspend | overspend % |");
        System.out.println("|---|---|---|---|---|---|---|---|---|---|---|---|---|");
        System.out.printf(
                "| %s | %d | %d | %d | %d | %.1f | %.2f | %.2f | %.2f | %d | %d | %d | %.3f%% |%n",
                strategyLabel, threads, attempted, clickedCount, exhaustedEarlyCount, throughput,
                p50Ms, p95Ms, p99Ms, audit.finalSpendMicros(), audit.totalBudgetMicros(),
                audit.overspendMicros(), overspendPct
        );
        System.out.println();
    }
}

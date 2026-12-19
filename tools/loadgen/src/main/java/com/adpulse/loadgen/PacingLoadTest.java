package com.adpulse.loadgen;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * CLI entry point for the pacing before/after load test. Registers its own
 * advertiser + campaign + creative against a tight budget, fires a burst of
 * concurrent simulated ad views at the real running app, then audits
 * Postgres directly to see whether the active BudgetPacer strategy let
 * spend run past the budget it was given.
 *
 * Usage:
 *   java -jar loadgen.jar --slot-id 1 --strategy-label v1-row-lock
 *
 * Run once against each adpulse.pacing.strategy (restart the app between
 * runs with that property changed) to get the before/after comparison this
 * tool exists to produce.
 */
public final class PacingLoadTest {

    public static void main(String[] args) throws Exception {
        Map<String, String> opts = parseArgs(args);

        String baseUrl = opts.getOrDefault("base-url", "http://localhost:8080");
        long slotId = requireLong(opts, "slot-id");
        int threads = Integer.parseInt(opts.getOrDefault("threads", "50"));
        int clicks = Integer.parseInt(opts.getOrDefault("clicks", "2000"));
        long bidMicros = Long.parseLong(opts.getOrDefault("bid-micros", "1"));
        long dailyBudgetMicros = Long.parseLong(opts.getOrDefault("daily-budget-micros", "100000000"));
        long totalBudgetMicros = Long.parseLong(opts.getOrDefault("total-budget-micros", "500"));
        String strategyLabel = opts.getOrDefault("strategy-label", "run");
        String dbUrl = opts.getOrDefault("db-url", "jdbc:postgresql://localhost:5432/adpulse");
        String dbUser = opts.getOrDefault("db-user", "adpulse");
        String dbPassword = opts.getOrDefault("db-password", "adpulse");

        HttpClient client = HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NEVER)
                .connectTimeout(Duration.ofSeconds(5))
                .build();

        LoadTestReport.pauseLeftoverActiveCampaigns(dbUrl, dbUser, dbPassword);
        String publishableKey = LoadTestReport.publishableKeyForSlot(dbUrl, dbUser, dbPassword, slotId);

        System.out.println("Setting up advertiser/campaign/creative (bid=" + bidMicros
                + "u, dailyBudget=" + dailyBudgetMicros + "u, totalBudget=" + totalBudgetMicros + "u)...");
        HttpSetup.CampaignContext ctx = new HttpSetup(client, baseUrl).run(bidMicros, dailyBudgetMicros, totalBudgetMicros, strategyLabel);
        System.out.println("Campaign " + ctx.campaignId() + " ready. Firing " + clicks + " simulated ad views across " + threads + " threads...");

        List<Callable<ClickResult>> tasks = new ArrayList<>(clicks);
        for (int i = 0; i < clicks; i++) {
            tasks.add(new AdSimulator(client, baseUrl, slotId, publishableKey));
        }

        ExecutorService executor = Executors.newFixedThreadPool(threads);
        long wallClockStart = System.nanoTime();
        List<Future<ClickResult>> futures = executor.invokeAll(tasks);
        double wallClockSeconds = (System.nanoTime() - wallClockStart) / 1_000_000_000.0;
        executor.shutdown();

        long clickedCount = 0;
        long exhaustedEarlyCount = 0;
        List<Long> clickedLatencies = new ArrayList<>(clicks);
        for (Future<ClickResult> future : futures) {
            ClickResult result = future.get();
            if (result.served()) {
                clickedCount++;
                clickedLatencies.add(result.latencyNanos());
            } else {
                exhaustedEarlyCount++;
            }
        }

        System.out.println("Traffic done in " + String.format("%.2f", wallClockSeconds)
                + "s. Auditing campaign_spend_daily against total_budget_micros...");
        LoadTestReport.AuditResult audit = LoadTestReport.auditOverspend(dbUrl, dbUser, dbPassword, ctx.campaignId());

        LoadTestReport.print(strategyLabel, threads, clicks, clickedCount, exhaustedEarlyCount,
                wallClockSeconds, clickedLatencies, audit);
    }

    private static Map<String, String> parseArgs(String[] args) {
        Map<String, String> opts = new HashMap<>();
        for (int i = 0; i < args.length; i++) {
            String arg = args[i];
            if (arg.startsWith("--")) {
                String key = arg.substring(2);
                String value = (i + 1 < args.length) ? args[++i] : "";
                opts.put(key, value);
            }
        }
        return opts;
    }

    private static long requireLong(Map<String, String> opts, String key) {
        String value = opts.get(key);
        if (value == null) {
            throw new IllegalArgumentException("--" + key + " is required");
        }
        return Long.parseLong(value);
    }
}

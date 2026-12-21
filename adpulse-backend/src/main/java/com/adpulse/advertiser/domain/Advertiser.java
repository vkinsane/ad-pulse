package com.adpulse.advertiser.domain;

import com.adpulse.common.ApiKeys;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "advertisers")
public class Advertiser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AdvertiserStatus status;

    @Column(name = "marketplace_id")
    private Long marketplaceId;

    @Column(name = "sdk_key", nullable = false, unique = true, updatable = false)
    private String sdkKey;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Advertiser() {
    }

    public Advertiser(String name, AdvertiserStatus status) {
        this(name, status, null);
    }

    /** {@code marketplaceId} null = self-serve (runs anywhere); set = serves only on that marketplace's slots. */
    public Advertiser(String name, AdvertiserStatus status, Long marketplaceId) {
        this.name = name;
        this.status = status;
        this.marketplaceId = marketplaceId;
        this.sdkKey = ApiKeys.newKey("ak");
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public AdvertiserStatus getStatus() {
        return status;
    }

    public void setStatus(AdvertiserStatus status) {
        this.status = status;
    }

    public Long getMarketplaceId() {
        return marketplaceId;
    }

    public String getSdkKey() {
        return sdkKey;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

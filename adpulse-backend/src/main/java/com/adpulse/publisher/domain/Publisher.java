package com.adpulse.publisher.domain;

import com.adpulse.common.ApiKeys;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "publishers")
public class Publisher {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String domain;

    @Column(name = "publishable_key", nullable = false, unique = true, updatable = false)
    private String publishableKey;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Publisher() {
    }

    public Publisher(String name, String domain) {
        this.name = name;
        this.domain = domain;
        this.publishableKey = ApiKeys.newKey("pk");
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getDomain() {
        return domain;
    }

    public String getPublishableKey() {
        return publishableKey;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

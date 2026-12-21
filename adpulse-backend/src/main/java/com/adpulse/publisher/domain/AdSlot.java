package com.adpulse.publisher.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "ad_slots")
public class AdSlot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "publisher_id", nullable = false)
    private Long publisherId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private int width;

    @Column(nullable = false)
    private int height;

    @Column(name = "floor_cpc_micros", nullable = false)
    private long floorCpcMicros;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AdSlot() {
    }

    public AdSlot(Long publisherId, String name, int width, int height) {
        this.publisherId = publisherId;
        this.name = name;
        this.width = width;
        this.height = height;
    }

    public Long getId() {
        return id;
    }

    public Long getPublisherId() {
        return publisherId;
    }

    public String getName() {
        return name;
    }

    public int getWidth() {
        return width;
    }

    public int getHeight() {
        return height;
    }

    public long getFloorCpcMicros() {
        return floorCpcMicros;
    }

    public void setFloorCpcMicros(long floorCpcMicros) {
        if (floorCpcMicros < 0) {
            throw new IllegalArgumentException("Floor price can't be negative");
        }
        this.floorCpcMicros = floorCpcMicros;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

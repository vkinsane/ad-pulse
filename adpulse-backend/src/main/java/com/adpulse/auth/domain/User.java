package com.adpulse.auth.domain;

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

/**
 * LEARN [Q5, Q40, Q71, Q72, Q93]: a JPA entity = a POJO (plain Java class, no framework base class)
 * mapped to the {@code users} table by annotations. ORM (Q72) maps rows <-> objects so we write no
 * SQL for CRUD; JPA is the specification (jakarta.persistence.*), Hibernate is the implementation Spring
 * Boot plugs in. The protected no-arg constructor is required by JPA/Hibernate (it instantiates entities
 * by reflection); the public one is for our own code.
 * {@code @Enumerated(STRING)} stores "ADMIN" not 0/1, so reordering the enum can't corrupt data.
 * {@code IDENTITY} lets Postgres generate the id. Note {@code advertiserId} is a plain Long, not a
 * {@code @ManyToOne} -- AdPulse has no entity relationships yet (checklist T17).
 */
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    /** Null for ADMIN users. Unique: one user per advertiser. */
    @Column(name = "advertiser_id")
    private Long advertiserId;

    @Column(name = "publisher_id")
    private Long publisherId;

    @Column(name = "token_version", nullable = false)
    private int tokenVersion;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected User() {
    }

    public User(String email, String passwordHash, Role role, Long advertiserId) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.advertiserId = advertiserId;
    }

    public static User marketplaceAdmin(String email, String passwordHash, Long publisherId) {
        User user = new User(email, passwordHash, Role.MARKETPLACE_ADMIN, null);
        user.publisherId = publisherId;
        return user;
    }

    /**
     * A marketplace admin resetting an advertiser's login. LEARN: JWTs are stateless, so
     * nothing server-side "holds" a session to delete. Bumping the version instead makes every
     * token issued before now fail the version check: signed out everywhere, no denylist needed.
     */
    public void changeCredentials(String email, String passwordHash) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.tokenVersion++;
    }

    public int getTokenVersion() {
        return tokenVersion;
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Role getRole() {
        return role;
    }

    public Long getAdvertiserId() {
        return advertiserId;
    }

    public Long getPublisherId() {
        return publisherId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

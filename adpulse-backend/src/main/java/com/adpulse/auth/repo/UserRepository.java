package com.adpulse.auth.repo;

import com.adpulse.auth.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByAdvertiserId(Long advertiserId);

    /** Just the column, for the per-request check in JwtAuthenticationFilter: no entity load. */
    @Query("SELECT u.tokenVersion FROM User u WHERE u.id = :id")
    Optional<Integer> findTokenVersionById(@Param("id") Long id);

    List<User> findAllByAdvertiserIdIn(Collection<Long> advertiserIds);

    boolean existsByEmail(String email);
}

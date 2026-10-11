package com.adpulse.tracking.web;

import com.adpulse.tracking.service.TrackingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;

@RestController
public class TrackingController {

    private final TrackingService trackingService;

    public TrackingController(TrackingService trackingService) {
        this.trackingService = trackingService;
    }

    /** Fired as a tracking beacon by the publisher page when the ad is rendered. */
    @GetMapping("/t/imp")
    public ResponseEntity<Void> impression(
            @RequestParam String token,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String device
    ) {
        trackingService.recordImpression(token, city, device);
        return ResponseEntity.noContent().build();
    }

    /** The publisher page's ad link points here; we record the click, then bounce to the landing page. */
    @GetMapping("/t/click")
    public ResponseEntity<Void> click(@RequestParam String token) {
        String redirectUrl = trackingService.recordClickAndGetRedirectUrl(token);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(redirectUrl)).build();
    }
}

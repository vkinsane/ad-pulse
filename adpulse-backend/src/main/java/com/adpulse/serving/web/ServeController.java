package com.adpulse.serving.web;

import com.adpulse.serving.service.ServingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;

@RestController
public class ServeController {

    private final ServingService servingService;

    public ServeController(ServingService servingService) {
        this.servingService = servingService;
    }

    /**
     * Public, unauthenticated, and on the hot path -- this is what a
     * publisher page's ad slot calls directly from the browser.
     */
    // LEARN [Q51, Q50]: all inputs are query parameters (@RequestParam) -- optional filters (city, device) use
    // required=false. A path variable would be used if the value identified a resource (/slots/{id}).
    // Returning ResponseEntity lets us pick the status: 204 No Content = "no fill", a normal outcome.
    @GetMapping("/serve")
    public ResponseEntity<ServeResponse> serve(
            @RequestParam("slot") Long slotId,
            @RequestParam("key") String publishableKey,
            @RequestParam(value = "advertiser", required = false) String advertiserKey,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String device,
            // Creative ids already on the page (comma-separated), so a second slot of the same size
            // doesn't repeat the first one's winner.
            @RequestParam(value = "exclude", required = false) List<Long> exclude
    ) {
        return servingService.serve(slotId, publishableKey, advertiserKey, city, device, exclude == null ? Set.of() : Set.copyOf(exclude))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}

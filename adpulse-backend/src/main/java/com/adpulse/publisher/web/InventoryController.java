package com.adpulse.publisher.web;

import com.adpulse.publisher.service.PublisherService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only view of the ad inventory for advertisers -- the publisher/slot
 * CRUD in {@link PublisherController} is ADMIN-only, but an advertiser needs
 * to see which slots a creative size will be eligible to fill.
 */
@RestController
@RequestMapping("/api/v1/inventory")
public class InventoryController {

    private final PublisherService publisherService;

    public InventoryController(PublisherService publisherService) {
        this.publisherService = publisherService;
    }

    @GetMapping("/slots")
    public List<InventorySlotResponse> listSlots() {
        return publisherService.listInventory();
    }
}

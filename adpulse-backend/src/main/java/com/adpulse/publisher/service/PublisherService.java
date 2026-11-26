package com.adpulse.publisher.service;

import com.adpulse.common.NotFoundException;
import com.adpulse.publisher.domain.AdSlot;
import com.adpulse.publisher.domain.Publisher;
import com.adpulse.publisher.repo.AdSlotRepository;
import com.adpulse.publisher.repo.PublisherRepository;
import com.adpulse.publisher.web.InventorySlotResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class PublisherService {

    private final PublisherRepository publisherRepository;
    private final AdSlotRepository adSlotRepository;

    public PublisherService(PublisherRepository publisherRepository, AdSlotRepository adSlotRepository) {
        this.publisherRepository = publisherRepository;
        this.adSlotRepository = adSlotRepository;
    }

    public List<Publisher> list() {
        return publisherRepository.findAll();
    }

    public List<InventorySlotResponse> listInventory() {
        Map<Long, Publisher> publishers = publisherRepository.findAll().stream()
                .collect(Collectors.toMap(Publisher::getId, Function.identity()));
        return adSlotRepository.findAll().stream()
                .filter(slot -> publishers.containsKey(slot.getPublisherId()))
                .map(slot -> {
                    Publisher publisher = publishers.get(slot.getPublisherId());
                    return new InventorySlotResponse(slot.getId(), slot.getName(), slot.getWidth(), slot.getHeight(),
                            publisher.getId(), publisher.getName(), publisher.getDomain());
                })
                .toList();
    }

    @Transactional
    public Publisher create(String name, String domain) {
        return publisherRepository.save(new Publisher(name, domain));
    }

    public List<AdSlot> listSlots(Long publisherId) {
        getPublisher(publisherId);
        return adSlotRepository.findAllByPublisherId(publisherId);
    }

    @Transactional
    public AdSlot createSlot(Long publisherId, String name, int width, int height) {
        getPublisher(publisherId);
        return adSlotRepository.save(new AdSlot(publisherId, name, width, height));
    }

    private Publisher getPublisher(Long id) {
        return publisherRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Publisher " + id + " not found"));
    }
}

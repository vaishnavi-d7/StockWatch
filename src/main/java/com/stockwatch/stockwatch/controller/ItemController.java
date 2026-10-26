package com.stockwatch.stockwatch.controller;

import com.stockwatch.stockwatch.dto.*;
import com.stockwatch.stockwatch.service.ItemService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ItemController {
    private final ItemService service;

    public ItemController(ItemService service) { this.service = service; }

    @GetMapping("/items")
    public List<ItemResponse> list(@RequestParam(required = false) String search,
                                   @RequestParam(defaultValue = "false") boolean lowStock) {
        return service.list(search, lowStock);
    }

    @GetMapping("/items/{id}")
    public ItemResponse get(@PathVariable Long id) { return service.get(id); }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public ItemResponse create(@Valid @RequestBody ItemRequest req) { return service.create(req); }

    @PutMapping("/items/{id}")
    public ItemResponse update(@PathVariable Long id, @Valid @RequestBody ItemRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) { service.delete(id); }

    @PostMapping("/items/{id}/adjust")
    public ItemResponse adjust(@PathVariable Long id, @Valid @RequestBody AdjustRequest req) {
        return service.adjust(id, req);
    }

    @GetMapping("/items/{id}/movements")
    public List<MovementResponse> history(@PathVariable Long id) { return service.history(id); }

    @GetMapping("/dashboard")
    public DashboardResponse dashboard() { return service.dashboard(); }
}
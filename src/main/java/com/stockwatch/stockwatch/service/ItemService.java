package com.stockwatch.stockwatch.service;

import com.stockwatch.stockwatch.dto.*;
import com.stockwatch.stockwatch.model.*;
import com.stockwatch.stockwatch.repository.*;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@Service
@Transactional
public class ItemService {
    private final ItemRepository items;
    private final StockMovementRepository movements;

    public ItemService(ItemRepository items, StockMovementRepository movements) {
        this.items = items;
        this.movements = movements;
    }

    public List<ItemResponse> list(String search, boolean lowStockOnly) {
        List<Item> found = (search == null || search.isBlank())
                ? items.findAll(Sort.by("name"))
                : items.findByNameContainingIgnoreCaseOrSkuContainingIgnoreCase(search, search);
        return found.stream()
                .filter(i -> !lowStockOnly || i.isLowStock())
                .map(ItemResponse::from)
                .toList();
    }

    public ItemResponse get(Long id) {
        return ItemResponse.from(find(id));
    }

    public ItemResponse create(ItemRequest req) {
        if (items.existsBySku(req.sku())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        Item item = new Item();
        item.setName(req.name());
        item.setSku(req.sku());
        item.setQuantity(req.quantity());
        item.setLowStockThreshold(req.lowStockThreshold());
        item.setUnit(req.unit());
        item = items.save(item);
        if (req.quantity() > 0) {
            record(item, req.quantity(), "Initial stock");
        }
        return ItemResponse.from(item);
    }

    // Quantity is changed only through adjust(), so history stays accurate.
    public ItemResponse update(Long id, ItemRequest req) {
        Item item = find(id);
        if (!item.getSku().equals(req.sku()) && items.existsBySku(req.sku())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        item.setName(req.name());
        item.setSku(req.sku());
        item.setLowStockThreshold(req.lowStockThreshold());
        item.setUnit(req.unit());
        return ItemResponse.from(items.save(item));
    }

    public void delete(Long id) {
        Item item = find(id);
        movements.deleteByItemId(id);
        items.delete(item);
    }

    public ItemResponse adjust(Long id, AdjustRequest req) {
        Item item = find(id);
        if (req.delta() == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "delta must not be 0");
        }
        int newQty = item.getQuantity() + req.delta();
        if (newQty < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stock cannot go below 0");
        }
        item.setQuantity(newQty);
        record(item, req.delta(), req.reason());
        return ItemResponse.from(items.save(item));
    }

    public List<MovementResponse> history(Long id) {
        find(id);
        return movements.findByItemIdOrderByCreatedAtDesc(id)
                .stream().map(MovementResponse::from).toList();
    }

    public DashboardResponse dashboard() {
        List<MovementResponse> recent = movements.findTop10ByOrderByCreatedAtDesc()
                .stream().map(MovementResponse::from).toList();
        return new DashboardResponse(items.count(), items.countLowStock(), recent);
    }

    private Item find(Long id) {
        return items.findById(id).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Item not found"));
    }

    private void record(Item item, int delta, String reason) {
        StockMovement m = new StockMovement();
        m.setItem(item);
        m.setDelta(delta);
        m.setReason(reason);
        movements.save(m);
    }
}
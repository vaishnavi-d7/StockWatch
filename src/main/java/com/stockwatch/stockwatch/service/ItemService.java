package com.stockwatch.stockwatch.service;

import com.stockwatch.stockwatch.dto.*;
import com.stockwatch.stockwatch.model.*;
import com.stockwatch.stockwatch.repository.*;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
@Transactional
public class ItemService {
    public static final BigDecimal USD_TO_INR = new BigDecimal("85.00");

    private final ItemRepository items;
    private final StockMovementRepository movements;

    public ItemService(ItemRepository items, StockMovementRepository movements) {
        this.items = items;
        this.movements = movements;
    }

    public List<ItemResponse> list(String search, boolean lowStockOnly, String category) {
        String trimmed = search == null ? "" : search.trim();
        String categoryFilter = (category == null || category.isBlank() || "All".equalsIgnoreCase(category.trim()))
                ? null
                : category.trim();
        List<Item> found = trimmed.isEmpty()
                ? items.findAll(Sort.by("name"))
                : items.findByNameContainingIgnoreCaseOrSkuContainingIgnoreCaseOrderByNameAsc(trimmed, trimmed);
        return found.stream()
                .filter(i -> !lowStockOnly || i.isLowStock())
                .filter(i -> categoryFilter == null || resolveCategory(i.getCategory()).equalsIgnoreCase(categoryFilter))
                .map(ItemResponse::from)
                .toList();
    }

    public ItemResponse get(Long id) {
        return ItemResponse.from(find(id));
    }

    public ItemResponse create(ItemRequest req) {
        String sku = req.sku().trim();
        if (items.existsBySku(sku)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        Item item = new Item();
        applyMetadata(item, req, sku);
        item.setQuantity(req.quantity());
        item = items.save(item);
        if (req.quantity() > 0) {
            record(item, req.quantity(), "Initial stock");
        }
        return ItemResponse.from(item);
    }

    // Quantity is changed only through adjust(), so history stays accurate.
    public ItemResponse update(Long id, ItemRequest req) {
        Item item = find(id);
        String sku = req.sku().trim();
        if (!item.getSku().equals(sku) && items.existsBySku(sku)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        applyMetadata(item, req, sku);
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
        record(item, req.delta(), req.reason().trim());
        return ItemResponse.from(items.save(item));
    }

    public List<MovementResponse> history(Long id) {
        find(id);
        return movements.findByItemIdOrderByCreatedAtDesc(id)
                .stream().map(MovementResponse::from).toList();
    }

    public DashboardResponse dashboard() {
        List<Item> all = items.findAll(Sort.by("name"));
        long lowStockCount = all.stream().filter(Item::isLowStock).count();
        long outOfStockCount = all.stream().filter(Item::isOutOfStock).count();
        long totalUnits = all.stream().mapToLong(Item::getQuantity).sum();
        BigDecimal totalValueUsd = all.stream()
                .map(ItemService::itemValueUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalValueInr = all.stream()
                .map(ItemService::itemValueInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<ItemResponse> lowStockItems = all.stream()
                .filter(Item::isLowStock)
                .sorted(Comparator.comparingInt(Item::getQuantity).thenComparing(Item::getName))
                .limit(5)
                .map(ItemResponse::from)
                .toList();

        Map<String, List<Item>> byCategory = new LinkedHashMap<>();
        for (Item item : all) {
            byCategory.computeIfAbsent(resolveCategory(item.getCategory()), k -> new ArrayList<>()).add(item);
        }

        List<CategorySummary> categoryBreakdown = byCategory.entrySet().stream()
                .map(entry -> {
                    List<Item> group = entry.getValue();
                    long units = group.stream().mapToLong(Item::getQuantity).sum();
                    BigDecimal valueUsd = group.stream()
                            .map(ItemService::itemValueUsd)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    BigDecimal valueInr = group.stream()
                            .map(ItemService::itemValueInr)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    return new CategorySummary(entry.getKey(), group.size(), units, valueUsd, valueInr);
                })
                .sorted(Comparator.comparing(CategorySummary::totalValue).reversed()
                        .thenComparing(CategorySummary::category))
                .toList();

        List<String> categories = byCategory.keySet().stream().sorted().toList();
        List<MovementResponse> recent = movements.findTop10ByOrderByCreatedAtDesc()
                .stream().map(MovementResponse::from).toList();

        return new DashboardResponse(
                all.size(),
                lowStockCount,
                outOfStockCount,
                totalUnits,
                totalValueUsd,
                totalValueInr,
                lowStockItems,
                categoryBreakdown,
                categories,
                recent
        );
    }

    public String exportCsv() {
        List<Item> all = items.findAll(Sort.by("name"));
        StringBuilder sb = new StringBuilder();
        sb.append("ID,Name,SKU,Category,Supplier,Quantity,Unit,UnitPrice,Currency,TotalValue,LowStockThreshold,Status,UpdatedAt\n");
        for (Item i : all) {
            ItemResponse r = ItemResponse.from(i);
            String status = r.outOfStock() ? "Out of stock" : (r.lowStock() ? "Low stock" : "In stock");
            sb.append(r.id()).append(',')
                    .append(csvEscape(r.name())).append(',')
                    .append(csvEscape(r.sku())).append(',')
                    .append(csvEscape(r.category())).append(',')
                    .append(csvEscape(r.supplier())).append(',')
                    .append(r.quantity()).append(',')
                    .append(csvEscape(r.unit())).append(',')
                    .append(r.unitPrice()).append(',')
                    .append(csvEscape(r.currency())).append(',')
                    .append(r.totalValue()).append(',')
                    .append(r.lowStockThreshold()).append(',')
                    .append(csvEscape(status)).append(',')
                    .append(csvEscape(r.updatedAt() != null ? r.updatedAt().toString() : ""))
                    .append('\n');
        }
        return sb.toString();
    }

    public SeedResponse seedDemoData() {
        record DemoSeed(ItemRequest req, Integer followUpDelta, String followUpReason) {}
        List<DemoSeed> seeds = List.of(
                new DemoSeed(new ItemRequest("A4 Paper Ream", "PAP-001", 3, 5, "ream", "Office Supplies", "Staples Direct", new BigDecimal("350.00"), "INR"), null, null),
                new DemoSeed(new ItemRequest("Wireless Barcode Scanner", "ELC-104", 12, 4, "pcs", "Electronics", "Zebra Tech", new BigDecimal("89.00"), "USD"), -2, "Warehouse dispatch"),
                new DemoSeed(new ItemRequest("Thermal Shipping Labels", "PKG-210", 0, 10, "roll", "Packaging", "Uline", new BigDecimal("14.25"), "USD"), null, null),
                new DemoSeed(new ItemRequest("USB-C Docking Station", "ELC-209", 6, 3, "pcs", "Electronics", "Anker Supply", new BigDecimal("129.99"), "USD"), 2, "Restock"),
                new DemoSeed(new ItemRequest("Packing Tape 48mm", "PKG-088", 4, 8, "roll", "Packaging", "Uline", new BigDecimal("120.00"), "INR"), null, null),
                new DemoSeed(new ItemRequest("Stainless Hex Bolts M6", "HDW-512", 45, 15, "box", "Hardware", "Fastenal", new BigDecimal("11.75"), "USD"), -5, "Assembly line")
        );

        List<ItemResponse> created = new ArrayList<>();
        for (DemoSeed seed : seeds) {
            if (items.existsBySku(seed.req().sku())) {
                continue;
            }
            ItemResponse item = create(seed.req());
            if (seed.followUpDelta() != null) {
                item = adjust(item.id(), new AdjustRequest(seed.followUpDelta(), seed.followUpReason()));
            }
            created.add(item);
        }
        return new SeedResponse(created.size(), created);
    }

    private void applyMetadata(Item item, ItemRequest req, String sku) {
        item.setName(req.name().trim());
        item.setSku(sku);
        item.setLowStockThreshold(req.lowStockThreshold());
        item.setUnit(normalizeBlank(req.unit()));
        item.setCategory(resolveCategory(req.category()));
        item.setSupplier(normalizeBlank(req.supplier()));
        item.setUnitPrice(req.unitPrice() != null ? req.unitPrice() : BigDecimal.ZERO);
        item.setCurrency(resolveCurrency(req.currency()));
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

    private static BigDecimal itemValueUsd(Item item) {
        BigDecimal raw = rawValue(item);
        if ("INR".equals(safeCurrency(item.getCurrency()))) {
            return raw.divide(USD_TO_INR, 2, RoundingMode.HALF_UP);
        }
        return raw.setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal itemValueInr(Item item) {
        BigDecimal raw = rawValue(item);
        if ("USD".equals(safeCurrency(item.getCurrency()))) {
            return raw.multiply(USD_TO_INR).setScale(2, RoundingMode.HALF_UP);
        }
        return raw.setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal rawValue(Item item) {
        BigDecimal price = item.getUnitPrice() != null ? item.getUnitPrice() : BigDecimal.ZERO;
        return price.multiply(BigDecimal.valueOf(item.getQuantity()));
    }

    private static String safeCurrency(String currency) {
        return (currency == null || currency.isBlank()) ? "USD" : currency.trim().toUpperCase();
    }

    private static String resolveCurrency(String currency) {
        if (currency == null || currency.isBlank()) {
            return "USD";
        }
        String normalized = currency.trim().toUpperCase();
        if (!"USD".equals(normalized) && !"INR".equals(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "currency must be USD or INR");
        }
        return normalized;
    }

    private static String resolveCategory(String category) {
        return (category == null || category.isBlank()) ? "General" : category.trim();
    }

    private static String normalizeBlank(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private static String csvEscape(String value) {
        if (value == null) return "";
        if (value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }
}

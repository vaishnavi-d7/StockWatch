package com.stockwatch.stockwatch.service;

import com.stockwatch.stockwatch.dto.*;
import com.stockwatch.stockwatch.model.Item;
import com.stockwatch.stockwatch.repository.ItemRepository;
import com.stockwatch.stockwatch.repository.StockMovementRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class AssistantService {

    private static final List<String> DEFAULT_SUGGESTIONS = List.of(
            "What is low on stock?",
            "What is the total inventory value?",
            "Which items are out of stock?",
            "Show category breakdown",
            "What happened recently?"
    );

    private final ItemService itemService;
    private final ItemRepository items;
    private final StockMovementRepository movements;

    public AssistantService(ItemService itemService, ItemRepository items, StockMovementRepository movements) {
        this.itemService = itemService;
        this.items = items;
        this.movements = movements;
    }

    public AssistantResponse ask(String rawQuestion, String preferredCurrency) {
        String q = rawQuestion == null ? "" : rawQuestion.trim();
        String lower = q.toLowerCase(Locale.ROOT);
        boolean preferInr = "INR".equalsIgnoreCase(preferredCurrency)
                || lower.contains("inr")
                || lower.contains("rupee")
                || lower.contains("₹");

        DashboardResponse dash = itemService.dashboard();
        List<Item> all = items.findAll(Sort.by("name"));

        if (all.isEmpty()) {
            return new AssistantResponse(
                    "Your inventory is currently empty. You can add an item or click Load sample inventory on the Dashboard.",
                    List.of(),
                    DEFAULT_SUGGESTIONS
            );
        }

        // 1. Help / capabilities
        if (lower.contains("help") || lower.contains("what can you do") || lower.contains("who are you")) {
            return new AssistantResponse(
                    "I am AURON, your StockWatch inventory assistant. Ask me about low stock or out-of-stock items, total value in INR or USD, categories, suppliers, recent stock movements, or any item by name or SKU.",
                    List.of(),
                    DEFAULT_SUGGESTIONS
            );
        }

        // 2. Out of stock
        if (lower.contains("out of stock") || lower.contains("zero stock") || lower.contains("empty stock") || lower.contains("finished")) {
            List<ItemResponse> out = all.stream()
                    .filter(Item::isOutOfStock)
                    .map(ItemResponse::from)
                    .toList();
            if (out.isEmpty()) {
                return new AssistantResponse(
                        "Good news — no items are completely out of stock right now.",
                        List.of(),
                        DEFAULT_SUGGESTIONS
                );
            }
            String names = out.stream().map(i -> i.name() + " (" + i.sku() + ")").reduce((a, b) -> a + ", " + b).orElse("");
            return new AssistantResponse(
                    out.size() + (out.size() == 1 ? " item is" : " items are") + " out of stock: " + names + ".",
                    out,
                    List.of("What is low on stock?", "What is the total inventory value?")
            );
        }

        // 3. Low stock / restock / reorder / alert
        if (lower.contains("low") || lower.contains("restock") || lower.contains("reorder") || lower.contains("alert") || lower.contains("shortage")) {
            List<ItemResponse> low = all.stream()
                    .filter(Item::isLowStock)
                    .sorted(Comparator.comparingInt(Item::getQuantity).thenComparing(Item::getName))
                    .map(ItemResponse::from)
                    .toList();
            if (low.isEmpty()) {
                return new AssistantResponse(
                        "All " + dash.totalItems() + " items are well stocked. No items are below their low-stock threshold.",
                        List.of(),
                        DEFAULT_SUGGESTIONS
                );
            }
            String summary = low.stream()
                    .limit(5)
                    .map(i -> i.name() + " (" + i.quantity() + (i.unit() != null ? " " + i.unit() : "") + ")")
                    .reduce((a, b) -> a + ", " + b)
                    .orElse("");
            return new AssistantResponse(
                    low.size() + (low.size() == 1 ? " item needs" : " items need") + " restocking (" + dash.outOfStockCount() + " out of stock): " + summary + ".",
                    low,
                    List.of("Which items are out of stock?", "What is the total inventory value?")
            );
        }

        // 4. Total value / worth / valuation / how many items or units
        if (lower.contains("value") || lower.contains("worth") || lower.contains("valuation") || lower.contains("cost")
                || lower.contains("total item") || lower.contains("total unit") || lower.contains("how many item") || lower.contains("summary")) {
            String primary = preferInr
                    ? formatInr(dash.totalInventoryValueInr()) + " (about " + formatUsd(dash.totalInventoryValue()) + ")"
                    : formatUsd(dash.totalInventoryValue()) + " (about " + formatInr(dash.totalInventoryValueInr()) + ")";
            return new AssistantResponse(
                    "You have " + dash.totalItems() + " items totaling " + dash.totalUnits() + " units, with a total inventory value of " + primary + ". "
                            + dash.lowStockCount() + " items are currently low on stock.",
                    List.of(),
                    DEFAULT_SUGGESTIONS
            );
        }

        // 5. Category breakdown
        if (lower.contains("categor") || lower.contains("breakdown")) {
            String cats = dash.categoryBreakdown().stream()
                    .map(c -> c.category() + ": " + c.itemCount() + " items, " + c.totalUnits() + " units, "
                            + (preferInr ? formatInr(c.totalValueInr()) : formatUsd(c.totalValue())))
                    .reduce((a, b) -> a + "; " + b)
                    .orElse("No categories yet.");
            return new AssistantResponse(
                    "Category breakdown — " + cats + ".",
                    List.of(),
                    DEFAULT_SUGGESTIONS
            );
        }

        // 6. Recent activity / movements / history
        if (lower.contains("recent") || lower.contains("activity") || lower.contains("movement") || lower.contains("history") || lower.contains("last") || lower.contains("happened")) {
            List<MovementResponse> recent = dash.recentMovements();
            if (recent.isEmpty()) {
                return new AssistantResponse("No stock movements have been recorded yet.", List.of(), DEFAULT_SUGGESTIONS);
            }
            String moves = recent.stream()
                    .limit(4)
                    .map(m -> m.itemName() + " " + (m.delta() > 0 ? "+" + m.delta() : m.delta()) + " (" + m.reason() + ")")
                    .reduce((a, b) -> a + "; " + b)
                    .orElse("");
            return new AssistantResponse(
                    "Latest stock movements: " + moves + ".",
                    List.of(),
                    DEFAULT_SUGGESTIONS
            );
        }

        // 7. Specific item, SKU, category, or supplier match
        List<ItemResponse> matched = findMatchingItems(all, lower);
        if (!matched.isEmpty()) {
            if (matched.size() == 1) {
                ItemResponse item = matched.get(0);
                String priceStr = formatNative(item.unitPrice(), item.currency());
                String totalStr = formatNative(item.totalValue(), item.currency());
                String statusStr = item.outOfStock() ? "Out of stock" : (item.lowStock() ? "Low stock" : "In stock");
                var latest = movements.findByItemIdOrderByCreatedAtDesc(item.id());
                String lastMove = latest.isEmpty()
                        ? ""
                        : " Last movement: " + (latest.get(0).getDelta() > 0 ? "+" + latest.get(0).getDelta() : latest.get(0).getDelta())
                        + " (" + latest.get(0).getReason() + ").";
                return new AssistantResponse(
                        item.name() + " (SKU " + item.sku() + ", " + item.category() + ") has "
                                + item.quantity() + (item.unit() != null ? " " + item.unit() : "")
                                + " — status: " + statusStr + ". Unit price: " + priceStr + ", total value: " + totalStr + "." + lastMove,
                        matched,
                        List.of("What is low on stock?", "What is the total inventory value?")
                );
            }
            int totalQty = matched.stream().mapToInt(ItemResponse::quantity).sum();
            String names = matched.stream().limit(4).map(ItemResponse::name).reduce((a, b) -> a + ", " + b).orElse("");
            return new AssistantResponse(
                    "Found " + matched.size() + " matching items (" + totalQty + " total units): " + names + ".",
                    matched,
                    DEFAULT_SUGGESTIONS
            );
        }

        // 8. Fallback overview
        String valueStr = preferInr ? formatInr(dash.totalInventoryValueInr()) : formatUsd(dash.totalInventoryValue());
        return new AssistantResponse(
                "I couldn't find an exact match for \"" + q + "\". Right now you have " + dash.totalItems()
                        + " items (" + dash.totalUnits() + " units) worth " + valueStr + ", with "
                        + dash.lowStockCount() + " low-stock alerts. Try asking about a specific item, SKU, category, or low stock.",
                List.of(),
                DEFAULT_SUGGESTIONS
        );
    }

    private static List<ItemResponse> findMatchingItems(List<Item> all, String lowerQuestion) {
        String[] tokens = lowerQuestion.replaceAll("[^a-z0-9\\s-]", " ").trim().split("\\s+");
        Set<String> meaningfulTokens = new LinkedHashSet<>();
        Set<String> stopWords = Set.of(
                "how", "many", "much", "what", "which", "is", "are", "the", "of", "in", "for", "from",
                "do", "we", "have", "any", "show", "me", "check", "tell", "about", "stock", "price",
                "quantity", "item", "items", "sku", "status", "total", "units", "unit", "with", "and", "or", "a", "an"
        );
        for (String t : tokens) {
            if (t.length() >= 2 && !stopWords.contains(t)) {
                meaningfulTokens.add(t);
            }
        }
        if (meaningfulTokens.isEmpty()) {
            return List.of();
        }

        List<ItemResponse> directMatches = new ArrayList<>();
        for (Item item : all) {
            String hay = (item.getName() + " " + item.getSku() + " "
                    + (item.getCategory() != null ? item.getCategory() : "") + " "
                    + (item.getSupplier() != null ? item.getSupplier() : "")).toLowerCase(Locale.ROOT);
            if (hay.contains(lowerQuestion) || meaningfulTokens.stream().anyMatch(hay::contains)) {
                directMatches.add(ItemResponse.from(item));
            }
        }
        return directMatches;
    }

    private static String formatUsd(BigDecimal amount) {
        NumberFormat nf = NumberFormat.getCurrencyInstance(Locale.US);
        return nf.format(amount != null ? amount : BigDecimal.ZERO);
    }

    private static String formatInr(BigDecimal amount) {
        NumberFormat nf = NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"));
        return nf.format(amount != null ? amount : BigDecimal.ZERO);
    }

    private static String formatNative(BigDecimal amount, String currency) {
        return "INR".equalsIgnoreCase(currency) ? formatInr(amount) : formatUsd(amount);
    }
}

package com.stockwatch.stockwatch.dto;

import com.stockwatch.stockwatch.model.Item;
import java.math.BigDecimal;
import java.time.Instant;

public record ItemResponse(
        Long id,
        String name,
        String sku,
        int quantity,
        int lowStockThreshold,
        String unit,
        String category,
        String supplier,
        BigDecimal unitPrice,
        String currency,
        BigDecimal totalValue,
        boolean lowStock,
        boolean outOfStock,
        Instant updatedAt) {

    public static ItemResponse from(Item i) {
        BigDecimal price = i.getUnitPrice() != null ? i.getUnitPrice() : BigDecimal.ZERO;
        BigDecimal totalValue = price.multiply(BigDecimal.valueOf(i.getQuantity()));
        String category = (i.getCategory() == null || i.getCategory().isBlank()) ? "General" : i.getCategory();
        String currency = (i.getCurrency() == null || i.getCurrency().isBlank()) ? "USD" : i.getCurrency().toUpperCase();
        return new ItemResponse(
                i.getId(),
                i.getName(),
                i.getSku(),
                i.getQuantity(),
                i.getLowStockThreshold(),
                i.getUnit(),
                category,
                i.getSupplier(),
                price,
                currency,
                totalValue,
                i.isLowStock(),
                i.isOutOfStock(),
                i.getUpdatedAt()
        );
    }
}

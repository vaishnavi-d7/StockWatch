package com.stockwatch.stockwatch.dto;

import com.stockwatch.stockwatch.model.Item;
import java.time.Instant;

public record ItemResponse(Long id, String name, String sku, int quantity,
                           int lowStockThreshold, String unit,
                           boolean lowStock, Instant updatedAt) {
    public static ItemResponse from(Item i) {
        return new ItemResponse(i.getId(), i.getName(), i.getSku(), i.getQuantity(),
                i.getLowStockThreshold(), i.getUnit(), i.isLowStock(), i.getUpdatedAt());
    }
}
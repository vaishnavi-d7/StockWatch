package com.stockwatch.stockwatch.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        long totalItems,
        long lowStockCount,
        long outOfStockCount,
        long totalUnits,
        BigDecimal totalInventoryValue,
        BigDecimal totalInventoryValueInr,
        List<ItemResponse> lowStockItems,
        List<CategorySummary> categoryBreakdown,
        List<String> categories,
        List<MovementResponse> recentMovements) {}

package com.stockwatch.stockwatch.dto;

import java.math.BigDecimal;

public record CategorySummary(
        String category,
        long itemCount,
        long totalUnits,
        BigDecimal totalValue,
        BigDecimal totalValueInr) {}

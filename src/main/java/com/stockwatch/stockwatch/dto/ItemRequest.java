package com.stockwatch.stockwatch.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;

public record ItemRequest(
        @NotBlank String name,
        @NotBlank String sku,
        @Min(0) int quantity,
        @Min(0) int lowStockThreshold,
        String unit,
        String category,
        String supplier,
        @DecimalMin("0.00") BigDecimal unitPrice,
        String currency) {}

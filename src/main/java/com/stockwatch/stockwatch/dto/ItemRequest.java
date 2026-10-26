package com.stockwatch.stockwatch.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record ItemRequest(
        @NotBlank String name,
        @NotBlank String sku,
        @Min(0) int quantity,
        @Min(0) int lowStockThreshold,
        String unit) {}
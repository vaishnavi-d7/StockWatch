package com.stockwatch.stockwatch.dto;

import java.util.List;

public record SeedResponse(int createdCount, List<ItemResponse> items) {}

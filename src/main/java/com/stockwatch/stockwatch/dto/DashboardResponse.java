package com.stockwatch.stockwatch.dto;

import java.util.List;

public record DashboardResponse(long totalItems, long lowStockCount,
                                List<MovementResponse> recentMovements) {}
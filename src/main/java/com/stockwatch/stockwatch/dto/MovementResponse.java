package com.stockwatch.stockwatch.dto;

import com.stockwatch.stockwatch.model.StockMovement;
import java.time.Instant;

public record MovementResponse(Long id, Long itemId, String itemName,
                               int delta, String reason, Instant createdAt) {
    public static MovementResponse from(StockMovement m) {
        return new MovementResponse(m.getId(), m.getItem().getId(), m.getItem().getName(),
                m.getDelta(), m.getReason(), m.getCreatedAt());
    }
}
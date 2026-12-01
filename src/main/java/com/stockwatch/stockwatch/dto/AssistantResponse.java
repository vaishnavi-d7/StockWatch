package com.stockwatch.stockwatch.dto;

import java.util.List;

public record AssistantResponse(
        String answer,
        List<ItemResponse> matchedItems,
        List<String> suggestions) {}

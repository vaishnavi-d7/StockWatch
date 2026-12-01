package com.stockwatch.stockwatch.dto;

import jakarta.validation.constraints.NotBlank;

public record AssistantRequest(@NotBlank String question, String preferredCurrency) {}

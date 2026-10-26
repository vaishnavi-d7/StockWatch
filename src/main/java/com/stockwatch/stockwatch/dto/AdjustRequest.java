package com.stockwatch.stockwatch.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record AdjustRequest(@NotNull Integer delta, @NotBlank String reason) {}
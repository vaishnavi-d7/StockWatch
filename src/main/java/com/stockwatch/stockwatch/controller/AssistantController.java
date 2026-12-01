package com.stockwatch.stockwatch.controller;

import com.stockwatch.stockwatch.dto.AssistantRequest;
import com.stockwatch.stockwatch.dto.AssistantResponse;
import com.stockwatch.stockwatch.service.AssistantService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/assistant")
public class AssistantController {
    private final AssistantService assistant;

    public AssistantController(AssistantService assistant) {
        this.assistant = assistant;
    }

    @PostMapping("/ask")
    public AssistantResponse ask(@Valid @RequestBody AssistantRequest req) {
        return assistant.ask(req.question(), req.preferredCurrency());
    }
}

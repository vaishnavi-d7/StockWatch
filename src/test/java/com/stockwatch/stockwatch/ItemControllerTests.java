package com.stockwatch.stockwatch;

import com.stockwatch.stockwatch.repository.ItemRepository;
import com.stockwatch.stockwatch.repository.StockMovementRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class ItemControllerTests {

    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private StockMovementRepository movements;

    @Autowired
    private ItemRepository items;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        movements.deleteAll();
        items.deleteAll();
    }

    @Test
    void fullInventoryLifecycleAndValidation() throws Exception {
        // Create low-stock item with category, supplier, unitPrice
        MvcResult created = mockMvc.perform(post("/api/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"A4 Paper Ream","sku":"PAP-001","quantity":3,"lowStockThreshold":5,"unit":"ream","category":"Office Supplies","supplier":"Staples","unitPrice":10.50}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("A4 Paper Ream"))
                .andExpect(jsonPath("$.sku").value("PAP-001"))
                .andExpect(jsonPath("$.category").value("Office Supplies"))
                .andExpect(jsonPath("$.supplier").value("Staples"))
                .andExpect(jsonPath("$.unitPrice").value(10.5))
                .andExpect(jsonPath("$.totalValue").value(31.5))
                .andExpect(jsonPath("$.quantity").value(3))
                .andExpect(jsonPath("$.lowStock").value(true))
                .andExpect(jsonPath("$.outOfStock").value(false))
                .andReturn();

        Long id = extractId(created.getResponse().getContentAsString());

        // Duplicate SKU rejected with 409
        mockMvc.perform(post("/api/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Other Paper","sku":"PAP-001","quantity":1,"lowStockThreshold":2,"unit":"box"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("SKU already exists"));

        // Invalid input rejected with 400
        mockMvc.perform(post("/api/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","sku":"X-1","quantity":1,"lowStockThreshold":5,"unit":"pcs"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.errors.name").exists());

        // Adjust +10 (clears low stock)
        mockMvc.perform(post("/api/items/" + id + "/adjust")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"delta":10,"reason":"Restock"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantity").value(13))
                .andExpect(jsonPath("$.lowStock").value(false))
                .andExpect(jsonPath("$.totalValue").value(136.5));

        // Adjust -20 rejected (would go negative)
        mockMvc.perform(post("/api/items/" + id + "/adjust")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"delta":-20,"reason":"Too many"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Stock cannot go below 0"));

        // Adjust 0 rejected
        mockMvc.perform(post("/api/items/" + id + "/adjust")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"delta":0,"reason":"Noop"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("delta must not be 0"));

        // Update metadata does not overwrite quantity
        mockMvc.perform(put("/api/items/" + id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"A4 Paper","sku":"PAP-001","quantity":999,"lowStockThreshold":4,"unit":"ream","category":"Paper","supplier":"OfficeMax","unitPrice":11.00}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("A4 Paper"))
                .andExpect(jsonPath("$.quantity").value(13))
                .andExpect(jsonPath("$.category").value("Paper"))
                .andExpect(jsonPath("$.lowStockThreshold").value(4));

        // Search, category, and lowStock filter
        mockMvc.perform(get("/api/items").param("search", "paper").param("category", "Paper"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        mockMvc.perform(get("/api/items").param("category", "Electronics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/items").param("lowStock", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Export CSV
        mockMvc.perform(get("/api/items/export"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("stockwatch-inventory.csv")))
                .andExpect(content().string(containsString("ID,Name,SKU,Category,Supplier,Quantity,Unit,UnitPrice,Currency,TotalValue,LowStockThreshold,Status,UpdatedAt")))
                .andExpect(content().string(containsString("A4 Paper,PAP-001,Paper,OfficeMax,13,ream,11.00,USD")));

        // History and Dashboard
        mockMvc.perform(get("/api/items/" + id + "/movements"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.totalUnits").value(13))
                .andExpect(jsonPath("$.lowStockCount").value(0))
                .andExpect(jsonPath("$.outOfStockCount").value(0))
                .andExpect(jsonPath("$.totalInventoryValue").value(143.0))
                .andExpect(jsonPath("$.totalInventoryValueInr").value(12155.0))
                .andExpect(jsonPath("$.categoryBreakdown", hasSize(1)))
                .andExpect(jsonPath("$.categories[0]").value("Paper"))
                .andExpect(jsonPath("$.recentMovements", hasSize(2)));

        // Delete item and verify 404 afterwards
        mockMvc.perform(delete("/api/items/" + id))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/items/" + id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Item not found"));
    }

    @Test
    void supportsInrCurrencyItemsAndValidation() throws Exception {
        mockMvc.perform(post("/api/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Printer Toner","sku":"TON-001","quantity":2,"lowStockThreshold":1,"unit":"pcs","category":"Office Supplies","unitPrice":850.00,"currency":"INR"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.currency").value("INR"))
                .andExpect(jsonPath("$.unitPrice").value(850.0))
                .andExpect(jsonPath("$.totalValue").value(1700.0));

        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalInventoryValue").value(20.0))
                .andExpect(jsonPath("$.totalInventoryValueInr").value(1700.0));

        mockMvc.perform(post("/api/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Bad Currency","sku":"BAD-1","quantity":1,"lowStockThreshold":1,"currency":"EUR"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("currency must be USD or INR"));
    }

    @Test
    void demoSeedIsIdempotentAndPopulatesDashboard() throws Exception {
        mockMvc.perform(post("/api/items/seed"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.createdCount").value(6));

        // Second call skips existing SKUs
        mockMvc.perform(post("/api/items/seed"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.createdCount").value(0));

        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(6))
                .andExpect(jsonPath("$.outOfStockCount").value(1))
                .andExpect(jsonPath("$.lowStockCount").value(3))
                .andExpect(jsonPath("$.lowStockItems", hasSize(3)));
    }

    @Test
    void corsHeadersAllowWebOrigin() throws Exception {
        mockMvc.perform(options("/api/items")
                        .header("Origin", "http://localhost:8081")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:8081"));
    }

    @Test
    void auronAssistantAnswersInventoryQuestions() throws Exception {
        mockMvc.perform(post("/api/items/seed"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/assistant/ask")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"question":"What is low on stock?","preferredCurrency":"INR"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("3 items need restocking")))
                .andExpect(jsonPath("$.matchedItems", hasSize(3)));

        mockMvc.perform(post("/api/assistant/ask")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"question":"What is the total inventory value?","preferredCurrency":"INR"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("6 items")))
                .andExpect(jsonPath("$.answer", containsString("₹")));

        mockMvc.perform(post("/api/assistant/ask")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"question":"Check ELC-104","preferredCurrency":"USD"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", containsString("Wireless Barcode Scanner")))
                .andExpect(jsonPath("$.matchedItems", hasSize(1)));
    }

    private static Long extractId(String json) {
        Matcher m = Pattern.compile("\"id\"\\s*:\\s*(\\d+)").matcher(json);
        if (!m.find()) {
            throw new IllegalStateException("No id in response: " + json);
        }
        return Long.parseLong(m.group(1));
    }
}

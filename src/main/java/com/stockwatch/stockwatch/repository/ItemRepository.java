package com.stockwatch.stockwatch.repository;

import com.stockwatch.stockwatch.model.Item;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface ItemRepository extends JpaRepository<Item, Long> {
    boolean existsBySku(String sku);

    List<Item> findByNameContainingIgnoreCaseOrSkuContainingIgnoreCaseOrderByNameAsc(String name, String sku);

    @Query("select count(i) from Item i where i.quantity <= i.lowStockThreshold")
    long countLowStock();
}
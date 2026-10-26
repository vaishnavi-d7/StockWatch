package com.stockwatch.stockwatch.repository;

import com.stockwatch.stockwatch.model.StockMovement;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {
    List<StockMovement> findByItemIdOrderByCreatedAtDesc(Long itemId);
    List<StockMovement> findTop10ByOrderByCreatedAtDesc();
    void deleteByItemId(Long itemId);
}
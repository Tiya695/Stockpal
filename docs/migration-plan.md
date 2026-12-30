# StockPal Non-Destructive Schema Migration Plan

Before modifying `backend/app/models.py` or `backend/app/database.py`:

1. **Backup**:
   - Local SQLite: `stockpal.db` copied to scratch backup prior to running migrations.
   - Neon PostgreSQL: Use Neon branch/snapshot before applying DDL.
2. **Additive-Only DDL (`backend/app/database.py`)**:
   - Never run `DROP TABLE` or `TRUNCATE`.
   - `products`: add `is_verified_price` (`BOOLEAN DEFAULT 0`), `created_by_shop_id` (`INTEGER NULL`) if missing; allow nullable `cost_price` and `selling_price` for newly created user/regional products without inventing defaults.
   - `shop_inventories`: add shop-specific `custom_cost_price` (`FLOAT NULL`), `custom_selling_price` (`FLOAT NULL`), `moq` (`FLOAT DEFAULT 1.0`), `lead_time_days` (`INTEGER DEFAULT 2`), `reorder_point` (`FLOAT NULL`), and `price_verified` (`BOOLEAN DEFAULT 0`).
   - `inventory_transactions`: new table recording real shopkeeper `sale`, `purchase`, `opening_stock`, and `adjustment` events with `shop_id`, `product_id`, `qty`, `unit_price`, and `occurred_on` date.
3. **Rollback**:
   - Restore the pre-migration SQLite copy or Neon point-in-time branch if any anomaly occurs.

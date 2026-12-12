ALTER TABLE orders ADD COLUMN plan_id TEXT;
ALTER TABLE complaints ADD COLUMN reason TEXT;
CREATE UNIQUE INDEX complaints_one_open ON complaints(order_id) WHERE state = 'open';

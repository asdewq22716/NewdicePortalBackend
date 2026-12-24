-- ตารางคำนำหน้าชื่อ และเพิ่มคอลัมน์ prefix_id, gender ในตาราง users
CREATE TABLE IF NOT EXISTS prefixes (
    prefix_id SERIAL PRIMARY KEY,
    prefix_name VARCHAR(100) NOT NULL UNIQUE,
    sort_order INT DEFAULT 0,
    is_active SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS prefix_id INT REFERENCES prefixes(prefix_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS gender VARCHAR(10);

INSERT INTO prefixes (prefix_name, sort_order, is_active) VALUES
    ('นาย', 1, 1),
    ('นาง', 2, 1),
    ('นางสาว', 3, 1)
ON CONFLICT (prefix_name) DO NOTHING;

-- ระบบจัดการประเภทการลา (Leave Types & Tenure Tiers)
CREATE TABLE IF NOT EXISTS leave_types (
    leave_type_id SERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    color VARCHAR(30) NOT NULL DEFAULT '#4f46e5',
    quota_scope VARCHAR(20) NOT NULL DEFAULT 'YEARLY',
    hours_per_day NUMERIC(4,2) NOT NULL DEFAULT 8.00,
    half_day_morning_hours NUMERIC(4,2) NOT NULL DEFAULT 4.00,
    half_day_afternoon_hours NUMERIC(4,2) NOT NULL DEFAULT 4.00,
    max_days NUMERIC(6,2),
    max_hours NUMERIC(8,2),
    paid_days NUMERIC(6,2),
    paid_hours NUMERIC(8,2),
    pay_rate_percent NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    allow_half_day SMALLINT NOT NULL DEFAULT 1,
    allow_hourly SMALLINT NOT NULL DEFAULT 0,
    count_holidays SMALLINT NOT NULL DEFAULT 0,
    min_advance_days INT NOT NULL DEFAULT 0,
    min_tenure_months INT NOT NULL DEFAULT 0,
    gender_limit VARCHAR(10) NOT NULL DEFAULT 'ALL',
    require_attachment_after_days INT,
    valid_within_days INT,
    allow_carry_over SMALLINT NOT NULL DEFAULT 0,
    max_carry_over_days NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    max_carry_over_hours NUMERIC(8,2) NOT NULL DEFAULT 0.00,
    has_tenure_tiers SMALLINT NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    is_active SMALLINT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    deleted_at TIMESTAMP,
    deleted_by VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS leave_type_tiers (
    tier_id SERIAL PRIMARY KEY,
    leave_type_id INT NOT NULL REFERENCES leave_types(leave_type_id) ON DELETE CASCADE,
    min_months INT NOT NULL,
    quota_days NUMERIC(6,2) NOT NULL,
    quota_hours NUMERIC(8,2) NOT NULL,
    paid_days NUMERIC(6,2),
    paid_hours NUMERIC(8,2)
);

CREATE INDEX IF NOT EXISTS idx_leave_types_active ON leave_types (is_active, deleted_at);
CREATE INDEX IF NOT EXISTS idx_leave_type_tiers_type ON leave_type_tiers (leave_type_id, min_months);

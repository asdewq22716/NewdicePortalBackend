-- ระบบยื่นใบลาและอนุมัติใบลา
CREATE TABLE IF NOT EXISTS leave_requests (
    leave_request_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    leave_type_id INT NOT NULL REFERENCES leave_types(leave_type_id) ON DELETE RESTRICT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    leave_duration_type VARCHAR(20) NOT NULL DEFAULT 'FULL_DAY',
    total_days NUMERIC(6,2) NOT NULL,
    total_hours NUMERIC(8,2) NOT NULL,
    reason TEXT,
    event_date DATE,
    attachment_url VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    approved_by INT REFERENCES users(user_id) ON DELETE SET NULL,
    approved_at TIMESTAMP,
    reject_reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    deleted_at TIMESTAMP,
    deleted_by VARCHAR(100)
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_user ON leave_requests (user_id, status, deleted_at);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests (status, start_date, deleted_at);

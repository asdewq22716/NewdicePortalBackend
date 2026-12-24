-- ประวัติลำดับขั้นการอนุมัติใบลา (Flow Logs)
ALTER TABLE leave_requests
    ADD COLUMN IF NOT EXISTS current_step INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS total_steps INT NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS leave_request_logs (
    log_id SERIAL PRIMARY KEY,
    leave_request_id INT NOT NULL REFERENCES leave_requests(leave_request_id) ON DELETE CASCADE,
    step_order INT NOT NULL DEFAULT 1,
    step_name VARCHAR(100) NOT NULL,
    action VARCHAR(30) NOT NULL,
    actor_user_id INT REFERENCES users(user_id) ON DELETE SET NULL,
    actor_name VARCHAR(255),
    remark TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_leave_request_logs_req ON leave_request_logs (leave_request_id, log_id);

-- Backfill SUBMITTED log สำหรับใบลาเดิมที่ยังไม่มี log
INSERT INTO leave_request_logs (leave_request_id, step_order, step_name, action, actor_user_id, actor_name, remark, created_at)
SELECT lr.leave_request_id, 1, 'พนักงานยื่นคำขอลา', 'SUBMITTED', lr.user_id, u.full_name, lr.reason, lr.created_at
FROM leave_requests lr
JOIN users u ON lr.user_id = u.user_id
WHERE lr.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM leave_request_logs l WHERE l.leave_request_id = lr.leave_request_id
  );

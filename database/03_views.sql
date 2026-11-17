-- =============================================================================
-- LMS Nhóm 9 — File 03: thuộc tính dẫn xuất (không lưu, tính bằng view)
-- Giống thuộc tính "age" suy ra từ "dob" trong mô hình ER: lưu lại sẽ tạo phụ
-- thuộc bắc cầu và dữ liệu lệch nhau, nên chỉ tính khi đọc.
-- =============================================================================
SET client_encoding = 'UTF8';

BEGIN;

-- Phiên bản kết quả hiện hành (mới nhất) của mỗi lượt — giảng viên rà soát.
-- Viết bằng NOT EXISTS (không dùng DISTINCT ON) để khi join theo attempt_id,
-- planner đẩy được điều kiện vào và dùng index uq_results_version.
CREATE VIEW v_current_results AS
SELECT r.*
  FROM results r
 WHERE NOT EXISTS (
       SELECT 1 FROM results n
        WHERE n.attempt_id = r.attempt_id AND n.version_no > r.version_no);

-- Phiên bản sinh viên được thấy: bản đã công bố mới nhất (bản sửa chưa công bố thì vẫn thấy bản cũ)
CREATE VIEW v_published_results AS
SELECT r.*
  FROM results r
 WHERE r.published_at IS NOT NULL
   AND NOT EXISTS (
       SELECT 1 FROM results n
        WHERE n.attempt_id = r.attempt_id AND n.version_no > r.version_no
          AND n.published_at IS NOT NULL);

-- Tổng điểm tối đa và số câu của đề
CREATE VIEW v_assessment_totals AS
SELECT assessment_id, count(*) AS item_count, sum(max_mark) AS max_total
  FROM assessment_items
 GROUP BY assessment_id;

-- Điểm được chọn cho mỗi (enrollment, đề) theo score_policy: chỉ tính lượt đã nộp,
-- kết quả hiện hành đã chấm, bỏ lượt bị thay thế; ngoại lệ thêm lượt có thể đổi luật chọn.
-- Dùng cho giảng viên (tính cả phiên bản chưa công bố); màn hình sinh viên dùng
-- v_published_assessment_scores bên dưới.
CREATE VIEW v_assessment_scores AS
WITH valid AS (
    SELECT t.id AS attempt_id, t.enrollment_id, t.assessment_id, t.attempt_no, cr.total_marks
      FROM attempts t
      JOIN v_current_results cr ON cr.attempt_id = t.id
     WHERE t.status IN ('submitted', 'auto_submitted')
       AND cr.status = 'graded'
       AND NOT EXISTS (
           SELECT 1 FROM exception_attempts ea
             JOIN assessment_exceptions x ON x.id = ea.exception_id
            WHERE ea.attempt_id = t.id AND x.exception_type = 'extra_attempt')
)
SELECT DISTINCT ON (v.enrollment_id, v.assessment_id)
       v.enrollment_id, v.assessment_id, v.attempt_id, v.total_marks AS selected_marks, p.policy
  FROM valid v
  JOIN assessments a ON a.id = v.assessment_id
 CROSS JOIN LATERAL (
       SELECT coalesce(
                (SELECT x.score_policy FROM assessment_exceptions x
                  WHERE x.assessment_id = v.assessment_id AND x.enrollment_id = v.enrollment_id
                    AND x.exception_type = 'extra_attempt'
                  ORDER BY x.approved_at DESC LIMIT 1),
                a.score_policy) AS policy) p
 ORDER BY v.enrollment_id, v.assessment_id,
          CASE WHEN p.policy = 'highest' THEN v.total_marks END DESC NULLS LAST,
          v.attempt_no DESC;

-- Như v_assessment_scores nhưng dùng cho màn hình của sinh viên: chỉ tính phiên bản kết quả
-- ĐÃ CÔNG BỐ mới nhất của mỗi lượt (BR10), nên điểm/bản sửa chưa công bố không lộ ra.
CREATE VIEW v_published_assessment_scores AS
WITH valid AS (
    SELECT t.id AS attempt_id, t.enrollment_id, t.assessment_id, t.attempt_no, pr.total_marks
      FROM attempts t
      JOIN v_published_results pr ON pr.attempt_id = t.id
     WHERE t.status IN ('submitted', 'auto_submitted')
       AND pr.status = 'graded'
       AND NOT EXISTS (
           SELECT 1 FROM exception_attempts ea
             JOIN assessment_exceptions x ON x.id = ea.exception_id
            WHERE ea.attempt_id = t.id AND x.exception_type = 'extra_attempt')
)
SELECT DISTINCT ON (v.enrollment_id, v.assessment_id)
       v.enrollment_id, v.assessment_id, v.attempt_id, v.total_marks AS selected_marks, p.policy
  FROM valid v
  JOIN assessments a ON a.id = v.assessment_id
 CROSS JOIN LATERAL (
       SELECT coalesce(
                (SELECT x.score_policy FROM assessment_exceptions x
                  WHERE x.assessment_id = v.assessment_id AND x.enrollment_id = v.enrollment_id
                    AND x.exception_type = 'extra_attempt'
                  ORDER BY x.approved_at DESC LIMIT 1),
                a.score_policy) AS policy) p
 ORDER BY v.enrollment_id, v.assessment_id,
          CASE WHEN p.policy = 'highest' THEN v.total_marks END DESC NULLS LAST,
          v.attempt_no DESC;

-- Tiến độ cơ bản của từng ghi danh: số đề đã công bố trong lớp và số đề đã nộp
CREATE VIEW v_enrollment_progress AS
SELECT e.id AS enrollment_id, e.class_id, e.student_id,
       count(DISTINCT a.id) AS published_assessments,
       count(DISTINCT t.assessment_id) FILTER (WHERE t.status IN ('submitted', 'auto_submitted')) AS submitted_assessments
  FROM enrollments e
  LEFT JOIN assessments a ON a.class_id = e.class_id AND a.status = 'published'
  LEFT JOIN attempts t    ON t.enrollment_id = e.id AND t.assessment_id = a.id
 GROUP BY e.id, e.class_id, e.student_id;

COMMIT;

// 12개 표(테이블)의 생김새 정의. B2C 4개 + ERP 8개.
// 컬럼 이름은 나중에 Supabase(창고)로 옮길 때 그대로 쓸 수 있게 영문 snake_case.
// 한글 원래 이름은 각 줄 주석에 남겨둔다.

// ── B2C ──────────────────────────────────────────

export interface User {
  id: number;
  email: string; // 이메일
  name: string; // 이름
  level: number; // 레벨
  points: number; // 포인트
  created_at: string;
}

export type AssessmentType = "기본";

export interface Assessment {
  id: number;
  user_id: number;
  emotion: string; // 감정 (평온·불안·우울·분노·무기력)
  stress_score: number; // 스트레스점수 (1~10)
  burnout_freq: string; // 번아웃빈도 (거의 없음·가끔·자주·매일)
  tension_area: string; // 몸긴장부위 (목·어깨·허리·머리·가슴·없음)
  sleep_quality: string; // 수면질 (좋음·보통·나쁨)
  type: AssessmentType; // 진단 종류
  created_at: string;
}

export type RecType = "개인 콘텐츠" | "기업 프로그램" | "리트릿";

export interface Recommendation {
  id: number;
  assessment_id: number;
  rec_type: RecType; // 추천유형 (3종 매칭)
  content: string; // 추천콘텐츠
  ai_message: string; // AI메시지
  completed: boolean; // 완료여부
  created_at: string;
}

export interface Growth {
  id: number;
  user_id: number;
  level: number; // 레벨
  points: number; // 포인트
  seed_school_hours: number; // 씨앗학교환산시간
  updated_at: string;
}

// ── ERP ──────────────────────────────────────────

export interface Instructor {
  id: number;
  name: string; // 이름
  specialty: string; // 전문분야
  grade: string; // 등급
  hourly_rate: number; // 시간당단가 (원)
  bank_account: string; // 계좌
  merit_points: number; // 누적가점
  demerit_points: number; // 누적감점
  status: "승인대기" | "활성"; // 계약 ③ 강사 등록 승인 로직
}

export type AssignmentStatus = "예정" | "완료" | "취소";

export interface Assignment {
  id: number;
  instructor_id: number;
  recommendation_id: number; // B2C와 ERP를 잇는 연결키
  company: string; // 기업명
  lecture_at: string; // 강의일시 (ISO)
  planned_hours: number; // 예정시간
  status: AssignmentStatus; // 상태
}

export type AttendanceStatus = "예정" | "완료" | "결강";

export interface Attendance {
  id: number;
  assignment_id: number;
  scheduled_date: string;
  check_in_time: string | null;
  check_out_time: string | null;
  gps_check_in: boolean; // 장기 확장: GPS 자동 체크인 (지금은 항상 false)
  status: AttendanceStatus;
}

export type AlertType = "3일전" | "3시간전" | "30분전";

export interface AttendanceAlert {
  id: number;
  assignment_id: number;
  instructor_id: number;
  alert_type: AlertType;
  scheduled_send_time: string; // 발송 예정 시각 (ISO)
  sent: boolean; // 장기 확장: 카카오 알림톡 실발송 (지금은 예약만)
  status: "대기" | "발송됨";
}

export interface QualityEvaluation {
  id: number;
  assignment_id: number;
  instructor_id: number;
  merit_items: string[]; // 가점항목
  demerit_items: string[]; // 감점항목
  net_score: number; // 순점수
}

export interface Settlement {
  id: number;
  instructor_id: number;
  month: string; // 년월 (예: "2026-07")
  completed_count: number; // 출결완료건수
  base_pay: number; // 기본강의료
  merit_amount: number; // 가점금액
  demerit_amount: number; // 감점금액
  pretax: number; // 세전금액
  withholding: number; // 원천징수액 (3.3%)
  net_pay: number; // 실지급액
}

export type DocumentType = "견적서" | "제안서" | "QR설문";

export interface BizDocument {
  id: number;
  type: DocumentType;
  assignment_id: number;
  content: string; // 내용
  status: string; // 상태
}

export interface ElectronicApproval {
  id: number;
  document_id: number;
  requester: string; // 신청자
  approver: string; // 결재자
  status: "대기" | "승인" | "반려"; // 결재상태
  approved_at: string | null; // 결재일시
}

// 표 이름 → 행 타입 매핑 (db.ts 가 사용)
export interface Tables {
  users: User;
  assessments: Assessment;
  recommendations: Recommendation;
  growth: Growth;
  instructors: Instructor;
  assignments: Assignment;
  attendances: Attendance;
  attendance_alerts: AttendanceAlert;
  quality_evaluations: QualityEvaluation;
  settlements: Settlement;
  documents: BizDocument;
  electronic_approvals: ElectronicApproval;
}

export type TableName = keyof Tables;

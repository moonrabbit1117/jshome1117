// 정보처리기사 매일 3문제 — 서버 전용 데이터입니다.
// 정답(answer)은 이 파일에만 있고 클라이언트에는 절대 보내지 않습니다.
// 새 날짜 문제를 추가하려면 아래 형식으로 항목을 더하세요.
export const STUDY_QUESTIONS = {
  '2026-12-24': [
    { id: '2026-12-24-1', type: 'mcq', title: '소프트웨어 설계 - 응집도(Cohesion)', question: '다음 중 모듈의 응집도(Cohesion)가 가장 높은(강한) 유형은?', options: ['우연적 응집도', '논리적 응집도', '절차적 응집도', '기능적 응집도'], answer: '기능적 응집도' },
    { id: '2026-12-24-2', type: 'mcq', title: '데이터베이스 - 정규화', question: '부분 함수적 종속을 제거하여 제2정규형(2NF)으로 변환할 때의 핵심 조건은?', options: ['원자값 유지', '완전 함수적 종속 만족', '이행적 종속 제거', '결정자 후보키'], answer: '완전 함수적 종속 만족' },
    { id: '2026-12-24-3', type: 'subjective', title: '네트워크 - 주관식', question: 'TCP/IP 계층에서 IP 주소를 물리적 주소(MAC 주소)로 변환해 주는 프로토콜의 약어를 쓰시오.', answer: 'ARP' },
  ],
  '2026-12-25': [
    { id: '2026-12-25-1', type: 'mcq', title: '소프트웨어 공학 - UML', question: 'UML 다이어그램 중 시스템의 동적 행위와 객체 간 메시지 교환을 시간 순서로 표현하는 것은?', options: ['클래스 다이어그램', '시퀀스 다이어그램', '패키지 다이어그램', '배치 다이어그램'], answer: '시퀀스 다이어그램' },
    { id: '2026-12-25-2', type: 'mcq', title: '운영체제 - 스케줄링', question: '선점형(Preemptive) CPU 스케줄링 알고리즘에 해당하는 것은?', options: ['FCFS', 'SJF', 'HRN', 'Round Robin'], answer: 'Round Robin' },
    { id: '2026-12-25-3', type: 'subjective', title: '정보보안 - 주관식', question: '입력값 검증을 누락하여 SQL 쿼리를 조작함으로써 DB 정보를 탈취하는 공격 기법은?', answer: 'SQL Injection' },
  ],
  '2026-12-26': [
    { id: '2026-12-26-1', type: 'mcq', title: '디자인 패턴 - GoF', question: '생성 패턴 중 클래스의 인스턴스를 단 하나만 생성하도록 보장하는 패턴은?', options: ['Singleton', 'Adapter', 'Observer', 'Strategy'], answer: 'Singleton' },
    { id: '2026-12-26-2', type: 'mcq', title: 'SQL - 트랜잭션', question: '트랜잭션의 특성(ACID) 중 트랜잭션의 모든 연산이 완전히 반영되거나 전혀 반영되지 않아야 하는 특성은?', options: ['원자성(Atomicity)', '일관성(Consistency)', '독립성(Isolation)', '지속성(Durability)'], answer: '원자성(Atomicity)' },
    { id: '2026-12-26-3', type: 'subjective', title: '소프트웨어 테스트 - 주관식', question: '프로그램의 내부 구조를 보지 않고 요구사항 명세서를 기반으로 테스트하는 기법은? (한글 4자)', answer: '블랙박스' },
  ],
  '2026-12-27': [
    { id: '2026-12-27-1', type: 'mcq', title: '운영체제 - 페이지 교체', question: '가장 오랫동안 사용되지 않은 페이지를 교체하는 페이지 교체 알고리즘은?', options: ['FIFO', 'LRU', 'LFU', 'OPT'], answer: 'LRU' },
    { id: '2026-12-27-2', type: 'mcq', title: '데이터 통신 - OSI 7계층', question: 'OSI 7계층 중 경로 선택(Routing)과 패킷 전달을 담당하는 계층은?', options: ['데이터 링크 계층', '네트워크 계층', '전송 계층', '세션 계층'], answer: '네트워크 계층' },
    { id: '2026-12-27-3', type: 'subjective', title: '데이터베이스 - 주관식', question: 'SQL에서 테이블의 데이터를 삭제하되, 테이블 구조(스키마)는 그대로 남겨두는 DML 명령어는?', answer: 'DELETE' },
  ],
  '2026-12-28': [
    { id: '2026-12-28-1', type: 'mcq', title: '소프트웨어 설계 - 결합도(Coupling)', question: '다음 중 모듈 간 결합도가 가장 약해(바람직해) 유지보수에 유리한 유형은?', options: ['내용 결합도', '공통 결합도', '제어 결합도', '자료 결합도'], answer: '자료 결합도' },
    { id: '2026-12-28-2', type: 'mcq', title: '데이터베이스 - 키(Key)', question: '릴레이션에서 각 튜플을 유일하게 식별할 수 있으며, 최소성(Minimality)을 만족하는 키는?', options: ['슈퍼키', '후보키', '외래키', '인덱스키'], answer: '후보키' },
    { id: '2026-12-28-3', type: 'subjective', title: '웹/네트워크 - 주관식', question: 'HTTP의 기본 포트 번호는 80이다. 보안이 강화된 HTTPS의 기본 포트 번호를 숫자로 쓰시오.', answer: '443' },
  ],
};

export function findQuestion(id) {
  for (const [date, list] of Object.entries(STUDY_QUESTIONS)) {
    const q = list.find((x) => x.id === id);
    if (q) return { date, ...q };
  }
  return null;
}

// 클라이언트에 보내는 형태: 정답 제외
export function publicQuestion(q) {
  const { answer, ...rest } = q;
  return rest;
}

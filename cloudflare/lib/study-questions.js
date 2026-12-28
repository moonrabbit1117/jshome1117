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
  '2026-12-29': [
    { id: '2026-12-29-1', type: 'mcq', title: '프로그래밍 언어 활용 - 자료구조', question: '후입선출(LIFO) 방식으로 동작하는 자료구조는?', options: ['큐(Queue)', '스택(Stack)', '덱(Deque)', '연결 리스트'], answer: '스택(Stack)' },
    { id: '2026-12-29-2', type: 'mcq', title: '데이터베이스 구축 - SQL', question: 'SQL에서 중복된 행을 제거하고 조회할 때 사용하는 키워드는?', options: ['UNIQUE', 'DISTINCT', 'GROUP BY', 'HAVING'], answer: 'DISTINCT' },
    { id: '2026-12-29-3', type: 'subjective', title: '소프트웨어 개발 - 주관식', question: '소프트웨어 테스트에서 이미 테스트한 부분에 변경이 생겼을 때, 변경이 다른 부분에 영향을 주지 않았는지 다시 확인하는 테스트를 무엇이라 하는가? (한글 5자)', answer: '회귀테스트' },
  ],
  '2026-12-30': [
    { id: '2026-12-30-1', type: 'mcq', title: '정보시스템 구축관리 - 네트워크', question: 'IPv4 주소 체계에서 사설 IP 주소 대역에 해당하는 것은?', options: ['8.8.8.8', '192.168.0.1', '203.0.113.1', '198.51.100.1'], answer: '192.168.0.1' },
    { id: '2026-12-30-2', type: 'mcq', title: '소프트웨어 개발 - 디자인 패턴', question: '객체의 상태가 바뀌면 의존하는 객체들에게 자동으로 알림이 가는 패턴은?', options: ['Adapter', 'Observer', 'Facade', 'Proxy'], answer: 'Observer' },
    { id: '2026-12-30-3', type: 'subjective', title: '데이터베이스 구축 - 주관식', question: '트랜잭션의 변경 내용을 데이터베이스에 영구히 반영하는 명령어를 영문 대문자로 쓰시오.', answer: 'COMMIT' },
  ],
  '2026-12-31': [
    { id: '2026-12-31-1', type: 'mcq', title: '프로그래밍 언어 활용 - 운영체제', question: '여러 프로세스가 서로 상대방이 가진 자원을 기다리며 무한히 대기하는 상태는?', options: ['스래싱(Thrashing)', '교착상태(Deadlock)', '기아상태(Starvation)', '경쟁상태(Race Condition)'], answer: '교착상태(Deadlock)' },
    { id: '2026-12-31-2', type: 'mcq', title: '데이터베이스 구축 - 정규화', question: '이행적 함수 종속을 제거하는 정규형은?', options: ['제1정규형', '제2정규형', '제3정규형', '보이스-코드 정규형'], answer: '제3정규형' },
    { id: '2026-12-31-3', type: 'subjective', title: '정보시스템 구축관리 - 주관식', question: '도메인 이름을 IP 주소로 변환해 주는 시스템의 약어를 영문 대문자로 쓰시오.', answer: 'DNS' },
  ],
  '2027-01-01': [
    { id: '2027-01-01-1', type: 'mcq', title: '소프트웨어 개발 - 테스트', question: '프로그램 내부 구조와 소스 코드를 보면서 테스트 케이스를 설계하는 기법은?', options: ['블랙박스 테스트', '화이트박스 테스트', '알파 테스트', '베타 테스트'], answer: '화이트박스 테스트' },
    { id: '2027-01-01-2', type: 'mcq', title: '프로그래밍 언어 활용 - 정렬', question: '평균 시간 복잡도가 O(n log n)이며 분할 정복 방식을 사용하는 정렬은?', options: ['버블 정렬', '삽입 정렬', '퀵 정렬', '선택 정렬'], answer: '퀵 정렬' },
    { id: '2027-01-01-3', type: 'subjective', title: '데이터베이스 구축 - 주관식', question: '두 테이블에서 조건에 맞는 행만 결합하는 조인을 무엇이라 하는가? (한글 4자, ○○조인)', answer: '내부조인' },
  ],
  '2027-01-02': [
    { id: '2027-01-02-1', type: 'mcq', title: '정보시스템 구축관리 - 보안', question: '공개키 암호 방식에서 암호화에 사용하는 키와 복호화에 사용하는 키의 관계로 옳은 것은?', options: ['둘 다 공개키', '둘 다 개인키', '암호화는 공개키, 복호화는 개인키', '암호화는 개인키, 복호화는 공개키만 가능'], answer: '암호화는 공개키, 복호화는 개인키' },
    { id: '2027-01-02-2', type: 'mcq', title: '데이터베이스 구축 - 인덱스', question: '데이터베이스 인덱스에 대한 설명으로 옳은 것은?', options: ['조회 속도는 항상 느려진다', '저장 공간을 전혀 사용하지 않는다', '검색 속도를 높일 수 있지만 삽입·삭제 시 추가 비용이 든다', '기본키가 있는 테이블에는 만들 수 없다'], answer: '검색 속도를 높일 수 있지만 삽입·삭제 시 추가 비용이 든다' },
    { id: '2027-01-02-3', type: 'subjective', title: '프로그래밍 언어 활용 - 주관식', question: '큐(Queue)의 삽입 연산과 삭제 연산을 가리키는 용어 중, 삽입 연산을 영문으로 쓰시오. (첫 글자 대문자)', answer: 'Enqueue' },
  ],
  '2027-01-03': [
    { id: '2027-01-03-1', type: 'mcq', title: '소프트웨어 개발 - 형상관리', question: '형상관리(Configuration Management)의 주요 활동으로 보기 어려운 것은?', options: ['버전 관리', '변경 통제', '형상 감사', '급여 정산'], answer: '급여 정산' },
    { id: '2027-01-03-2', type: 'mcq', title: '정보시스템 구축관리 - 네트워크', question: 'TCP에 대한 설명으로 옳은 것은?', options: ['비연결형 프로토콜이다', '신뢰성 있는 데이터 전송을 보장한다', 'UDP보다 헤더가 작다', '브로드캐스트 전용이다'], answer: '신뢰성 있는 데이터 전송을 보장한다' },
    { id: '2027-01-03-3', type: 'subjective', title: '데이터베이스 구축 - 주관식', question: '릴레이션에서 행(Row)을 가리키는 용어를 한글로 쓰시오. (2자)', answer: '튜플' },
  ],
  '2027-01-04': [
    { id: '2027-01-04-1', type: 'mcq', title: '프로그래밍 언어 활용 - 객체지향', question: '같은 이름의 메서드가 객체의 타입에 따라 다르게 동작하는 객체지향 특성은?', options: ['캡슐화', '상속', '다형성', '추상화'], answer: '다형성' },
    { id: '2027-01-04-2', type: 'mcq', title: '소프트웨어 개발 - 요구사항', question: '요구사항 명세의 품질 기준으로 보기 어려운 것은?', options: ['명확성', '완전성', '일관성', '모호성'], answer: '모호성' },
    { id: '2027-01-04-3', type: 'subjective', title: '정보시스템 구축관리 - 주관식', question: '웹 브라우저와 서버 사이에서 상태 정보를 유지하기 위해 클라이언트에 저장하는 작은 데이터를 무엇이라 하는가? (한글 2자)', answer: '쿠키' },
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

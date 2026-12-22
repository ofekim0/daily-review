---
title: web-storage
category: cs/browser
tags: [browser, sessionStorage, localStorage, state, reload, redirect]
status: 🔴
version: 공통
aliases: [sessionStorage, localStorage, 웹 스토리지, 세션 스토리지, 로컬 스토리지, 탭 저장소, 새로고침 상태 유지, 모듈 변수 수명]
created: 2026-12-22
updated: 2026-12-22
verified: false
---

# Web Storage (sessionStorage / localStorage)

## 한 줄 정의
브라우저가 출처(origin)별로 문자열을 보관해 주는 저장소. **sessionStorage는 탭이 닫힐 때까지**, **localStorage는 지울 때까지** 남는다.

## 핵심 원리
- 상태를 어디에 두느냐는 **"언제 사라져야 하는가"**로 고른다.

  | 두는 곳 | 화면 이동(클라이언트 라우팅) | 새로고침·외부 사이트 다녀옴 | 탭 닫기 | 다른 탭과 공유 |
  |---|---|---|---|---|
  | React state | 컴포넌트가 사라지면 없어짐 | 없어짐 | 없어짐 | ✕ |
  | 모듈 변수(메모리) | 유지 | 없어짐 | 없어짐 | ✕ |
  | sessionStorage | 유지 | **유지** | 없어짐 | ✕ |
  | localStorage | 유지 | 유지 | **유지** | ○ |

- **핵심은 "문서가 새로 로드되는가"**: 본인인증·결제처럼 페이지 전체가 외부로 이동했다 돌아오면 자바스크립트가 처음부터 다시 실행된다. state와 모듈 변수는 모두 초기값이 된다. PC는 팝업이라 페이지가 유지되고 모바일은 이동 방식이라 초기화되는 식으로, **기기마다 결과가 다를 수 있다.**
- **문자열만 저장된다**: 객체는 `JSON.stringify`로 넣고 `JSON.parse`로 꺼낸다.
- **예외가 날 수 있다**: 저장소가 막힌 환경이나 용량 초과에서는 접근·저장이 예외를 던진다. `try/catch`로 감싸고 실패했을 때의 동작을 정해 둔다.
- **서버에는 없다**: SSR 중에는 `window`가 없다. 첫 렌더에서 읽으면 서버 화면과 달라질 수도 있다(→ [[hydration]]).
- **탭 복제 주의**: `opener`가 있는 새 탭은 sessionStorage의 **복사본**으로 시작하고, 이후에는 서로 독립적이다.

## 예시
```ts
// "이미 접수했다"는 기록을 외부 인증창에 다녀와도 유지
const KEY = 'submitState';
type SubmitState = { orderId: string; done: boolean; locked: boolean };
let memory: SubmitState | null = null; // 저장소를 못 쓰는 환경 대비

export function read(orderId: string): SubmitState {
  const empty = { orderId, done: false, locked: false };
  if (memory?.orderId === orderId) return memory;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    // 다른 건의 기록이 섞이지 않게 식별자를 꼭 비교
    return saved?.orderId === orderId ? saved : empty;
  } catch {
    return empty;
  }
}

export function markDone(orderId: string) {
  // 성공하면 이전 잠금도 함께 푼다 — 안 그러면 오래된 잠금이 되살아난다
  memory = { orderId, done: true, locked: false };
  try { sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* 메모리로만 유지 */ }
}
```

## 자주 하는 실수 / 주의점
- **저장만 하고 지우는 시점을 안 정함**: 메모리에 있을 때는 새로고침하면 풀리던 잠금이, 저장소로 옮기면 계속 남는다. **저장 위치를 바꾸면 초기화 조건도 다시 설계해야 한다.**
- **읽는 시점에 키 재료가 없음**: 저장은 됐는데 첫 렌더에서 주소의 쿼리 값이 아직 비어 있어 못 읽는 경우가 있다(Next.js Pages Router의 정적 페이지에서 `router.query`는 처음에 비어 있고 `router.isReady` 뒤에 채워진다). `useState` 초기값은 한 번만 계산되므로 나중에 값이 채워져도 다시 읽지 않는다.
- **보안 판단의 근거로 사용**: 사용자가 개발자도구로 고칠 수 있다. 화면 안내용으로만 쓰고 실제 중복·권한 차단은 서버가 한다.
- **민감정보 저장**: 같은 출처에서 도는 스크립트는 모두 읽을 수 있어 XSS 한 번에 유출된다. 인증값·카드번호를 두지 않는다(→ [[sensitive-data-masking]], [[replay-attack]]).
- **PC에서만 테스트**: 팝업 방식은 문서가 유지되어 문제가 드러나지 않는다. 이동 방식 기기에서도 확인한다.

## 실무에서 마주친 맥락
- [[2026-12-22]] — 외부 본인인증에 다녀오면 메모리에 둔 접수 기록이 사라져 중복 접수될 수 있던 문제를 탭 저장소로 옮겨 처리. 성공 후에도 옛 잠금이 남는 문제를 추가로 발견

## 복습 질문
- 모듈 변수에 둔 값은 화면 이동과 새로고침에서 각각 어떻게 되나?
- 잠금 상태를 메모리에서 sessionStorage로 옮기면 어떤 부작용이 새로 생길 수 있나?
- 중복 접수를 sessionStorage 기록만으로 막으면 왜 부족한가?

## 공식 문서
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
- https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage

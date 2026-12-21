---
title: postmessage
category: cs/browser
tags: [browser, postMessage, window.opener, popup, iframe, cross-origin, security]
status: 🔴
version: 공통
aliases: [postMessage, window.postMessage, window.opener, 팝업 결과 전달, 콜백 HTML, 창 간 메시지, cross-document messaging, message 이벤트]
created: 2026-12-21
updated: 2026-12-21
verified: false
---

# postMessage (창 간 메시지 전달)

## 한 줄 정의
`window.postMessage`는 **서로 다른 창(팝업, iframe, 부모 창) 사이에 데이터를 안전하게 넘기는 브라우저 API**다. 보내는 쪽은 받을 출처(targetOrigin)를, 받는 쪽은 보낸 출처(`event.origin`)와 보낸 창(`event.source`)을 반드시 확인한다.

## 핵심 원리
- **창끼리의 관계**
  - `window.open()`으로 연 팝업에서 `window.opener` = 나를 연 창.
  - iframe 안에서 `window.parent` = 나를 품은 창.
  - 출처(scheme+host+port)가 다르면 서로의 DOM·변수에 접근할 수 없다(동일 출처 정책). postMessage는 이 벽을 넘는 **공식 통로**다.
- **외부 사이트 결과를 받아 오는 전형적인 흐름 ("콜백 HTML")**
  1. 내 화면이 팝업을 열고, 숨은 `<form target="팝업이름">`으로 외부 사이트에 POST한다.
  2. 사용자가 외부 화면에서 고르면, 외부 사이트가 **내 서버의 결과 주소(ret_url)** 로 결과를 보낸다.
  3. 내 서버는 결과를 담은 작은 HTML을 응답한다. 이 페이지는 이제 **내 출처**이므로 `window.opener.postMessage(결과, 내 출처)`로 원래 화면에 넘기고 창을 닫는다.
  4. 원래 화면은 `message` 이벤트로 받아 값을 채운다.
- **보내는 쪽**: `postMessage(data, targetOrigin)` — `'*'`를 쓰면 그 창이 어느 사이트로 이동해 있든 받아 버린다. 내 출처를 명시한다.
- **받는 쪽의 3중 확인**
  1. `event.origin === 기대 출처`
  2. `event.source === 내가 연 창(팝업 참조)` — 같은 출처의 다른 창이 보낸 메시지 배제
  3. `event.data`의 형태(type 필드, 값 타입) 검증 — 받은 값은 신뢰하지 않는다
- **data는 구조화 복제(structured clone)** 된다. 함수·DOM은 못 보내고, 객체는 복사본이 간다.

## 예시
```ts
// 1) 원래 화면 — 팝업을 열고 결과를 기다린다
const popupRef = { current: null as Window | null };

function openInquiry() {
  // 클릭 핸들러 안에서 바로 연다(사용자 동작 밖이면 팝업 차단)
  popupRef.current = window.open('', 'inquiry', 'width=900,height=700');
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = 'https://partner.example.com/inquiry';
  form.target = 'inquiry';
  // ...hidden input 추가 (ret_url = https://my.example.com/api/callback)
  document.body.appendChild(form);
  form.submit();
  form.remove();
}

window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin) return;
  if (event.source !== popupRef.current) return;
  if (event.data?.type !== 'INQUIRY_RESULT') return;
  applyResult(event.data.payload);
});
```
```html
<!-- 2) 내 서버 결과 주소가 응답하는 HTML (내 출처) -->
<script>
  var message = { type: 'INQUIRY_RESULT', payload: { grade: 'B8' } }; // 서버가 안전하게 직렬화해 넣은 값
  if (window.opener) {
    window.opener.postMessage(message, window.location.origin);
    window.close();
  } else if (window.parent !== window) {
    window.parent.postMessage(message, window.location.origin); // iframe 으로 띄운 경우
  }
</script>
```

## 자주 하는 실수 / 주의점
- **origin 검사 없이 받음**: 아무 사이트나 내 창에 메시지를 넣어 값을 조작할 수 있다.
- **targetOrigin `'*'`**: 팝업이 다른 사이트로 넘어간 뒤면 그 사이트가 결과를 받는다.
- **결과를 HTML에 그대로 끼워 넣음**: 외부가 보낸 값을 `<script>` 안에 문자열로 넣으면 XSS. JSON 직렬화 후 `<`, `</script>` 등을 이스케이프한다.
- **팝업이 외부 출처에 있을 때 접근**: `popup.document`는 외부 사이트로 이동한 뒤엔 예외가 난다(try/catch).
- **팝업 차단**: `await` 뒤에 `window.open`을 부르면 사용자 동작이 끊긴 것으로 보고 차단될 수 있다. 창을 먼저 열고 나중에 주소를 바꾸거나 폼을 보낸다.
- **opener가 끊기는 경우**: 외부 사이트가 `Cross-Origin-Opener-Policy`를 쓰거나 `noopener`로 열면 `window.opener`가 null이 된다. 모바일 웹뷰에서는 팝업 대신 iframe/parent 경로가 필요할 수 있다.

## 실무에서 마주친 맥락
- [[2026-12-17]] — 외부 요율조회 화면 결과를 견적 화면에 자동 입력하는 연동 설계 중 결과 수신 방식(ret_url, opener) 검토
- [[2026-12-21]] — 외부 화면 결과를 받는 콜백 라우트와 팝업(웹)·iframe(모바일) 수신 훅 구현, origin·source 검사 적용

## 복습 질문
- 외부 사이트가 결과를 내 서버 주소로 보내게 하는 이유는? 외부 페이지에서 바로 opener에 postMessage하면 무엇이 문제인가?
- 받는 쪽에서 `event.origin` 말고 `event.source`까지 확인하는 이유는?
- `await fetch(...)` 다음 줄에서 `window.open`을 부르면 어떤 일이 생길 수 있나?

## 공식 문서
- https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage
- https://developer.mozilla.org/en-US/docs/Web/API/Window/opener
- https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy

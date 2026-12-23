---
title: request-timeout
category: cs/network
tags: [network, http, timeout, nodejs, axios, fetch, keep-alive]
status: 🔴
version: 공통 (Node.js 예시 포함)
aliases: [요청 타임아웃, HTTP 타임아웃, 접속 타임아웃, connect timeout, 응답 타임아웃, AbortSignal.timeout, fetch 타임아웃, http.Agent, keepAlive]
created: 2026-12-23
updated: 2026-12-23
verified: false
---

# 요청 타임아웃 (Request Timeout)

## 한 줄 정의
상대 서버가 답하지 않을 때 **얼마나 기다리다 포기할지** 정한 시간. 접속을 기다리는 시간과 응답을 기다리는 시간은 서로 다르다.

## 핵심 원리
- **기다리는 단계가 나뉜다**

  | 단계 | 무엇을 기다리나 | 여기서 끊기면 |
  |---|---|---|
  | 접속 | 상대와 연결이 맺어지기 | 요청이 상대에게 가지 않음 |
  | 응답 시작 | 상대가 처리하고 첫 응답을 보내기 | **상대가 이미 처리했을 수도 있음** |
  | 본문 수신 | 나머지 데이터를 받기 | 위와 같음 |

- **라이브러리의 `timeout` 하나가 모든 단계를 뜻하지는 않는다**: 전체 시간을 재는 것도 있고, "데이터가 오가지 않은 시간"만 재는 것도 있다. 내부에서 쓰는 통신 모듈이 바뀌면 같은 숫자도 다르게 동작할 수 있다.
- **Node의 `http.Agent`**: 연결을 만들고 재사용(`keepAlive`)하는 관리자다. agent에도 자체 `timeout`이 있어서, 요청에 15초를 적어도 접속 단계는 agent 설정을 따를 수 있다.
- **타임아웃은 "실패"가 아니라 "결과를 모름"이다**: 신청·결제처럼 데이터를 바꾸는 요청은 상대가 처리를 마쳤을 수 있다. 무조건 다시 보내면 중복 접수가 된다. → [[race-condition]]
- **층마다 제한이 다르다**: 브라우저, 웹 서버, 우리 서버, 상대 서버 중 가장 짧은 것이 먼저 끊는다. 안쪽 호출의 제한을 바깥쪽보다 짧게 두어야 우리가 오류 응답을 만들 시간이 남는다.

## 예시
```ts
// fetch: 전체 시간을 제한
try {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
} catch (e) {
  if (e instanceof DOMException && e.name === 'TimeoutError') {
    // 결과를 모름 → 재전송하지 말고 상태 조회로 확인
  }
}

// axios(Node): 옵션 하나가 접속 대기 시간까지 바꾼 사례
import http from 'node:http';
await axios.post(url, body, {
  timeout: 15_000,
  maxRedirects: 0, // 리다이렉트 처리 모듈 대신 Node 기본 http를 쓰게 됨
  // agent를 지정하지 않으면 접속 단계에 Node 기본 agent의 더 짧은 시간이 적용될 수 있다
  httpAgent: new http.Agent({ keepAlive: true, timeout: 15_000 }),
});
```

확인하는 방법: 응답하지 않는 주소로 실제 호출해 몇 초 만에 끊기는지 잰다. 접속은 받지만 답하지 않는 서버로도 따로 재면 두 단계를 구분할 수 있다.

## 자주 하는 실수 / 주의점
- **타임아웃을 정하지 않음**: 상대가 멈추면 우리 요청도 쌓인다. axios의 기본값은 0(제한 없음)이다.
- **관계없어 보이는 옵션을 바꾸고 다시 재지 않음**: 리다이렉트·프록시·agent 옵션은 통신 모듈을 바꿀 수 있다. "기존과 동작이 같다"는 말은 직접 재 보고 확인한다.
- **요청마다 agent를 새로 만듦**: 연결을 재사용하지 못한다. 모듈 바깥에 한 번만 만든다.
- **접속 실패와 응답 지연을 같은 오류로 기록**: 원인을 찾을 수 없다. 오류 종류를 나눠 남긴다. → [[was]]

## 실무에서 마주친 맥락
- [[2026-12-23]] — 내부 서버 호출에 리다이렉트 차단 옵션을 넣은 뒤 접속 대기가 15초에서 5초로 줄어든 것을 독립 점검에서 발견, agent에 시간을 지정해 되돌리고 직접 재서 확인

## 복습 질문
- 접속 타임아웃과 응답 타임아웃 중 "상대가 이미 처리했을 수 있는" 쪽은?
- 신청 요청이 타임아웃됐을 때 바로 다시 보내면 왜 위험한가?
- `timeout: 15000`을 적었는데 5초 만에 끊겼다. 무엇을 의심하나?

## 공식 문서
- https://nodejs.org/api/http.html
- https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static
- https://axios-http.com/docs/req_config

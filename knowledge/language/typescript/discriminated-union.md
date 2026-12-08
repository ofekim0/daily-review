---
title: discriminated-union
category: language/typescript
tags: [typescript, union, narrowing, type-guard]
status: 🔴
version: TypeScript 4.x 이상 공통
aliases: [판별 유니온, 구별된 유니온, tagged union, 태그 유니온, 타입 좁히기, narrowing, in 연산자 좁히기, 타입 가드]
created: 2026-12-08
updated: 2026-12-08
verified: false
---

# 판별 유니온 (Discriminated Union)

## 한 줄 정의
여러 모양 중 하나인 값을 `A | B` 유니온 타입으로 표현하고, **공통 필드(판별자)나 특정 키의 존재**로 "지금 어떤 모양인지"를 TypeScript가 알아내게(좁히게) 하는 패턴.

## 핵심 원리
- 유니온 타입 값은 그대로는 **모든 경우에 공통인 필드만** 쓸 수 있다.
- `if`/`switch`로 어떤 경우인지 확인하면, 그 블록 안에서는 TypeScript가 타입을 좁혀 준다(narrowing).
- 좁히는 방법:
  1. **판별자 필드**: 모든 경우에 같은 이름의 리터럴 필드(`kind: 'ok' | 'error'`)를 둔다. 가장 명확하다.
  2. **`in` 연산자**: `'token' in x`처럼 특정 키가 있는지로 구분한다. 판별자 필드가 없을 때 쓴다.
  3. **사용자 정의 타입 가드**: `(x): x is Foo => ...` 형태 함수. 함수가 `true`면 그 타입이라고 **개발자가 약속**하는 것이라, 함수 내용이 틀려도 컴파일러는 모른다.
- `switch`의 `default`에서 `const _: never = x`로 받으면, 새 경우를 추가했는데 처리를 빠뜨렸을 때 컴파일 에러가 난다(완전성 검사).

## 예시
```ts
// 판별자(kind)로 성공/실패를 구분
type Result =
  | { kind: 'ok'; value: string }
  | { kind: 'error'; message: string };

function show(r: Result) {
  if (r.kind === 'error') {
    alert(r.message);     // 여기서 r은 { kind: 'error'; message }
    return;
  }
  console.log(r.value);   // 여기서 r은 { kind: 'ok'; value }
}

// 판별자 없이 키 존재로 구분
type Target = { token: string } | { id: string; subId: string };

const toQuery = (t: Target) =>
  'token' in t ? `t=${encodeURIComponent(t.token)}` : `id=${t.id}&sub=${t.subId}`;

// 완전성 검사
function label(r: Result) {
  switch (r.kind) {
    case 'ok': return '성공';
    case 'error': return '실패';
    default: {
      const _exhaustive: never = r; // 경우가 추가되면 여기서 컴파일 에러
      return _exhaustive;
    }
  }
}
```

## 자주 하는 실수 / 주의점
- **사용자 정의 타입 가드를 과신**: `isFoo(x): x is Foo`의 본문이 실제 조건과 다르면 타입은 맞는데 런타임은 틀린다. 리뷰할 때는 반환 타입이 아니라 **함수 본문 조건**을 봐야 한다.
- **`in` 좁히기의 함정**: 다른 경우에도 그 키가 선택적(`token?: string`)으로 있으면 `'token' in x`로는 구분되지 않는다. 키가 "있다/없다"가 경우마다 확실히 갈릴 때만 쓴다.
- **선택 필드로 대충 합치기**: `{ token?: string; id?: string }`처럼 만들면 "둘 다 없음", "둘 다 있음" 같은 불가능한 상태가 타입상 허용된다. 경우가 나뉘면 유니온으로 나누는 편이 안전하다.
- **필수였던 필드를 선택(`?`)으로 바꾸는 변경**: 한 경우를 위해 `t: string`을 `t?: string`으로 바꾸면, 다른 모든 호출부에서 값을 빠뜨려도 컴파일러가 더 이상 잡아 주지 않는다. 임시 변경이면 되돌릴 시점을 기록한다.

## 실무에서 마주친 맥락
- [[2026-12-08]] — API 응답을 "토큰 링크 / 예전 형식 링크 / 오류" 세 경우로 나누는 순수 함수를 리뷰

## 복습 질문
- `kind` 같은 판별자 필드가 있으면 `in` 연산자보다 무엇이 좋은가?
- `isX(v): v is X` 타입 가드를 리뷰할 때 반드시 확인해야 하는 것은?
- `switch` 문에서 새 경우를 빠뜨렸을 때 컴파일 에러가 나게 하려면 어떻게 하나?

## 공식 문서
- https://www.typescriptlang.org/docs/handbook/2/narrowing.html

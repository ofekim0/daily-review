---
title: prerendering
category: framework/nextjs
tags: [nextjs, rendering, static, cache, ssg, isr]
status: 🔴
version: Next.js App Router (13+). cacheLife·use cache는 15 이후 / 16
aliases: [사전 렌더링, 정적 렌더링, static rendering, SSG, ISR, 정적 셸, static shell, 빌드 타임 렌더링]
created: 2026-12-11
updated: 2026-12-11
verified: false
---

# 사전 렌더링 (Prerendering)

## 한 줄 정의
요청이 오기 **전에**(빌드 때 또는 캐시를 다시 만들 때) 페이지의 HTML을 미리 만들어 두고, 사용자가 열면 그 HTML을 그대로 내주는 방식.

## 핵심 원리
- "사용자가 페이지를 연 순간"과 "서버 컴포넌트가 실행된 순간"은 **다를 수 있다.**
  - 동적 렌더링: 요청마다 서버 컴포넌트가 실행된다 → 두 순간이 같다.
  - 사전 렌더링: 빌드 때(또는 재검증 때) 한 번 실행되고 결과 HTML을 저장한다 → 사용자가 여는 시점에는 **서버 코드가 다시 돌지 않는다.**
- 그래서 사전 렌더링된 페이지의 서버 코드에서 `new Date()`를 부르면 "만든 날의 날짜"가 HTML에 박힌다. 다음 재생성 전까지 모든 사용자가 그 날짜를 본다.
- HTML이 다시 만들어지는 때
  - 다시 배포(빌드)할 때
  - 시간 기반 재검증(`revalidate`, `cacheLife('hours')` 등)이 만료된 뒤 요청이 왔을 때
  - 태그·경로 무효화(`revalidateTag`, `revalidatePath`)를 호출했을 때
- Next.js는 기본적으로 **가능하면 사전 렌더링**한다. `cookies()`, `headers()`, `searchParams` 같은 요청별 정보를 읽으면 그 부분이 동적으로 바뀐다. `next build` 출력에서 `○`(정적)·`ƒ`(동적)로 확인할 수 있다.
- **정적 셸 + 클라이언트 개인화**: 모두에게 같은 부분은 사전 렌더링하고, 사용자·시각마다 다른 부분(로그인 표시, 오늘 날짜)은 브라우저에서 채운다. 서버에서 세션을 읽으면 페이지 전체가 동적이 되어 사전 렌더링의 이점이 사라지기 때문이다.

## 예시
```tsx
// app/page.tsx — 요청별 정보를 읽지 않으므로 사전 렌더링된다(○)
export default async function Home() {
  const posts = await getRecentPosts();   // 빌드·재검증 때 한 번 실행
  const today = new Date().toISOString(); // ❌ 만든 시점의 날짜가 굳는다
  return <PostList posts={posts} today={today} />;
}

// ✅ 시각에 따라 달라지는 값은 브라우저에서 구한다
'use client';
function PostList({ posts }: { posts: Post[] }) {
  const today = useToday(); // 서버(사전 렌더링)에서는 null → 자리표시
  if (today === null) return <Skeleton />;
  return posts.map((p) => <Card key={p.id} post={p} expired={p.deadline < today} />);
}
```

## 자주 하는 실수 / 주의점
- **"페이지를 열면 서버가 렌더한다"고 가정한다**: 사전 렌더링 페이지에서는 틀린 가정이다. 날짜·시각·난수·로그인 상태처럼 "보는 순간"에 따라 달라야 하는 값은 서버 컴포넌트에서 구하지 않는다.
- **개발 서버에서는 안 보인다**: `next dev`는 요청마다 렌더하므로 문제가 드러나지 않는다. `next build && next start`로 확인해야 한다.
- **해결하려고 페이지 전체를 동적으로 바꾼다**: 날짜 하나 때문에 `dynamic = 'force-dynamic'`을 걸면 모든 요청이 서버를 거친다. 달라지는 부분만 클라이언트로 떼는 편이 보통 낫다.
- **브라우저에서 렌더 중에 바로 날짜를 구한다**: 서버 HTML과 첫 렌더 결과가 달라 [[hydration]] 불일치가 난다.

## 실무에서 마주친 맥락
- [[2026-12-11]] — 사전 렌더링되는 홈에서 공고 마감 여부를 판정하려고 오늘 날짜가 필요해, 날짜를 브라우저에서만 구하도록 바꾸는 중
- [[2026-12-11]] — 헤더의 로그인 표시를 서버 세션 대신 브라우저에서 읽어 정적 셸을 유지

## 복습 질문
- 사전 렌더링된 페이지의 서버 컴포넌트에서 `new Date()`를 쓰면 사용자는 어떤 날짜를 보게 되나? 그 값은 언제 바뀌나?
- 개발 서버에서는 멀쩡한데 배포 후에만 날짜가 틀리는 이유는?
- 서버에서 쿠키(세션)를 읽는 순간 페이지 렌더링 방식이 어떻게 바뀌고, 그게 왜 손해인가?

## 공식 문서
- https://nextjs.org/docs/app/getting-started
- https://nextjs.org/docs/app/api-reference/functions

# 공구공구 프론트엔드 작업 지침

이 파일과 `.agents/skills/`는 저장소에 포함된 개발 에이전트 작업 규칙이다. 사용자 공통 규칙이 제공되면 함께 적용한다.

## 현재 프로젝트

- Vue 3, TypeScript, Vite, npm, Node.js 24를 사용한다.
- 현재는 이메일 회원가입·로그인, 내 배송지·포인트·주문·주문 취소·가상 배송 조회, 운영자 신청·관리자 승인, 운영자 상품·이미지·공동구매·주문·알림 관리, 공개 공동구매 검색·상세·결제·마감 결과 화면이 있다. 기능별 화면과 모듈은 구현할 때 필요한 범위에서 만든다.
- 기능 구현 전 [백엔드 API 명세](https://github.com/Huiyeongkim/0909-rebuild-BE/blob/main/docs/group-buy-api.md), [도메인 명세](https://github.com/Huiyeongkim/0909-rebuild-BE/blob/main/docs/group-buy-domain.md), 관련 [ADR](https://github.com/Huiyeongkim/0909-rebuild-BE/tree/main/docs/adr)와 실제 백엔드 DTO를 확인한다.
- 다른 저장소의 화면 코드나 API를 복사하지 않는다.

## 작업 원칙

- 기능이나 구조를 실질적으로 변경하기 전에 구현 방향, 변경 범위와 제외 범위를 공유하고 승인을 받는다.
- 요청받지 않은 화면·기능·리팩토링과 선제적인 공통화를 추가하지 않는다.
- 화면, API 호출, 상태 관리의 책임을 분리하고 접근성·반응형·로딩·빈 화면·오류 상태를 확인한다.
- 주요 사용자 흐름과 복잡한 상태를 테스트한다. 실패한 테스트를 삭제하거나 비활성화해 통과시키지 않는다.
- 민감정보, API 키와 개인정보를 코드, 로그, 응답이나 커밋에 노출하지 않는다. `.env`는 커밋하지 않는다.
- 커밋 메시지는 `타입: 한국어 설명` 형식으로 작성한다. `main`, `dev`에 직접 커밋하거나 강제 푸시하지 않는다.

## 작업 스킬

- 프론트엔드 기능 구현: [frontend-feature](.agents/skills/frontend-feature/SKILL.md)
- 버그 수정: [bug-fix](.agents/skills/bug-fix/SKILL.md)
- 자체 점검·PR 리뷰: [code-review](.agents/skills/code-review/SKILL.md)
- CI 실패 분석: [ci-failure-analysis](.agents/skills/ci-failure-analysis/SKILL.md)

## 이슈와 PR

- 작업 성격에 따라 [기능·설계](.github/ISSUE_TEMPLATE/01-feature.md), [버그](.github/ISSUE_TEMPLATE/02-bug.md), [문서](.github/ISSUE_TEMPLATE/03-docs.md), [배포·인프라](.github/ISSUE_TEMPLATE/04-deployment.md) 이슈 템플릿으로 범위와 완료 조건을 기록하거나 기존 이슈를 확인한다.
- 이슈와 PR 제목은 `feat:`, `fix:`, `docs:`, `chore:` 중 작업에 맞는 접두어와 구체적인 한국어 결과로 쓴다. 이슈 번호는 제목 대신 PR 본문에 연결한다.
- 이슈와 PR 본문은 한국어로 작성한다. 코드 식별자, API 경로, 명령어와 오류 원문은 필요한 경우 그대로 적는다.
- `main` 기준 `feat/<이슈번호>-주제`, `fix/<이슈번호>-주제`, `docs/<이슈번호>-주제`, `chore/<이슈번호>-주제` 형식의 작업 브랜치를 만든다. `main`을 삭제하거나 어느 브랜치에도 강제 푸시하지 않는다.
- 변경과 검증 후 [PR 템플릿](.github/pull_request_template.md)에 이슈 연결, 관련 명세·ADR, 검증 결과를 적고 `main` 대상 Draft PR로 연다. CI와 리뷰가 끝나기 전에는 병합하지 않는다.

## 로컬 검증

- Node.js 24에서 `npm ci` 후 `npm run lint`, `npm run type-check`, `npm run test`, `npm run build`를 실행한다.
- API 개발 서버는 Vite의 `/api` 프록시를 통해 로컬 백엔드 `http://localhost:8080`에 연결한다. 인증 요청에는 세션 쿠키와 CSRF 토큰 규칙을 따른다.

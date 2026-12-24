# 공구공구 프론트엔드

Vue 3, TypeScript, Vite로 만든 공동구매 서비스 프론트엔드다. 회원가입·로그인, 내 배송지, 운영자 자격 신청·관리자 승인, 운영자 상품·이미지·공동구매 초안 관리와 공개 공동구매 검색·상세를 제공한다.

## 개발 환경

- Node.js 24 (`.nvmrc`)
- npm

## 로컬 실행

```sh
npm ci
cp .env.example .env
npm run dev
```

Vite 개발 서버의 `/api` 요청은 `http://localhost:8080`의 백엔드로 전달한다. `.env.example`의 `VITE_API_BASE_URL`은 브라우저 API 요청의 기본 경로다. 이 값은 브라우저에 노출되므로 비밀 값을 넣지 않는다.

회원가입 후 로그인하면 내 배송지에서 주소를 등록·수정·삭제하고 기본 배송지를 지정할 수 있다. 내 포인트에서 잔액과 적립 이력을 확인할 수 있다. 일반 회원은 운영자 자격을 신청하고 상태를 확인할 수 있다. 관리자는 신청 목록에서 대기 건을 승인한다. 승인된 회원은 다시 로그인해야 `OPERATOR` 역할이 적용되어 본인 상품·이미지를 관리할 수 있다. 첫 관리자 권한은 백엔드 안내에 따라 DB에서 설정한다.

누구나 공동구매 목록에서 제목으로 검색하고 상세·모집 현황을 볼 수 있다. 운영자는 대표 이미지가 있는 상품으로 공동구매 초안을 만들고 모집 기간에 공개할 수 있다. 공개 후에는 공동구매와 연결 상품을 수정할 수 없다. 주문·결제 등 아직 서버에 구현되지 않은 기능은 다음 단계에서 연결한다.

## 검증

```sh
npm run lint
npm run type-check
npm run test
npm run build
```

GitHub Actions는 `main` 대상 PR과 `main` 푸시에서 같은 검증을 실행하고 PR 제목 형식을 확인한다.

## 개발 작업 흐름

[AGENTS.md](AGENTS.md)에 브랜치·커밋·이슈·PR 규칙을 두고, `.agents/skills/`에 프론트 기능·버그 수정·리뷰·CI 분석 절차를 보관한다. 기능 개발은 이슈를 만든 뒤 `main`에서 작업 브랜치를 만들고, 검증 후 초안 PR을 열어 진행한다.

API와 비즈니스 규칙은 [백엔드 API 명세](https://github.com/Huiyeongkim/0909-rebuild-BE/blob/main/docs/group-buy-api.md)와 [도메인 명세](https://github.com/Huiyeongkim/0909-rebuild-BE/blob/main/docs/group-buy-domain.md)를 따른다.

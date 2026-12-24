# 공구공구 프론트엔드

Vue 3, TypeScript, Vite로 만든 공동구매 서비스 프론트엔드다. 회원가입·로그인, 내 배송지·포인트·주문, 운영자 자격 신청·관리자 승인, 운영자 상품·이미지·공동구매·주문 관리와 공개 공동구매 검색·상세·결제를 제공한다.

## 개발 환경

- Node.js 24 (`.nvmrc`)
- npm

## 로컬 실행

```sh
npm ci
cp .env.example .env
npm run dev
```

Vite 개발 서버의 `/api` 요청은 `http://localhost:8080`의 백엔드로 전달한다. `.env.example`의 `VITE_API_BASE_URL`은 브라우저 API 요청의 기본 경로다. Toss 테스트 결제를 사용할 때 `VITE_TOSS_CLIENT_KEY`에 `test_ck_`로 시작하는 API 개별 연동 클라이언트 키를 넣고 개발 서버를 재시작한다. 브라우저에 노출되는 설정이므로 시크릿 키는 넣지 않는다. 백엔드의 `TOSS_SECRET_KEY`에는 짝이 맞는 `test_sk_` 키를 로컬 `.env`로 주입한다.

회원가입 후 로그인하면 내 배송지에서 주소를 등록·수정·삭제하고 기본 배송지를 지정할 수 있다. 내 포인트에서 잔액과 적립 이력을 확인할 수 있다. 일반 회원은 운영자 자격을 신청하고 상태를 확인할 수 있다. 관리자는 신청 목록에서 대기 건을 승인한다. 승인된 회원은 다시 로그인해야 `OPERATOR` 역할이 적용되어 본인 상품·이미지를 관리할 수 있다. 첫 관리자 권한은 백엔드 안내에 따라 DB에서 설정한다.

누구나 공동구매 목록에서 제목으로 검색하고 상세·모집 현황을 볼 수 있다. 로그인 회원은 배송지·수량·포인트를 선택해 주문한다. 포인트 전액 결제는 즉시 완료되고, 나머지 금액이 있으면 Toss 테스트 결제창으로 이동한다. 결제 결과는 서버에서 확인하며 결제 대기 주문은 내 주문에서 다시 시도할 수 있다. 모집 중 주문은 내 주문에서 취소할 수 있다. Toss가 포함된 취소는 처리 중 상태를 거쳐 완료되며 포인트는 완료 후 복원된다. 운영자는 대표 이미지가 있는 상품으로 공동구매 초안을 만들고 모집 기간에 공개하며 본인 공동구매의 주문을 검색할 수 있다. 결제 완료·목표 수량 도달 알림은 운영 알림 목록에서 확인하고 읽음 처리할 수 있다. 공개 후에는 공동구매와 연결 상품을 수정할 수 없다.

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

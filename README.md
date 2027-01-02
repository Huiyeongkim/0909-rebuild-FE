# 공구공구 프론트엔드

Vue 3, TypeScript, Vite로 만든 공동구매 서비스 화면이다.

[사이트 열기](https://090909090909.vercel.app/)

## 서비스 화면

| 공동구매 상세 | 로그인 |
| --- | --- |
| ![공동구매 상세 화면](docs/images/service-detail.png) | ![로그인 화면](docs/images/service-login.png) |

## 주요 기능

- **방문자:** 공동구매 검색, 상세·모집 현황·마감 결과 조회
- **회원:** 회원가입·로그인, 배송지·포인트·주문 관리, 운영자 자격 신청, 공동구매 주문과 Toss 테스트 결제, 주문 취소·반품 요청
- **운영자:** 상품·이미지·공동구매·주문·알림 관리, 반품 처리
- **관리자:** 운영자 자격 신청 심사, 결제 복구 내역 조회

## 실행 전 준비

- Node.js 24 (`.nvmrc`)와 npm
- API를 사용할 때 실행 중인 [백엔드](https://github.com/Huiyeongkim/0909-rebuild-BE)

## 로컬 실행

```sh
npm ci
cp .env.example .env
npm run dev
```

개발 서버에서 `/api` 요청은 Vite 프록시를 거쳐 `http://localhost:8080`의 백엔드로 전달된다. 화면에서 로그인·주문 등을 확인하려면 백엔드를 먼저 실행한다.

## 환경 설정

설정 예시는 [`.env.example`](.env.example)에 있다. `.env`는 로컬에서만 사용한다.

| 변수 | 용도 |
| --- | --- |
| `VITE_API_BASE_URL` | 브라우저 API 요청의 기본 경로. 로컬 기본값은 `/api` |
| `VITE_TOSS_CLIENT_KEY` | Toss 테스트 결제를 사용할 때 입력하는 `test_ck_` 클라이언트 키 |

`VITE_` 변수는 브라우저에 노출된다. Toss 시크릿 키는 여기에 넣지 않고 백엔드의 `TOSS_SECRET_KEY`로 설정한다. 환경 변수를 바꾼 뒤에는 개발 서버를 다시 시작한다.

## 화면 주소

로그인 상태는 `GET /auth/me`로 확인하며 상품·신청 목록 오류와 분리한다. 인증 조회의 `401`만 비로그인으로 처리하고 서버·네트워크 오류에는 재시도를 제공한다. 프론트엔드 반영 전에 `/auth/me`를 지원하는 백엔드가 필요하다.

공동구매 목록은 `/`, 상세는 `/group-buys/{id}`에서 볼 수 있다. 로그인 후 주문·포인트·배송지는 각각 `/orders`, `/points`, `/addresses`다. 운영자 상품과 공동구매 목록은 `/operator/products`, `/operator/group-buys`에서 시작한다.

## 검증

```sh
npm run lint
npm run type-check
npm run test
npm run build
```

## 관련 문서

- [백엔드 API 명세](https://github.com/Huiyeongkim/0909-rebuild-BE/blob/main/docs/group-buy-api.md) · [도메인 명세](https://github.com/Huiyeongkim/0909-rebuild-BE/blob/main/docs/group-buy-domain.md)
- [개발·이슈·PR 작업 규칙](AGENTS.md)

## 일반 상품 바로 구매

일반 상품 목록(`/products`)·상세(`/products/:id`)에서 상품 하나의 수량을 선택해 기존 결제 패널로 구매한다. 내 주문은 일반 구매와 공동구매를 구분하며 결제 재시도·취소·반품은 공통 흐름을 사용한다. 운영자는 상품 상세에서 일반 판매가·남은 재고·판매 여부를 설정하고 `/operator/direct-orders`에서 일반 주문·반품·정산 예상 내역을 관리한다.

일반 구매와 모든 공동구매가 상품 재고를 공유한다. 상품 상세의 공통 재고 입력은 일반 판매가·판매 여부와 독립적이다. 공구 목표·최대 수량은 모집 조건으로 유지하고 공구 상세에 재고와 한도를 반영한 구매 가능 수량을 표시한다. 판매 시작 후 기본 상품 정보·이미지는 고정되며 판매가·재고·판매 여부만 변경할 수 있다. 장바구니·옵션·다상품 주문·부분 취소는 포함하지 않는다.

백엔드 일반 판매 API와 V19 마이그레이션이 필요하다. 기존 공구 응답의 호환성을 유지하지만 일반 주문은 groupBuyId가 null이므로 새 백엔드·프론트를 함께 배포한다. 로컬에서 기존 백엔드와 분리하려면 `API_PROXY_TARGET=http://localhost:8085 npm run dev -- --port 5175`로 프록시 대상을 변경할 수 있다. 기본 대상은 기존 localhost:8080이다.

공통 재고에는 백엔드 V20과 `/operator/products/{id}/inventory`가 필요하다. 일반 판매 설정 저장 시 재고 필드를 보내지 않아 이전 화면의 값으로 재고를 덮어쓰지 않는다.

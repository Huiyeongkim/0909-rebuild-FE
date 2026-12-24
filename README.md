# 공구공구 프론트엔드

Vue 3, TypeScript, Vite로 만든 공동구매 서비스 프론트엔드다. 현재는 기능 개발을 위한 기본 골격과 검증·작업 규칙을 제공한다. 상품 화면과 백엔드 연동은 후속 기능으로 추가한다.

## 개발 환경

- Node.js 24 (`.nvmrc`)
- npm

## 로컬 실행

```sh
npm ci
cp .env.example .env
npm run dev
```

Vite 개발 서버의 `/api` 요청은 `http://localhost:8080`의 백엔드로 전달한다. `.env.example`의 `VITE_API_BASE_URL`은 후속 API 연동에서 사용할 기본 경로다. 이 값은 브라우저에 노출되므로 비밀 값을 넣지 않는다.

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

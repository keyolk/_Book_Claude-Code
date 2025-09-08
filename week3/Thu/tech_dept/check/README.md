# 기술 부채 분석 데모 프로젝트

이 프로젝트는 기술 부채 분석 요청에 대한 최소한의 예제입니다.

## 실행 방법

```bash
# 의존성 설치
npm install

# 기술 부채 분석 실행
node analyze-tech-debt.js

# 서버 실행
npm start
```

## 포함된 기술 부채 예제

### 1. TODO/FIXME 주석
- `src/user-controller.js`: 8개의 TODO/FIXME 주석
- `app.js`: 2개의 TODO/FIXME 주석

### 2. Deprecated API 사용
- `src/legacy-utils.js`: 6가지 deprecated API 사용
  - `new Buffer()` → `Buffer.from()`
  - `crypto.createHash('md5')` → SHA-256
  - `fs.exists` → `fs.access`
  - `domain` module → `async_hooks`
  - `url.parse` → `new URL()`
  - `querystring` → `URLSearchParams`

### 3. 고복잡도 함수 (순환 복잡도 ≥15)
- `src/complex-processor.js`: `processComplexData` 함수 (복잡도 20)

### 4. 대용량 파일 (300줄 이상)
- `src/large-service.js`: 약 320줄

## 예상 분석 결과

분석 도구 실행 시 다음과 같은 결과가 나올 것입니다:

```
🔍 기술 부채 분석 결과
======================================================

📝 TODO/FIXME 주석: 10개
⚠️  Deprecated API 사용: 6개
🌀 고복잡도 함수: 1개
📄 대용량 파일: 1개

🎯 주요 문제점:
- 비즈니스 로직이 컨트롤러에 혼재
- 의존성 주입 패턴 미사용  
- 에러 핸들링 일관성 부족
```
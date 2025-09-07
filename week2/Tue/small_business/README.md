# 🏪 SmallBiz Manager

소상공인을 위한 통합 업무 관리 시스템

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

## 📋 프로젝트 개요

SmallBiz Manager는 소상공인들의 일상적인 업무를 효율적으로 관리할 수 있도록 도와주는 웹 애플리케이션입니다.

### 🎯 주요 기능

- **📊 통합 매출/재고 관리**: 일일 매출 기록, 재고 알림, 매출 분석
- **👥 고객 관리**: 고객 정보 관리, 단골고객 식별, 마케팅 알림  
- **📅 업무 일정 관리**: 캘린더 통합, 업무 배정, 알림 시스템
- **🎛️ 비즈니스 대시보드**: 핵심 지표 모니터링, 성과 추적

## 🛠️ 기술 스택

### Frontend
- **React 18** + **TypeScript** - 컴포넌트 기반 UI 개발
- **Material-UI (MUI)** - 일관된 디자인 시스템
- **Zustand** - 경량 상태 관리
- **React Query** - 서버 상태 관리 및 캐싱
- **Vite** - 빠른 개발 서버 및 빌드

### Backend
- **Node.js** + **Express** + **TypeScript** - RESTful API 서버
- **PostgreSQL** - 관계형 데이터베이스
- **Prisma ORM** - 타입 안전한 데이터베이스 접근
- **JWT** - 인증 및 권한 관리

### DevOps
- **GitHub Actions** - CI/CD 파이프라인
- **Docker** - 컨테이너화
- **Vercel** - 프론트엔드 배포
- **Railway/Render** - 백엔드 배포

## 🚀 빠른 시작

### 사전 요구사항

- Node.js (>= 18.0.0)
- npm (>= 8.0.0)
- PostgreSQL (>= 13)
- Git

### 1. 저장소 클론

```bash
git clone https://github.com/your-username/smallbiz-manager.git
cd smallbiz-manager
```

### 2. 자동 설정 (권장)

```bash
# 전체 환경 자동 설정
chmod +x setup.sh
./setup.sh

# 디렉터리 구조 생성
chmod +x create-structure.sh  
./create-structure.sh
```

### 3. 수동 설정

#### Frontend 설정

```bash
cd frontend
npm install
cp .env.example .env.local
# .env.local 파일 수정
npm run dev
```

#### Backend 설정

```bash
cd backend
npm install
cp .env.example .env
# .env 파일 수정 (데이터베이스 URL 등)
npm run db:push
npm run dev
```

### 4. Docker로 실행 (선택사항)

```bash
# 개발 환경 전체 실행
docker-compose up -d

# 특정 서비스만 실행
docker-compose up postgres redis
```

## 📁 프로젝트 구조

```
smallbiz-manager/
├── frontend/                 # React 프론트엔드
│   ├── src/
│   │   ├── components/      # 재사용 가능한 컴포넌트
│   │   ├── pages/          # 페이지 컴포넌트
│   │   ├── stores/         # Zustand 상태 관리
│   │   ├── services/       # API 서비스 레이어
│   │   ├── types/          # TypeScript 타입 정의
│   │   └── utils/          # 유틸리티 함수
│   └── package.json
├── backend/                  # Node.js 백엔드
│   ├── src/
│   │   ├── controllers/    # 요청 처리 로직
│   │   ├── middleware/     # 미들웨어 함수
│   │   ├── routes/         # API 라우트 정의
│   │   ├── services/       # 비즈니스 로직
│   │   ├── utils/          # 유틸리티 함수
│   │   └── types/          # TypeScript 타입 정의
│   ├── prisma/             # 데이터베이스 스키마
│   └── package.json
├── docs/                    # 프로젝트 문서
├── .github/                 # GitHub 워크플로우
└── docker-compose.yml       # Docker 설정
```

## 🔧 개발 가이드

### 코드 품질

```bash
# 코드 린팅
npm run lint

# 코드 포맷팅
npm run format

# 타입 체크
npm run type-check
```

### 테스팅

```bash
# 단위 테스트
npm run test

# 테스트 커버리지
npm run test:coverage

# 테스트 실행 (watch 모드)
npm run test:watch
```

### 데이터베이스 관리

```bash
# Prisma Studio 실행
npm run db:studio

# 마이그레이션 생성
npm run db:migrate

# 데이터베이스 초기화
npm run db:push

# 시드 데이터 실행
npm run db:seed
```

## 🚢 배포

### 프론트엔드 (Vercel)

1. [Vercel](https://vercel.com)에서 새 프로젝트 생성
2. GitHub 저장소 연결
3. 루트 디렉터리를 `frontend`로 설정
4. 환경 변수 설정:
   ```
   VITE_API_URL=https://your-backend-url.com/api
   ```

### 백엔드 (Railway/Render)

1. [Railway](https://railway.app) 또는 [Render](https://render.com)에서 새 서비스 생성
2. GitHub 저장소 연결
3. 루트 디렉터리를 `backend`으로 설정
4. 환경 변수 설정:
   ```
   DATABASE_URL=postgresql://...
   JWT_SECRET=your-secret-key
   CORS_ORIGIN=https://your-frontend-url.com
   ```

## 🤝 기여하기

1. Fork this repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### 개발 규칙

- **커밋 메시지**: [Conventional Commits](https://www.conventionalcommits.org/) 형식 사용
- **브랜치 명명**: `feature/`, `bugfix/`, `hotfix/` 접두사 사용
- **코드 리뷰**: 모든 PR은 최소 1명의 리뷰어 승인 필요

## 📝 API 문서

### 인증 엔드포인트

```http
POST /api/auth/login
POST /api/auth/register  
GET  /api/auth/profile
POST /api/auth/refresh
```

### 매출 관리 엔드포인트

```http
GET    /api/sales
POST   /api/sales
GET    /api/sales/:id
PUT    /api/sales/:id
DELETE /api/sales/:id
GET    /api/sales/stats
```

[전체 API 문서](./docs/API.md) 참고

## 🐛 트러블슈팅

### 자주 발생하는 문제들

#### 1. 데이터베이스 연결 오류

```bash
# PostgreSQL 서비스 상태 확인
sudo service postgresql status

# 데이터베이스 URL 확인
echo $DATABASE_URL
```

#### 2. 포트 충돌 오류

```bash
# 사용 중인 포트 확인
lsof -i :3000  # 프론트엔드
lsof -i :5000  # 백엔드

# 프로세스 종료
kill -9 <PID>
```

#### 3. 패키지 설치 오류

```bash
# npm 캐시 클리어
npm cache clean --force

# node_modules 재설치
rm -rf node_modules package-lock.json
npm install
```

#### 4. TypeScript 오류

```bash
# TypeScript 버전 확인
npx tsc --version

# 타입 정의 재생성
npm run db:generate  # Prisma 타입
```

## 📄 라이선스

이 프로젝트는 MIT 라이선스 하에 배포됩니다. 자세한 내용은 [LICENSE](LICENSE) 파일을 참고하세요.

## 👥 팀

- **개발자**: [Your Name](https://github.com/yourusername)
- **디자이너**: [Designer Name](https://github.com/designerusername)

## 📞 문의

프로젝트에 대한 질문이나 제안사항이 있으시면 다음으로 연락주세요:

- 이메일: contact@smallbiz-manager.com
- 이슈 트래커: [GitHub Issues](https://github.com/your-username/smallbiz-manager/issues)

---

⭐ 이 프로젝트가 도움이 되셨다면 스타를 눌러주세요!
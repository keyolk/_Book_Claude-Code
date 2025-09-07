#!/bin/bash

# SmallBiz Manager - 개발 환경 자동 세팅 스크립트
echo "🚀 SmallBiz Manager 개발 환경 세팅을 시작합니다..."

# 프로젝트 루트 디렉터리 생성
mkdir -p smallbiz-manager
cd smallbiz-manager

# Frontend 프로젝트 생성
echo "📦 Frontend 프로젝트 생성 중..."
npm create vite@latest frontend -- --template react-ts
cd frontend

# Frontend 패키지 설치
echo "📦 Frontend 패키지 설치 중..."
npm install

# 추가 패키지 설치
npm install @mui/material @emotion/react @emotion/styled
npm install @mui/icons-material @mui/x-date-pickers @mui/lab
npm install zustand @tanstack/react-query axios react-hook-form
npm install recharts react-router-dom
npm install @types/node

# 개발 도구 설치
npm install -D eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser
npm install -D prettier eslint-config-prettier eslint-plugin-prettier
npm install -D @vitejs/plugin-react vite-plugin-pwa
npm install -D husky lint-staged
npm install -D vitest @testing-library/react @testing-library/jest-dom

cd ..

# Backend 프로젝트 생성
echo "📦 Backend 프로젝트 생성 중..."
mkdir backend
cd backend
npm init -y

# Backend 패키지 설치
echo "📦 Backend 패키지 설치 중..."
npm install express typescript @types/express @types/node
npm install prisma @prisma/client
npm install jsonwebtoken @types/jsonwebtoken bcryptjs @types/bcryptjs
npm install cors @types/cors helmet express-rate-limit
npm install dotenv joi @types/joi
npm install nodemailer @types/nodemailer

# Backend 개발 도구 설치
npm install -D nodemon ts-node @types/jest jest ts-jest supertest @types/supertest
npm install -D eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser
npm install -D prettier eslint-config-prettier

cd ..

echo "✅ 프로젝트 초기화 완료!"
echo "📁 디렉터리 구조:"
tree -L 2
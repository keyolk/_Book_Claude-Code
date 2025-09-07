#!/bin/bash

echo "📁 디렉터리 구조 생성 중..."

# Frontend 디렉터리 구조
cd smallbiz-manager/frontend

mkdir -p src/{components,pages,stores,services,types,utils,hooks,test}
mkdir -p src/components/{common,layout,dashboard,sales,customers,inventory,tasks}
mkdir -p src/pages/{auth,dashboard,sales,customers,inventory,tasks,settings}
mkdir -p public/{icons,images}

# Backend 디렉터리 구조  
cd ../backend

mkdir -p src/{controllers,middleware,routes,services,utils,types,config}
mkdir -p prisma/{migrations,seed}
mkdir -p tests/{unit,integration,fixtures}
mkdir -p logs

echo "✅ 디렉터리 구조 생성 완료!"

echo "📊 전체 프로젝트 구조:"
echo "smallbiz-manager/"
echo "├── frontend/"
echo "│   ├── src/"
echo "│   │   ├── components/"
echo "│   │   │   ├── common/"
echo "│   │   │   ├── layout/"
echo "│   │   │   ├── dashboard/"
echo "│   │   │   ├── sales/"
echo "│   │   │   ├── customers/"
echo "│   │   │   ├── inventory/"
echo "│   │   │   └── tasks/"
echo "│   │   ├── pages/"
echo "│   │   │   ├── auth/"
echo "│   │   │   ├── dashboard/"
echo "│   │   │   ├── sales/"
echo "│   │   │   ├── customers/"
echo "│   │   │   ├── inventory/"
echo "│   │   │   ├── tasks/"
echo "│   │   │   └── settings/"
echo "│   │   ├── stores/"
echo "│   │   ├── services/"
echo "│   │   ├── types/"
echo "│   │   ├── utils/"
echo "│   │   ├── hooks/"
echo "│   │   └── test/"
echo "│   └── public/"
echo "└── backend/"
echo "    ├── src/"
echo "    │   ├── controllers/"
echo "    │   ├── middleware/"
echo "    │   ├── routes/"
echo "    │   ├── services/"
echo "    │   ├── utils/"
echo "    │   ├── types/"
echo "    │   └── config/"
echo "    ├── prisma/"
echo "    │   ├── migrations/"
echo "    │   └── seed/"
echo "    └── tests/"
echo "        ├── unit/"
echo "        ├── integration/"
echo "        └── fixtures/"
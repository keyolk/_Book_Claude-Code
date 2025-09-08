# 리팩토링 예제: 주문 계산기

이 예제는 리팩토링 전후의 코드를 비교하여 깨끗한 코드 원칙을 보여줍니다.

## 폴더 구조

```
refactoring/
├── before/          # 리팩토링 전 (나쁜 예시)
│   ├── orderCalculator.ts
│   └── example.ts
├── after/           # 리팩토링 후 (좋은 예시)
│   ├── orderCalculator.ts
│   └── example.ts
└── README.md
```

## Before (리팩토링 전) - 문제점

### 주요 문제점:
1. **타입 안전성 부족**: `any` 타입 사용, 런타임 에러 가능성
2. **매직 넘버**: 하드코딩된 값들 (0.1, 0.2, 100, 10 등)
3. **중첩된 조건문**: 복잡한 if-else 구조
4. **단일 책임 원칙 위반**: 하나의 함수가 너무 많은 일을 담당
5. **가독성 부족**: 코드 의도가 불분명

### 코드 냄새:
- Long Method (긴 메서드)
- Magic Numbers (매직 넘버)
- Primitive Obsession (원시 타입 집착)
- Long Parameter List (긴 매개변수 목록)

## After (리팩토링 후) - 개선사항

### 개선된 점들:
1. **타입 안전성**: TypeScript 인터페이스로 강타입 보장
2. **상수화**: 매직 넘버를 의미있는 상수로 변경
3. **메서드 분리**: 각각의 계산을 별도 메서드로 분리
4. **단일 책임 원칙**: 각 메서드가 하나의 책임만 담당
5. **가독성 향상**: 코드의 의도가 명확히 드러남

### 적용된 리팩토링 기법:
- Extract Method (메서드 추출)
- Replace Magic Number with Symbolic Constant (매직 넘버를 상수로 교체)
- Introduce Parameter Object (매개변수 객체 도입)
- Replace Nested Conditional with Guard Clauses (중첩 조건문을 보호 구문으로 교체)

## 비교 결과

| 항목 | Before | After |
|------|--------|--------|
| 타입 안전성 | ❌ 없음 | ✅ 강타입 |
| 유지보수성 | ❌ 어려움 | ✅ 쉬움 |
| 테스트 용이성 | ❌ 어려움 | ✅ 쉬움 |
| 코드 가독성 | ❌ 나쁨 | ✅ 좋음 |
| 확장성 | ❌ 제한적 | ✅ 우수 |

## 실행 방법

```bash
# Before 버전 실행
cd before && npx ts-node example.ts

# After 버전 실행  
cd after && npx ts-node example.ts
```
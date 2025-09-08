# API Documentation Example

TypeScript로 작성된 API 코드를 JSDoc 주석으로부터 완전한 API 문서를 생성하는 예제 프로젝트입니다.

## 🚀 주요 기능

- **완벽한 JSDoc 주석**: 모든 메서드, 클래스, 인터페이스에 상세한 문서화
- **TypeDoc 통합**: TypeScript 코드로부터 자동 문서 생성
- **다양한 예시**: 실제 사용 가능한 코드 예시 포함
- **에러 처리**: 각 메서드별 예외 상황과 에러 코드 설명
- **타입 안정성**: 완전한 TypeScript 타입 정의

## 📁 프로젝트 구조

```
src/api/
├── types.ts           # 공통 타입 정의
├── errors.ts          # 커스텀 에러 클래스들
├── payment.service.ts # 결제 서비스
├── user.service.ts    # 사용자 서비스
├── order.service.ts   # 주문 서비스
└── index.ts          # 메인 API 엔트리 포인트
```

## 🛠 설치 및 설정

1. 의존성 설치:
```bash
npm install
```

2. TypeScript 빌드:
```bash
npm run build
```

3. 문서 생성:
```bash
npm run docs
```

4. 문서 서버 실행:
```bash
npm run docs:serve
```

## 📖 API 문서 생성

### 자동 문서 생성
```bash
# 문서 생성
npm run docs

# 문서 생성 후 웹 서버 실행
npm run docs:build-and-serve

# 파일 변경 감지하여 자동 재생성
npm run docs:watch
```

### 문서 확인
생성된 문서는 `docs/` 디렉터리에서 확인할 수 있으며, 웹 브라우저에서 `http://localhost:8080`으로 접속하여 확인할 수 있습니다.

## 💡 사용 예시

### 기본 사용법

```typescript
import { ApiService } from './src/api';

const api = new ApiService();

// 사용자 생성
const user = await api.users.createUser({
  email: 'user@example.com',
  name: '김철수',
  password: 'SecurePass123!'
}, 'ADMIN001');

// 주문 생성
const order = await api.orders.createOrder({
  userId: user.userId,
  items: [
    { productId: 'PROD001', name: '스마트폰', quantity: 1, price: 800000 }
  ]
});

// 결제 처리
const payment = await api.payments.processPayment(order.orderId, {
  type: 'card',
  cardNumber: '4242424242424242',
  expiryMonth: 12,
  expiryYear: 2025,
  cvv: '123'
});
```

### 개별 서비스 사용

```typescript
import { PaymentService, UserService, OrderService } from './src/api';

// 결제 서비스만 사용
const paymentService = new PaymentService();
const result = await paymentService.processPayment('ORDER123', {
  type: 'card',
  cardNumber: '4242424242424242',
  expiryMonth: 12,
  expiryYear: 2025,
  cvv: '123'
});

if (result.success) {
  console.log('결제 성공:', result.transactionId);
}
```

## 🔧 개발 스크립트

- `npm run build` - TypeScript 컴파일
- `npm run docs` - TypeDoc 문서 생성
- `npm run docs:serve` - 문서 웹 서버 실행
- `npm run lint` - ESLint 코드 검사
- `npm run typecheck` - TypeScript 타입 검사
- `npm run test` - Jest 테스트 실행
- `npm run dev` - 개발 서버 실행

## 📚 API 서비스

### PaymentService
결제 처리, 환불, 결제 상태 조회 기능을 제공합니다.

**주요 메서드:**
- `processPayment()` - 결제 처리
- `refund()` - 환불 처리
- `getPaymentStatus()` - 결제 상태 조회

### UserService
사용자 생성, 조회, 수정, 삭제 기능을 제공합니다.

**주요 메서드:**
- `createUser()` - 사용자 생성
- `getUserById()` - 사용자 조회
- `updateUser()` - 사용자 정보 수정
- `getUsers()` - 사용자 목록 조회 (페이지네이션 지원)

### OrderService
주문 생성, 조회, 상태 관리 기능을 제공합니다.

**주요 메서드:**
- `createOrder()` - 주문 생성
- `getOrderById()` - 주문 조회
- `updateOrderStatus()` - 주문 상태 변경
- `getOrderStatistics()` - 주문 통계 조회

## 🚨 에러 처리

모든 서비스는 다음과 같은 커스텀 에러를 사용합니다:

- `PaymentFailedError` - 결제 실패
- `InvalidOrderError` - 유효하지 않은 주문
- `UserNotFoundError` - 사용자를 찾을 수 없음
- `UnauthorizedError` - 권한 없음
- `ValidationError` - 유효성 검증 실패

```typescript
try {
  const result = await paymentService.processPayment(orderId, paymentMethod);
} catch (error) {
  if (error instanceof PaymentFailedError) {
    console.error('결제 실패:', error.message);
  } else if (error instanceof InvalidOrderError) {
    console.error('유효하지 않은 주문:', error.message);
  }
}
```

## 📝 JSDoc 주석 가이드

이 프로젝트의 모든 코드는 다음 JSDoc 표준을 따릅니다:

```typescript
/**
 * 메서드 설명
 * 
 * 상세한 설명과 동작 방식을 설명합니다.
 * 
 * @param paramName - 매개변수 설명
 * @returns 반환값 설명
 * 
 * @throws {ErrorClass} 에러 발생 조건
 * 
 * @example
 * ```typescript
 * // 사용 예시 코드
 * const result = await service.method(params);
 * ```
 * 
 * @since 1.0.0
 */
```

## 🤝 기여하기

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 라이센스

이 프로젝트는 MIT 라이센스를 따릅니다. 자세한 내용은 `LICENSE` 파일을 참조하세요.
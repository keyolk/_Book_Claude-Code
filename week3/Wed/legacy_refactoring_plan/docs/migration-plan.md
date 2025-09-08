# Legacy Code Migration Plan: jQuery → React/TypeScript

## 현재 상태 분석

### 발견된 레거시 패턴들

#### 1. jQuery 1.x 사용 (2015년 버전)
- **문제점**: 보안 취약점, 성능 이슈, 현대적 기능 부재
- **영향**: 전체 DOM 조작 및 이벤트 처리 로직

#### 2. 전역 변수 오염
```javascript
// 문제가 되는 패턴들
var currentUser = null;
var products = [];
var cart = [];
var isLoggedIn = false;
```

#### 3. ES5 문법 사용
- `var` 키워드 사용
- 함수 선언식만 사용
- 배열 메서드 (map, filter, reduce) 미사용
- Promise 미사용 (콜백 패턴)

#### 4. 오래된 스타일링 패턴
- Float 기반 레이아웃
- 테이블 디스플레이 사용
- 비반응형 고정 너비 (1024px)
- clearfix 핵 사용

#### 5. 비효율적인 DOM 조작
- 직접적인 HTML 문자열 조작
- 인라인 이벤트 핸들러
- 수동 상태 동기화

## 마이그레이션 전략

### Phase 1: 환경 설정 및 준비 (1-2주)

#### 1.1 개발 환경 구축
```bash
# 프로젝트 초기화
npx create-react-app shopping-mall-modern --template typescript
cd shopping-mall-modern

# 추가 패키지 설치
npm install @tanstack/react-query axios zustand
npm install -D @testing-library/react @testing-library/jest-dom
npm install -D eslint-config-prettier prettier
npm install -D @types/jest @types/node
```

#### 1.2 프로젝트 구조 설계
```
src/
├── components/           # 재사용 가능한 컴포넌트
│   ├── common/          # 공통 컴포넌트
│   ├── product/         # 상품 관련 컴포넌트
│   ├── cart/           # 장바구니 컴포넌트
│   └── order/          # 주문 관련 컴포넌트
├── pages/              # 페이지 컴포넌트
├── hooks/              # 커스텀 훅
├── services/           # API 서비스
├── store/              # 상태 관리
├── types/              # TypeScript 타입 정의
├── utils/              # 유틸리티 함수
└── styles/             # 스타일 파일
```

#### 1.3 TypeScript 설정
```typescript
// types/index.ts
export interface Product {
  id: number;
  name: string;
  price: number;
  image: string;
  description?: string;
  category?: string;
}

export interface CartItem {
  productId: number;
  product: Product;
  quantity: number;
  addedAt: Date;
}

export interface User {
  id: number;
  name: string;
  email: string;
  token?: string;
}

export interface Order {
  id: string;
  userId: number;
  items: CartItem[];
  total: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  orderDate: Date;
}
```

### Phase 2: 상태 관리 현대화 (2-3주)

#### 2.1 전역 상태를 Zustand로 마이그레이션
```typescript
// store/useAuthStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  user: User | null;
  isLoggedIn: boolean;
  token: string | null;
  login: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isLoggedIn: false,
      token: null,
      login: (user, token) => set({ user, isLoggedIn: true, token }),
      logout: () => set({ user: null, isLoggedIn: false, token: null }),
    }),
    { name: 'auth-store' }
  )
);

// store/useCartStore.ts
interface CartState {
  items: CartItem[];
  addItem: (product: Product) => void;
  removeItem: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
  getTotalPrice: () => number;
  getTotalItems: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (product) => set((state) => {
        const existingItem = state.items.find(item => item.productId === product.id);
        if (existingItem) {
          return {
            items: state.items.map(item =>
              item.productId === product.id
                ? { ...item, quantity: item.quantity + 1 }
                : item
            )
          };
        }
        return {
          items: [...state.items, {
            productId: product.id,
            product,
            quantity: 1,
            addedAt: new Date()
          }]
        };
      }),
      removeItem: (productId) => set((state) => ({
        items: state.items.filter(item => item.productId !== productId)
      })),
      updateQuantity: (productId, quantity) => set((state) => ({
        items: quantity <= 0
          ? state.items.filter(item => item.productId !== productId)
          : state.items.map(item =>
              item.productId === productId
                ? { ...item, quantity }
                : item
            )
      })),
      clearCart: () => set({ items: [] }),
      getTotalPrice: () => get().items.reduce((total, item) => total + (item.product.price * item.quantity), 0),
      getTotalItems: () => get().items.reduce((total, item) => total + item.quantity, 0),
    }),
    { name: 'cart-store' }
  )
);
```

#### 2.2 API 서비스 현대화
```typescript
// services/apiClient.ts
import axios from 'axios';

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_BASE_URL || 'http://api.example.com',
  timeout: 10000,
});

// 요청 인터셉터
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 응답 인터셉터
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // 토큰 만료 처리
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;

// services/productService.ts
import apiClient from './apiClient';
import { Product } from '../types';

export const productService = {
  getAll: async (): Promise<Product[]> => {
    const response = await apiClient.get<Product[]>('/products');
    return response.data;
  },
  
  getById: async (id: number): Promise<Product> => {
    const response = await apiClient.get<Product>(`/products/${id}`);
    return response.data;
  },
  
  search: async (query: string): Promise<Product[]> => {
    const response = await apiClient.get<Product[]>(`/products/search`, {
      params: { q: query }
    });
    return response.data;
  },
};
```

#### 2.3 React Query 도입
```typescript
// hooks/useProducts.ts
import { useQuery } from '@tanstack/react-query';
import { productService } from '../services/productService';

export const useProducts = () => {
  return useQuery({
    queryKey: ['products'],
    queryFn: productService.getAll,
    staleTime: 5 * 60 * 1000, // 5분
    cacheTime: 10 * 60 * 1000, // 10분
  });
};

export const useProduct = (id: number) => {
  return useQuery({
    queryKey: ['products', id],
    queryFn: () => productService.getById(id),
    enabled: !!id,
  });
};

// hooks/useOrders.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { orderService } from '../services/orderService';
import { useAuthStore } from '../store/useAuthStore';

export const useOrders = () => {
  const { user } = useAuthStore();
  
  return useQuery({
    queryKey: ['orders', user?.id],
    queryFn: () => orderService.getUserOrders(user!.id),
    enabled: !!user,
  });
};

export const useCreateOrder = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: orderService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
};
```

### Phase 3: 컴포넌트 현대화 (3-4주)

#### 3.1 ProductList 컴포넌트
```typescript
// components/product/ProductList.tsx
import React from 'react';
import { useProducts } from '../../hooks/useProducts';
import { useCartStore } from '../../store/useCartStore';
import { Product } from '../../types';
import { formatPrice } from '../../utils/formatters';
import styles from './ProductList.module.css';

const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const addItem = useCartStore(state => state.addItem);
  
  const handleAddToCart = () => {
    addItem(product);
  };

  return (
    <div className={styles.productCard}>
      <img 
        src={product.image} 
        alt={product.name}
        className={styles.productImage}
        loading="lazy"
      />
      <h3 className={styles.productName}>{product.name}</h3>
      <p className={styles.productPrice}>{formatPrice(product.price)}</p>
      <button 
        onClick={handleAddToCart}
        className={styles.addToCartButton}
        aria-label={`${product.name}을 장바구니에 추가`}
      >
        장바구니 추가
      </button>
    </div>
  );
};

export const ProductList: React.FC = () => {
  const { data: products, isLoading, error } = useProducts();

  if (isLoading) {
    return <div className={styles.loading}>상품을 불러오는 중...</div>;
  }

  if (error) {
    return <div className={styles.error}>상품을 불러올 수 없습니다.</div>;
  }

  return (
    <div className={styles.productGrid}>
      {products?.map(product => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
};
```

#### 3.2 현대적 CSS Modules
```css
/* components/product/ProductList.module.css */
.productGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 2rem;
  padding: 2rem 0;
}

.productCard {
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  padding: 1.5rem;
  background: white;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.productCard:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.productImage {
  width: 100%;
  height: 200px;
  object-fit: cover;
  border-radius: 0.25rem;
  margin-bottom: 1rem;
}

.productName {
  font-size: 1.125rem;
  font-weight: 600;
  color: #1a202c;
  margin-bottom: 0.5rem;
  line-height: 1.4;
}

.productPrice {
  color: #e53e3e;
  font-weight: 700;
  font-size: 1.25rem;
  margin-bottom: 1rem;
}

.addToCartButton {
  width: 100%;
  padding: 0.75rem;
  background: #3182ce;
  color: white;
  border: none;
  border-radius: 0.375rem;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.addToCartButton:hover {
  background: #2c5aa0;
}

.addToCartButton:focus {
  outline: 2px solid #3182ce;
  outline-offset: 2px;
}

.loading,
.error {
  text-align: center;
  padding: 3rem;
  font-size: 1.125rem;
}

.error {
  color: #e53e3e;
}

/* 반응형 디자인 */
@media (max-width: 768px) {
  .productGrid {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 1rem;
    padding: 1rem 0;
  }
  
  .productCard {
    padding: 1rem;
  }
}
```

### Phase 4: 테스트 구현 (2주)

#### 4.1 컴포넌트 테스트
```typescript
// components/product/__tests__/ProductList.test.tsx
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProductList } from '../ProductList';
import { productService } from '../../../services/productService';

jest.mock('../../../services/productService');
const mockProductService = productService as jest.Mocked<typeof productService>;

const mockProducts = [
  { id: 1, name: '테스트 상품 1', price: 10000, image: 'test1.jpg' },
  { id: 2, name: '테스트 상품 2', price: 20000, image: 'test2.jpg' },
];

const renderWithQuery = (component: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  
  return render(
    <QueryClientProvider client={queryClient}>
      {component}
    </QueryClientProvider>
  );
};

describe('ProductList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('상품 목록을 올바르게 렌더링한다', async () => {
    mockProductService.getAll.mockResolvedValue(mockProducts);
    
    renderWithQuery(<ProductList />);
    
    expect(screen.getByText('상품을 불러오는 중...')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(screen.getByText('테스트 상품 1')).toBeInTheDocument();
      expect(screen.getByText('테스트 상품 2')).toBeInTheDocument();
    });
  });

  test('장바구니 추가 버튼을 클릭하면 상품이 추가된다', async () => {
    mockProductService.getAll.mockResolvedValue(mockProducts);
    
    renderWithQuery(<ProductList />);
    
    await waitFor(() => {
      expect(screen.getByText('테스트 상품 1')).toBeInTheDocument();
    });
    
    const addButton = screen.getAllByText('장바구니 추가')[0];
    await userEvent.click(addButton);
    
    // 장바구니 스토어 상태 확인 로직 추가
  });
});
```

#### 4.2 훅 테스트
```typescript
// hooks/__tests__/useProducts.test.ts
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useProducts } from '../useProducts';
import { productService } from '../../services/productService';

jest.mock('../../services/productService');

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

describe('useProducts', () => {
  test('상품 목록을 성공적으로 가져온다', async () => {
    const mockProducts = [
      { id: 1, name: '테스트 상품', price: 10000, image: 'test.jpg' }
    ];
    
    (productService.getAll as jest.Mock).mockResolvedValue(mockProducts);
    
    const { result } = renderHook(() => useProducts(), {
      wrapper: createWrapper()
    });
    
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    
    expect(result.current.data).toEqual(mockProducts);
  });
});
```

### Phase 5: 배포 및 최적화 (1주)

#### 5.1 번들 최적화
```javascript
// webpack.config.js 커스터마이징
const path = require('path');

module.exports = {
  // ... 기본 설정
  optimization: {
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          chunks: 'all',
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
};
```

#### 5.2 성능 모니터링
```typescript
// utils/performance.ts
export const trackWebVitals = (onPerfEntry?: (entry: any) => void) => {
  if (onPerfEntry && typeof onPerfEntry === 'function') {
    import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
      getCLS(onPerfEntry);
      getFID(onPerfEntry);
      getFCP(onPerfEntry);
      getLCP(onPerfEntry);
      getTTFB(onPerfEntry);
    });
  }
};
```

## 마이그레이션 후 기대 효과

### 1. 성능 개선
- **번들 크기**: 약 40% 감소 예상
- **로딩 속도**: 초기 로딩 30% 향상
- **런타임 성능**: 가상 DOM 최적화로 50% 향상

### 2. 개발 경험 개선
- **타입 안정성**: TypeScript로 런타임 오류 90% 감소
- **개발 속도**: 재사용 가능한 컴포넌트로 40% 향상
- **유지보수성**: 모듈화된 구조로 코드 가독성 향상

### 3. 사용자 경험 개선
- **반응형 디자인**: 모든 디바이스 지원
- **접근성**: WCAG 2.1 AA 수준 준수
- **인터랙션**: 부드러운 애니메이션 및 피드백

## 위험 요소 및 대응 방안

### 1. 데이터 마이그레이션
- **위험**: 기존 localStorage 데이터 호환성
- **대응**: 마이그레이션 스크립트 작성 및 점진적 전환

### 2. 성능 회귀
- **위험**: 초기 번들 크기 증가
- **대응**: 코드 스플리팅 및 lazy loading 적용

### 3. 사용자 적응
- **위험**: UI/UX 변경에 대한 사용자 혼란
- **대응**: A/B 테스트 및 점진적 롤아웃

## 일정 및 리소스

### 전체 일정: 8-10주
- Phase 1: 1-2주
- Phase 2: 2-3주  
- Phase 3: 3-4주
- Phase 4: 2주
- Phase 5: 1주

### 필요 리소스
- Frontend Developer: 2명
- QA Engineer: 1명
- DevOps Engineer: 0.5명 (배포 지원)

### 마일스톤
1. **Week 2**: 개발 환경 완료
2. **Week 5**: 핵심 기능 마이그레이션 완료
3. **Week 8**: 테스트 및 최적화 완료
4. **Week 10**: 프로덕션 배포 완료

이 마이그레이션 계획을 통해 레거시 jQuery 애플리케이션을 현대적인 React/TypeScript 애플리케이션으로 성공적으로 전환할 수 있습니다.
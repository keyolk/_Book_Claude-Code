/**
 * OrderService - 주문 관련 비즈니스 로직을 처리하는 서비스 클래스
 * 
 * 주요 기능:
 * - 주문 생성, 조회, 수정, 취소
 * - 주문 상태 관리
 * - 재고 확인 및 차감
 * - 결제 처리 연동
 * - 주문 유효성 검증
 */

class OrderService {
    constructor(paymentService, inventoryService, userService, notificationService) {
        this.paymentService = paymentService;
        this.inventoryService = inventoryService;
        this.userService = userService;
        this.notificationService = notificationService;
        
        // 주문 상태 상수
        this.ORDER_STATUS = {
            PENDING: 'pending',
            CONFIRMED: 'confirmed',
            PROCESSING: 'processing',
            SHIPPED: 'shipped',
            DELIVERED: 'delivered',
            CANCELLED: 'cancelled',
            REFUNDED: 'refunded'
        };
        
        // 결제 방법 상수
        this.PAYMENT_METHODS = {
            CREDIT_CARD: 'credit_card',
            DEBIT_CARD: 'debit_card',
            PAYPAL: 'paypal',
            BANK_TRANSFER: 'bank_transfer',
            CASH_ON_DELIVERY: 'cash_on_delivery'
        };
        
        // 주문 임시 저장소 (실제로는 데이터베이스 연동)
        this.orders = new Map();
        this.orderIdCounter = 1000;
    }

    /**
     * 새로운 주문을 생성합니다.
     * 
     * @param {Object} orderData - 주문 정보
     * @param {number} orderData.userId - 사용자 ID
     * @param {Array} orderData.items - 주문 상품 목록
     * @param {string} orderData.paymentMethod - 결제 방법
     * @param {Object} orderData.shippingAddress - 배송 주소
     * @param {Object} orderData.billingAddress - 청구 주소
     * @param {string} orderData.couponCode - 쿠폰 코드 (선택사항)
     * @returns {Promise<Object>} 생성된 주문 정보
     * @throws {Error} 주문 생성 실패 시 에러
     */
    async createOrder(orderData) {
        try {
            // 1. 입력 데이터 유효성 검증
            this.validateOrderData(orderData);
            
            // 2. 사용자 정보 확인
            const user = await this.userService.getUserById(orderData.userId);
            if (!user) {
                throw new Error('사용자를 찾을 수 없습니다.');
            }
            
            // 3. 상품 재고 확인
            await this.checkInventoryAvailability(orderData.items);
            
            // 4. 주문 금액 계산
            const orderCalculation = await this.calculateOrderTotal(orderData);
            
            // 5. 쿠폰 할인 적용
            if (orderData.couponCode) {
                orderCalculation.discount = await this.applyCouponDiscount(orderData.couponCode, orderCalculation.subtotal);
                orderCalculation.total = orderCalculation.subtotal - orderCalculation.discount;
            }
            
            // 6. 주문 객체 생성
            const order = this.createOrderObject(orderData, orderCalculation, user);
            
            // 7. 재고 차감 (임시 예약)
            await this.reserveInventory(orderData.items, order.id);
            
            try {
                // 8. 결제 처리
                const paymentResult = await this.processPayment(order, orderData.paymentMethod);
                
                if (paymentResult.success) {
                    // 9. 주문 확정
                    order.status = this.ORDER_STATUS.CONFIRMED;
                    order.paymentId = paymentResult.paymentId;
                    order.confirmedAt = new Date();
                    
                    // 10. 재고 차감 확정
                    await this.confirmInventoryReservation(order.id);
                    
                    // 11. 주문 저장
                    this.orders.set(order.id, order);
                    
                    // 12. 알림 발송
                    await this.sendOrderConfirmationNotification(order);
                    
                    return order;
                } else {
                    // 결제 실패 시 재고 예약 취소
                    await this.cancelInventoryReservation(order.id);
                    throw new Error(`결제 실패: ${paymentResult.error}`);
                }
            } catch (paymentError) {
                // 결제 처리 중 오류 발생 시 재고 예약 취소
                await this.cancelInventoryReservation(order.id);
                throw paymentError;
            }
            
        } catch (error) {
            console.error('주문 생성 실패:', error);
            throw new Error(`주문 생성에 실패했습니다: ${error.message}`);
        }
    }
    
    /**
     * 주문 ID로 주문 정보를 조회합니다.
     * 
     * @param {string} orderId - 주문 ID
     * @param {number} userId - 사용자 ID (권한 확인용)
     * @returns {Promise<Object|null>} 주문 정보 또는 null
     */
    async getOrderById(orderId, userId) {
        try {
            const order = this.orders.get(orderId);
            
            if (!order) {
                return null;
            }
            
            // 사용자 권한 확인
            if (order.userId !== userId) {
                throw new Error('주문에 대한 접근 권한이 없습니다.');
            }
            
            return order;
        } catch (error) {
            console.error('주문 조회 실패:', error);
            throw error;
        }
    }
    
    /**
     * 사용자의 주문 목록을 조회합니다.
     * 
     * @param {number} userId - 사용자 ID
     * @param {Object} options - 조회 옵션
     * @param {number} options.page - 페이지 번호 (기본값: 1)
     * @param {number} options.limit - 페이지당 항목 수 (기본값: 10)
     * @param {string} options.status - 주문 상태 필터
     * @param {Date} options.startDate - 시작 날짜
     * @param {Date} options.endDate - 종료 날짜
     * @returns {Promise<Object>} 주문 목록과 페이징 정보
     */
    async getUserOrders(userId, options = {}) {
        try {
            const { page = 1, limit = 10, status, startDate, endDate } = options;
            
            // 사용자 주문 필터링
            let userOrders = Array.from(this.orders.values())
                .filter(order => order.userId === userId);
            
            // 상태 필터 적용
            if (status) {
                userOrders = userOrders.filter(order => order.status === status);
            }
            
            // 날짜 범위 필터 적용
            if (startDate) {
                userOrders = userOrders.filter(order => new Date(order.createdAt) >= startDate);
            }
            
            if (endDate) {
                userOrders = userOrders.filter(order => new Date(order.createdAt) <= endDate);
            }
            
            // 날짜 순으로 정렬 (최신 순)
            userOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            
            // 페이징 처리
            const total = userOrders.length;
            const offset = (page - 1) * limit;
            const paginatedOrders = userOrders.slice(offset, offset + limit);
            
            return {
                orders: paginatedOrders,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                    hasNext: offset + limit < total,
                    hasPrev: page > 1
                }
            };
        } catch (error) {
            console.error('사용자 주문 목록 조회 실패:', error);
            throw error;
        }
    }
    
    /**
     * 주문 상태를 업데이트합니다.
     * 
     * @param {string} orderId - 주문 ID
     * @param {string} newStatus - 새로운 상태
     * @param {Object} metadata - 상태 변경 관련 추가 정보
     * @returns {Promise<Object>} 업데이트된 주문 정보
     */
    async updateOrderStatus(orderId, newStatus, metadata = {}) {
        try {
            const order = this.orders.get(orderId);
            
            if (!order) {
                throw new Error('주문을 찾을 수 없습니다.');
            }
            
            // 상태 변경 유효성 검증
            this.validateStatusTransition(order.status, newStatus);
            
            const previousStatus = order.status;
            order.status = newStatus;
            order.updatedAt = new Date();
            
            // 상태별 추가 처리
            await this.handleStatusChange(order, previousStatus, newStatus, metadata);
            
            // 주문 저장
            this.orders.set(orderId, order);
            
            // 상태 변경 알림 발송
            await this.sendStatusChangeNotification(order, previousStatus, newStatus);
            
            return order;
        } catch (error) {
            console.error('주문 상태 업데이트 실패:', error);
            throw error;
        }
    }
    
    /**
     * 주문을 취소합니다.
     * 
     * @param {string} orderId - 주문 ID
     * @param {number} userId - 사용자 ID
     * @param {string} reason - 취소 사유
     * @returns {Promise<Object>} 취소된 주문 정보
     */
    async cancelOrder(orderId, userId, reason) {
        try {
            const order = await this.getOrderById(orderId, userId);
            
            if (!order) {
                throw new Error('주문을 찾을 수 없습니다.');
            }
            
            // 취소 가능 상태 확인
            if (!this.isCancellable(order.status)) {
                throw new Error('현재 상태에서는 주문을 취소할 수 없습니다.');
            }
            
            // 결제 취소 처리
            if (order.paymentId) {
                const refundResult = await this.processRefund(order.paymentId, order.total);
                
                if (!refundResult.success) {
                    throw new Error(`환불 처리 실패: ${refundResult.error}`);
                }
                
                order.refundId = refundResult.refundId;
            }
            
            // 재고 복원
            await this.restoreInventory(order.items);
            
            // 주문 상태 변경
            order.status = this.ORDER_STATUS.CANCELLED;
            order.cancelledAt = new Date();
            order.cancellationReason = reason;
            order.updatedAt = new Date();
            
            // 주문 저장
            this.orders.set(orderId, order);
            
            // 취소 알림 발송
            await this.sendOrderCancellationNotification(order);
            
            return order;
        } catch (error) {
            console.error('주문 취소 실패:', error);
            throw error;
        }
    }
    
    /**
     * 주문 데이터의 유효성을 검증합니다.
     */
    validateOrderData(orderData) {
        if (!orderData.userId || typeof orderData.userId !== 'number') {
            throw new Error('유효한 사용자 ID가 필요합니다.');
        }
        
        if (!orderData.items || !Array.isArray(orderData.items) || orderData.items.length === 0) {
            throw new Error('주문 상품이 필요합니다.');
        }
        
        for (const item of orderData.items) {
            if (!item.productId || typeof item.productId !== 'number') {
                throw new Error('각 상품의 ID가 필요합니다.');
            }
            
            if (!item.quantity || typeof item.quantity !== 'number' || item.quantity <= 0) {
                throw new Error('각 상품의 수량은 1개 이상이어야 합니다.');
            }
            
            if (!item.price || typeof item.price !== 'number' || item.price <= 0) {
                throw new Error('각 상품의 가격이 필요합니다.');
            }
        }
        
        if (!orderData.paymentMethod || !this.PAYMENT_METHODS[orderData.paymentMethod.toUpperCase()]) {
            throw new Error('유효한 결제 방법이 필요합니다.');
        }
        
        if (!orderData.shippingAddress || !orderData.shippingAddress.address1) {
            throw new Error('배송 주소가 필요합니다.');
        }
    }
    
    /**
     * 상품 재고 가용성을 확인합니다.
     */
    async checkInventoryAvailability(items) {
        for (const item of items) {
            const available = await this.inventoryService.checkAvailability(item.productId, item.quantity);
            if (!available) {
                throw new Error(`상품 ID ${item.productId}의 재고가 부족합니다.`);
            }
        }
    }
    
    /**
     * 주문 총액을 계산합니다.
     */
    async calculateOrderTotal(orderData) {
        let subtotal = 0;
        
        for (const item of orderData.items) {
            subtotal += item.price * item.quantity;
        }
        
        // 세금 계산
        const taxRate = 0.1; // 10% VAT
        const tax = Math.round(subtotal * taxRate);
        
        // 배송비 계산
        const shippingCost = this.calculateShippingCost(subtotal, orderData.shippingAddress);
        
        const total = subtotal + tax + shippingCost;
        
        return {
            subtotal,
            tax,
            shippingCost,
            discount: 0,
            total
        };
    }
    
    /**
     * 배송비를 계산합니다.
     */
    calculateShippingCost(subtotal, shippingAddress) {
        // 5만원 이상 무료배송
        if (subtotal >= 50000) {
            return 0;
        }
        
        // 지역별 배송비 차등 적용
        const baseCost = 3000;
        const isRemoteArea = shippingAddress.isRemote || false;
        
        return isRemoteArea ? baseCost + 2000 : baseCost;
    }
    
    /**
     * 쿠폰 할인을 적용합니다.
     */
    async applyCouponDiscount(couponCode, subtotal) {
        // 실제로는 쿠폰 서비스와 연동
        const mockCoupons = {
            'SAVE10': { type: 'percentage', value: 10, minAmount: 10000 },
            'SAVE5000': { type: 'fixed', value: 5000, minAmount: 30000 }
        };
        
        const coupon = mockCoupons[couponCode];
        
        if (!coupon) {
            throw new Error('유효하지 않은 쿠폰 코드입니다.');
        }
        
        if (subtotal < coupon.minAmount) {
            throw new Error(`최소 주문 금액 ${coupon.minAmount}원 이상이어야 합니다.`);
        }
        
        if (coupon.type === 'percentage') {
            return Math.round(subtotal * coupon.value / 100);
        } else if (coupon.type === 'fixed') {
            return Math.min(coupon.value, subtotal);
        }
        
        return 0;
    }
    
    /**
     * 주문 객체를 생성합니다.
     */
    createOrderObject(orderData, orderCalculation, user) {
        const orderId = `ORDER-${Date.now()}-${this.orderIdCounter++}`;
        
        return {
            id: orderId,
            userId: orderData.userId,
            userName: user.name,
            userEmail: user.email,
            items: orderData.items,
            subtotal: orderCalculation.subtotal,
            tax: orderCalculation.tax,
            shippingCost: orderCalculation.shippingCost,
            discount: orderCalculation.discount,
            total: orderCalculation.total,
            paymentMethod: orderData.paymentMethod,
            shippingAddress: orderData.shippingAddress,
            billingAddress: orderData.billingAddress || orderData.shippingAddress,
            couponCode: orderData.couponCode || null,
            status: this.ORDER_STATUS.PENDING,
            createdAt: new Date(),
            updatedAt: new Date(),
            paymentId: null,
            refundId: null,
            confirmedAt: null,
            shippedAt: null,
            deliveredAt: null,
            cancelledAt: null,
            cancellationReason: null
        };
    }
    
    /**
     * 재고를 임시 예약합니다.
     */
    async reserveInventory(items, orderId) {
        for (const item of items) {
            await this.inventoryService.reserve(item.productId, item.quantity, orderId);
        }
    }
    
    /**
     * 재고 예약을 확정합니다.
     */
    async confirmInventoryReservation(orderId) {
        await this.inventoryService.confirmReservation(orderId);
    }
    
    /**
     * 재고 예약을 취소합니다.
     */
    async cancelInventoryReservation(orderId) {
        await this.inventoryService.cancelReservation(orderId);
    }
    
    /**
     * 재고를 복원합니다.
     */
    async restoreInventory(items) {
        for (const item of items) {
            await this.inventoryService.restore(item.productId, item.quantity);
        }
    }
    
    /**
     * 결제를 처리합니다.
     */
    async processPayment(order, paymentMethod) {
        return await this.paymentService.processPayment({
            amount: order.total,
            currency: 'KRW',
            paymentMethod: paymentMethod,
            orderId: order.id,
            customerInfo: {
                id: order.userId,
                name: order.userName,
                email: order.userEmail
            }
        });
    }
    
    /**
     * 환불을 처리합니다.
     */
    async processRefund(paymentId, amount) {
        return await this.paymentService.processRefund(paymentId, amount);
    }
    
    /**
     * 상태 전환의 유효성을 검증합니다.
     */
    validateStatusTransition(currentStatus, newStatus) {
        const allowedTransitions = {
            [this.ORDER_STATUS.PENDING]: [this.ORDER_STATUS.CONFIRMED, this.ORDER_STATUS.CANCELLED],
            [this.ORDER_STATUS.CONFIRMED]: [this.ORDER_STATUS.PROCESSING, this.ORDER_STATUS.CANCELLED],
            [this.ORDER_STATUS.PROCESSING]: [this.ORDER_STATUS.SHIPPED, this.ORDER_STATUS.CANCELLED],
            [this.ORDER_STATUS.SHIPPED]: [this.ORDER_STATUS.DELIVERED],
            [this.ORDER_STATUS.DELIVERED]: [this.ORDER_STATUS.REFUNDED],
            [this.ORDER_STATUS.CANCELLED]: [],
            [this.ORDER_STATUS.REFUNDED]: []
        };
        
        if (!allowedTransitions[currentStatus] || !allowedTransitions[currentStatus].includes(newStatus)) {
            throw new Error(`${currentStatus}에서 ${newStatus}로 상태 변경이 불가능합니다.`);
        }
    }
    
    /**
     * 상태 변경에 따른 추가 처리를 합니다.
     */
    async handleStatusChange(order, previousStatus, newStatus, metadata) {
        switch (newStatus) {
            case this.ORDER_STATUS.SHIPPED:
                order.shippedAt = new Date();
                if (metadata.trackingNumber) {
                    order.trackingNumber = metadata.trackingNumber;
                }
                break;
                
            case this.ORDER_STATUS.DELIVERED:
                order.deliveredAt = new Date();
                break;
                
            default:
                // 추가 처리가 필요한 경우 여기에 구현
                break;
        }
    }
    
    /**
     * 주문이 취소 가능한 상태인지 확인합니다.
     */
    isCancellable(status) {
        return [
            this.ORDER_STATUS.PENDING,
            this.ORDER_STATUS.CONFIRMED,
            this.ORDER_STATUS.PROCESSING
        ].includes(status);
    }
    
    /**
     * 주문 확정 알림을 발송합니다.
     */
    async sendOrderConfirmationNotification(order) {
        await this.notificationService.sendEmail({
            to: order.userEmail,
            subject: `주문이 확정되었습니다 - ${order.id}`,
            template: 'order-confirmation',
            data: { order }
        });
    }
    
    /**
     * 상태 변경 알림을 발송합니다.
     */
    async sendStatusChangeNotification(order, previousStatus, newStatus) {
        const statusMessages = {
            [this.ORDER_STATUS.PROCESSING]: '주문이 처리 중입니다',
            [this.ORDER_STATUS.SHIPPED]: '주문이 발송되었습니다',
            [this.ORDER_STATUS.DELIVERED]: '주문이 배송 완료되었습니다'
        };
        
        if (statusMessages[newStatus]) {
            await this.notificationService.sendEmail({
                to: order.userEmail,
                subject: `${statusMessages[newStatus]} - ${order.id}`,
                template: 'order-status-change',
                data: { order, previousStatus, newStatus }
            });
        }
    }
    
    /**
     * 주문 취소 알림을 발송합니다.
     */
    async sendOrderCancellationNotification(order) {
        await this.notificationService.sendEmail({
            to: order.userEmail,
            subject: `주문이 취소되었습니다 - ${order.id}`,
            template: 'order-cancellation',
            data: { order }
        });
    }
}

module.exports = OrderService;
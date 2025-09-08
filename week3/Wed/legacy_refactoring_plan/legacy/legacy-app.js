// Legacy JavaScript using jQuery 1.x and ES5 patterns

// Global variables - anti-pattern
var currentUser = null;
var products = [];
var cart = [];
var orders = [];

// Global state management - problematic
var currentSection = 'products';
var isLoggedIn = false;
var API_BASE_URL = 'http://api.example.com';

// Document ready using old jQuery pattern
$(document).ready(function() {
    initApp();
    loadProducts();
    checkUserLogin();
});

// Function declarations in global scope
function initApp() {
    $('#header').append('<div class="loading">Loading...</div>');
    
    // Old AJAX pattern without promises
    $.ajax({
        url: API_BASE_URL + '/config',
        type: 'GET',
        success: function(data) {
            window.appConfig = data;
            $('.loading').hide();
        },
        error: function() {
            alert('설정을 불러오지 못했습니다.');
        }
    });
}

function checkUserLogin() {
    // Check localStorage directly - no abstraction
    var userToken = localStorage.getItem('userToken');
    if (userToken) {
        // Inline AJAX without error handling
        $.get(API_BASE_URL + '/user/profile', {
            headers: { 'Authorization': 'Bearer ' + userToken }
        })
        .done(function(userData) {
            currentUser = userData;
            isLoggedIn = true;
            updateUserInfo();
        });
    }
}

function updateUserInfo() {
    if (currentUser) {
        $('#user-info').html('<span>안녕하세요, ' + currentUser.name + '님!</span>');
    }
}

function loadProducts() {
    // Old XMLHttpRequest wrapped in jQuery
    $.ajax({
        url: API_BASE_URL + '/products',
        method: 'GET',
        dataType: 'json',
        success: function(data) {
            products = data;
            renderProducts();
        },
        error: function(xhr, status, error) {
            console.log('Error loading products:', error);
            $('#product-list').html('<p>상품을 불러올 수 없습니다.</p>');
        }
    });
}

function renderProducts() {
    var html = '';
    
    // Old for loop instead of modern array methods
    for (var i = 0; i < products.length; i++) {
        var product = products[i];
        html += '<div class="product-card" data-id="' + product.id + '">';
        html += '<img src="' + product.image + '" alt="' + product.name + '">';
        html += '<h3>' + product.name + '</h3>';
        html += '<p class="price">' + formatPrice(product.price) + '</p>';
        html += '<button onclick="addToCart(' + product.id + ')">장바구니 추가</button>';
        html += '</div>';
    }
    
    $('#product-list').html(html);
}

function formatPrice(price) {
    // Manual string manipulation instead of modern formatting
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "원";
}

function addToCart(productId) {
    // Find product manually
    var product = null;
    for (var i = 0; i < products.length; i++) {
        if (products[i].id === productId) {
            product = products[i];
            break;
        }
    }
    
    if (!product) {
        alert('상품을 찾을 수 없습니다.');
        return;
    }
    
    // Check if already in cart
    var existingItem = null;
    for (var j = 0; j < cart.length; j++) {
        if (cart[j].productId === productId) {
            existingItem = cart[j];
            break;
        }
    }
    
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({
            productId: productId,
            product: product,
            quantity: 1,
            addedAt: new Date()
        });
    }
    
    updateCartCount();
    saveCartToLocalStorage();
    alert('장바구니에 추가되었습니다.');
}

function updateCartCount() {
    var totalItems = 0;
    for (var i = 0; i < cart.length; i++) {
        totalItems += cart[i].quantity;
    }
    
    // Direct DOM manipulation
    if ($('#cart-count').length === 0) {
        $('#navigation').append('<span id="cart-count">(' + totalItems + ')</span>');
    } else {
        $('#cart-count').text('(' + totalItems + ')');
    }
}

function saveCartToLocalStorage() {
    try {
        localStorage.setItem('shopping_cart', JSON.stringify(cart));
    } catch (e) {
        console.error('Failed to save cart to localStorage');
    }
}

function loadCartFromLocalStorage() {
    try {
        var savedCart = localStorage.getItem('shopping_cart');
        if (savedCart) {
            cart = JSON.parse(savedCart);
        }
    } catch (e) {
        console.error('Failed to load cart from localStorage');
        cart = [];
    }
}

// Navigation functions with repetitive code
function showProducts() {
    hideAllSections();
    $('#products-section').show();
    currentSection = 'products';
}

function showCart() {
    hideAllSections();
    $('#cart-section').show();
    currentSection = 'cart';
    renderCart();
}

function showOrders() {
    if (!isLoggedIn) {
        alert('로그인이 필요합니다.');
        return;
    }
    
    hideAllSections();
    $('#orders-section').show();
    currentSection = 'orders';
    loadOrders();
}

function hideAllSections() {
    $('#products-section').hide();
    $('#cart-section').hide();
    $('#orders-section').hide();
}

function renderCart() {
    if (cart.length === 0) {
        $('#cart-items').html('<p>장바구니가 비어있습니다.</p>');
        $('#cart-total').html('');
        return;
    }
    
    var html = '<table class="cart-table">';
    html += '<thead><tr><th>상품</th><th>수량</th><th>가격</th><th>소계</th><th>액션</th></tr></thead>';
    html += '<tbody>';
    
    var total = 0;
    
    for (var i = 0; i < cart.length; i++) {
        var item = cart[i];
        var subtotal = item.product.price * item.quantity;
        total += subtotal;
        
        html += '<tr data-product-id="' + item.productId + '">';
        html += '<td>' + item.product.name + '</td>';
        html += '<td>';
        html += '<button onclick="updateQuantity(' + item.productId + ', -1)">-</button>';
        html += '<span>' + item.quantity + '</span>';
        html += '<button onclick="updateQuantity(' + item.productId + ', 1)">+</button>';
        html += '</td>';
        html += '<td>' + formatPrice(item.product.price) + '</td>';
        html += '<td>' + formatPrice(subtotal) + '</td>';
        html += '<td><button onclick="removeFromCart(' + item.productId + ')">삭제</button></td>';
        html += '</tr>';
    }
    
    html += '</tbody></table>';
    
    $('#cart-items').html(html);
    $('#cart-total').html('<h3>총계: ' + formatPrice(total) + '</h3>');
}

function updateQuantity(productId, change) {
    for (var i = 0; i < cart.length; i++) {
        if (cart[i].productId === productId) {
            cart[i].quantity += change;
            if (cart[i].quantity <= 0) {
                cart.splice(i, 1);
            }
            break;
        }
    }
    
    renderCart();
    updateCartCount();
    saveCartToLocalStorage();
}

function removeFromCart(productId) {
    for (var i = 0; i < cart.length; i++) {
        if (cart[i].productId === productId) {
            cart.splice(i, 1);
            break;
        }
    }
    
    renderCart();
    updateCartCount();
    saveCartToLocalStorage();
}

function checkout() {
    if (!isLoggedIn) {
        alert('결제하려면 로그인이 필요합니다.');
        return;
    }
    
    if (cart.length === 0) {
        alert('장바구니가 비어있습니다.');
        return;
    }
    
    // Calculate total manually
    var total = 0;
    for (var i = 0; i < cart.length; i++) {
        total += cart[i].product.price * cart[i].quantity;
    }
    
    var orderData = {
        userId: currentUser.id,
        items: cart,
        total: total,
        orderDate: new Date().toISOString()
    };
    
    // Old AJAX without proper error handling
    $.ajax({
        url: API_BASE_URL + '/orders',
        method: 'POST',
        data: JSON.stringify(orderData),
        contentType: 'application/json',
        headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('userToken')
        },
        success: function(response) {
            alert('주문이 완료되었습니다! 주문번호: ' + response.orderId);
            cart = [];
            saveCartToLocalStorage();
            updateCartCount();
            renderCart();
        },
        error: function(xhr, status, error) {
            alert('주문 처리 중 오류가 발생했습니다: ' + error);
        }
    });
}

function loadOrders() {
    if (!currentUser) {
        return;
    }
    
    $.ajax({
        url: API_BASE_URL + '/users/' + currentUser.id + '/orders',
        method: 'GET',
        headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('userToken')
        },
        success: function(data) {
            orders = data;
            renderOrders();
        },
        error: function(xhr, status, error) {
            $('#order-list').html('<p>주문내역을 불러올 수 없습니다.</p>');
        }
    });
}

function renderOrders() {
    if (orders.length === 0) {
        $('#order-list').html('<p>주문내역이 없습니다.</p>');
        return;
    }
    
    var html = '';
    
    for (var i = 0; i < orders.length; i++) {
        var order = orders[i];
        html += '<div class="order-card">';
        html += '<h4>주문번호: ' + order.id + '</h4>';
        html += '<p>주문일자: ' + formatDate(order.orderDate) + '</p>';
        html += '<p>총액: ' + formatPrice(order.total) + '</p>';
        html += '<p>상태: ' + order.status + '</p>';
        html += '</div>';
    }
    
    $('#order-list').html(html);
}

function formatDate(dateString) {
    var date = new Date(dateString);
    return date.getFullYear() + '-' + 
           String(date.getMonth() + 1).padStart(2, '0') + '-' + 
           String(date.getDate()).padStart(2, '0');
}

// Window load event - old pattern
$(window).load(function() {
    loadCartFromLocalStorage();
    updateCartCount();
});

// Error handling for uncaught exceptions - basic
window.onerror = function(msg, url, line, col, error) {
    console.error('JavaScript Error:', msg, 'at', url, ':', line);
    return false;
};
/* =====================================================
   TRADEPRO - COMPLETE PAPER TRADING SYSTEM
   Professional Notifications + Custom Confirmations
   SIMULATED PAPER TRADING ONLY
===================================================== */

"use strict";

/* ================= CONFIGURATION ================= */

const STARTING_BALANCE = 100000;

const STORAGE_USERS = "tradeproUsers";
const STORAGE_DATA = "tradeproDataV2";
const SESSION_KEY = "tradeproLoggedIn";

const stocks = {
    RELIANCE: 1456.80,
    TCS: 3245.50,
    INFY: 1520.00,
    HDFCBANK: 1680.00,
    ICICIBANK: 1280.00
};

const stockNames = {
    RELIANCE: "Reliance Industries",
    TCS: "Tata Consultancy Services",
    INFY: "Infosys",
    HDFCBANK: "HDFC Bank",
    ICICIBANK: "ICICI Bank"
};

let activeUser = null;
let accountData = null;
let currentSymbol = "RELIANCE";
let currentRange = "1D";
let pendingDraft = null;
let exitSymbol = null;
let marketTimer = null;
let chartTimer = null;
let candles = [];
let lastPrices = { ...stocks };
let orderCounter = 0;

const marketChanges = {};
const previousPrices = { ...stocks };

/* =====================================================
   PROFESSIONAL NOTIFICATION SYSTEM
===================================================== */

function createTradeProNotifications() {
    if (document.getElementById("tpNotificationStyles")) return;

    const style = document.createElement("style");
    style.id = "tpNotificationStyles";

    style.textContent = `
        #tpToastContainer {
            position: fixed;
            top: 18px;
            right: 16px;
            z-index: 999999;
            display: flex;
            flex-direction: column;
            gap: 10px;
            width: min(360px, calc(100vw - 32px));
            pointer-events: none;
        }

        .tp-toast {
            background: #ffffff;
            color: #172033;
            border: 1px solid #e5e7eb;
            border-left: 4px solid #2563eb;
            border-radius: 12px;
            padding: 15px 17px;
            box-shadow: 0 10px 35px rgba(0,0,0,.14);
            display: flex;
            align-items: center;
            gap: 12px;
            font-family: Arial, sans-serif;
            font-size: 14px;
            line-height: 1.5;
            animation: tpToastIn .25s ease;
            pointer-events: auto;
        }

        .tp-toast.success { border-left-color: #16a34a; }
        .tp-toast.error { border-left-color: #dc2626; }
        .tp-toast.warning { border-left-color: #d97706; }

        .tp-toast-icon {
            width: 28px;
            height: 28px;
            min-width: 28px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            font-weight: bold;
            background: #eff6ff;
            color: #2563eb;
        }

        .tp-toast.success .tp-toast-icon {
            background: #dcfce7;
            color: #16a34a;
        }

        .tp-toast.error .tp-toast-icon {
            background: #fee2e2;
            color: #dc2626;
        }

        .tp-toast.warning .tp-toast-icon {
            background: #fef3c7;
            color: #d97706;
        }

        @keyframes tpToastIn {
            from { opacity: 0; transform: translateX(25px); }
            to { opacity: 1; transform: translateX(0); }
        }

        @keyframes tpToastOut {
            from { opacity: 1; transform: translateX(0); }
            to { opacity: 0; transform: translateX(25px); }
        }

        #tpModalOverlay {
            position: fixed;
            inset: 0;
            z-index: 1000000;
            background: rgba(15, 23, 42, .58);
            display: none;
            align-items: center;
            justify-content: center;
            padding: 20px;
            font-family: Arial, sans-serif;
        }

        #tpModalBox {
            width: min(390px, 100%);
            background: #ffffff;
            color: #172033;
            border-radius: 18px;
            padding: 25px;
            box-shadow: 0 20px 60px rgba(0,0,0,.25);
            animation: tpModalIn .2s ease;
        }

        @keyframes tpModalIn {
            from { opacity: 0; transform: scale(.94); }
            to { opacity: 1; transform: scale(1); }
        }

        #tpModalIcon {
            width: 48px;
            height: 48px;
            border-radius: 50%;
            background: #eff6ff;
            color: #2563eb;
            display: grid;
            place-items: center;
            font-size: 23px;
            font-weight: bold;
            margin-bottom: 15px;
        }

        #tpModalTitle {
            font-size: 19px;
            font-weight: 700;
            margin-bottom: 9px;
        }

        #tpModalMessage {
            color: #64748b;
            font-size: 14px;
            line-height: 1.6;
            margin-bottom: 23px;
            overflow-wrap: anywhere;
        }

        .tp-modal-actions {
            display: flex;
            gap: 10px;
        }

        .tp-modal-actions button {
            flex: 1;
            border: 0;
            border-radius: 9px;
            padding: 12px;
            font-weight: 700;
            font-size: 14px;
            cursor: pointer;
        }

        #tpModalCancel {
            background: #f1f5f9;
            color: #334155;
        }

        #tpModalConfirm {
            background: #2563eb;
            color: white;
        }

        #tpModalConfirm.danger {
            background: #dc2626;
        }
    `;

    document.head.appendChild(style);

    const toastContainer = document.createElement("div");
    toastContainer.id = "tpToastContainer";
    document.body.appendChild(toastContainer);

    const overlay = document.createElement("div");
    overlay.id = "tpModalOverlay";

    overlay.innerHTML = `
        <div id="tpModalBox">
            <div id="tpModalIcon">?</div>
            <div id="tpModalTitle">Confirm Action</div>
            <div id="tpModalMessage"></div>
            <div class="tp-modal-actions">
                <button type="button" id="tpModalCancel">Cancel</button>
                <button type="button" id="tpModalConfirm">Confirm</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
}

function tpToast(message, type = "info") {
    if (!document.body) {
        console.log(message);
        return;
    }

    createTradeProNotifications();

    const container = document.getElementById("tpToastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "tp-toast " + type;

    let icon = "i";

    if (type === "success") icon = "✓";
    if (type === "error") icon = "!";
    if (type === "warning") icon = "⚠";

    const iconBox = document.createElement("div");
    iconBox.className = "tp-toast-icon";
    iconBox.textContent = icon;

    const textBox = document.createElement("div");
    textBox.textContent = String(message);

    toast.appendChild(iconBox);
    toast.appendChild(textBox);
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = "tpToastOut .25s ease forwards";

        setTimeout(() => {
            toast.remove();
        }, 260);
    }, 3200);
}

function tpConfirm(message, title = "Confirm Action", danger = false) {
    createTradeProNotifications();

    return new Promise(resolve => {
        const overlay = document.getElementById("tpModalOverlay");
        const titleBox = document.getElementById("tpModalTitle");
        const messageBox = document.getElementById("tpModalMessage");
        const iconBox = document.getElementById("tpModalIcon");
        const cancelButton = document.getElementById("tpModalCancel");
        const confirmButton = document.getElementById("tpModalConfirm");

        titleBox.textContent = title;
        messageBox.textContent = message;
        iconBox.textContent = danger ? "!" : "?";

        confirmButton.textContent = danger ? "Yes, Continue" : "Confirm";
        confirmButton.classList.toggle("danger", danger);

        overlay.style.display = "flex";

        let finished = false;

        function finish(result) {
            if (finished) return;
            finished = true;

            overlay.style.display = "none";

            cancelButton.removeEventListener("click", onCancel);
            confirmButton.removeEventListener("click", onConfirm);
            overlay.removeEventListener("click", onBackdrop);
            document.removeEventListener("keydown", onKey);

            resolve(result);
        }

        function onCancel() {
            finish(false);
        }

        function onConfirm() {
            finish(true);
        }

        function onBackdrop(event) {
            if (event.target === overlay) finish(false);
        }

        function onKey(event) {
            if (event.key === "Escape") finish(false);
        }

        cancelButton.addEventListener("click", onCancel);
        confirmButton.addEventListener("click", onConfirm);
        overlay.addEventListener("click", onBackdrop);
        document.addEventListener("keydown", onKey);
    });
}

/* Replace all existing alert messages with professional notifications. */
window.alert = function(message) {
    tpToast(message, "info");
};

/* ================= STORAGE ================= */

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch (error) {
        console.error("Storage error:", error);
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        tpToast("Unable to save data. Browser storage may be full.", "error");
        return false;
    }
}

function getUsers() {
    const stored = readStorage(STORAGE_USERS, {});
    const users = {};

    if (Array.isArray(stored)) {
        stored.forEach(user => {
            if (!user || typeof user !== "object") return;

            const name = String(user.username || user.name || "").trim();
            if (!name) return;

            users[name.toLowerCase()] = {
                username: name,
                password: String(user.password ?? "")
            };
        });
    } else if (stored && typeof stored === "object") {
        Object.keys(stored).forEach(key => {
            const user = stored[key];
            if (!user || typeof user !== "object") return;

            const name = String(user.username || key).trim();
            if (!name) return;

            users[name.toLowerCase()] = {
                ...user,
                username: name,
                password: String(user.password ?? "")
            };
        });
    }

    return users;
}

function saveUsers(users) {
    return writeStorage(STORAGE_USERS, users);
}

function createEmptyData() {
    return {
        balance: STARTING_BALANCE,
        portfolio: {},
        history: [],
        watchlist: ["RELIANCE", "TCS", "INFY"],
        realisedPnL: 0,
        pendingOrders: [],
        orderActivity: []
    };
}

function normalizeData(data) {
    data = data || createEmptyData();

    data.balance = Number(data.balance ?? STARTING_BALANCE);
    data.portfolio = data.portfolio || {};
    data.history = Array.isArray(data.history) ? data.history : [];

    data.watchlist = Array.isArray(data.watchlist)
        ? data.watchlist
        : ["RELIANCE", "TCS", "INFY"];

    data.realisedPnL = Number(data.realisedPnL || 0);

    data.pendingOrders = Array.isArray(data.pendingOrders)
        ? data.pendingOrders : [];

    data.orderActivity = Array.isArray(data.orderActivity)
        ? data.orderActivity : [];

    Object.keys(data.portfolio).forEach(symbol => {
        const holding = data.portfolio[symbol];

        holding.quantity = Number(holding.quantity || 0);
        holding.averagePrice = Number(
            holding.averagePrice ?? holding.avgPrice ?? 0
        );
    });

    return data;
}

function getAllData() {
    return readStorage(STORAGE_DATA, {});
}

function getData(username) {
    const allData = getAllData();
    return normalizeData(allData[username] || createEmptyData());
}

function saveData() {
    if (!activeUser || !accountData) return;

    const allData = getAllData();
    allData[activeUser] = accountData;

    writeStorage(STORAGE_DATA, allData);
}

/* ================= AUTHENTICATION ================= */

function showAuth(type) {
    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");

    if (loginForm) {
        loginForm.style.display = type === "signup" ? "none" : "block";
    }

    if (signupForm) {
        signupForm.style.display = type === "signup" ? "block" : "none";
    }
}

function signup(event) {
    if (event) event.preventDefault();

    const username = document.getElementById("signupUsername")?.value.trim();
    const password = document.getElementById("signupPassword")?.value;

    if (!username || !password) {
        tpToast("Enter a username and password.", "warning");
        return false;
    }

    const users = getUsers();
    const key = username.toLowerCase();

    if (users[key]) {
        tpToast("This username already exists.", "warning");
        return false;
    }

    if (password.length < 4) {
        tpToast("Password must contain at least 4 characters.", "warning");
        return false;
    }

    users[key] = { username, password };

    if (!saveUsers(users)) {
        tpToast("Account could not be saved. Check browser storage.", "error");
        return false;
    }

    const savedUsers = getUsers();

    if (!savedUsers[key] || savedUsers[key].password !== password) {
        tpToast("Account was not saved correctly. Try again.", "error");
        return false;
    }

    const allData = getAllData();

    if (!allData[key]) {
        allData[key] = createEmptyData();
        writeStorage(STORAGE_DATA, allData);
    }

    tpToast("Account created successfully. Please log in.", "success");

    showAuth("login");

    const loginUsername = document.getElementById("loginUsername");
    if (loginUsername) loginUsername.value = username;

    return false;
}

function login(event) {
    if (event) event.preventDefault();

    const username = document.getElementById("loginUsername")?.value.trim();
    const password = document.getElementById("loginPassword")?.value;

    if (!username || !password) {
        tpToast("Enter your username and password.", "warning");
        return false;
    }

    const users = getUsers();
    const key = username.toLowerCase();
    const user = users[key];

    if (!user || String(user.password ?? "") !== password) {
        tpToast("Incorrect username or password.", "error");
        return false;
    }

    activeUser = key;
    accountData = getData(key);

    try {
        localStorage.setItem(SESSION_KEY, key);
    } catch (error) {
        console.error(error);
        tpToast("Login session could not be saved.", "error");
        return false;
    }

    startApplication();
    tpToast("Welcome to TradePro.", "success");

    return false;
}

async function logout() {
    const confirmed = await tpConfirm(
        "Are you sure you want to log out of your TradePro account?",
        "Log Out",
        true
    );

    if (!confirmed) return;

    saveData();

    localStorage.removeItem(SESSION_KEY);
    activeUser = null;
    accountData = null;

    stopTimers();

    const app = document.getElementById("appPage");
    const auth = document.getElementById("authPage");

    if (app) app.style.display = "none";
    if (auth) auth.style.display = "flex";

    showAuth("login");

    tpToast("You have been logged out.", "success");
}

function checkLogin() {
    const savedUser = localStorage.getItem(SESSION_KEY);
    const users = getUsers();

    if (savedUser && users[savedUser]) {
        activeUser = savedUser;
        accountData = getData(savedUser);
        startApplication();
    } else {
        activeUser = null;
        accountData = null;

        const app = document.getElementById("appPage");
        const auth = document.getElementById("authPage");

        if (app) app.style.display = "none";
        if (auth) auth.style.display = "flex";
    }
}

function startApplication() {
    if (!accountData || !activeUser) return;

    accountData = normalizeData(accountData);
    saveData();

    const auth = document.getElementById("authPage");
    const app = document.getElementById("appPage");

    if (auth) auth.style.display = "none";
    if (app) app.style.display = "block";

    const usernameDisplay = document.getElementById("usernameDisplay");

    if (usernameDisplay) {
        usernameDisplay.textContent =
            getUsers()[activeUser]?.username || activeUser;
    }

    initializeChart();
    updateUI();
    showSection("homeSection");
    startTimers();
}

/* ================= HELPERS ================= */

function formatMoney(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "₹0.00";

    return "₹" + number.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function getStockPrice(symbol) {
    return Number(stocks[symbol] || 0);
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function getHolding(symbol) {
    return accountData?.portfolio?.[symbol] || null;
}

function getPortfolioValue() {
    if (!accountData) return 0;

    return Object.keys(accountData.portfolio).reduce((total, symbol) => {
        const holding = accountData.portfolio[symbol];
        return total + holding.quantity * getStockPrice(symbol);
    }, 0);
}

function getTotalInvestment() {
    if (!accountData) return 0;

    return Object.values(accountData.portfolio).reduce((total, holding) => {
        return total + holding.quantity * holding.averagePrice;
    }, 0);
}

function getUnrealisedPnL() {
    return getPortfolioValue() - getTotalInvestment();
}

function getAvailableSellQuantity(symbol) {
    const holding = getHolding(symbol);
    if (!holding) return 0;

    const reserved = accountData.pendingOrders
        .filter(order =>
            order.side === "SELL" &&
            order.symbol === symbol &&
            order.status === "PENDING"
        )
        .reduce((sum, order) => sum + order.quantity, 0);

    return Math.max(0, holding.quantity - reserved);
}

function addHistory(entry) {
    accountData.history.unshift(entry);
    accountData.history = accountData.history.slice(0, 300);
}

/* ================= ORDER IDs AND ACTIVITY ================= */

function generateOrderId() {
    orderCounter++;

    const date = new Date();

    const datePart =
        date.getFullYear().toString() +
        String(date.getMonth() + 1).padStart(2, "0") +
        String(date.getDate()).padStart(2, "0");

    return "TP-" + datePart + "-" +
        Date.now().toString().slice(-6) +
        "-" + String(orderCounter).padStart(3, "0");
}

function recordOrderActivity(order, message) {
    accountData.orderActivity.unshift({
        id: order.id,
        symbol: order.symbol,
        side: order.side,
        quantity: order.quantity,
        type: order.type,
        status: order.status,
        message,
        time: new Date().toLocaleString("en-IN")
    });

    accountData.orderActivity =
        accountData.orderActivity.slice(0, 100);
}

/* ================= BUY AND SELL ORDERS ================= */

function makeOrder(side) {
    const symbol = document.getElementById("selectedStock")?.value;
    const quantityValue = document.getElementById("quantity")?.value;
    const quantity = Number(quantityValue);
    const type = document.getElementById("orderType")?.value || "MARKET";

    if (!stocks[symbol]) {
        tpToast("Please select a valid stock.", "warning");
        return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        tpToast("Enter a valid whole-number quantity.", "warning");
        return;
    }

    const price = getStockPrice(symbol);
    const limitInput = document.getElementById("limitPrice")?.value;
    const limitPrice = Number(limitInput);

    if (type === "LIMIT" &&
        (!Number.isFinite(limitPrice) || limitPrice <= 0)) {
        tpToast("Enter a valid limit price.", "warning");
        return;
    }

    if (side === "BUY") {
        const requiredPrice = type === "LIMIT" ? limitPrice : price;

        if (quantity * requiredPrice > accountData.balance) {
            tpToast("Insufficient simulated balance.", "error");
            return;
        }
    }

    if (side === "SELL") {
        if (quantity > getAvailableSellQuantity(symbol)) {
            tpToast("You do not have enough available shares.", "error");
            return;
        }
    }

    pendingDraft = {
        id: generateOrderId(),
        symbol,
        side,
        quantity,
        type,
        limitPrice: type === "LIMIT" ? limitPrice : null,
        referencePrice: price
    };

    const confirmation = document.getElementById("orderConfirmation");
    const details = document.getElementById("confirmationDetails");

    if (details) {
        details.innerHTML = `
            <p><b>Order ID:</b> ${escapeHTML(pendingDraft.id)}</p>
            <p><b>Stock:</b> ${escapeHTML(symbol)}</p>
            <p><b>Side:</b> ${side}</p>
            <p><b>Type:</b> ${escapeHTML(type)}</p>
            <p><b>Quantity:</b> ${quantity}</p>
            <p><b>Market Price:</b> ${formatMoney(price)}</p>
            ${type === "LIMIT"
                ? `<p><b>Limit Price:</b> ${formatMoney(limitPrice)}</p>`
                : ""}
            <p><b>Estimated Value:</b> ${formatMoney(
                quantity * (type === "LIMIT" ? limitPrice : price)
            )}</p>
        `;
    }

    if (confirmation) confirmation.style.display = "block";
}

function buyStock() {
    makeOrder("BUY");
}

function sellStock() {
    makeOrder("SELL");
}

function cancelOrderConfirmation() {
    pendingDraft = null;

    const confirmation = document.getElementById("orderConfirmation");
    if (confirmation) confirmation.style.display = "none";
}

function executeOrder() {
    if (!pendingDraft) {
        tpToast("No order is waiting for confirmation.", "warning");
        return;
    }

    const order = {
        ...pendingDraft,
        status: "PENDING",
        createdAt: new Date().toLocaleString("en-IN"),
        filledPrice: null,
        filledAt: null
    };

    pendingDraft = null;

    const confirmation = document.getElementById("orderConfirmation");
    if (confirmation) confirmation.style.display = "none";

    if (order.type === "MARKET") {
        const result = fillOrder(order, getStockPrice(order.symbol));

        if (!result) {
            tpToast("Order could not be executed.", "error");
            return;
        }

        tpToast("Market order executed successfully.", "success");
    } else {
        accountData.pendingOrders.unshift(order);

        recordOrderActivity(
            order,
            "Limit order placed and waiting for execution."
        );

        saveData();
        updateUI();

        tpToast("Limit order placed in Open Orders.", "success");
    }
}

async function cancelOrder(orderId) {
    const order = accountData.pendingOrders.find(item =>
        item.id === orderId && item.status === "PENDING"
    );

    if (!order) {
        tpToast("This pending order could not be found.", "error");
        return;
    }

    const confirmed = await tpConfirm(
        "Do you want to cancel order " + order.id + "?",
        "Cancel Order",
        true
    );

    if (!confirmed) return;

    order.status = "CANCELLED";
    order.cancelledAt = new Date().toLocaleString("en-IN");

    recordOrderActivity(order, "Pending order cancelled.");

    saveData();
    updateUI();

    tpToast("Order cancelled successfully.", "success");
}

/* ================= ORDER EXECUTION ================= */

function fillOrder(order, executionPrice) {
    const symbol = order.symbol;
    const quantity = Number(order.quantity);
    const price = Number(executionPrice);
    const total = quantity * price;

    if (!stocks[symbol] ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(price) ||
        price <= 0) {
        return false;
    }

    if (order.side === "BUY") {
        if (total > accountData.balance) {
            order.status = "REJECTED";

            recordOrderActivity(
                order,
                "Order rejected due to insufficient balance."
            );

            saveData();
            return false;
        }

        let holding = getHolding(symbol);

        if (!holding) {
            holding = {
                quantity: 0,
                averagePrice: 0
            };

            accountData.portfolio[symbol] = holding;
        }

        const oldCost = holding.quantity * holding.averagePrice;
        const newCost = oldCost + total;
        const newQuantity = holding.quantity + quantity;

        holding.averagePrice = newCost / newQuantity;
        holding.quantity = newQuantity;

        accountData.balance -= total;
    }

    if (order.side === "SELL") {
        const holding = getHolding(symbol);

        if (!holding || holding.quantity < quantity) {
            order.status = "REJECTED";

            recordOrderActivity(
                order,
                "Order rejected due to insufficient shares."
            );

            saveData();
            return false;
        }

        const orderProfit =
            (price - holding.averagePrice) * quantity;

        accountData.realisedPnL += orderProfit;
        accountData.balance += total;

        holding.quantity -= quantity;

        if (holding.quantity === 0) {
            delete accountData.portfolio[symbol];
        }
    }

    order.status = "EXECUTED";
    order.filledPrice = price;
    order.filledAt = new Date().toLocaleString("en-IN");

    addHistory({
        id: order.id,
        symbol,
        side: order.side,
        quantity,
        price,
        total,
        type: order.type,
        status: "EXECUTED",
        time: order.filledAt
    });

    recordOrderActivity(
        order,
        order.side + " order executed at " + formatMoney(price)
    );

    saveData();
    updateUI();

    return true;
}

function checkPendingOrders() {
    if (!accountData) return;

    let changed = false;

    accountData.pendingOrders.forEach(order => {
        if (order.status !== "PENDING") return;

        const currentPrice = getStockPrice(order.symbol);
        const limit = Number(order.limitPrice);

        let shouldExecute = false;

        if (order.side === "BUY" && currentPrice <= limit) {
            shouldExecute = true;
        }

        if (order.side === "SELL" && currentPrice >= limit) {
            shouldExecute = true;
        }

        if (shouldExecute) {
            fillOrder(order, currentPrice);
            changed = true;
        }
    });

    if (changed) {
        saveData();
        updateOpenOrders();
    }
}

/* ================= ORDER TYPE DISPLAY ================= */

function updateOrderTypeDisplay() {
    const type = document.getElementById("orderType")?.value;
    const box = document.getElementById("limitPriceBox");

    if (box) {
        box.style.display = type === "LIMIT" ? "block" : "none";
    }
}

/* ================= OPEN ORDERS ================= */

function updateOpenOrders() {
    if (!accountData) return;

    const pendingContainer = document.getElementById("pendingOrders");
    const statusContainer = document.getElementById("orderStatus");

    if (pendingContainer) {
        const pending = accountData.pendingOrders.filter(
            order => order.status === "PENDING"
        );

        if (pending.length === 0) {
            pendingContainer.innerHTML = "<p>No pending orders.</p>";
        } else {
            pendingContainer.innerHTML = pending.map(order => `
                <div class="order-card">
                    <div>
                        <strong>${escapeHTML(order.symbol)}</strong>
                        <span>${escapeHTML(order.side)}</span>
                        <p>Qty: ${order.quantity}</p>
                        <p>Limit: ${formatMoney(order.limitPrice)}</p>
                        <small>${escapeHTML(order.createdAt || "")}</small>
                    </div>
                    <button onclick="cancelOrder('${escapeHTML(order.id)}')">
                        Cancel
                    </button>
                </div>
            `).join("");
        }
    }

    if (statusContainer) {
        const latest = accountData.orderActivity.slice(0, 10);

        statusContainer.innerHTML = latest.length
            ? latest.map(item => `
                <div class="order-status-item">
                    <strong>${escapeHTML(item.symbol)}</strong>
                    <span>${escapeHTML(item.side)} ${item.quantity}</span>
                    <p>${escapeHTML(item.message)}</p>
                    <small>${escapeHTML(item.time)}</small>
                </div>
            `).join("")
            : "<p>No recent order activity.</p>";
    }
}

/* ================= EXIT POSITION ================= */

function openExitPosition(symbol) {
    const holding = getHolding(symbol);

    if (!holding) {
        tpToast("Position not found.", "error");
        return;
    }

    exitSymbol = symbol;

    const box = document.getElementById("exitPositionBox");
    const name = document.getElementById("exitStockName");
    const quantity = document.getElementById("exitStockQuantity");
    const price = document.getElementById("exitStockPrice");
    const exitQuantity = document.getElementById("exitQuantity");

    if (name) name.textContent = symbol;
    if (quantity) quantity.textContent = holding.quantity;
    if (price) price.textContent = formatMoney(getStockPrice(symbol));

    if (exitQuantity) {
        exitQuantity.value = holding.quantity;
        exitQuantity.max = holding.quantity;
    }

    if (box) {
        box.style.display = "block";
        box.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }
}

function closeExitPosition() {
    exitSymbol = null;

    const box = document.getElementById("exitPositionBox");
    if (box) box.style.display = "none";
}

function setFullExit() {
    if (!exitSymbol) return;

    const holding = getHolding(exitSymbol);
    const input = document.getElementById("exitQuantity");

    if (holding && input) {
        input.value = holding.quantity;
    }
}

function setPartialExit() {
    if (!exitSymbol) return;

    const holding = getHolding(exitSymbol);
    const input = document.getElementById("exitQuantity");

    if (holding && input) {
        input.value = Math.max(1, Math.floor(holding.quantity / 2));
    }
}

async function confirmExitPosition() {
    if (!exitSymbol) return;

    const symbol = exitSymbol;
    const input = document.getElementById("exitQuantity");
    const quantity = Number(input?.value);
    const holding = getHolding(symbol);

    if (!holding ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > holding.quantity) {
        tpToast("Enter a valid exit quantity.", "warning");
        return;
    }

    if (quantity > getAvailableSellQuantity(symbol)) {
        tpToast("Some shares are reserved by pending sell orders.", "warning");
        return;
    }

    const estimatedValue = quantity * getStockPrice(symbol);

    const confirmed = await tpConfirm(
        "Confirm exiting " + quantity + " shares of " +
        symbol + "? Estimated value: " + formatMoney(estimatedValue),
        "Exit Position",
        true
    );

    if (!confirmed) return;

    const order = {
        id: generateOrderId(),
        symbol,
        side: "SELL",
        quantity,
        type: "MARKET",
        status: "PENDING",
        createdAt: new Date().toLocaleString("en-IN")
    };

    const result = fillOrder(order, getStockPrice(symbol));

    if (result) {
        closeExitPosition();
        tpToast("Position exited successfully.", "success");
    } else {
        tpToast("Could not exit this position.", "error");
    }
}

/* ================= PORTFOLIO ================= */

function updatePortfolio() {
    const container = document.getElementById("portfolio");
    if (!container || !accountData) return;

    const symbols = Object.keys(accountData.portfolio);

    if (symbols.length === 0) {
        container.innerHTML = "<p>No stocks in your portfolio yet.</p>";
    } else {
        container.innerHTML = symbols.map(symbol => {
            const holding = accountData.portfolio[symbol];
            const currentPrice = getStockPrice(symbol);
            const invested = holding.quantity * holding.averagePrice;
            const currentValue = holding.quantity * currentPrice;
            const pnl = currentValue - invested;
            const pnlColor = pnl >= 0 ? "#16a34a" : "#dc2626";

            return `
                <div class="stock-card portfolio-position">
                    <h3>${escapeHTML(symbol)}</h3>
                    <p>${escapeHTML(stockNames[symbol] || symbol)}</p>
                    <p>Quantity: <b>${holding.quantity}</b></p>
                    <p>Average Price: <b>${formatMoney(holding.averagePrice)}</b></p>
                    <p>Current Price: <b>${formatMoney(currentPrice)}</b></p>
                    <p>Invested: <b>${formatMoney(invested)}</b></p>
                    <p>Current Value: <b>${formatMoney(currentValue)}</b></p>
                    <p>Unrealised P&L:
                        <b style="color:${pnlColor}">
                            ${pnl >= 0 ? "+" : ""}${formatMoney(pnl)}
                        </b>
                    </p>
                    <button class="exit-position-btn"
                        onclick="openExitPosition('${escapeHTML(symbol)}')">
                        EXIT POSITION
                    </button>
                </div>
            `;
        }).join("");
    }

    const investment = document.getElementById("portfolioInvestment");
    const value = document.getElementById("portfolioValue");

    if (investment) investment.textContent = formatMoney(getTotalInvestment());
    if (value) value.textContent = formatMoney(getPortfolioValue());
}

/* ================= WATCHLIST ================= */

function toggleWatchlist(symbol) {
    if (!stocks[symbol]) return;

    const index = accountData.watchlist.indexOf(symbol);

    if (index >= 0) {
        accountData.watchlist.splice(index, 1);
        tpToast(symbol + " removed from watchlist.", "info");
    } else {
        accountData.watchlist.push(symbol);
        tpToast(symbol + " added to watchlist.", "success");
    }

    saveData();
    updateWatchlist();
    updateAdvancedMarket();
}

function updateWatchlist() {
    const container = document.getElementById("watchlist");
    if (!container) return;

    if (accountData.watchlist.length === 0) {
        container.innerHTML = "<p>Your watchlist is empty.</p>";
        return;
    }

    container.innerHTML = accountData.watchlist.map(symbol => `
        <div class="stock-card">
            <h3>${escapeHTML(symbol)}</h3>
            <p>${escapeHTML(stockNames[symbol] || symbol)}</p>
            <h2>${formatMoney(getStockPrice(symbol))}</h2>
            <button onclick="selectStock('${escapeHTML(symbol)}')">
                TRADE
            </button>
            <button onclick="toggleWatchlist('${escapeHTML(symbol)}')">
                REMOVE
            </button>
        </div>
    `).join("");
}

/* ================= STOCK SELECTION ================= */

function selectStock(symbol) {
    if (!stocks[symbol]) return;

    currentSymbol = symbol;

    const selected = document.getElementById("selectedStock");
    if (selected) selected.value = symbol;

    const chartSymbol = document.getElementById("chartSymbol");
    if (chartSymbol) chartSymbol.textContent = symbol;

    const chartPrice = document.getElementById("chartPrice");
    if (chartPrice) {
        chartPrice.textContent = formatMoney(getStockPrice(symbol));
    }

    updateSelectedPrice();
    initializeChart();
    drawStockChart();
    showSection("chartSection");
}

function updateSelectedPrice() {
    const symbol = document.getElementById("selectedStock")?.value;
    if (!stocks[symbol]) return;

    currentSymbol = symbol;

    const price = document.getElementById("selectedPrice");
    if (price) price.textContent = formatMoney(getStockPrice(symbol));
}

/* ================= MARKET WATCH ================= */

function getMarketChange(symbol) {
    return marketChanges[symbol] || 0;
}

function marketPercentText(symbol) {
    const change = getMarketChange(symbol);
    const base = previousPrices[symbol] || stocks[symbol] || 1;

    return ((change / base) * 100).toFixed(2) + "%";
}

function marketColor(symbol) {
    return getMarketChange(symbol) >= 0 ? "#16a34a" : "#dc2626";
}

function marketStockCard(symbol) {
    const price = getStockPrice(symbol);
    const change = getMarketChange(symbol);
    const percent = marketPercentText(symbol);
    const inWatchlist = accountData.watchlist.includes(symbol);

    return `
        <div class="stock-card">
            <h3>${escapeHTML(symbol)}</h3>
            <p>${escapeHTML(stockNames[symbol] || symbol)}</p>
            <h2>${formatMoney(price)}</h2>
            <p style="color:${marketColor(symbol)}">
                ${change >= 0 ? "+" : ""}${formatMoney(change)}
                (${percent})
            </p>
            <button onclick="selectStock('${escapeHTML(symbol)}')">
                TRADE
            </button>
            <button onclick="toggleWatchlist('${escapeHTML(symbol)}')">
                ${inWatchlist ? "REMOVE WATCHLIST" : "ADD WATCHLIST"}
            </button>
        </div>
    `;
}

function updateAdvancedMarket() {
    const container = document.getElementById("advancedMarketList");

    if (container) {
        container.innerHTML = Object.keys(stocks)
            .map(marketStockCard).join("");
    }

    const gainers = document.getElementById("topGainers");
    const losers = document.getElementById("topLosers");

    const sorted = Object.keys(stocks).sort(
        (a, b) => marketPercentValue(b) - marketPercentValue(a)
    );

    if (gainers) {
        gainers.innerHTML = sorted.slice(0, 3)
            .map(marketStockCard).join("");
    }

    if (losers) {
        losers.innerHTML = sorted.slice(-3).reverse()
            .map(marketStockCard).join("");
    }
}

function marketPercentValue(symbol) {
    const base = previousPrices[symbol] || stocks[symbol] || 1;
    return getMarketChange(symbol) / base * 100;
}

function marketSearch(query) {
    const container = document.getElementById("advancedMarketList");
    if (!container) return;

    const search = String(query || "").toLowerCase();

    const results = Object.keys(stocks).filter(symbol =>
        symbol.toLowerCase().includes(search) ||
        stockNames[symbol].toLowerCase().includes(search)
    );

    container.innerHTML = results.length
        ? results.map(marketStockCard).join("")
        : "<p>No matching stocks found.</p>";
}

function searchStocks(query) {
    const container = document.getElementById("exploreStockList");
    if (!container) return;

    const search = String(query || "").toLowerCase();

    const results = Object.keys(stocks).filter(symbol =>
        symbol.toLowerCase().includes(search) ||
        stockNames[symbol].toLowerCase().includes(search)
    );

    container.innerHTML = results.length
        ? results.map(marketStockCard).join("")
        : "<p>No stocks found.</p>";
}

/* ================= DASHBOARD ================= */

function updateDashboard() {
    const investment = document.getElementById("totalInvestment");
    const value = document.getElementById("currentValue");
    const realised = document.getElementById("realisedPnL");
    const unrealised = document.getElementById("unrealisedPnL");

    if (investment) investment.textContent = formatMoney(getTotalInvestment());
    if (value) value.textContent = formatMoney(getPortfolioValue());
    if (realised) realised.textContent = formatMoney(accountData.realisedPnL);
    if (unrealised) unrealised.textContent = formatMoney(getUnrealisedPnL());

    const balance = document.getElementById("balance");
    if (balance) balance.textContent = formatMoney(accountData.balance);

    const stockList = document.getElementById("stockList");

    if (stockList) {
        stockList.innerHTML = Object.keys(stocks)
            .map(marketStockCard).join("");
    }

    const nifty = 24100 + Math.sin(Date.now() / 60000) * 100;
    const sensex = 79500 + Math.cos(Date.now() / 70000) * 250;

    ["niftyValue", "niftyValueMarket"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = nifty.toFixed(2);
    });

    ["sensexValue", "sensexValueMarket"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = sensex.toFixed(2);
    });

    ["niftyChange", "niftyChangeMarket"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = "+0.42%";
    });

    ["sensexChange", "sensexChangeMarket"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = "+0.35%";
    });
}

/* ================= ORDER HISTORY ================= */

function updateHistory() {
    const container = document.getElementById("orderHistory");
    if (!container) return;

    if (accountData.history.length === 0) {
        container.innerHTML = "<p>No order history yet.</p>";
        return;
    }

    container.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Stock</th>
                        <th>Side</th>
                        <th>Qty</th>
                        <th>Price</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Time</th>
                    </tr>
                </thead>
                <tbody>
                    ${accountData.history.map(item => `
                        <tr>
                            <td>${escapeHTML(item.id || "-")}</td>
                            <td>${escapeHTML(item.symbol)}</td>
                            <td style="color:${item.side === "BUY" ? "#16a34a" : "#dc2626"}">
                                ${escapeHTML(item.side)}
                            </td>
                            <td>${item.quantity}</td>
                            <td>${formatMoney(item.price)}</td>
                            <td>${formatMoney(item.total)}</td>
                            <td>${escapeHTML(item.status || "EXECUTED")}</td>
                            <td>${escapeHTML(item.time)}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

/* ================= ANALYTICS ================= */

function updateAnalytics() {
    const investment = document.getElementById("analyticsInvestment");
    const balance = document.getElementById("analyticsBalance");

    if (investment) {
        investment.textContent = formatMoney(getTotalInvestment());
    }

    if (balance) {
        balance.textContent = formatMoney(accountData.balance);
    }
}

/* ================= MAIN UI ================= */

function updateUI() {
    if (!accountData) return;

    updateDashboard();
    updatePortfolio();
    updateWatchlist();
    updateAdvancedMarket();
    updateHistory();
    updateOpenOrders();
    updateAnalytics();
    updateSelectedPrice();

    saveData();
}

/* ================= NAVIGATION ================= */

function showSection(sectionId) {
    document.querySelectorAll("#appPage .section").forEach(section => {
        section.style.display = "none";
    });

    const aliases = {
        home: "homeSection",
        trading: "chartSection",
        chart: "chartSection",
        portfolio: "portfolioSection",
        watchlist: "watchlistSection",
        orders: "openOrdersSection",
        history: "historySection",
        explore: "exploreSection",
        market: "marketSection",
        analytics: "analyticsSection"
    };

    const targetId = aliases[sectionId] || sectionId;
    const target = document.getElementById(targetId);

    if (target) {
        target.style.display = "block";
    }

    document.querySelectorAll(
        ".main-navigation button, .mobile-nav button"
    ).forEach(button => {
        button.classList.remove("active");
    });

    document.querySelectorAll(
        `.main-navigation button[onclick*="${targetId}"],
         .mobile-nav button[onclick*="${targetId}"]`
    ).forEach(button => button.classList.add("active"));

    if (targetId === "chartSection") {
        setTimeout(drawStockChart, 50);
    }

    if (targetId === "openOrdersSection") updateOpenOrders();
    if (targetId === "portfolioSection") updatePortfolio();
    if (targetId === "watchlistSection") updateWatchlist();
    if (targetId === "historySection") updateHistory();
}

/* ================= CHART ENGINE ================= */

function initializeCandles() {
    const base = getStockPrice(currentSymbol);

    const count = currentRange === "1D" ? 50 :
        currentRange === "1W" ? 45 :
        currentRange === "1M" ? 40 :
        currentRange === "3M" ? 35 : 30;

    candles = [];
    let price = base * 0.98;

    for (let i = 0; i < count; i++) {
        const open = price;
        const close = open * (1 + (Math.random() - 0.48) * 0.008);
        const high = Math.max(open, close) * (1 + Math.random() * 0.003);
        const low = Math.min(open, close) * (1 - Math.random() * 0.003);

        candles.push({
            open,
            close,
            high,
            low,
            volume: Math.floor(1000 + Math.random() * 9000)
        });

        price = close;
    }

    candles[candles.length - 1].close = base;
}

function initializeChart() {
    initializeCandles();

    const symbol = document.getElementById("chartSymbol");
    const price = document.getElementById("chartPrice");

    if (symbol) symbol.textContent = currentSymbol;
    if (price) price.textContent = formatMoney(getStockPrice(currentSymbol));

    setTimeout(drawStockChart, 50);
}

function updateCurrentCandle() {
    if (!candles.length) return;

    const current = candles[candles.length - 1];
    const price = getStockPrice(currentSymbol);

    current.close = price;
    current.high = Math.max(current.high, price);
    current.low = Math.min(current.low, price);
}

function addNewCandle() {
    if (!candles.length) return;

    const price = getStockPrice(currentSymbol);

    candles.push({
        open: price,
        close: price,
        high: price,
        low: price,
        volume: Math.floor(1000 + Math.random() * 9000)
    });

    if (candles.length > 60) candles.shift();
}

function changeChart(range) {
    currentRange = range;
    initializeCandles();

    document.querySelectorAll(".chart-controls button").forEach(button => {
        button.classList.toggle(
            "active",
            button.textContent.trim() === range
        );
    });

    drawStockChart();
}

function calculateMA(period) {
    return candles.map((candle, index) => {
        if (index < period - 1) return null;

        const section = candles.slice(index - period + 1, index + 1);

        return section.reduce(
            (sum, item) => sum + item.close, 0
        ) / period;
    });
}

function calculateRSI(period = 14) {
    const closes = candles.map(candle => candle.close);

    if (closes.length <= period) return 50;

    let gains = 0;
    let losses = 0;

    for (let i = closes.length - period; i < closes.length; i++) {
        const difference = closes[i] - closes[i - 1];

        if (difference > 0) gains += difference;
        else losses += Math.abs(difference);
    }

    if (losses === 0) return 100;

    const rs = gains / losses;
    return 100 - (100 / (1 + rs));
}

function drawStockChart() {
    const canvas = document.getElementById("stockChart");

    if (!canvas || !canvas.getContext || !candles.length) return;

    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, rect.width || 600);
    const height = Math.max(250, rect.height || 400);
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    const left = 12;
    const right = 65;
    const top = 20;
    const bottom = 45;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const prices = candles.flatMap(c => [c.high, c.low]);

    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const range = Math.max(maxPrice - minPrice, 1);

    const y = price =>
        top + (maxPrice - price) / range * chartHeight;

    const xStep = chartWidth / candles.length;
    const candleWidth = Math.max(3, xStep * 0.62);

    ctx.strokeStyle = "#edf0f4";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 5; i++) {
        const lineY = top + chartHeight * i / 5;

        ctx.beginPath();
        ctx.moveTo(left, lineY);
        ctx.lineTo(width - right, lineY);
        ctx.stroke();

        const priceLabel = maxPrice - range * i / 5;

        ctx.fillStyle = "#697386";
        ctx.font = "10px Arial";
        ctx.fillText(
            priceLabel.toFixed(2),
            width - right + 5,
            lineY + 4
        );
    }

    candles.forEach((candle, index) => {
        const x = left + index * xStep + xStep / 2;
        const rising = candle.close >= candle.open;
        const color = rising ? "#16a34a" : "#dc2626";

        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(x, y(candle.high));
        ctx.lineTo(x, y(candle.low));
        ctx.stroke();

        const topY = y(Math.max(candle.open, candle.close));
        const bottomY = y(Math.min(candle.open, candle.close));
        const bodyHeight = Math.max(1, bottomY - topY);

        ctx.fillRect(
            x - candleWidth / 2,
            topY,
            candleWidth,
            bodyHeight
        );
    });

    const ma = calculateMA(10);

    ctx.beginPath();
    ctx.strokeStyle = "#2962ff";
    ctx.lineWidth = 1.5;

    let started = false;

    ma.forEach((value, index) => {
        if (value === null) return;

        const x = left + index * xStep + xStep / 2;
        const yy = y(value);

        if (!started) {
            ctx.moveTo(x, yy);
            started = true;
        } else {
            ctx.lineTo(x, yy);
        }
    });

    ctx.stroke();

    const rsi = calculateRSI();

    ctx.fillStyle = "#202633";
    ctx.font = "11px Arial";

    ctx.fillText(
        "MA10: Blue   |   RSI14: " + rsi.toFixed(1),
        left,
        height - 13
    );

    const chartPrice = document.getElementById("chartPrice");

    if (chartPrice) {
        chartPrice.textContent = formatMoney(getStockPrice(currentSymbol));
    }
}

/* ================= SIMULATED MARKET ================= */

function updateMarketPrices() {
    Object.keys(stocks).forEach(symbol => {
        const oldPrice = stocks[symbol];
        const movement = (Math.random() - 0.49) * oldPrice * 0.0015;

        const newPrice = Math.max(1, oldPrice + movement);

        previousPrices[symbol] = oldPrice;
        stocks[symbol] = Number(newPrice.toFixed(2));

        marketChanges[symbol] =
            (marketChanges[symbol] || 0) + stocks[symbol] - oldPrice;
    });

    updateCurrentCandle();
    checkPendingOrders();
    updateUI();
    drawStockChart();
}

function startTimers() {
    stopTimers();

    marketTimer = setInterval(updateMarketPrices, 3000);

    chartTimer = setInterval(() => {
        addNewCandle();
        drawStockChart();
    }, 9000);
}

function stopTimers() {
    if (marketTimer) clearInterval(marketTimer);
    if (chartTimer) clearInterval(chartTimer);

    marketTimer = null;
    chartTimer = null;
}

/* ================= EVENT LISTENERS ================= */

document.addEventListener("DOMContentLoaded", () => {
    createTradeProNotifications();

    const selectedStock = document.getElementById("selectedStock");

    if (selectedStock) {
        selectedStock.addEventListener("change", () => {
            currentSymbol = selectedStock.value;
            updateSelectedPrice();
            initializeChart();
        });
    }

    const orderType = document.getElementById("orderType");

    if (orderType) {
        orderType.addEventListener("change", updateOrderTypeDisplay);
    }

    const marketSearchInput =
        document.getElementById("marketSearchInput");

    if (marketSearchInput) {
        marketSearchInput.addEventListener("input", () => {
            marketSearch(marketSearchInput.value);
        });
    }

    const stockSearch = document.getElementById("stockSearch");

    if (stockSearch) {
        stockSearch.addEventListener("input", () => {
            searchStocks(stockSearch.value);
        });
    }

    updateOrderTypeDisplay();
    checkLogin();
});

window.addEventListener("resize", () => {
    drawStockChart();
});
/* =========================================
   TRADEPRO - FINAL NAVIGATION FIX
========================================= */

window.showSection = function(sectionId) {

    const aliases = {
        homeSection: "home",
        dashboard: "home",
        trade: "trading",
        history: "orders",
        orderHistorySection: "orders"
    };

    const actualId = aliases[sectionId] || sectionId;

    const sections = document.querySelectorAll(
        "#appPage .section"
    );

    sections.forEach(section => {
        section.style.display = "none";
    });

    const target = document.getElementById(actualId);

    if (!target) {
        console.error("TradePro: Section not found:", actualId);
        return;
    }

    target.style.display = "block";

    document.querySelectorAll(
        ".main-navigation button, .mobile-nav button"
    ).forEach(button => {
        button.classList.remove("active");

        if (button.getAttribute("onclick")?.includes(
            "'" + actualId + "'"
        )) {
            button.classList.add("active");
        }
    });

    if (actualId === "chartSection") {
        setTimeout(() => {
            if (typeof drawStockChart === "function") {
                drawStockChart();
            }
        }, 100);
    }

    if (actualId === "portfolioSection") {
        if (typeof updatePortfolio === "function") {
            updatePortfolio();
        }
    }

    if (actualId === "openOrdersSection") {
        if (typeof updateOpenOrders === "function") {
            updateOpenOrders();
        }
    }

    if (actualId === "orders") {
        if (typeof updateHistory === "function") {
            updateHistory();
        }
    }
};
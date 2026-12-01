import { useEffect, useMemo, useState } from "react";
import "./App.css";
import "./OrdersTracking.css";

const API_BASE = "https://sam-and-co.onrender.com/api";
const PRODUCT_API = `${API_BASE}/products`;
const LOGIN_API = `${API_BASE}/admin/login`;
const ORDER_API = `${API_BASE}/orders`;

const categories = [
  { name: "All", label: "All Products", icon: "🛍️", keywords: [] },
  { name: "Headphones", label: "Headphones", icon: "🎧", keywords: ["headphone", "headset"] },
  { name: "Mobiles", label: "Mobiles", icon: "📱", keywords: ["mobile", "phone", "smartphone"] },
  { name: "Smartwatches", label: "Smartwatches", icon: "⌚", keywords: ["watch", "smartwatch"] },
  { name: "Speakers", label: "Speakers", icon: "🔊", keywords: ["speaker"] },
  { name: "Laptops", label: "Laptops", icon: "💻", keywords: ["laptop", "notebook"] },
  { name: "Accessories", label: "Accessories", icon: "⚡", keywords: ["accessory", "charger", "mouse", "keyboard"] },
];

const emptyForm = {
  name: "",
  category: "Accessories",
  price: "",
  description: "",
  image: "",
};

function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [token, setToken] = useState(
    () => localStorage.getItem("samco_token") || ""
  );

  const [showLogin, setShowLogin] = useState(false);
  const [loginForm, setLoginForm] = useState({
    email: "",
    password: "",
  });
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  // Load saved cart from localStorage
  const [cart, setCart] = useState(() => {
    try {
      const savedCart = localStorage.getItem("samco_cart");
      const parsedCart = savedCart ? JSON.parse(savedCart) : [];
      return Array.isArray(parsedCart) ? parsedCart : [];
    } catch {
      return [];
    }
  });

  const [showCart, setShowCart] = useState(false);

  // Checkout states
  const [showCheckout, setShowCheckout] = useState(false);

  const [checkoutForm, setCheckoutForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

  // Admin order management
  const [showOrders, setShowOrders] = useState(false);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");

  // Customer order tracking
  const [showTracking, setShowTracking] = useState(false);
  const [trackingForm, setTrackingForm] = useState({
    orderNumber: "",
    email: "",
  });
  const [trackingOrder, setTrackingOrder] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  // Fetch products from MongoDB
  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(PRODUCT_API);

      if (!response.ok) {
        throw new Error("Unable to fetch products");
      }

      const data = await response.json();
      setProducts(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Save cart whenever it changes
  useEffect(() => {
    localStorage.setItem("samco_cart", JSON.stringify(cart));
  }, [cart]);

  // Admin login
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);

    try {
      const response = await fetch(LOGIN_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(loginForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      localStorage.setItem("samco_token", data.token);
      setToken(data.token);
      setShowLogin(false);
      setLoginForm({ email: "", password: "" });

      alert(`Welcome, ${data.admin.name}!`);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  // Admin logout
  const handleLogout = () => {
    localStorage.removeItem("samco_token");
    setToken("");
    setForm(emptyForm);
    setEditingId(null);
    setShowLogin(false);
    alert("Logged out successfully!");
  };

  const handleAuthFailure = () => {
    localStorage.removeItem("samco_token");
    setToken("");
    setEditingId(null);
    setShowOrders(false);
    alert("Your session has expired. Please log in again.");
  };

  // Fetch all orders for the admin dashboard
  const fetchOrders = async () => {
    if (!token) return;

    try {
      setOrdersLoading(true);
      setOrdersError("");

      const response = await fetch(ORDER_API, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleAuthFailure();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to load orders.");
      }

      setOrders(Array.isArray(data) ? data : data.orders || []);
    } catch (err) {
      setOrdersError(err.message || "Unable to load orders.");
    } finally {
      setOrdersLoading(false);
    }
  };

  // Update an order's status from the admin dashboard
  const handleUpdateOrderStatus = async (orderId, orderStatus) => {
    try {
      const response = await fetch(`${ORDER_API}/${orderId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderStatus }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleAuthFailure();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to update order status.");
      }

      const updatedOrder = data.order || data;

      setOrders((previous) =>
        previous.map((order) =>
          order._id === orderId ? updatedOrder : order
        )
      );
    } catch (err) {
      alert(err.message || "Unable to update order status.");
      fetchOrders();
    }
  };

  // Customer order tracking: order number + checkout email
  const handleTrackOrder = async (e) => {
    e.preventDefault();

    setTrackingLoading(true);
    setTrackingError("");
    setTrackingOrder(null);

    try {
      const params = new URLSearchParams({
        orderNumber: trackingForm.orderNumber.trim(),
        email: trackingForm.email.trim(),
      });

      const response = await fetch(
        `${ORDER_API}/track?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Order not found. Check your details."
        );
      }

      setTrackingOrder(data.order || data);
    } catch (err) {
      setTrackingError(
        err.message || "Unable to track this order."
      );
    } finally {
      setTrackingLoading(false);
    }
  };

  // Add or update product
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      alert("Please login as admin first.");
      return;
    }

    const isEditing = Boolean(editingId);

    try {
      const response = await fetch(
        isEditing ? `${PRODUCT_API}/${editingId}` : PRODUCT_API,
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...form,
            price: Number(form.price),
          }),
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleAuthFailure();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Product operation failed");
      }

      setForm(emptyForm);
      setEditingId(null);
      await fetchProducts();

      alert(isEditing ? "Product updated!" : "Product added!");
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEdit = (product) => {
    setForm({
      name: product.name,
      category: product.category || "Accessories", 
      price: product.price,
      description: product.description || "",
      image: product.image || "",
    });

    setEditingId(product._id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  // Delete product
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) {
      return;
    }

    try {
      const response = await fetch(`${PRODUCT_API}/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleAuthFailure();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete product");
      }

      setProducts((previous) =>
        previous.filter((product) => product._id !== id)
      );

      setCart((previous) =>
        previous.filter((item) => item._id !== id)
      );

      alert("Product deleted successfully!");
    } catch (err) {
      alert(err.message);
    }
  };

  // Search and category filtering
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const query = search.toLowerCase();

      const matchesSearch =
        product.name.toLowerCase().includes(query) ||
        (product.description || "").toLowerCase().includes(query);

      const matchesCategory =
  activeCategory === "All" ||
  product.category === activeCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, activeCategory]);

  // Add product to cart
  const addToCart = (product) => {
    setCart((previous) => {
      const existing = previous.find((item) => item._id === product._id);

      if (existing) {
        return previous.map((item) =>
          item._id === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previous, { ...product, quantity: 1 }];
    });

    alert(`${product.name} added to cart!`);
  };

  // Update product quantity
  const updateQuantity = (id, change) => {
    setCart((previous) =>
      previous
        .map((item) =>
          item._id === id
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  // Remove item from cart
  const removeCartItem = (id) => {
    setCart((previous) =>
      previous.filter((item) => item._id !== id)
    );
  };

  // Open checkout from cart
  const openCheckout = () => {
    if (!cart.length) return;

    setCheckoutError("");
    setPlacedOrder(null);
    setShowCart(false);
    setShowCheckout(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Place order through backend
  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setCheckoutError("");

    if (!cart.length) {
      setCheckoutError(
        "Your cart is empty. Add a product before placing an order."
      );
      return;
    }

    setCheckoutLoading(true);

    try {
      const response = await fetch(ORDER_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer: checkoutForm,
          items: cart.map((item) => ({
            productId: item._id,
            quantity: item.quantity,
          })),
          paymentMethod,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to place your order. Please try again."
        );
      }

      if (!data.order) {
        throw new Error(
          "The server did not return order details. Please contact the store administrator."
        );
      }

      setPlacedOrder(data.order);
      setCart([]);

      setCheckoutForm({
        name: "",
        email: "",
        phone: "",
        address: "",
        city: "",
        state: "",
        pincode: "",
      });

      setPaymentMethod("COD");

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setCheckoutError(
        err.message || "Something went wrong while placing your order."
      );
    } finally {
      setCheckoutLoading(false);
    }
  };

  // Continue shopping after order
  const continueShopping = () => {
    setPlacedOrder(null);
    setShowCheckout(false);
    setCheckoutError("");
    setActiveCategory("All");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Cart calculations
  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const cartTotal = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0
  );

  const featuredProduct = products[0];

  const scrollToProducts = () => {
    document.getElementById("products")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  return (
        <div className="app">

      {/* NAVBAR */}
      <header className="navbar">
        <a href="#" className="brand">
          <span>Sam</span>
          <span className="brand-amp">&</span>
          <span>Co.</span>
          <small>TECHNOLOGY FOR EVERYDAY</small>
        </a>

        <nav className="main-nav">
          <a href="#">Home</a>
          <a href="#categories">Categories</a>
          <a href="#products">Products</a>
          <a href="#footer">Contact</a>
        </nav>

        <div className="nav-actions">
          <div className="nav-search">
            <span>⌕</span>
            <input
              type="search"
              placeholder="Search products..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                scrollToProducts();
              }}
            />
          </div>

          <button
            className="cart-button"
            onClick={() => setShowCart(true)}
            aria-label="Open shopping cart"
          >
            🛒 <span className="cart-count">{cartCount}</span>
          </button>

          {token ? (
            <>
              <span className="admin-label">Admin</span>

              <button
                className="nav-login"
                onClick={() => {
                  setShowOrders(true);
                  setShowTracking(false);
                  setShowCheckout(false);
                  fetchOrders();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Manage Orders
              </button>

              <button className="nav-login" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                className="nav-login"
                onClick={() => {
                  setShowTracking(true);
                  setShowOrders(false);
                  setShowCheckout(false);
                  setTrackingOrder(null);
                  setTrackingError("");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Track Order
              </button>

              <button
                className="nav-login"
                onClick={() => setShowLogin(!showLogin)}
              >
                Admin Login
              </button>
            </>
          )}
        </div>
      </header>

      {/* ADMIN LOGIN */}
      {showLogin && !token && (
        <section className="login-section">
          <h2>Admin Login</h2>
          <p>Sign in to manage your Sam&Co store.</p>

          <form onSubmit={handleLogin}>
            <input
              type="email"
              placeholder="Admin Email"
              value={loginForm.email}
              onChange={(e) =>
                setLoginForm({ ...loginForm, email: e.target.value })
              }
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={loginForm.password}
              onChange={(e) =>
                setLoginForm({ ...loginForm, password: e.target.value })
              }
              required
            />

            {loginError && <p className="error">{loginError}</p>}

            <button type="submit" disabled={loginLoading}>
              {loginLoading ? "Logging in..." : "Login"}
            </button>

            <button
              type="button"
              className="cancel-btn"
              onClick={() => setShowLogin(false)}
            >
              Cancel
            </button>
          </form>
        </section>
      )}

      {/* ADMIN ORDERS DASHBOARD */}
      {showOrders && token && (
        <main className="checkout-page">
          <div className="new-page-container">
            <div className="new-page-header">
              <div>
                <span className="eyebrow dark-eyebrow">
                  SAM&CO ADMIN
                </span>
                <h1>Order Management</h1>
                <p>View customer orders and manage delivery progress.</p>
              </div>

              <button
                className="new-page-close"
                onClick={() => setShowOrders(false)}
              >
                ×
              </button>
            </div>

            <div className="new-page-toolbar">
              <strong>{orders.length} Orders</strong>

              <button
                className="primary-button"
                onClick={fetchOrders}
                disabled={ordersLoading}
              >
                {ordersLoading ? "Refreshing..." : "↻ Refresh Orders"}
              </button>
            </div>

            {ordersError && (
              <p className="new-page-error">{ordersError}</p>
            )}

            {ordersLoading ? (
              <p className="new-page-message">Loading orders...</p>
            ) : orders.length === 0 ? (
              <p className="new-page-message">No orders found yet.</p>
            ) : (
              <div className="new-orders-list">
                {orders.map((order) => (
                  <article className="new-order-card" key={order._id}>
                    <div className="new-order-top">
                      <div>
                        <span className="new-order-label">
                          ORDER NUMBER
                        </span>
                        <h3>{order.orderNumber}</h3>
                        <small>
                          {new Date(order.createdAt).toLocaleString("en-IN")}
                        </small>
                      </div>

                      <span className="new-order-status">
                        {order.orderStatus}
                      </span>
                    </div>

                    <div className="new-order-details">
                      <div>
                        <span>Customer</span>
                        <strong>{order.customer?.name || "N/A"}</strong>
                      </div>

                      <div>
                        <span>Email</span>
                        <strong>{order.customer?.email || "N/A"}</strong>
                      </div>

                      <div>
                        <span>Phone</span>
                        <strong>{order.customer?.phone || "N/A"}</strong>
                      </div>

                      <div>
                        <span>Payment method</span>
                        <strong>{order.paymentMethod}</strong>
                      </div>

                      <div>
                        <span>Payment status</span>
                        <strong>{order.paymentStatus}</strong>
                      </div>

                      <div>
                        <span>Total amount</span>
                        <strong>
                          ₹{Number(order.totalAmount).toLocaleString("en-IN")}
                        </strong>
                      </div>

                      <div className="new-order-address">
                        <span>Delivery address</span>
                        <strong>
                          {order.customer?.address},{" "}
                          {order.customer?.city},{" "}
                          {order.customer?.state} -{" "}
                          {order.customer?.pincode}
                        </strong>
                      </div>
                    </div>

                    <div className="new-order-products">
                      <strong>Ordered products</strong>

                      {order.items?.map((item, index) => (
                        <div key={item._id || index}>
                          <span>
                            {item.name} × {item.quantity}
                          </span>
                          <strong>
                            ₹{(
                              Number(item.price) * Number(item.quantity)
                            ).toLocaleString("en-IN")}
                          </strong>
                        </div>
                      ))}
                    </div>

                    <div className="new-order-actions">
                      <label htmlFor={`status-${order._id}`}>
                        Update order status
                      </label>

                      <select
                        id={`status-${order._id}`}
                        value={order.orderStatus}
                        disabled={
                          order.orderStatus === "DELIVERED" ||
                          order.orderStatus === "CANCELLED"
                        }
                        onChange={(e) =>
                          handleUpdateOrderStatus(
                            order._id,
                            e.target.value
                          )
                        }
                      >
                        <option value="PENDING">Pending</option>
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="SHIPPED">Shipped</option>
                        <option value="DELIVERED">Delivered</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <button
              className="text-button"
              onClick={() => setShowOrders(false)}
            >
              ← Back to store
            </button>
          </div>
        </main>
      )}

      {/* CUSTOMER ORDER TRACKING */}
      {showTracking && (
        <main className="checkout-page">
          <div className="new-page-container new-tracking-container">
            <div className="new-page-header">
              <div>
                <span className="eyebrow dark-eyebrow">
                  SAM&CO DELIVERY
                </span>
                <h1>Track Your Order</h1>
                <p>
                  Enter your order number and email to check your order.
                </p>
              </div>

              <button
                className="new-page-close"
                onClick={() => setShowTracking(false)}
              >
                ×
              </button>
            </div>

            <form
              className="new-tracking-form"
              onSubmit={handleTrackOrder}
            >
              <label>
                Order number
                <input
                  type="text"
                  placeholder="Example: SAM123456789"
                  value={trackingForm.orderNumber}
                  onChange={(e) =>
                    setTrackingForm({
                      ...trackingForm,
                      orderNumber: e.target.value,
                    })
                  }
                  required
                />
              </label>

              <label>
                Email address used during checkout
                <input
                  type="email"
                  placeholder="Enter your registered email"
                  value={trackingForm.email}
                  onChange={(e) =>
                    setTrackingForm({
                      ...trackingForm,
                      email: e.target.value,
                    })
                  }
                  required
                />
              </label>

              <button
                type="submit"
                className="primary-button"
                disabled={trackingLoading}
              >
                {trackingLoading ? "Checking..." : "Track Order →"}
              </button>
            </form>

            {trackingError && (
              <p className="new-page-error">{trackingError}</p>
            )}

            {trackingOrder && (
              <div className="new-tracking-result">
                <span className="eyebrow dark-eyebrow">ORDER FOUND</span>

                <h2>{trackingOrder.orderNumber}</h2>

                <div className="new-order-details">
                  <div>
                    <span>Customer</span>
                    <strong>
                      {trackingOrder.customer?.name ||
                        trackingOrder.customerName ||
                        "Customer"}
                    </strong>
                  </div>

                  <div>
                    <span>Order total</span>
                    <strong>
                      ₹{Number(
                        trackingOrder.totalAmount
                      ).toLocaleString("en-IN")}
                    </strong>
                  </div>

                  <div>
                    <span>Payment method</span>
                    <strong>{trackingOrder.paymentMethod}</strong>
                  </div>

                  <div>
                    <span>Payment status</span>
                    <strong>{trackingOrder.paymentStatus}</strong>
                  </div>
                </div>

                <div className="new-tracking-progress">
                  <h3>Delivery progress</h3>

                  {[
                    "PENDING",
                    "CONFIRMED",
                    "SHIPPED",
                    "DELIVERED",
                  ].map((status, index) => {
                    const stages = [
                      "PENDING",
                      "CONFIRMED",
                      "SHIPPED",
                      "DELIVERED",
                    ];

                    const currentIndex = stages.indexOf(
                      trackingOrder.orderStatus
                    );

                    const completed =
                      trackingOrder.orderStatus !== "CANCELLED" &&
                      currentIndex >= index;

                    return (
                      <div
                        className={`new-tracking-stage ${
                          completed ? "completed" : ""
                        }`}
                        key={status}
                      >
                        <span>{completed ? "✓" : index + 1}</span>
                        <strong>{status}</strong>
                      </div>
                    );
                  })}

                  {trackingOrder.orderStatus === "CANCELLED" && (
                    <p className="new-page-error">
                      This order has been cancelled.
                    </p>
                  )}
                </div>

                <div className="new-order-products">
                  <strong>Order items</strong>

                  {trackingOrder.items?.map((item, index) => (
                    <div key={item._id || index}>
                      <span>
                        {item.name} × {item.quantity}
                      </span>
                      <strong>
                        ₹{(
                          Number(item.price) * Number(item.quantity)
                        ).toLocaleString("en-IN")}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              className="text-button"
              onClick={() => setShowTracking(false)}
            >
              ← Back to store
            </button>
          </div>
        </main>
      )}

      {/* CHECKOUT PAGE */}
      {showCheckout && !showOrders && !showTracking ? (
        <main className="checkout-page">

          {placedOrder ? (
            <section className="order-success">
              <div className="success-icon">✓</div>

              <span className="eyebrow dark-eyebrow">
                ORDER PLACED
              </span>

              <h1>Thank you for shopping with Sam&Co.</h1>

              <p>
                Your order has been saved successfully.
                This is a demo store; no real payment has been collected.
              </p>

              <div className="success-order-card">
                <div>
                  <span>Order number</span>
                  <strong>{placedOrder.orderNumber}</strong>
                </div>

                <div>
                  <span>Order total</span>
                  <strong>
                    ₹{Number(placedOrder.totalAmount).toLocaleString("en-IN")}
                  </strong>
                </div>

                <div>
                  <span>Payment method</span>
                  <strong>
                    {placedOrder.paymentMethod === "DEMO_ONLINE"
                      ? "Demo Online Payment"
                      : "Cash on Delivery"}
                  </strong>
                </div>

                <div>
                  <span>Payment status</span>
                  <strong>{placedOrder.paymentStatus}</strong>
                </div>

                <div>
                  <span>Order status</span>
                  <strong>{placedOrder.orderStatus}</strong>
                </div>
              </div>

              {placedOrder.paymentMethod === "DEMO_ONLINE" && (
                <p className="demo-payment-note">
                  Demo payment successful — no actual money was charged.
                </p>
              )}

              <button
                className="primary-button"
                onClick={continueShopping}
              >
                Continue Shopping →
              </button>
            </section>
          ) : (
            <div className="checkout-container">

              <div className="checkout-top">
                <div>
                  <span className="eyebrow dark-eyebrow">
                    ALMOST YOURS
                  </span>

                  <h1>Checkout</h1>

                  <p>
                    Enter your delivery details and review your order.
                  </p>
                </div>

                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setShowCheckout(false);
                    setShowCart(true);
                  }}
                >
                  ← Back to cart
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="checkout-empty">
                  <span>🛒</span>
                  <h2>Your cart is empty</h2>

                  <p>
                    Add a product to your cart before proceeding to checkout.
                  </p>

                  <button
                    className="primary-button"
                    onClick={continueShopping}
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <div className="checkout-layout">

                  {/* CUSTOMER DETAILS AND PAYMENT */}
                  <form
                    className="checkout-form"
                    onSubmit={handlePlaceOrder}
                  >

                    <section className="checkout-panel">
                      <span className="checkout-step">
                        01 / DELIVERY
                      </span>

                      <h2>Customer details</h2>

                      <div className="checkout-fields">

                        <label>
                          Full name
                          <input
                            type="text"
                            value={checkoutForm.name}
                            onChange={(e) =>
                              setCheckoutForm({
                                ...checkoutForm,
                                name: e.target.value,
                              })
                            }
                            placeholder="Enter your full name"
                            autoComplete="name"
                            required
                          />
                        </label>

                        <label>
                          Email address
                          <input
                            type="email"
                            value={checkoutForm.email}
                            onChange={(e) =>
                              setCheckoutForm({
                                ...checkoutForm,
                                email: e.target.value,
                              })
                            }
                            placeholder="you@example.com"
                            autoComplete="email"
                            required
                          />
                        </label>

                        <label>
                          Phone number
                          <input
                            type="tel"
                            value={checkoutForm.phone}
                            onChange={(e) =>
                              setCheckoutForm({
                                ...checkoutForm,
                                phone: e.target.value,
                              })
                            }
                            placeholder="10-digit mobile number"
                            autoComplete="tel"
                            pattern="[0-9]{10}"
                            maxLength="10"
                            title="Enter a valid 10-digit mobile number"
                            required
                          />
                        </label>

                        <label className="checkout-full-field">
                          Delivery address
                          <textarea
                            value={checkoutForm.address}
                            onChange={(e) =>
                              setCheckoutForm({
                                ...checkoutForm,
                                address: e.target.value,
                              })
                            }
                            placeholder="House number, street, area"
                            autoComplete="street-address"
                            rows="3"
                            required
                          />
                        </label>

                        <label>
                          City
                          <input
                            type="text"
                            value={checkoutForm.city}
                            onChange={(e) =>
                              setCheckoutForm({
                                ...checkoutForm,
                                city: e.target.value,
                              })
                            }
                            placeholder="City"
                            autoComplete="address-level2"
                            required
                          />
                        </label>

                        <label>
                          State
                          <input
                            type="text"
                            value={checkoutForm.state}
                            onChange={(e) =>
                              setCheckoutForm({
                                ...checkoutForm,
                                state: e.target.value,
                              })
                            }
                            placeholder="State"
                            autoComplete="address-level1"
                            required
                          />
                        </label>

                        <label>
                          PIN code
                          <input
                            type="text"
                            value={checkoutForm.pincode}
                            onChange={(e) =>
                              setCheckoutForm({
                                ...checkoutForm,
                                pincode: e.target.value,
                              })
                            }
                            placeholder="6-digit PIN code"
                            autoComplete="postal-code"
                            pattern="[0-9]{6}"
                            maxLength="6"
                            title="Enter a valid 6-digit PIN code"
                            required
                          />
                        </label>

                      </div>
                    </section>

                    {/* PAYMENT METHOD */}
                    <section className="checkout-panel">
                      <span className="checkout-step">
                        02 / PAYMENT
                      </span>

                      <h2>Choose payment method</h2>

                      <div className="payment-options">

                        <label
                          className={`payment-option ${
                            paymentMethod === "COD"
                              ? "payment-selected"
                              : ""
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="COD"
                            checked={paymentMethod === "COD"}
                            onChange={(e) =>
                              setPaymentMethod(e.target.value)
                            }
                          />

                          <span className="payment-option-icon">
                            💵
                          </span>

                          <span>
                            <strong>Cash on Delivery</strong>
                            <small>
                              Pay when your order arrives
                            </small>
                          </span>
                        </label>

                        <label
                          className={`payment-option ${
                            paymentMethod === "DEMO_ONLINE"
                              ? "payment-selected"
                              : ""
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="DEMO_ONLINE"
                            checked={paymentMethod === "DEMO_ONLINE"}
                            onChange={(e) =>
                              setPaymentMethod(e.target.value)
                            }
                          />

                          <span className="payment-option-icon">
                            💳
                          </span>

                          <span>
                            <strong>Online Payment (Demo)</strong>
                            <small>
                              Simulated payment for project demonstration only
                            </small>
                          </span>
                        </label>

                      </div>

                      <p className="demo-payment-note">
                        Demo store only: no real payment gateway is connected
                        and no actual money will be charged.
                      </p>
                    </section>

                    {checkoutError && (
                      <p className="checkout-error">
                        {checkoutError}
                      </p>
                    )}

                    <button
                      className="checkout-place-button"
                      type="submit"
                      disabled={checkoutLoading}
                    >
                      {checkoutLoading
                        ? "Placing your order..."
                        : "Place Order"}

                      {!checkoutLoading && <span>→</span>}
                    </button>

                  </form>

                  {/* ORDER SUMMARY */}
                  <aside className="checkout-summary">
                    <span className="checkout-step">
                      03 / SUMMARY
                    </span>

                    <h2>Your order</h2>

                    <div className="checkout-summary-items">
                      {cart.map((item) => (
                        <div
                          className="checkout-summary-item"
                          key={item._id}
                        >
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                            />
                          ) : (
                            <div className="checkout-summary-placeholder">
                              📦
                            </div>
                          )}

                          <div>
                            <strong>{item.name}</strong>
                            <small>Qty: {item.quantity}</small>
                          </div>

                          <b>
                            ₹
                            {(
                              Number(item.price) * item.quantity
                            ).toLocaleString("en-IN")}
                          </b>
                        </div>
                      ))}
                    </div>

                    <div className="checkout-total-row">
                      <span>Subtotal</span>
                      <strong>
                        ₹{cartTotal.toLocaleString("en-IN")}
                      </strong>
                    </div>

                    <div className="checkout-total-row">
                      <span>Delivery</span>
                      <strong>To be confirmed</strong>
                    </div>

                    <div className="checkout-grand-total">
                      <span>Estimated total</span>
                      <strong>
                        ₹{cartTotal.toLocaleString("en-IN")}
                      </strong>
                    </div>

                    <p className="checkout-secure-note">
                      The server recalculates the order total using the saved
                      product prices.
                    </p>
                  </aside>

                </div>
              )}
            </div>
          )}
        </main>
      ) : !showOrders && !showTracking ? (
        <>
                  {/* HERO */}
          <main>
            <section className="hero">
              <div className="hero-content">
                <span className="eyebrow">
                  THE NEXT GENERATION OF TECH
                </span>

                <h1>
                  Technology that
                  <br />
                  <span>moves you.</span>
                </h1>

                <p>
                  Discover thoughtfully selected electronics that make
                  every day smarter, simpler and more exciting.
                </p>

                <button
                  className="primary-button"
                  onClick={scrollToProducts}
                >
                  Explore Products <span>→</span>
                </button>

                <div className="hero-note">
                  <span>✦</span> Discover something new with Sam&Co.
                </div>
              </div>

              <div className="hero-visual">
  <div className="hero-placeholder">✦</div>

  <div className="hero-product-tag">
    <span>DISCOVER YOUR NEXT FAVOURITE</span>

    <strong>Technology for every moment.</strong>

    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "8px",
        marginTop: "12px",
      }}
    >
      {categories.slice(1, 4).map((category) => (
        <button
          key={category.name}
          type="button"
          onClick={() => {
            setActiveCategory(category.name);
            scrollToProducts();
          }}
          style={{
            border: "1px solid rgba(20, 36, 58, 0.18)",
            borderRadius: "999px",
            padding: "8px 12px",
            background: "#ffffff",
            color: "#14243a",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {category.icon} {category.label}
        </button>
      ))}
    </div>
  </div>

   
                <div className="hero-orbit orbit-one" />
                <div className="hero-orbit orbit-two" />
              </div>

              <div className="hero-bottom-label">
                SAM&CO / EST. 2026
              </div>
            </section>

            {/* SERVICE STRIP */}
            <section className="service-strip">
              <div>
                <span>🚚</span>
                <p>
                  <strong>Convenient Shopping</strong>
                  <small>Browse from anywhere</small>
                </p>
              </div>

              <div>
                <span>🔒</span>
                <p>
                  <strong>Secure Experience</strong>
                  <small>Protected shopping journey</small>
                </p>
              </div>

              <div>
                <span>✦</span>
                <p>
                  <strong>Curated Technology</strong>
                  <small>Explore modern essentials</small>
                </p>
              </div>

              <div>
                <span>💬</span>
                <p>
                  <strong>Customer Support</strong>
                  <small>We're here to help</small>
                </p>
              </div>
            </section>

            {/* CATEGORIES */}
            <section className="category-section" id="categories">
              <div className="section-heading">
                <div>
                  <span className="eyebrow dark-eyebrow">
                    FIND YOUR NEXT FAVOURITE
                  </span>

                  <h2>Shop by Category</h2>

                  <p>
                    Explore technology for every part of your day.
                  </p>
                </div>

                <button
                  className="text-button"
                  onClick={() => {
                    setActiveCategory("All");
                    scrollToProducts();
                  }}
                >
                  View all products →
                </button>
              </div>

              <div className="category-grid">
                {categories.map((category) => (
                  <button
                    className={`category-card ${
                      activeCategory === category.name
                        ? "category-active"
                        : ""
                    }`}
                    key={category.name}
                    onClick={() => {
                      setActiveCategory(category.name);
                      scrollToProducts();
                    }}
                  >
                    <span className="category-icon">
                      {category.icon}
                    </span>

                    <strong>{category.label}</strong>

                    <span className="category-arrow">↗</span>
                  </button>
                ))}
              </div>
            </section>

            {/* ADMIN PRODUCT MANAGEMENT */}
            {token && (
              <section className="product-form" id="admin-panel">
                <div className="admin-form-heading">
                  <span className="eyebrow dark-eyebrow">
                    STORE MANAGEMENT
                  </span>

                  <h2>
                    {editingId ? "Edit Product" : "Add New Product"}
                  </h2>

                  <p>
                    Manage the products displayed in your Sam&Co store.
                  </p>
                </div>

                <form onSubmit={handleSubmit}>
                  <input
                    type="text"
                    placeholder="Product Name"
                    value={form.name}
                    onChange={(e) =>
                      setForm({ ...form, name: e.target.value })
                    }
                    required
                  />

                  <select
  value={form.category}
  onChange={(e) =>
    setForm({ ...form, category: e.target.value })
  }
  required
>
  <option value="Headphones">Headphones</option>
  <option value="Mobiles">Mobiles</option>
  <option value="Smartwatches">Smartwatches</option>
  <option value="Speakers">Speakers</option>
  <option value="Laptops">Laptops</option>
  <option value="Accessories">Accessories</option>
</select>

                  <input
                    type="number"
                    placeholder="Product Price"
                    min="0"
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: e.target.value })
                    }
                    required
                  />

                  <textarea
                    placeholder="Product Description"
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    required
                  />

                  <input
                    type="url"
                    placeholder="Product Image URL (optional)"
                    value={form.image}
                    onChange={(e) =>
                      setForm({ ...form, image: e.target.value })
                    }
                  />

                  <div className="admin-form-buttons">
                    <button type="submit" className="primary-button">
                      {editingId ? "Update Product" : "Add Product"}
                    </button>

                    {editingId && (
                      <button
                        type="button"
                        className="cancel-btn"
                        onClick={cancelEdit}
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}

            {/* ALL PRODUCTS */}
            <section className="products-section" id="products">
              <div className="section-heading">
                <div>
                  <span className="eyebrow dark-eyebrow">
                    OUR COLLECTION
                  </span>

                  <h2>All Products</h2>

                  <p>
                    Explore our complete collection of technology.
                  </p>
                </div>

                <span className="product-count">
                  {filteredProducts.length} PRODUCTS
                </span>
              </div>

              {loading && (
                <p className="status-message">Loading products...</p>
              )}

              {error && <p className="error">{error}</p>}

              {!loading && !error && filteredProducts.length === 0 && (
                <div className="empty-products">
                  <span>⌕</span>
                  <h3>No products found</h3>

                  <p>
                    Try another search or choose a different category.
                  </p>

                  <button
                    className="text-button"
                    onClick={() => {
                      setSearch("");
                      setActiveCategory("All");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}

              <div className="product-grid">
                {filteredProducts.map((product) => (
                  <article className="product-card" key={product._id}>
                    <div className="product-image-wrap">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                        />
                      ) : (
                        <div className="image-placeholder">
                          No Image
                        </div>
                      )}

                      <span className="product-tag">
                        SAM&CO PICK
                      </span>
                    </div>

                    <div className="product-info">
                      <span className="product-subtitle">
                        ELECTRONICS
                      </span>

                      <h3>{product.name}</h3>

                      <p>{product.description}</p>

                      <div className="product-card-bottom">
                        <strong className="product-price">
                          ₹{Number(product.price).toLocaleString("en-IN")}
                        </strong>

                        {!token && (
                          <button
                            className="add-cart-button"
                            onClick={() => addToCart(product)}
                          >
                            Add to Cart +
                          </button>
                        )}
                      </div>

                      {token && (
                        <div className="admin-product-actions">
                          <button
                            className="edit-btn"
                            onClick={() => handleEdit(product)}
                          >
                            Edit
                          </button>

                          <button
                            className="delete-btn"
                            onClick={() => handleDelete(product._id)}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* PROMOTIONAL BANNER */}
            <section className="promo-banner">
              <div>
                <span className="eyebrow">
                  YOUR NEXT UPGRADE STARTS HERE
                </span>

                <h2>
                  Good technology.
                  <br />
                  Better everyday living.
                </h2>

                <p>
                  Explore our growing collection of everyday electronics.
                </p>

                <button
                  className="promo-button"
                  onClick={scrollToProducts}
                >
                  Shop the Collection →
                </button>
              </div>

              <div className="promo-decoration">S&Co.</div>
            </section>
          </main>
        </>
       ) : null}

            {/* FOOTER */}
      <footer className="footer" id="footer">
        <div className="footer-main">
          <div>
            <a href="#" className="brand footer-brand">
              <span>Sam</span>
              <span className="brand-amp">&</span>
              <span>Co.</span>
            </a>

            <p>
              Discover something new.
              <br />
              Technology for everyday living.
            </p>
          </div>

          <div>
            <h4>Explore</h4>
            <a href="#">Home</a>
            <a href="#categories">Categories</a>
            <a href="#products">Products</a>
          </div>

          <div>
            <h4>Customer Care</h4>
            <a href="#footer">Contact</a>
            <a href="#footer">Help & Support</a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 Sam&Co. All rights reserved.</span>
          <span>DISCOVER SOMETHING NEW.</span>
        </div>
      </footer>

      {/* CART DRAWER */}
      {showCart && (
        <div
          className="cart-overlay"
          onClick={() => setShowCart(false)}
        >
          <aside
            className="cart-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cart-heading">
              <div>
                <span className="eyebrow dark-eyebrow">
                  YOUR SELECTION
                </span>

                <h2>Shopping Cart ({cartCount})</h2>
              </div>

              <button
                className="cart-close"
                onClick={() => setShowCart(false)}
                aria-label="Close cart"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="empty-cart">
                <span>🛒</span>
                <h3>Your cart is empty</h3>

                <p>
                  Discover something new and add it to your cart.
                </p>

                <button
                  className="primary-button"
                  onClick={() => setShowCart(false)}
                >
                  Continue Shopping
                </button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <div className="cart-item" key={item._id}>
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                        />
                      ) : (
                        <div className="cart-item-placeholder">
                          📦
                        </div>
                      )}

                      <div className="cart-item-details">
                        <h4>{item.name}</h4>

                        <strong>
                          ₹{Number(item.price).toLocaleString("en-IN")}
                        </strong>

                        <div className="quantity-control">
                          <button
                            onClick={() =>
                              updateQuantity(item._id, -1)
                            }
                          >
                            −
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            onClick={() =>
                              updateQuantity(item._id, 1)
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <button
                        className="remove-cart-item"
                        onClick={() => removeCartItem(item._id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <div>
                    <span>Subtotal</span>

                    <strong>
                      ₹{cartTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>

                  <p>
                    Delivery charges and final totals will be confirmed at checkout.
                  </p>

                  <button
                    className="checkout-button"
                    onClick={openCheckout}
                  >
                    Proceed to Checkout
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default App;

const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const Order = require("../models/order");
const Product = require("../models/product");
const authMiddleware = require("../middleware/authMiddleware");

// CREATE ORDER - Customer access
router.post("/", async (req, res) => {
  try {
    const { customer, items, paymentMethod } = req.body;

    const requiredFields = [
      "name",
      "email",
      "phone",
      "address",
      "city",
      "state",
      "pincode",
    ];

    if (
      !customer ||
      requiredFields.some(
        (field) =>
          typeof customer[field] !== "string" ||
          !customer[field].trim()
      )
    ) {
      return res.status(400).json({
        message: "Please provide all customer and delivery details.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "Your cart is empty.",
      });
    }

    if (!["COD", "DEMO_ONLINE"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "Invalid payment method.",
      });
    }

    const orderItems = [];
    let totalAmount = 0;

    for (const item of items) {
      if (
        !mongoose.Types.ObjectId.isValid(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99
      ) {
        return res.status(400).json({
          message: "Invalid product or quantity in cart.",
        });
      }

      const product = await Product.findById(item.productId);

      if (!product) {
        return res.status(404).json({
          message: "One of the products in your cart is no longer available.",
        });
      }

      const quantity = item.quantity;
      const price = Number(product.price);

      orderItems.push({
        product: product._id,
        name: product.name,
        price,
        image: product.image || "",
        quantity,
      });

      totalAmount += price * quantity;
    }

    const orderNumber =
      "SAM" +
      Date.now().toString() +
      Math.floor(100 + Math.random() * 900);

    const isDemoOnline = paymentMethod === "DEMO_ONLINE";

    const newOrder = new Order({
      orderNumber,
      customer: {
        name: customer.name.trim(),
        email: customer.email.trim().toLowerCase(),
        phone: customer.phone.trim(),
        address: customer.address.trim(),
        city: customer.city.trim(),
        state: customer.state.trim(),
        pincode: customer.pincode.trim(),
      },
      items: orderItems,
      totalAmount,
      paymentMethod,
      paymentStatus: isDemoOnline ? "DEMO_PAID" : "PENDING",
      orderStatus: isDemoOnline ? "CONFIRMED" : "PENDING",
    });

    const savedOrder = await newOrder.save();

    res.status(201).json({
      message: isDemoOnline
        ? "Demo payment successful! Your order has been placed."
        : "Your COD order has been placed successfully!",
      demoPayment: isDemoOnline,
      order: savedOrder,
    });
  } catch (error) {
    console.error("Order creation error:", error);

    res.status(500).json({
      message: "Unable to place order.",
    });
  }
});

// CUSTOMER ORDER TRACKING
// Requires order number and matching customer email
// This route must appear before GET /:id
router.get("/track", async (req, res) => {
  try {
    const orderNumber = String(req.query.orderNumber || "")
      .trim()
      .toUpperCase();

    const email = String(req.query.email || "")
      .trim()
      .toLowerCase();

    if (!orderNumber || !email) {
      return res.status(400).json({
        message: "Please enter your order number and email address.",
      });
    }

    const order = await Order.findOne({
      orderNumber,
      "customer.email": email,
    }).select(
      "orderNumber customer.name items totalAmount paymentMethod paymentStatus orderStatus createdAt updatedAt"
    );

    if (!order) {
      return res.status(404).json({
        message: "No matching order found. Please check your order number and email.",
      });
    }

    res.status(200).json({
      message: "Order found successfully.",
      order,
    });
  } catch (error) {
    console.error("Order tracking error:", error);

    res.status(500).json({
      message: "Unable to track your order right now.",
    });
  }
});

// GET ALL ORDERS - Admin only
router.get("/", authMiddleware, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });

    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch orders.",
    });
  }
});

// UPDATE ORDER STATUS - Admin only
router.patch("/:id/status", authMiddleware, async (req, res) => {
  try {
    const { orderStatus } = req.body;

    const allowedStatuses = [
      "PENDING",
      "CONFIRMED",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
    ];

    if (!allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        message: "Invalid order status.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    if (order.orderStatus === "CANCELLED") {
      return res.status(400).json({
        message: "A cancelled order cannot be updated.",
      });
    }

    if (order.orderStatus === "DELIVERED" && orderStatus !== "DELIVERED") {
      return res.status(400).json({
        message: "A delivered order cannot be moved to another status.",
      });
    }

    order.orderStatus = orderStatus;
    await order.save();

    res.status(200).json({
      message: "Order status updated successfully.",
      order,
    });
  } catch (error) {
    console.error("Order status update error:", error);

    res.status(500).json({
      message: "Unable to update order status.",
    });
  }
});

// GET SINGLE ORDER - Admin only
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    res.status(200).json(order);
  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch order.",
    });
  }
});

module.exports = router;

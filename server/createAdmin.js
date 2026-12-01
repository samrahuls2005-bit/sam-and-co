
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const Admin = require("./models/admin");

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const existingAdmin = await Admin.findOne({
      email: "admin@samco.com"
    });

    if (existingAdmin) {
      console.log("Admin account already exists!");
      return;
    }

    const hashedPassword = await bcrypt.hash(
      "SamCo@Admin123",
      10
    );

    const admin = new Admin({
      name: "Sam&Co Admin",
      email: "admin@samco.com",
      password: hashedPassword,
      role: "admin"
    });

    await admin.save();

    console.log("Admin account created successfully!");

  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();

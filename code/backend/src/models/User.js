
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const hashPassword = (password) => bcrypt.hash(password, 10);

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    role: {
      type: String,
      enum: ["analyst", "supervisor", "admin", "customer"],
      default: "analyst",
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    sessionVersion: { type: Number, default: 0 },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Hash password before saving.
UserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  try {
    this.password = await hashPassword(this.password);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare entered password with stored hash.
UserSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

UserSchema.statics.hashPassword = hashPassword;

module.exports = mongoose.model("User", UserSchema);

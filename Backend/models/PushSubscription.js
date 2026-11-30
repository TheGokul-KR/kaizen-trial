const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema(
  {
    // User who owns this browser/device subscription
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // User role
    role: {
      type: String,
enum: ["HOD", "Admin", "ManagementAdmin", "Technician"],
      required: true,
      index: true,
    },

    // Browser push subscription endpoint
    sessionKey: String,
    sessionAudience: String,
    sessionVersion: Number,
    sessionExpiresAt: Date,
    androidToken: String,
    endpoint: {
      type: String,
      required: true,
      trim: true,
    },

    // Web Push encryption keys
    keys: {
      p256dh: {
        type: String,
        required: function () { return !this.androidToken; },
      },
      auth: {
        type: String,
        required: function () { return !this.androidToken; },
      },
    },

    // Useful for identifying devices during troubleshooting
    userAgent: {
      type: String,
      default: "",
    },

    // Updated whenever this subscription is successfully used
lastUsed: {
  type: Date,
  default: Date.now,
},
  },
  {
    timestamps: true,
  }
);

// One browser/device endpoint should exist only once
pushSubscriptionSchema.index(
  { endpoint: 1 },
  { unique: true }
);

// Quickly find all devices belonging to a user
pushSubscriptionSchema.index({
  userId: 1,
  role: 1,
});

// Automatically remove subscriptions that have not been used
// for 60 days.
pushSubscriptionSchema.index(
  { lastUsed: 1 },
  {
    expireAfterSeconds: 60 * 24 * 60 * 60,
  }
);

module.exports =
  mongoose.models.PushSubscription ||
  mongoose.model("PushSubscription", pushSubscriptionSchema);

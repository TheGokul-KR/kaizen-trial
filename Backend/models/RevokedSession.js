const mongoose = require("mongoose");

const revokedSessionSchema = new mongoose.Schema({
  _id: String,
  expiresAt: { type: Date, required: true, expires: 0 },
});

module.exports = mongoose.model("RevokedSession", revokedSessionSchema);

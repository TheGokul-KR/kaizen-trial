const mongoose = require("mongoose");

const jobLeaseSchema = new mongoose.Schema({
  _id: String,
  owner: String,
  expiresAt: Date,
});

module.exports = mongoose.model("JobLease", jobLeaseSchema);

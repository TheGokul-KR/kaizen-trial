require("dotenv").config();
const mongoose = require("mongoose");

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const db = mongoose.connection.db;
  const complaints = await db.collection("complaints").find({ isDeleted: false, isRagging: false }).toArray();
  const ids = {};
  complaints.forEach(c => {
    if (c.assignedTechnician) {
      const id = c.assignedTechnician.toString();
      ids[id] = (ids[id] || 0) + 1;
    }
  });
  console.log("All assignedTechnician IDs and counts:");
  console.log(ids);
  process.exit(0);
});

require("dotenv").config();
const mongoose = require("mongoose");

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const db = mongoose.connection.db;

  // Tim's old ID → new ID
  const r1 = await db.collection("complaints").updateMany(
    { assignedTechnician: new mongoose.Types.ObjectId("696f7732afaa5866f33843a3") },
    { $set: { assignedTechnician: new mongoose.Types.ObjectId("69b4ee00c4914bbc16065c36"), technicianNameSnapshot: "Tim" } }
  );
  console.log("Tim old ID fixed:", r1.modifiedCount);

  // Unknown old ID → assign to Ratheesh (adjust if needed)
  const r2 = await db.collection("complaints").updateMany(
    { assignedTechnician: new mongoose.Types.ObjectId("696a64590c2ea8f7269992bb") },
    { $set: { assignedTechnician: new mongoose.Types.ObjectId("69b4ecc0d03c8b2159128d97"), technicianNameSnapshot: "Ratheesh R" } }
  );
  console.log("Unknown old ID fixed:", r2.modifiedCount);

  // Fix corrupted [object Object] entries
  const r3 = await db.collection("complaints").updateMany(
    { assignedTechnician: "[object Object]" },
    { $set: { assignedTechnician: new mongoose.Types.ObjectId("69b4ecc0d03c8b2159128d97"), technicianNameSnapshot: "Ratheesh R" } }
  );
  console.log("Corrupted fixed:", r3.modifiedCount);

  process.exit(0);
});
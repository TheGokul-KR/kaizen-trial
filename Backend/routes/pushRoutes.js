// routes/pushRoutes.js
const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const controller = require("../controllers/pushController");
const androidUser = auth(["HOD", "Admin", "ManagementAdmin", "Technician"]);

router.get("/android", androidUser, controller.getAndroidPushStatus);
router.put("/android", androidUser, controller.subscribeAndroid);
router.delete("/android", androidUser, controller.unsubscribeAndroid);

const safe = (fn, name) => {
  if (typeof fn !== "function") {
    console.error(`Push controller missing: ${name}`);
    return (req, res) =>
      res.status(501).json({ message: `${name} not implemented` });
  }
  return fn;
};

// Public — frontend needs VAPID key before user is logged in
router.get(
  "/vapid-public-key",
  safe(controller.getVapidPublicKey, "getVapidPublicKey")
);

// Protected — must be logged in to subscribe/unsubscribe
router.post(
  "/subscribe",
  auth(["HOD", "Admin", "ManagementAdmin", "Technician"]),
  safe(controller.subscribe, "subscribe")
);
router.post(
  "/test",
  auth(["HOD", "Admin", "ManagementAdmin", "Technician"]),
  safe(controller.testPush, "testPush")
);
router.delete(
  "/unsubscribe",
  auth(["HOD", "Admin", "ManagementAdmin", "Technician"]),
  safe(controller.unsubscribe, "unsubscribe")
);

console.log("PUSH ROUTES LOADED");

module.exports = router;

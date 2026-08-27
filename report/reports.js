/* ==============================================================
   routes/reports.js
   Route definitions -> controller functions.
   ============================================================== */

const express = require("express");
const router = express.Router();
const controller = require("../controllers/reportsController");

// IMPORTANT: /export must be declared before /:id so it isn't
// swallowed by the :id param route.
router.get("/reports/export", controller.exportReports);

router.get("/stats", controller.getStats);
router.get("/reports", controller.getReports);
router.get("/reports/:id", controller.getReportById);
router.post("/reports/:id/actions", controller.postAction);

module.exports = router;

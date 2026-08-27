/* ==============================================================
   server.js
   Entry point for the Report Review Center API.
   Run with: npm start   (see package.json)
   ============================================================== */

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const apiRoutes = require("./routes/reports");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());              // allow the frontend (different origin/port) to call this API
app.use(express.json());      // parse JSON request bodies

app.use("/api", apiRoutes);

app.get("/", (req, res) => {
  res.send("KU Lost&Found Report API is running.");
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});

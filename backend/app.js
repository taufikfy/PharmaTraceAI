const express = require("express");
const cors = require("cors");

const metricsRoute = require("./routes/metrics");
const nodesRoute = require("./routes/nodes");

const app = express();
app.use(cors());
app.use(express.json());

// ROUTES
app.use("/api", metricsRoute);
app.use("/api", nodesRoute);

app.get("/", (req, res) => {
  res.send("Backend running...");
});

app.listen(8000, () => console.log("API running on http://localhost:8000"));

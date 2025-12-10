const express = require("express");
const router = express.Router();

const nodes = require("../data/nodes.json");
const edges = require("../data/edges.json");

router.get("/metrics", (req, res) => {
  res.json({
    nodes: nodes.length,
    edges: edges.length,
    alerts: 0, // nanti pipeline update ini
  });
});

module.exports = router;

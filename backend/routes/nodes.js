const express = require("express");
const router = express.Router();

const nodes = require("../data/nodes.json");
const edges = require("../data/edges.json");

// ALL NODES
router.get("/nodes", (req, res) => {
  res.json(nodes);
});

// SINGLE NODE DETAIL
router.get("/node/:id", (req, res) => {
  const id = req.params.id.toString();
  const node = nodes.find((n) => n.id === id);

  if (!node) {
    return res.status(404).json({ error: "Node not found" });
  }

  const connectedEdges = edges.filter(
    (e) => e.source === id || e.target === id
  );

  res.json({
    node,
    connections: connectedEdges,
  });
});

module.exports = router;

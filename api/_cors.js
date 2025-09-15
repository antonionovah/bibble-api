module.exports = function applyCors(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*"); // or set your Lovable domain
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "86400");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true; // handled
  }
  return false; // not handled
};

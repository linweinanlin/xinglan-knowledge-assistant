const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
});
module.exports = withBundleAnalyzer({
  turbopack: {},
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node"],
});

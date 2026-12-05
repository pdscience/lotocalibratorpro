// serverless/version.ts
function handler(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "unknown",
    ref: process.env.VERCEL_GIT_COMMIT_REF ?? "unknown",
    bundled: true
  });
}
export {
  handler as default
};
